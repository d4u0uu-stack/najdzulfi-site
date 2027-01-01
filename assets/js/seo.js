// عناوين الصفحات وأوصافها، يستخدمها الموقع نفسه وسكربت البناء (scripts/build-seo.mjs) حتى يتطابقان
(function (root) {
  const SITE = "https://najdzulfi.com", BRAND = "طواحين نجد";
  const VIEW_PATHS = { home: "/", club: "/club", news: "/news", videos: "/videos", team: "/team", stats: "/stats", "team-stats": "/team-stats", absences: "/absences", articles: "/articles", teams: "/teams", referees: "/referees", contact: "/contact", predictions: "/predictions", fan: "/fans" };
  const TEAMS = { f1: "الفريق الأول", f21: "تحت 21", f18: "تحت 18", f17: "تحت 17", f16: "تحت 16", f15: "تحت 15", f14: "تحت 14", f13: "تحت 13", f12: "تحت 12", f11: "تحت 11", f9: "تحت 9", f7: "تحت 7", f5: "تحت 5", s1: "للصالات", s20: "للصالات تحت 20", w1: "للسيدات", w17: "للناشئات تحت 17", w15: "للفتيات تحت 15", e1: "للألعاب الإلكترونية", b1: "لكرة القدم الشاطئية" };
  const slug = id => String(id || "").replace(/^[mr]365-/, ""); // رابط المباراة ما يتغير بعد نهايتها
  const clean = (t, max) => { const s = String(t || "").replace(/\s+/g, " ").trim(); return s.length > max ? s.slice(0, max - 1).replace(/\s+\S*$/, "") + "…" : s; };
  const playerName = p => `${p.first || ""} ${p.last || ""}`.trim();
  const findMatch = (d, id) => [...(d.results || []), ...(d.fixtures || [])].find(m => slug(m.id) === slug(id));

  function pathOf(s) {
    const id = x => encodeURIComponent(x);
    if (s.view === "matches") return { results: "/results", standings: "/standings" }[s.matchesTab] || "/matches";
    if (s.view === "match-detail" && s.selectedMatchId) return "/match/" + id(slug(s.selectedMatchId));
    if (s.view === "article-detail" && s.selectedArticleId) return "/news/" + id(s.selectedArticleId);
    if (s.view === "player-detail" && s.selectedPlayerId) return "/player/" + id(s.selectedPlayerId);
    if (s.view === "fan-detail" && s.selectedFanId) return "/fans/" + id(s.selectedFanId);
    if (s.view === "story-detail" && s.selectedStoryId) return "/articles/" + id(s.selectedStoryId);
    if (s.view === "teams" && s.selectedTeamId) return "/teams/" + id(s.selectedTeamId);
    if (s.view === "referees" && s.selectedRefId) return "/referees/" + id(s.selectedRefId);
    return VIEW_PATHS[s.view] || "/";
  }

  // من الرابط إلى الصفحة. يرجع null إذا الرابط غير معروف
  function routeOf(path) {
    let p = String(path || "/").replace(/\/+$/, "").replace(/\.html$/, "") || "/";
    if (p === "/index") p = "/";
    const tab = { "/matches": "fixtures", "/results": "results", "/standings": "standings" }[p];
    if (tab) return { view: "matches", matchesTab: tab };
    const view = Object.keys(VIEW_PATHS).find(v => VIEW_PATHS[v] === p);
    if (view) return { view, ...(view === "teams" ? { selectedTeamId: "" } : view === "referees" ? { selectedRefId: "" } : {}) };
    const m = p.match(/^\/(news|match|player|fans|articles|teams|referees)\/([^/]+)$/);
    if (!m) return null;
    let id; try { id = decodeURIComponent(m[2]); } catch (e) { return null; }
    return { news: { view: "article-detail", selectedArticleId: id }, match: { view: "match-detail", selectedMatchId: id }, player: { view: "player-detail", selectedPlayerId: id }, fans: { view: "fan-detail", selectedFanId: id }, articles: { view: "story-detail", selectedStoryId: id }, teams: { view: "teams", selectedTeamId: id }, referees: { view: "referees", selectedRefId: id } }[m[1]];
  }

  function meta(d, path) {
    const c = d.siteConfig || {}, r = routeOf(path) || { view: "home" };
    const out = (title, description, image, type) => ({ title: `${title} | ${BRAND}`, description: clean(description, 160), image: image || "./assets/share-logo.png", type: type || "website", url: SITE + (path === "/" ? "/" : path) });
    const T = {
      fixtures: ["مواعيد مباريات نادي الزلفي القادمة", "جدول مباريات نادي الزلفي القادمة في دوري الدرجة الأولى السعودي: التاريخ والوقت والملعب والخصم."],
      results: ["نتائج مباريات نادي الزلفي", "نتائج نادي الزلفي هذا الموسم في دوري الدرجة الأولى السعودي مع الأهداف والتشكيلات وإحصائيات كل مباراة."],
      standings: ["ترتيب دوري الدرجة الأولى السعودي ومركز الزلفي", "جدول ترتيب دوري الدرجة الأولى السعودي محدّث: مركز نادي الزلفي ونقاطه وآخر خمس مباريات والمباراة القادمة لكل فريق."],
      news: ["أخبار نادي الزلفي", "آخر أخبار نادي الزلفي: المباريات والانتقالات والفريق الأول وكل ما يخص الطواحين."],
      articles: ["مقالات الطواحين عن نادي الزلفي", "تحت المجهر وخارج المجهر وتعريف بلاعبي الزلفي الجدد: تحليلات وتقارير من كتابة طواحين نجد."],
      videos: ["برامج الطواحين: مقاطع وملخصات نادي الزلفي", "ملخصات مباريات نادي الزلفي وأهداف الفريق ومقاطع ما قبل المباراة وبعدها."],
      team: ["لاعبو نادي الزلفي وتشكيلة الفريق الأول", "قائمة لاعبي نادي الزلفي والمدرب: المراكز والأرقام والجنسيات وإحصائيات كل لاعب."],
      "team-stats": ["إحصائيات فريق الزلفي", "أرقام نادي الزلفي هذا الموسم في دوري الأولى: نقاط القوة والضعف، ومعدلاته في المباراة، وترتيبه بين أندية الدوري."],
      absences: ["إصابات وغيابات نادي الزلفي", "لاعبو نادي الزلفي الغائبون عن كل مباراة هذا الموسم من الجولة الأولى: إصابات وإيقافات واستبعادات."],
      teams: ["ألعاب نادي الزلفي: كل الفئات السنية والصالات", "نتائج ومباريات وترتيب كل فرق نادي الزلفي: الأول وتحت 21 و18 و16 و15 والبراعم والصالات."],
      referees: ["حكام مباريات نادي الزلفي", "الحكام الذين أداروا مباريات نادي الزلفي هذا الموسم، ونتائج الفريق مع كل حكم."],
      stats: ["إحصائيات نادي الزلفي", "هدافو نادي الزلفي وصنّاع اللعب والتقييمات وإحصائيات اللاعبين هذا الموسم."],
      club: ["نبذة عن نادي الزلفي وتاريخه", `${c.clubFounding1 || ""} ${c.clubFounding2 || ""}`],
      contact: ["تواصل معنا", "راسل منصة طواحين نجد، المنصة الجماهيرية المستقلة لمتابعة نادي الزلفي."],
      predictions: ["دوري توقعات الطواحين", "ترتيب المشاركين في توقعات مباريات نادي الزلفي ونقاطهم بعد كل جولة."],
      fan: ["برامج جمهور نادي الزلفي", "تشكيلات وفقرات وبرامج جمهور نادي الزلفي."]
    };
    if (r.view === "article-detail") {
      const n = (d.news || []).find(x => x.id === r.selectedArticleId);
      return n ? out(n.title, n.excerpt || [].concat(n.body || []).join(" "), n.img, "article") : out(...T.news);
    }
    if (r.view === "match-detail") {
      const m = findMatch(d, r.selectedMatchId);
      if (!m) return out(...T.fixtures);
      return m.hs != null && m.hs !== "" ? out(`${m.home} ${m.hs}-${m.as} ${m.away} — نتيجة المباراة وأهدافها`, `نتيجة مباراة ${m.home} و${m.away} يوم ${m.date}: ${m.home} ${m.hs} - ${m.as} ${m.away}. الأهداف والتشكيلة والإحصائيات. ${m.stadium || ""}`)
        : out(`موعد مباراة ${m.home} و${m.away}`, `موعد مباراة ${m.home} ضد ${m.away}: ${m.date}، ${m.time || ""}. ${m.stadium || ""}`);
    }
    if (r.view === "player-detail") {
      const p = (d.players || []).find(x => x.id === r.selectedPlayerId);
      return p ? out(`${playerName(p)} — ${p.pos || "لاعب"} نادي الزلفي`, `${playerName(p)}${p.firstEn ? ` (${p.firstEn} ${p.lastEn || ""})` : ""}، ${p.pos || "لاعب"} نادي الزلفي. ${p.nat ? "الجنسية: " + p.nat + ". " : ""}${p.stats || ""}`, p.photo, "profile") : out(...T.team);
    }
    if (r.view === "story-detail") {
      const a = (d.articles || root.nzArticleList || []).find(x => x.id === r.selectedStoryId);
      return a ? out(a.title, (a.body || []).filter(x => typeof x === "string" && x.length > 60)[0] || a.title, a.cover, "article") : out(...T.articles);
    }
    if (r.view === "fan-detail") {
      const f = (d.fanPages || []).find(x => x.id === r.selectedFanId);
      return f ? out(f.title, [].concat(f.body || []).join(" ") || f.title, f.img || (f.images || [])[0], "article") : out(...T.fan);
    }
    if (r.selectedTeamId && TEAMS[r.selectedTeamId]) return out(`الزلفي ${TEAMS[r.selectedTeamId]}: النتائج والمباريات والترتيب`, `نتائج نادي الزلفي ${TEAMS[r.selectedTeamId]} هذا الموسم ومبارياته القادمة وترتيبه في مجموعته.`);
    const ref = r.selectedRefId && (d.refNames || root.nzRefNames || {})[r.selectedRefId];
    if (ref) return out(`الحكم ${ref} ومباريات الزلفي`, `مباريات نادي الزلفي التي شارك في إدارتها الحكم ${ref} هذا الموسم ونتائج الفريق معه.`);
    if (r.view === "matches") return out(...T[r.matchesTab]);
    if (T[r.view]) return out(...T[r.view]);
    return { ...out("", c.seoDescription), title: c.seoTitle || BRAND };
  }

  const api = { TEAMS, SITE, BRAND, slug, clean, playerName, findMatch, pathOf, routeOf, meta };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.NZ_SEO = api;
})(typeof window !== "undefined" ? window : globalThis);
