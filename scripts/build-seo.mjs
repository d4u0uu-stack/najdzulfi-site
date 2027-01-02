// يشتغل مع كل رفع على Cloudflare: يسوي لكل صفحة ملفاً مستقلاً تقراه محركات البحث وبرامج الذكاء الاصطناعي.
// محلياً: node scripts/build-seo.mjs <مجلد الإخراج>
import { readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv[2] ? resolve(process.argv[2]) : process.env.WORKERS_CI ? ROOT : "";
const h = t => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const paras = v => [].concat(v || []).flatMap(t => String(t).split(/\n+/)).map(t => t.trim()).filter(Boolean);

function build() {
  // السكربت نفسه يعمل كملف عادي في المتصفح، فنقراه هنا كـ CommonJS
  const mod = { exports: {} };
  new Function("module", readFileSync(join(ROOT, "assets/js/seo.js"), "utf8"))(mod);
  const S = mod.exports, SITE = S.SITE;
  // نشيل ناتج أي بناء سابق، فالبناء المكرر يعطي نفس النتيجة
  const raw = readFileSync(join(ROOT, "index.html"), "utf8")
    .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, "<!--seo--><!--/seo-->")
    .replace(/<div class="nz-pre">[\s\S]*?<\/div><\/main>/, "</main>");
  const d = JSON.parse(readFileSync(join(ROOT, "data.json"), "utf8"));
d.articles = JSON.parse(readFileSync(join(ROOT, "assets/ext/articles.json"), "utf8"));
  const opt = f => { try { return JSON.parse(readFileSync(join(ROOT, "assets/ext", f), "utf8")); } catch (e) { return {}; } }, teams = opt("teams.json").teams || {}, refs = opt("referees.json").refs || {};
  d.refNames = Object.fromEntries(Object.entries(refs).map(([k, r]) => [k, r.name]));
  if (!raw.includes("<!--seo--><!--/seo-->") || !raw.includes('<main id="appRoot" class="flex-1 w-full"></main>')) throw new Error("علامات الصفحة ناقصة");

  const abs = u => /^https?:/.test(u || "") ? u : u && !u.startsWith("data:") ? SITE + "/" + u.replace(/^\.?\//, "") : "";
  const a = (path, text) => `<a href="${h(path)}">${h(text)}</a>`;
  const list = items => items.length ? `<ul>${items.map(x => `<li>${x}</li>`).join("")}</ul>` : "";
  const played = m => m.hs != null && m.hs !== "";
  const matchPath = m => "/match/" + encodeURIComponent(S.slug(m.id));
  const matchText = m => played(m) ? `${m.home} ${m.hs} - ${m.as} ${m.away} — ${m.date}` : `${m.home} ضد ${m.away} — ${m.date}، ${m.time || ""}`;
  const results = d.results || [], fixtures = d.fixtures || [], news = (d.news || []).filter(n => !n.expiresAt), players = d.players || [], fans = d.fanPages || [];
  const zulfi = (d.standings || []).find(r => r.club === "الزلفي"), next = d.nextMatch, last = results[0], c = d.siteConfig || {};
  const nextOk = next && new Date(next.targetIso) > new Date();

  const team = { "@type": "SportsTeam", "@id": SITE + "/club#team", name: "نادي الزلفي", alternateName: ["الزلفي", "الطواحين", "Al-Zulfi SC", "Al Zulfi Club"], sport: "كرة القدم", foundingDate: "1970",
    memberOf: { "@type": "SportsOrganization", name: "دوري الدرجة الأولى السعودي" }, location: { "@type": "Place", name: "الزلفي، منطقة الرياض، السعودية" }, ...(c.footerOfficialUrl ? { sameAs: [c.footerOfficialUrl] } : {}),
    ...(d.coach && d.coach.name ? { coach: { "@type": "Person", name: d.coach.name } } : {}) };
  const org = { "@type": "NewsMediaOrganization", "@id": SITE + "/#org", name: "طواحين نجد", alternateName: "Najd Zulfi", url: SITE + "/", description: "منصة إعلامية جماهيرية مستقلة تتابع نادي الزلفي", logo: { "@type": "ImageObject", url: abs(c.customLogo) },
    sameAs: (d.socialLinks || []).map(s => s.url).filter(u => /^https:/.test(u || "")) };

  const facts = () => {
    const q = [];
    if (nextOk) q.push(["متى مباراة الزلفي القادمة؟", `${next.home} ضد ${next.away}، ${next.dateText}. ${next.stadium || ""}`]);
    if (last && played(last)) q.push(["كم نتيجة آخر مباراة للزلفي؟", `${last.home} ${last.hs} - ${last.as} ${last.away}، ${last.date}.`]);
    if (zulfi) q.push(["كم ترتيب الزلفي في الدوري؟", `نادي الزلفي في المركز ${zulfi.pos} في دوري الدرجة الأولى السعودي برصيد ${zulfi.pts} نقطة من ${zulfi.p} مباراة: ${zulfi.w} فوز و${zulfi.d} تعادل و${zulfi.l} خسارة.`]);
    if (d.coach && d.coach.name) q.push(["من مدرب الزلفي؟", `${d.coach.name}، ${d.coach.nationality || ""}.`]);
    return q;
  };
  const standings = () => `<table><caption>ترتيب دوري الدرجة الأولى السعودي</caption><thead><tr><th>المركز</th><th>الفريق</th><th>لعب</th><th>فوز</th><th>تعادل</th><th>خسارة</th><th>له</th><th>عليه</th><th>النقاط</th></tr></thead><tbody>${(d.standings || []).map(r => `<tr>${[r.pos, r.club, r.p, r.w, r.d, r.l, r.gf, r.ga, r.pts].map(x => `<td>${h(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const newsList = () => list(news.map(n => `${a("/news/" + encodeURIComponent(n.id), n.title)} <p>${h(n.excerpt)}</p>`));
  const matches = ms => list(ms.map(m => a(matchPath(m), matchText(m))));
  const squad = () => list(players.map(p => a("/player/" + encodeURIComponent(p.id), `${S.playerName(p)} — ${p.pos || ""}`)));

  const BODY = {
    "/": () => `<h1>نادي الزلفي — أخبار ومباريات ونتائج وترتيب</h1>${paras(c.seoDescription).map(t => `<p>${h(t)}</p>`).join("")}
      ${facts().map(([q, t]) => `<h2>${h(q)}</h2><p>${h(t)}</p>`).join("")}<h2>آخر الأخبار</h2>${newsList()}<h2>المباريات القادمة</h2>${matches(fixtures.slice(0, 5))}<h2>آخر النتائج</h2>${matches(results.slice(0, 5))}`,
    "/matches": () => `<h1>مواعيد مباريات نادي الزلفي القادمة</h1>${matches(fixtures)}`,
    "/results": () => `<h1>نتائج مباريات نادي الزلفي</h1>${matches(results)}`,
    "/standings": () => `<h1>ترتيب دوري الدرجة الأولى السعودي</h1>${standings()}`,
    "/news": () => `<h1>أخبار نادي الزلفي</h1>${newsList()}`,
    "/videos": () => `<h1>برامج الطواحين: مقاطع وملخصات نادي الزلفي</h1>${list((d.videos || []).map(v => h(v.title)))}`,
    "/team": () => `<h1>لاعبو نادي الزلفي</h1>${d.coach && d.coach.name ? `<p>المدرب: ${h(d.coach.name)}</p>` : ""}${squad()}`,
    "/stats": () => `<h1>إحصائيات نادي الزلفي</h1>${list([...players].sort((x, y) => (Number(y.goals) || 0) - (Number(x.goals) || 0)).filter(p => p.appearances).map(p => h(`${S.playerName(p)}: ${p.appearances} مباراة، ${p.goals || 0} هدف، ${p.assists || 0} صناعة`)))}`,
    "/club": () => `<h1>نادي الزلفي</h1>${paras([c.clubFounding1, c.clubFounding2]).map(t => `<p>${h(t)}</p>`).join("")}`,
    "/contact": () => `<h1>تواصل معنا</h1><p>طواحين نجد منصة جماهيرية مستقلة تتابع نادي الزلفي.</p>`,
    "/team-stats": () => { const z = (d.standings || []).find(r => r.club === "الزلفي") || {}; return `<h1>إحصائيات فريق الزلفي</h1><p>لعب ${z.p} مباراة في دوري الأولى: ${z.w} فوز و${z.d} تعادل و${z.l} خسارة، سجل ${z.gf} واستقبل ${z.ga}، ورصيده ${z.pts} نقطة في المركز ${z.pos}.</p>`; },
    "/absences": () => `<h1>إصابات وغيابات نادي الزلفي</h1><p>لاعبو الزلفي الغائبون عن كل مباراة هذا الموسم من الجولة الأولى، مع سبب الغياب إذا كان معلنًا.</p>`,
    "/articles": () => `<h1>مقالات الطواحين</h1>${list(d.articles.map(x => a("/articles/" + encodeURIComponent(x.id), x.title)))}`,
    "/predictions": () => `<h1>دوري توقعات الطواحين</h1><p>مسابقة جماهيرية ينظمها حساب طواحين نجد لتوقع نتائج مباريات الزلفي. التوقع الدقيق نقطتين، والتوقع الجزئي نقطة، وسؤال الجولة نقطة، والتوقع الخاطئ صفر.</p>`,
    "/fans": () => `<h1>برامج جمهور نادي الزلفي</h1>${list(fans.map(f => a("/fans/" + encodeURIComponent(f.id), f.title)))}`
  };
  const LD = {}, gameText = g => h(g.hs === undefined ? `${g.h} ضد ${g.a}، ${g.d}` : `${g.h} ${g.hs} - ${g.as} ${g.a}، ${g.d}`);
  const teamIds = Object.keys(teams).filter(k => S.TEAMS[k]);
  BODY["/teams"] = () => `<h1>ألعاب نادي الزلفي: كل الفئات والرياضات</h1>${list(teamIds.map(k => a("/teams/" + k, "الزلفي " + S.TEAMS[k])))}`;
  for (const k of teamIds) BODY["/teams/" + k] = () => `<h1>الزلفي ${h(S.TEAMS[k])}</h1>${teams[k].map(t => `<h2>${h(t.name)}</h2>${list(t.games.map(gameText))}${t.table.length ? `<table><caption>ترتيب المجموعة</caption><tbody>${t.table.map((r, i) => `<tr><td>${i + 1}</td><td>${h(r.c)}</td><td>${r.p}</td><td>${r.pts}</td></tr>`).join("")}</tbody></table>` : ""}`).join("")}${a("/teams", "كل ألعاب الزلفي")}`;
  // صفحة مستقلة لحكام الساحة في مباريات الفريق الأول، والبقية يفتحها الموقع نفسه
  const mainRefs = Object.entries(refs).filter(([, r]) => r.games.some(g => g.team === "f1" && g.as_ === "main"));
  BODY["/referees"] = () => `<h1>حكام مباريات نادي الزلفي</h1>${list(mainRefs.map(([k, r]) => a("/referees/" + k, r.name)))}`;
  for (const [k, r] of mainRefs) BODY["/referees/" + k] = () => `<h1>الحكم ${h(r.name)} ومباريات الزلفي</h1>${list(r.games.map(gameText))}${a("/referees", "كل الحكام")}`;
  const isoDate = m => { // "30 ديسمبر 2026" + "الساعة 05:40 م"
    const MON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    const x = /(\d{1,2})\s+(\S+)\s+(\d{4})/.exec(m.date || ""), mon = x ? MON.indexOf(x[2]) + 1 : 0;
    if (!mon || /مؤجلة/.test(m.date)) return "";
    const p2 = n => String(n).padStart(2, "0"), day = `${x[3]}-${p2(mon)}-${p2(x[1])}`, t = /(\d{1,2}):(\d{2})\s*(م|ص)/.exec(m.time || "");
    return t ? `${day}T${p2(Number(t[1]) % 12 + (t[3] === "م" ? 12 : 0))}:${t[2]}:00+03:00` : day;
  };

  for (const n of news) {
    const p = "/news/" + encodeURIComponent(n.id);
    BODY[p] = () => `<article><h1>${h(n.title)}</h1><p>${h(n.excerpt)}</p>${paras(n.body).filter(t => !/^[—–-]$/.test(t.trim())).map(t => `<p>${h(t)}</p>`).join("")}</article>${a("/news", "كل أخبار نادي الزلفي")}`;
    LD[p] = [{ "@type": "NewsArticle", headline: S.clean(n.title, 110), description: S.clean(n.excerpt, 200), inLanguage: "ar", mainEntityOfPage: SITE + p, author: { "@id": SITE + "/#org" }, publisher: { "@id": SITE + "/#org" }, about: { "@id": SITE + "/club#team" }, ...(abs(n.img) ? { image: [abs(n.img)] } : {}) }];
  }
  for (const m of [...results, ...fixtures]) {
    const p = matchPath(m), goals = (m.matchEvents || []).filter(e => e.type === "goal"), start = isoDate(m);
    BODY[p] = () => `<h1>${h(played(m) ? `نتيجة مباراة ${m.home} و${m.away}` : `موعد مباراة ${m.home} و${m.away}`)}</h1><p>${h(matchText(m))}</p><p>${h(m.stadium)}</p>
      ${goals.length ? `<h2>الأهداف</h2>${list(goals.map(g => h(`${g.name} (${g.min}')${g.note === "og" ? " بالخطأ في مرماه" : g.note === "pen" ? " ركلة جزاء" : ""}`)))}` : ""}${m.potm ? `<p>أفضل لاعب: ${h(m.potm)}</p>` : ""}${a("/results", "نتائج الزلفي")} ${a("/matches", "مباريات الزلفي القادمة")}`;
    if (start) LD[p] = [{ "@type": "SportsEvent", name: `${m.home} ضد ${m.away}`, startDate: start, eventStatus: "https://schema.org/EventScheduled", sport: "كرة القدم", url: SITE + p, homeTeam: { "@type": "SportsTeam", name: m.home }, awayTeam: { "@type": "SportsTeam", name: m.away }, location: { "@type": "Place", name: m.home === "الزلفي" ? "ملعب نادي الزلفي" : `ملعب ${m.home}`, address: { "@type": "PostalAddress", addressCountry: "SA" } } }];
  }
  for (const x of players) {
    const p = "/player/" + encodeURIComponent(x.id);
    BODY[p] = () => `<h1>${h(S.playerName(x))}</h1><p>${h([x.pos, x.nat, x.num ? "رقم " + x.num : ""].filter(Boolean).join("، "))}</p><p>${h(x.bio)}</p><p>${h(x.stats)}</p>${a("/team", "كل لاعبي نادي الزلفي")}`;
    LD[p] = [{ "@type": "Person", name: S.playerName(x), ...(x.firstEn ? { alternateName: `${x.firstEn} ${x.lastEn || ""}`.trim() } : {}), url: SITE + p, memberOf: { "@id": SITE + "/club#team" }, ...(x.dateOfBirth ? { birthDate: x.dateOfBirth } : {}), ...(abs(x.photo) ? { image: abs(x.photo) } : {}) }];
  }
  for (const x of d.articles) {
    const p = "/articles/" + encodeURIComponent(x.id);
    BODY[p] = () => `<article><h1>${h(x.title)}</h1>${x.body.filter(t => typeof t === "string").map(t => `<p>${h(t)}</p>`).join("")}</article>${a("/articles", "كل مقالات الطواحين")}`;
    LD[p] = [{ "@type": "Article", headline: S.clean(x.title, 110), datePublished: x.date, inLanguage: "ar", mainEntityOfPage: SITE + p, author: { "@id": SITE + "/#org" }, publisher: { "@id": SITE + "/#org" }, about: { "@id": SITE + "/club#team" }, image: [abs(x.cover)] }];
  }
  for (const f of fans) BODY["/fans/" + encodeURIComponent(f.id)] = () => `<h1>${h(f.title)}</h1>${paras(f.body).map(t => `<p>${h(t)}</p>`).join("")}${a("/fans", "كل برامج الجمهور")}`;

  const NAV = `<nav>${[["/", "الرئيسية"], ["/news", "الأخبار"], ["/articles", "مقالات الطواحين"], ["/matches", "المباريات"], ["/results", "النتائج"], ["/standings", "الترتيب"], ["/team", "اللاعبين"], ["/teams", "ألعاب الزلفي"], ["/referees", "الحكام"], ["/stats", "الإحصائيات"], ["/videos", "المقاطع"], ["/club", "النادي"], ["/predictions", "التوقعات"], ["/fans", "برامج الجمهور"], ["/contact", "تواصل"]].map(x => a(...x)).join(" ")}</nav>`;
  const head = path => {
    const m = S.meta(d, path), img = abs(m.image);
    const graph = [{ "@type": "WebSite", "@id": SITE + "/#site", url: SITE + "/", name: "طواحين نجد", alternateName: ["Najd Zulfi", "najdzulfi.com"], inLanguage: "ar", publisher: { "@id": SITE + "/#org" }, about: { "@id": SITE + "/club#team" } }, org, team, ...(LD[path] || [])];
    if (path !== "/") graph.push({ "@type": "BreadcrumbList", itemListElement: [["الرئيسية", SITE + "/"], [m.title.replace(/ \| [^|]*$/, ""), m.url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) });
    return `<title>${h(m.title)}</title>
  <meta id="metaDescEl" name="description" content="${h(m.description)}" />
  <link id="canonicalEl" rel="canonical" href="${h(m.url)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <meta property="og:site_name" content="طواحين نجد" /><meta property="og:locale" content="ar_SA" /><meta property="og:type" content="${m.type}" />
  <meta property="og:title" content="${h(m.title)}" /><meta property="og:description" content="${h(m.description)}" /><meta property="og:url" content="${h(m.url)}" />
  ${img ? `<meta property="og:image" content="${h(img)}" />` : ""}<meta name="twitter:card" content="summary_large_image" /><meta name="twitter:site" content="@najdzulfi" />
  <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script>`;
  };

  const files = {}, tag = createHash("sha256").update(raw).update(readFileSync(join(ROOT, "assets/js/seo.js"))).digest("hex").slice(0, 16);
  if (!raw.includes('let pageTag = "",')) throw new Error("علامة رقم النسخة ناقصة");
  for (const path of Object.keys(BODY)) {
    files[path === "/" ? "index.html" : decodeURIComponent(path).slice(1) + ".html"] = raw
      .replace('let pageTag = "",', () => `let pageTag = "${tag}",`) // كل صفحة تعرف رقم نسختها
      .replace("<!--seo--><!--/seo-->", () => `<!--seo-->${head(path)}<!--/seo-->`)
      .replace('<main id="appRoot" class="flex-1 w-full"></main>', () => `<main id="appRoot" class="flex-1 w-full"><div class="nz-pre">${BODY[path]()}${NAV}</div></main>`);
  }
  // تطبيقا اللوحة والصفحة الخاصة: بيانات التطبيق مكتوبة في الصفحة نفسها، لأن الآيفون يقراها قبل ما يشتغل أي كود
  const swap = (s, from, to) => { if (!s.includes(from)) throw new Error("ناقص في الصفحة: " + from); return s.replace(from, () => to); };
  for (const [view, icon, name] of [["admin", "admin", "إدارة الطواحين"], ["db", "studio", "استوديو الطواحين"]]) {
    let s = swap(raw, 'let pageTag = "",', `let pageTag = "${tag}",`);
    s = swap(s, "<!--seo--><!--/seo-->", `<title>${name}</title>\n  <meta name="robots" content="noindex, nofollow" />`);
    s = swap(s, 'rel="manifest" href="/manifest.webmanifest"', `rel="manifest" href="/${view}.webmanifest"`);
    s = swap(s, 'href="/apple-touch-icon.png?v=3"', `href="/assets/icons/${icon}-180.png${view === "admin" ? "?v=2" : ""}"`);
    s = swap(s, 'href="/assets/icons/icon-192.png?v=3"', `href="/assets/icons/${icon}-192.png${view === "admin" ? "?v=2" : ""}"`);
    s = swap(s, '  <link rel="icon" href="/favicon.ico" sizes="48x48" />\n', "");
    s = swap(s, 'name="apple-mobile-web-app-title" content="طواحين نجد"', `name="apple-mobile-web-app-title" content="${name}"`);
    files[view + ".html"] = s.replace(/ *<link rel="apple-touch-startup-image"[^>]*>\n/g, "");
  }
  files["sitemap.xml"] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(BODY).map(p => `  <url><loc>${h(SITE + p)}</loc></url>`).join("\n")}\n</urlset>\n`;
  files["robots.txt"] = `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`;
  files["llms.txt"] = `# طواحين نجد — نادي الزلفي\n\n> منصة جماهيرية مستقلة تتابع نادي الزلفي السعودي (Al-Zulfi SC): الأخبار والمباريات والنتائج والترتيب واللاعبين. ليست الموقع الرسمي للنادي.\n\n${facts().map(([q, t]) => `- ${q} ${t}`).join("\n")}\n\n## الصفحات\n\n${["/news", "/matches", "/results", "/standings", "/team", "/stats", "/videos", "/club"].map(p => { const m = S.meta(d, p); return `- [${m.title.replace(/ \| [^|]*$/, "")}](${m.url}): ${m.description}`; }).join("\n")}\n`;
  files["version.txt"] = tag + "\n";
  // آخر الأخبار للإشعارات: الخادم يقارنها كل دقيقة ويرسل عن الجديد
  files["news-latest.json"] = JSON.stringify((d.news || []).filter(n => n.id && n.title && !(Date.parse(n.expiresAt) < Date.now())).slice(0, 40).map(n => ({ id: n.id, title: String(n.title).slice(0, 100), text: String(n.excerpt || "").slice(0, 160), url: "/news/" + encodeURIComponent(n.id), ...(abs(n.img) ? { img: abs(n.img) } : {}) })));
  // الصفحات كلها جاهزة في الذاكرة قبل كتابة أول ملف، فما يُنشر نصف شغل
  for (const [name, text] of Object.entries(files)) {
    const to = join(OUT, name);
    if (!to.startsWith(OUT + "/")) continue;
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, text);
  }
  console.log(`[OK] ${Object.keys(BODY).length} صفحة لمحركات البحث`);
}

if (!OUT) console.log("[INFO] خارج Cloudflare: ما نكتب شي. مرّر مجلد إخراج للتجربة");
else try {
  if (OUT !== ROOT) for (const f of ["assets", "data.json", "names.json", "_headers", ".assetsignore"]) cpSync(join(ROOT, f), join(OUT, f), { recursive: true });
  build();
} catch (err) { console.error("[WARN] ما اكتملت صفحات البحث، والموقع يُنشر بدونها:", err); } // خطأ هنا ما يوقف النشر
