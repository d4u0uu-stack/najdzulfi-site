// «مقارنة الدور الأول»: الجولات 1 إلى 17 في ثلاثة مواسم. يُحمَّل في الصفحة الخاصة فقط
// نتائج كل الأندية في الموسمين الماضيين من assets/ext/halves.json (ثابتة، وتطابق الجدول النهائي)، وهذا الموسم من goals.json ويتحدث لحاله
// تفاصيل المباريات (المسجلون، الدقائق، الاستحواذ) متوفرة من موسم 2025/26، وموسم 2024/25 نتائجه فقط
(function () {
  const Z = "الزلفي", LAST = 17, SE = ["2026/27", "2025/26", "2024/25"], WHEN = ["هذا الموسم", "الموسم الماضي", "الموسم قبل الماضي"], TAG = "#دوري_الأولى | #طواحين_نجد";
  let U = null, ALL = null, asked = false, failed = false, memo = {}, last = null;
  const load = () => {
    asked = true; failed = false; const v = APP_DATA._updatedAt || "", get = f => fetch(`/assets/ext/${f}.json?v=${v}`).then(r => r.ok ? r.json() : Promise.reject());
    Promise.all([get("halves"), get("goals")]).then(([old, now]) => { ALL = { ...old, [SE[0]]: Object.values(now.games).map(g => [g[1], g[2], g[3], g[4], g[5]]) }; memo = {}; last = null; }).catch(() => { failed = true; }).finally(() => render());
  };
  const once = (k, f) => memo[k] || (memo[k] = f()), sum = (l, f) => l.reduce((s, x) => s + f(x), 0), pts = (f, a) => f > a ? 3 : f === a ? 1 : 0;
  const bul = l => l.filter(Boolean).map(q => `▪️ ${q}`).join("\n"), put = (h, ...b) => [h, ...b.filter(Boolean), TAG].join("\n\n"), sg = n => n > 0 ? "+" + n : String(n);

  // ---------- النتائج والجداول
  const of = (s, c, a, b) => ALL[s].filter(r => (r[1] === c || r[2] === c) && r[0] >= (a || 1) && r[0] <= (b || LAST)).map(([rd, h, w, x, y]) => ({ rd, home: h === c, opp: h === c ? w : h, gf: h === c ? x : y, ag: h === c ? y : x })).sort((p, q) => p.rd - q.rd);
  const rec = l => ({ n: l.length, w: l.filter(x => x.gf > x.ag).length, d: l.filter(x => x.gf === x.ag).length, l: l.filter(x => x.gf < x.ag).length, gf: sum(l, x => x.gf), ga: sum(l, x => x.ag), pts: sum(l, x => pts(x.gf, x.ag)), cs: l.filter(x => !x.ag).length, no: l.filter(x => !x.gf).length });
  const table = (s, to) => once(`t${s}${to || LAST}`, () => { const C = [...new Set(ALL[s].flatMap(r => [r[1], r[2]]))]; return C.map(c => ({ c, ...rec(of(s, c, 1, to)) })).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf).map((r, i) => ({ ...r, pos: i + 1 })); });
  const row = (s, c, to) => table(s, to).find(r => r.c === c), R = i => row(SE[i], Z), final = (s, c) => ((APP_DATA.standingsBySeason || {})[s] || []).find(r => r.club === c) || {};
  const crest = c => { for (const s of SE) { const r = final(s, c); if (r.logo) return U.img(r.logo); } return U.crestOf(c); };
  // ترتيب اللعب بالتاريخ (الجولة 6 الموسم الماضي تأجلت)
  const played = s => { const t = {}; U.appearances().matches.forEach(x => { if (x.season === s && !x.cup && x.round) t[x.round] = x.t; }); return of(s, Z).sort((a, b) => (t[a.rd] || 0) - (t[b.rd] || 0)); };
  const run = (l, ok) => { let b = 0, n = 0; l.forEach(x => { n = ok(x) ? n + 1 : 0; b = Math.max(b, n); }); return b; };
  // مباريات الزلفي بتفاصيلها، لهذا الموسم والماضي
  const mine = s => U.appearances().matches.filter(x => x.season === s && !x.cup && x.round && Number(x.round) <= LAST);
  const goals = (s, side) => mine(s).flatMap(x => U.evs(x).filter(e => e.type === "goal" && (e.side === x.side) === (side > 0)).map(e => ({ ...e, m: parseInt(e.min, 10), x })));
  const scorers = s => { const o = {}; U.zGoals(mine(s)).filter(e => e.note !== "own").forEach(e => { (o[e.name] = o[e.name] || { g: 0, a: 0 }).g++; if (e.assist) (o[e.assist] = o[e.assist] || { g: 0, a: 0 }).a++; }); return Object.entries(o).map(([n, q]) => ({ n, ...q })); };
  const avg = (s, name, i) => { const v = mine(s).map(x => { const r = (x.m.matchStats || []).find(q => q.name === name); if (!r) return null; const t = String(r[i ? (x.home ? "away" : "home") : x.side]), p = /\((\d+)%\)/.exec(t); return parseFloat(p ? p[1] : t); }).filter(q => q != null && !isNaN(q)); return v.length ? sum(v, q => q) / v.length : null; };
  const wdl = r => [r.w && U.count(r.w, "فوز واحد", "فوزان", "انتصارات", "انتصارًا"), r.d && U.count(r.d, "تعادل واحد", "تعادلان", "تعادلات", "تعادلًا"), r.l && U.count(r.l, "خسارة واحدة", "خسارتان", "خسائر", "خسارة")].filter(Boolean).join(" و");
  const P = n => U.count(n, "نقطة واحدة", "نقطتان", "نقاط", "نقطة"), P2 = n => U.N.point(n), G2 = n => U.N.goal(n), M = n => U.count(n, "مباراة واحدة", "مباراتان", "مباريات", "مباراة");
  const M2 = n => U.N.match(n), f2 = n => (Math.round(n * 100) / 100).toFixed(2), f1 = n => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "");
  const three = f => SE.map((s, i) => `${s}: ${f(i, s)}`);
  // سطر جدول: الأفضل بين المواسم يتلون بالأخضر. dir صفر يعني بلا أفضلية
  const line = (label, vals, dir, fmt) => { const n = vals.map(Number), top = dir ? Math[dir > 0 ? "max" : "min"](...n) : null, all = n.every(q => q === n[0]); return { label, cells: vals.map((v, i) => ({ t: fmt ? fmt(v) : String(v), best: Boolean(dir) && !all && n[i] === top })) }; };
  const grid = (title, sub, rows, o) => ({ k: "table", title, sub, heads: SE, rows, ...o });
  const SUB = "الدور الأول من دوري الأولى، الجولات 1 إلى 17";
  const both = (a, b) => ALL[a] && [...new Set(ALL[a].map(r => r[1]))].filter(c => ALL[b].some(r => r[1] === c));
  const always = () => both(SE[0], SE[1]).filter(c => both(SE[1], SE[2]).includes(c));
  const PARTS = [["الجولات 1 إلى 6", 1, 6], ["الجولات 7 إلى 12", 7, 12], ["الجولات 13 إلى 17", 13, 17]], BINS = [["1 إلى 15", 1, 15], ["16 إلى 30", 16, 30], ["31 إلى 45", 31, 45], ["46 إلى 60", 46, 60], ["61 إلى 75", 61, 75], ["76 إلى 90", 76, 90]];
  const TWO = SE.slice(0, 2), score = x => `${x.gf}-${x.ag}`;
  // لاعبون لعبوا الدور الأول في الموسمين
  const pair = () => once("pair" + U.appearances().matches.length, () => U.squad().map(p => { const l = TWO.map(s => (U.appearances().byId[p.id] || []).filter(r => r.played && mine(s).includes(r.x))); return { p, l }; }).filter(q => q.l.every(r => r.length)).sort((a, b) => b.l[0].length + b.l[1].length - a.l[0].length - a.l[1].length));
  const LOWER = ["conceded", "fouls", "missed"];

  const GROUPS = ["المواسم الثلاثة", "الخصوم وأندية الدوري", "التفاصيل: هذا الموسم والماضي", "مقالات وتفاعل"];
  // [المفتاح، القسم، الاسم، الشرح، البناء]
  const TOPICS = [
    ["board", 0, "لوحة الدور الأول", "كل أرقام الزلفي بعد 17 جولة في المواسم الثلاثة جنب بعض. الأخضر هو الأفضل في كل سطر.", () => {
      const r = [0, 1, 2].map(R);
      return { text: put(`📊 | ${Z} بعد نهاية الدور الأول في آخر 3 مواسم`, r.map((q, i) => `${SE[i]}: المركز ${U.ord(q.pos)} بـ${P2(q.pts)}\n${wdl(q)}، له ${q.gf} وعليه ${q.ga}`).join("\n\n")),
        art: grid("الدور الأول في ثلاثة مواسم", SUB, [line("المركز", r.map(q => q.pos), -1), line("النقاط", r.map(q => q.pts), 1), line("الفوز", r.map(q => q.w), 1), line("التعادل", r.map(q => q.d), 0), line("الخسارة", r.map(q => q.l), -1), line("الأهداف له", r.map(q => q.gf), 1), line("الأهداف عليه", r.map(q => q.ga), -1), line("الفارق", r.map(q => q.gf - q.ga), 1, sg), line("شباك نظيفة", r.map(q => q.cs), 1)]) };
    }],
    ["race", 0, "سباق النقاط", "مجموع نقاط الزلفي جولة بعد جولة، خط لكل موسم.", () => {
      const v = SE.map(s => Array.from({ length: LAST }, (_, i) => row(s, Z, i + 1).pts)), r = v.map(q => q[LAST - 1]), hit = v[0].findIndex(q => q >= Math.max(r[1], r[2])) + 1;
      return { text: put(`📈 | سباق النقاط في الدور الأول`, bul(three(i => P(r[i]))), hit > 0 && hit < LAST ? `${Z} هذا الموسم وصل إلى حصيلة أفضل دور أول في الموسمين الماضيين (${P(Math.max(r[1], r[2]))}) بعد الجولة ${hit}` : ""), art: { k: "lines", title: "سباق النقاط جولة بجولة", sub: `نقاط ${Z} في الدور الأول`, v, unit: "نقطة", ticks: [0, 10, 20, 30].filter((q, i) => i < 3 || Math.max(...r) > 22), min: 0, max: Math.max(...r) } };
    }],
    ["place", 0, "المركز جولة بجولة", "وين كان ترتيب الزلفي بعد كل جولة. نحسب المؤجلة في جولتها، والتساوي بفارق الأهداف.", () => {
      const v = SE.map(s => Array.from({ length: LAST }, (_, i) => row(s, Z, i + 1).pos)), late = v.map(q => q.slice(4)), hi = late.map(q => Math.min(...q)), top = v.map(q => q.slice(4).filter(p => p <= 6).length);
      return { text: put(`📊 | أين كان ${Z} في جدول الترتيب خلال الدور الأول؟`, `بعد الجولة 17:\n${bul(three(i => `المركز ${U.ord(v[i][LAST - 1])}`))}`, `أفضل مركز من الجولة 5 فما بعد:\n${bul(three(i => U.ord(hi[i])))}`, `جولات أنهاها ضمن أول 6 من الجولة 5:\n${bul(three(i => `${top[i]} من 13`))}`), art: { k: "lines", title: "مركز الزلفي بعد كل جولة", sub: "الدور الأول، والأعلى أفضل", v, unit: "", flip: true, ticks: [1, 6, 12, 18], min: 1, max: 18, pos: true } };
    }],
    ["parts", 0, "بداية ووسط ونهاية", "نقسم الدور ثلاثة أجزاء ونشوف وين جمع الزلفي نقاطه.", () => {
      const v = PARTS.map(([t, a, b]) => [t, SE.map(s => rec(of(s, Z, a, b))), b - a + 1]);
      return { text: put(`📊 | كيف جمع ${Z} نقاطه في الدور الأول؟`, v.map(([t, r, n]) => `${t} (من ${n * 3}):\n${bul(three(i => P(r[i].pts)))}`).join("\n\n")), art: grid("متى جمع الزلفي نقاطه؟", "نقاط كل جزء من الدور الأول", v.map(([t, r]) => line(t, r.map(q => q.pts), 1)).concat(line("المجموع", SE.map((s, i) => R(i).pts), 1))) };
    }],
    ["venue", 0, "داخل وخارج الأرض", "نقاط الدور الأول على ملعبنا وبرا ملعبنا.", () => {
      const v = [true, false].map(h => SE.map(s => rec(of(s, Z).filter(x => x.home === h)))), t = ["على أرضه", "خارج أرضه"];
      return { text: put(`🏟️ | ${Z} داخل أرضه وخارجها في الدور الأول`, v.map((r, k) => `${t[k]}:\n${bul(three(i => `${P(r[i].pts)} من ${M2(r[i].n)}`))}`).join("\n\n")), art: grid("داخل الأرض وخارجها", SUB, v.flatMap((r, k) => [line(`${t[k]}: مباريات`, r.map(q => q.n), 0), line(`${t[k]}: نقاط`, r.map(q => q.pts), 1), line(`${t[k]}: فوز`, r.map(q => q.w), 1), line(`${t[k]}: له`, r.map(q => q.gf), 1), line(`${t[k]}: عليه`, r.map(q => q.ga), -1)])) };
    }],
    ["goals", 0, "الهجوم والدفاع", "الأهداف والشباك النظيفة في الدور الأول.", () => {
      const r = [0, 1, 2].map(R), L = SE.map(s => of(s, Z)), two = L.map(l => l.filter(x => x.gf - x.ag > 1).length);
      return { text: put(`⚽️ | هجوم ودفاع ${Z} في الدور الأول`, `سجل:\n${bul(three(i => `${G2(r[i].gf)} (${f2(r[i].gf / r[i].n)} في المباراة)`))}`, `استقبل:\n${bul(three(i => `${G2(r[i].ga)} (${f2(r[i].ga / r[i].n)} في المباراة)`))}`, `خرج بشباك نظيفة:\n${bul(three(i => M(r[i].cs)))}`),
        art: grid("الهجوم والدفاع في الدور الأول", SUB, [line("سجل", r.map(q => q.gf), 1), line("معدل التسجيل", r.map(q => q.gf / q.n), 1, f2), line("استقبل", r.map(q => q.ga), -1), line("معدل الاستقبال", r.map(q => q.ga / q.n), -1, f2), line("شباك نظيفة", r.map(q => q.cs), 1), line("مباريات بلا تسجيل", r.map(q => q.no), -1), line("فوز بفارق هدفين فأكثر", two, 1)]) };
    }],
    ["streak", 0, "السلاسل", "أطول سلسلة داخل الدور الأول بترتيب لعب المباريات.", () => {
      const L = SE.map(played), T = [["بلا خسارة", x => x.gf >= x.ag, 1], ["انتصارات متتالية", x => x.gf > x.ag, 1], ["يسجل فيها", x => x.gf > 0, 1], ["شباك نظيفة متتالية", x => !x.ag, 1], ["بلا فوز", x => x.gf <= x.ag, -1]].map(([t, ok, d]) => [t, L.map(l => run(l, ok)), d]);
      return { text: put(`🔁 | أطول سلاسل ${Z} في الدور الأول`, T.filter((_, i) => [0, 1, 4].includes(i)).map(([t, v]) => `${t}:\n${bul(three(i => M(v[i])))}`).join("\n\n")), art: grid("أطول السلاسل في الدور الأول", "عدد المباريات المتتالية", T.map(([t, v, d]) => line(t, v, d))) };
    }],
    ["edge", 0, "أكبر فوز وأثقل خسارة", "أبرز نتيجتين في كل دور أول.", () => {
      const v = SE.map(s => { const l = of(s, Z), by = f => l.slice().sort(f)[0]; return [by((a, b) => (b.gf - b.ag) - (a.gf - a.ag) || b.gf - a.gf), by((a, b) => (a.gf - a.ag) - (b.gf - b.ag) || b.ag - a.ag)]; }), c = x => ({ t: `${x.ag}-${x.gf}`, duo: x.opp, res: x.gf > x.ag ? "w" : x.gf < x.ag ? "l" : "d" }), say = x => `${score(x)} أمام ${x.opp} (الجولة ${x.rd})`;
      return { text: put(`🔥 | أكبر فوز وأثقل خسارة في الدور الأول`, `أكبر فوز:\n${bul(three(i => say(v[i][0])))}`, `أثقل خسارة:\n${bul(three(i => say(v[i][1])))}`), art: grid("أكبر فوز وأثقل خسارة", "أهداف كل فريق تحت شعاره", [{ label: "أكبر فوز", cells: v.map(q => c(q[0])) }, { label: "أثقل خسارة", cells: v.map(q => c(q[1])) }]) };
    }],
    ["after", 0, "ماذا بعد الدور الأول؟", "كيف كمل الزلفي في الدور الثاني، ووين ممكن يوصل هذا الموسم لو كرر نفس الحصيلة. حساب للمقارنة وليس توقعًا.", () => {
      const r = [0, 1, 2].map(R), z = [0, 1, 2].map(i => rec(of(SE[i], Z, 18, 34))), go = z[0].n, fin = [1, 2].map(i => final(SE[i], Z)), old = i => [`${SE[i]}: من المركز ${U.ord(r[i].pos)} بـ${P2(r[i].pts)}، جمع ${P2(z[i].pts)} في الدور الثاني وأنهى الموسم في المركز ${U.ord(fin[i - 1].pos)}`];
      return { text: put(`🔮 | ماذا فعل ${Z} بعد الدور الأول؟`, bul([...old(1), ...old(2)]), `هذا الموسم أنهى الدور الأول بـ${P2(r[0].pts)}، ولو كرر حصيلة الدور الثاني من الموسمين الماضيين يصل إلى ${P2(r[0].pts + z[1].pts)} أو ${P2(r[0].pts + z[2].pts)}`),
        art: grid("ماذا بعد الدور الأول؟", `مشوار ${Z} في دوري الأولى`, [line("نقاط الدور الأول", r.map(q => q.pts), 0), line("المركز بعده", r.map(q => q.pos), 0), { label: "نقاط الدور الثاني", cells: z.map((q, i) => i || go ? { t: String(q.pts), s: !i && go < 17 ? `من ${M2(go)}` : "" } : { t: "لم يبدأ", small: true }) }, { label: "مجموع الموسم", cells: [{ t: String(r[0].pts + z[0].pts), s: go < 17 ? "حتى الآن" : "" }, ...fin.map(q => ({ t: String(q.pts) }))] }, { label: "المركز النهائي", cells: [{ t: go < 17 ? "؟" : String(final(SE[0], Z).pos) }, ...fin.map(q => ({ t: String(q.pos) }))] }]) };
    }],

    ["same", 1, "نفس الخصم، 3 مواسم", "الأندية اللي قابلها الزلفي في الدور الأول في كل موسم. نتيجة الزلفي أولًا.", () => {
      const C = always().filter(c => c !== Z), v = C.map(c => ({ c, x: SE.map(s => of(s, Z).find(q => q.opp === c)) })), p = SE.map((_, i) => sum(v, q => pts(q.x[i].gf, q.x[i].ag)));
      v.sort((a, b) => sum(b.x, q => pts(q.gf, q.ag)) - sum(a.x, q => pts(q.gf, q.ag)));
      return { text: put(`🤝 | نفس الخصوم في 3 مواسم`, `${C.length} أندية قابلها ${Z} في الدور الأول كل موسم، وجمع منها:\n${bul(three(i => `${P(p[i])} من ${C.length * 3}`))}`, `نتائج هذا الموسم (الزلفي أولًا):\n${v.map(q => `${q.c} ${score(q.x[0])}`).join("، ")}`),
        art: { k: "table", title: "نفس الخصوم في ثلاثة مواسم", sub: "نتائج الدور الأول، ونتيجة الزلفي أولًا", heads: SE, rows: v.map(q => ({ label: q.c, club: q.c, cells: q.x.map(x => ({ t: score(x), s: x.home ? "أرضه" : "خارج", res: x.gf > x.ag ? "w" : x.gf < x.ag ? "l" : "d" })) })).concat(line("النقاط", p, 0)), key: true } };
    }],
    ["swap", 1, "نفس الخصم، هذا الموسم والماضي", "كل نادي قابلناه في الدور الأول هذا الموسم والماضي، وكم زادت أو نقصت نقاطنا منه.", () => {
      const v = both(SE[0], SE[1]).filter(c => c !== Z).map(c => { const x = TWO.map(s => of(s, Z).find(q => q.opp === c)); return { c, x, p: x.map(q => pts(q.gf, q.ag)) }; }).map(q => ({ ...q, d: q.p[0] - q.p[1] })).sort((a, b) => b.d - a.d || b.p[0] - a.p[0]), t = [0, 1].map(i => sum(v, q => q.p[i])), up = v.filter(q => q.d > 0), dn = v.filter(q => q.d < 0);
      return { text: put(`🔄 | ${Z} ونفس الخصوم بين موسمين`, `${v.length} ناديًا قابلهم في الدور الأول هذا الموسم والماضي:\n${bul([0, 1].map(i => `${SE[i]}: ${P(t[i])}`))}`, up.length && `تحسنت نقاطه أمام: ${up.map(q => `${q.c} (${sg(q.d)})`).join("، ")}`, dn.length && `ونقصت أمام: ${dn.map(q => `${q.c} (${q.d})`).join("، ")}`),
        art: { k: "table", title: "نفس الخصم بين موسمين", sub: "نتيجة الزلفي في الدور الأول مكتوبة أولًا", heads: [...TWO, "فرق النقاط"], rows: v.map(q => ({ label: q.c, club: q.c, cells: [...q.x.map(x => ({ t: score(x), res: x.gf > x.ag ? "w" : x.gf < x.ag ? "l" : "d" })), { t: q.d ? sg(q.d) : "0" }] })), key: true } };
    }],
    ["move", 1, "من تقدم ومن تراجع؟", "فرق نقاط الدور الأول لكل نادي بين هذا الموسم والماضي.", () => {
      const v = both(SE[0], SE[1]).map(c => { const a = row(SE[0], c), b = row(SE[1], c); return { c, a, b, d: a.pts - b.pts }; }).sort((a, b) => b.d - a.d), at = 1 + v.filter(q => q.d > v.find(x => x.c === Z).d).length, z = v.find(q => q.c === Z), less = v.filter(q => q.a.n < LAST).map(q => q.c);
      return { text: put(`📈 | من تقدم ومن تراجع في #دوري_الأولى؟\nفرق نقاط الدور الأول عن الموسم الماضي`, `الأكثر تقدمًا:\n${bul(v.slice(0, 4).map(q => `${q.c}: ${sg(q.d)}`))}`, `الأكثر تراجعًا:\n${bul(v.slice(-3).reverse().map(q => `${q.c}: ${sg(q.d)}`))}`, at <= 4 ? "" : `${Z}: ${sg(z.d)}`), art: { k: "table", title: "من تقدم ومن تراجع؟", sub: `نقاط الدور الأول${less.length ? `، وباقي مباراة على: ${less.join(" و")}` : ""}`, heads: [...TWO, "الفرق"], rows: v.map(q => ({ label: q.c, club: q.c, cells: [{ t: String(q.a.pts) }, { t: String(q.b.pts) }, { t: sg(q.d), res: q.d > 0 ? "w" : q.d < 0 ? "l" : "d" }] })) } };
    }],
    ["ever", 1, "الأكثر نقاطًا في 3 أدوار", "مجموع نقاط الدور الأول للأندية اللي لعبت دوري الأولى في المواسم الثلاثة كلها.", () => {
      const v = always().map(c => [c, sum(SE, s => row(s, c).pts)]).sort((a, b) => b[1] - a[1]), at = 1 + v.filter(q => q[1] > v.find(x => x[0] === Z)[1]).length;
      return { text: put(`📊 | مجموع نقاط الدور الأول في آخر 3 مواسم`, `${v.length} أندية لعبت في #دوري_الأولى المواسم الثلاثة كلها:\n${v.map(q => `${1 + v.filter(x => x[1] > q[1]).length}- ${q[0]} (${q[1]})`).join("\n")}`, at === 1 ? `${Z} في الصدارة` : ""), art: { k: "bars", title: "الأكثر نقاطًا في ثلاثة أدوار أولى", sub: "أندية لعبت دوري الأولى في المواسم الثلاثة كلها", rows: v.map(q => [q[0], q[1], String(q[1])]) } };
    }],
    ["lead", 1, "متصدر الدور الأول", "من تصدر كل دور أول، وكم كان بينه وبين الزلفي، ووين أنهى الموسم.", () => {
      const v = SE.map((s, i) => { const t = table(s)[0]; return { ...t, gap: t.pts - R(i).pts, end: i ? final(s, t.c).pos : null }; }), kept = v.slice(1).filter(q => q.end === 1).length;
      return { text: put(`👑 | متصدر الدور الأول في آخر 3 مواسم`, bul(three(i => `${v[i].c} (${P(v[i].pts)})، والفارق عن ${Z} ${v[i].gap}`)), kept === 2 ? "المتصدر بعد الدور الأول أنهى الموسم أولًا في الموسمين الماضيين" : ""), art: grid("متصدر الدور الأول", "من تصدر، وكم بينه وبين الزلفي", [{ label: "المتصدر", cells: v.map(q => ({ t: q.c, club: q.c })) }, line("نقاط المتصدر", v.map(q => q.pts), 0), line("نقاط الزلفي", SE.map((_, i) => R(i).pts), 0), line("الفارق", v.map(q => q.gap), 0), { label: "مركز المتصدر النهائي", cells: v.map(q => ({ t: q.end ? String(q.end) : "؟" })) }]) };
    }],
    ["near", 1, "وين انتهى من جمع مثلنا؟", "أندية أنهت الدور الأول في الموسمين الماضيين بنقاط قريبة من نقاط الزلفي الآن (فرق نقطتين أو أقل).", () => {
      const me = R(0).pts, v = [1, 2].flatMap(i => table(SE[i]).filter(q => q.c !== Z && Math.abs(q.pts - me) <= 2).map(q => ({ ...q, s: SE[i], end: final(SE[i], q.c) }))).sort((a, b) => b.pts - a.pts || a.end.pos - b.end.pos), six = v.filter(q => q.end.pos <= 6).length;
      return { text: put(`🔎 | أين أنهى الموسم من جمع قرابة ${P2(me)} في الدور الأول؟`, v.length ? bul(v.map(q => `${q.c} ${q.s}: ${q.pts} ثم المركز ${U.ord(q.end.pos)}`)) : "ما فيه أندية جمعت نقاطًا قريبة.", v.length && `${six} من ${v.length} أنهوا الموسم ضمن أول 6`), art: v.length ? { k: "table", title: "أين أنهى الموسم من جمع مثلنا؟", sub: `${Z} الآن ${P(me)}، والقائمة لأندية قريبة منه في الموسمين الماضيين`, heads: ["الموسم", "بعد الدور الأول", "المركز النهائي"], rows: v.map(q => ({ label: q.c, club: q.c, cells: [{ t: q.s }, { t: String(q.pts) }, { t: String(q.end.pos), best: q.end.pos <= 6 }] })), foot: "الأخضر: ضمن أول 6" } : null };
    }],

    ["score", 2, "هدافو الدور الأول", "هدافو الزلفي في الدور الأول هذا الموسم والماضي. مسجلو 2024/25 غير متوفرين في مصادرنا.", () => {
      const v = TWO.map(s => scorers(s).filter(q => q.g).sort((a, b) => b.g - a.g || b.a - a.a)), n = v.map(q => q.length), k = Math.min(7, Math.max(...n));
      return { text: put(`⚽️ | هدافو ${Z} في الدور الأول`, [0, 1].map(i => `${SE[i]}:\n${bul(v[i].slice(0, 5).map(q => `${q.n} (${q.g})`))}`).join("\n\n"), `عدد المسجلين: ${n[0]} هذا الموسم، و${n[1]} في الموسم الماضي`), art: { k: "table", title: "هدافو الزلفي في الدور الأول", sub: "بدون الأهداف العكسية", heads: TWO, slim: true, rows: Array.from({ length: k }, (_, j) => ({ label: String(j + 1), cells: [0, 1].map(i => v[i][j] ? { t: `${v[i][j].n} (${v[i][j].g})` } : { t: "" }) })) } };
    }],
    ["help", 2, "المساهمات بالأهداف", "أهداف وتمريرات حاسمة في الدور الأول هذا الموسم والماضي.", () => {
      const v = TWO.map(s => scorers(s).map(q => ({ ...q, t: q.g + q.a })).sort((a, b) => b.t - a.t || b.g - a.g));
      return { text: put(`🎯 | الأكثر مساهمة بالأهداف مع ${Z} في الدور الأول`, [0, 1].map(i => `${SE[i]}:\n${bul(v[i].slice(0, 5).map(q => `${q.n}: ${q.t} (سجل ${q.g} وصنع ${q.a})`))}`).join("\n\n")), art: { k: "table", title: "الأكثر مساهمة بالأهداف", sub: "أهداف وتمريرات حاسمة في الدور الأول", heads: TWO, slim: true, rows: Array.from({ length: 7 }, (_, j) => ({ label: String(j + 1), cells: [0, 1].map(i => v[i][j] ? { t: `${v[i][j].n} (${v[i][j].t})` } : { t: "" }) })) } };
    }],
    ["man", 2, "لاعب بين دورين", "أرقام نفس اللاعب في الدور الأول هذا الموسم والماضي. تطلع أسماء من لعب الدورين فقط.", () => {
      const L = pair(), q = L.find(x => x.p.id === U.S().hfMan) || L[0]; if (!q) return { text: "ما فيه لاعب شارك في الدورين.", art: null };
      const name = U.nameOf(q.p), a = q.l.map(U.sum), keys = ["n", "minutes", "rating", ...U.ROLE_KEYS[U.role(q.p)]].filter((k, i, l) => l.indexOf(k) === i).slice(0, 10), rows = keys.map(k => { const m = U.METRICS.find(x => x[0] === k), v = a.map(m[2]), n = v.map(parseFloat); return { k, label: m[1], v, n, pair: v.some(t => /\//.test(t)) }; }).filter(r => r.v.every(t => t !== "") && r.n.some(x => x));
      return { text: put(`👤 | ${name} بين دورين`, `الدور الأول ${SE[0]} مقابل ${SE[1]}:\n${bul(rows.map(r => `${r.label}: ${r.v[0]} مقابل ${r.v[1]}`))}`), art: { k: "table", title: `${name} بين دورين`, sub: "أرقامه في الدور الأول من دوري الأولى", heads: TWO, face: q.p.photo, rows: rows.map(r => r.pair || ["n", "minutes"].includes(r.k) ? { label: r.label, cells: r.v.map(t => ({ t })) } : { label: r.label, cells: r.v.map((t, i) => ({ t, best: r.n[0] !== r.n[1] && r.n[i] === Math[LOWER.includes(r.k) ? "min" : "max"](...r.n) })) }) } };
    }],
    ["perf", 2, "أرقام الأداء", "متوسط المباراة الواحدة في الدور الأول هذا الموسم والماضي.", () => {
      const T = [["الاستحواذ", "الاستحواذ", 0, 1, "%"], ["التسديدات", "إجمالي التسديدات", 0, 1], ["على المرمى", "التسديدات على المرمى", 0, 1], ["الفرص المحققة", "فرص محققة", 0, 1], ["لمسات في منطقة الخصم", "لمسات داخل منطقة الخصم", 0, 1], ["دقة التمرير", "التمريرات الصحيحة", 0, 1, "%"], ["الركنيات", "الركنيات", 0, 1], ["تسديدات الخصم", "إجمالي التسديدات", 1, -1], ["فرص الخصم المحققة", "فرص محققة", 1, -1]].map(([t, n, i, d, u]) => ({ t, d, u: u || "", v: TWO.map(s => avg(s, n, i)) })).filter(q => q.v.every(x => x != null)), up = T.filter(q => q.d * (q.v[0] - q.v[1]) >= .2).length;
      return { text: put(`📊 | أداء ${Z} في الدور الأول: ${SE[0]} مقابل ${SE[1]}\nمتوسط المباراة الواحدة`, bul(T.map(q => `${q.t}: ${f1(q.v[0])}${q.u} مقابل ${f1(q.v[1])}${q.u}`)), `تحسن في ${up} من ${T.length} أرقام`), art: { k: "table", title: "أداء الزلفي بين دورين", sub: "متوسط المباراة الواحدة في الدور الأول", heads: TWO, rows: T.map(q => { const l = line(q.t, q.v.map(x => Math.round(x * 10) / 10), q.d, x => f1(x) + q.u); if (Math.abs(q.v[0] - q.v[1]) < .2) l.cells.forEach(x => { x.best = false; }); return l; }) } };
    }],
    ["time", 2, "توقيت الأهداف", "في أي ربع ساعة سجل الزلفي واستقبل. أهداف الوقت بدل الضائع تنحسب مع آخر ربع ساعة من شوطها.", () => {
      const v = [1, -1].map(k => TWO.map(s => { const g = goals(s, k); return BINS.map(([, a, b]) => g.filter(e => e.m >= a && e.m <= b).length); })), best = i => { const m = Math.max(...v[0][i]); return BINS.filter((_, j) => v[0][i][j] === m).map(q => q[0]).join(" و"); };
      return { text: put(`⏱️ | متى يسجل ${Z} في الدور الأول؟`, [0, 1].map(i => `${SE[i]}: الأكثر بين الدقيقة ${best(i)}`).join("\n"), `أهداف آخر ربع ساعة:\n${bul([0, 1].map(i => `${SE[i]}: سجل ${v[0][i][5]} واستقبل ${v[1][i][5]}`))}`), art: { k: "table", title: "متى يسجل الزلفي ومتى يستقبل؟", sub: "أهداف الدور الأول حسب الدقيقة", heads: ["سجل 26/27", "سجل 25/26", "استقبل 26/27", "استقبل 25/26"], rows: BINS.map(([t], j) => ({ label: `الدقيقة ${t}`, cells: [v[0][0], v[0][1], v[1][0], v[1][1]].map((q, i) => ({ t: String(q[j]), best: i < 2 && q[j] === Math.max(...q) })) })), foot: "الأخضر: أكثر فترة سجل فيها" } };
    }],
    ["turn", 2, "التقدم والتأخر", "وش صار لما سجل الزلفي أول، ولما تأخر.", () => {
      const v = TWO.map(s => mine(s).map(x => { let k = 0; const t = U.evs(x).filter(e => e.type === "goal").map(e => k += e.side === x.side ? 1 : -1); return { p: pts(x.gf, x.ga), t }; })), r = [["سجل أولًا", l => l.filter(q => q.t[0] > 0).length, 1], ["استقبل أولًا", l => l.filter(q => q.t[0] < 0).length, -1], ["نقاط كسبها بعد التأخر", l => sum(l.filter(q => q.t.some(k => k < 0)), q => q.p), 1], ["نقاط أهدرها بعد التقدم", l => sum(l.filter(q => q.t.some(k => k > 0)), q => 3 - q.p), -1]].map(([t, f, d]) => [t, v.map(f), d]);
      return { text: put(`🔁 | ${Z} بين التقدم والتأخر في الدور الأول`, [0, 1].map(i => `${SE[i]}:\n${bul([`سجل أولًا في ${M2(r[0][1][i])}`, `كسب ${P2(r[2][1][i])} بعد التأخر`, `أهدر ${P2(r[3][1][i])} بعد التقدم`])}`).join("\n\n")), art: { k: "table", title: "بين التقدم والتأخر", sub: SUB, heads: TWO, rows: r.map(([t, q, d]) => line(t, q, d)) } };
    }],

    ["story", 3, "مقال: ثلاثة أدوار أولى", "مقال جاهز عن المواسم الثلاثة من نفس الأرقام.", () => {
      const r = [0, 1, 2].map(R), z = [1, 2].map(i => rec(of(SE[i], Z, 18, 34)).pts), b = [1, 2].map(i => final(SE[i], Z)), C = always().filter(c => c !== Z), p = SE.map(s => sum(of(s, Z).filter(x => C.includes(x.opp)), x => pts(x.gf, x.ag))), d = r[0].pts - r[1].pts, best = r[0].pts > Math.max(r[1].pts, r[2].pts);
      return { text: [`✍️ | ثلاثة أدوار أولى.. ${best ? `والأفضل هو الأخير` : `ماذا تغير؟`}`, `أنهى ${Z} الدور الأول من موسم ${SE[0]} في المركز ${U.ord(r[0].pos)} بـ${P2(r[0].pts)}. في نفس التوقيت من الموسم الماضي كان في المركز ${U.ord(r[1].pos)} بـ${P2(r[1].pts)}، وقبله بموسم في المركز ${U.ord(r[2].pos)} بـ${P2(r[2].pts)}.`, `${d > 0 ? "الزيادة" : "الفرق"} عن الموسم الماضي ${P(Math.abs(d))}، ومصدرها الجانبان: الأهداف له ${r[1].gf} ثم ${r[0].gf}، والأهداف عليه ${r[1].ga} ثم ${r[0].ga}. وخرج بشباك نظيفة في ${M2(r[0].cs)} مقابل ${r[1].cs} في الموسم الماضي و${r[2].cs} في الذي قبله.`, `وأمام ${C.length} أندية قابلها في المواسم الثلاثة كلها جمع ${P2(p[0])} هذا الموسم، مقابل ${p[1]} و${p[2]} في الموسمين الماضيين.`, `أما الدور الثاني، ففي الموسم الماضي جمع فيه ${P2(z[0])} وأنهى في المركز ${U.ord(b[0].pos)}، وقبله ${P2(z[1])} وأنهى في المركز ${U.ord(b[1].pos)}.`, TAG].join("\n\n"),
        art: grid("ثلاثة أدوار أولى", SUB, [line("المركز", r.map(q => q.pos), -1), line("النقاط", r.map(q => q.pts), 1), line("الفوز", r.map(q => q.w), 1), line("الأهداف له", r.map(q => q.gf), 1), line("الأهداف عليه", r.map(q => q.ga), -1), line("شباك نظيفة", r.map(q => q.cs), 1), line(`نقاط من نفس الخصوم (${C.length})`, p, 1)]) };
    }],
    ["year", 3, "مقال: ماذا تغير في سنة؟", "مقارنة أعمق بين هذا الموسم والماضي: هدافون وأداء وتوقيت.", () => {
      const r = [0, 1].map(R), s = TWO.map(q => scorers(q).filter(x => x.g).sort((a, b) => b.g - a.g || b.a - a.a)), sh = TWO.map(q => avg(q, "إجمالي التسديدات", 0)), op = TWO.map(q => avg(q, "إجمالي التسديدات", 1)), late = TWO.map(q => [1, -1].map(k => goals(q, k).filter(e => e.m >= 76).length)), away = TWO.map(q => rec(of(q, Z).filter(x => !x.home)).pts), top = i => { const m = s[i].filter(q => q.g === s[i][0].g); return `${m.map(q => q.n).join(" و")} (${G2(m[0].g)}${m.length > 1 ? " لكل لاعب" : ""})`; };
      return { text: [`✍️ | ماذا تغير في ${Z} خلال سنة؟`, `من المركز ${U.ord(r[1].pos)} إلى المركز ${U.ord(r[0].pos)} بعد 17 جولة، ومن ${P2(r[1].pts)} إلى ${P2(r[0].pts)}.`, `في الهجوم: سجل ${G2(r[0].gf)} مقابل ${r[1].gf}، وعدد المسجلين ${s[0].length} مقابل ${s[1].length}. الأكثر تسجيلًا هذا الموسم: ${top(0)}، وفي الموسم الماضي: ${top(1)}.`, `في الدفاع: استقبل ${G2(r[0].ga)} مقابل ${r[1].ga}، ومتوسط تسديدات الخصوم ${f1(op[0])} في المباراة مقابل ${f1(op[1])}. أما تسديدات ${Z} فمتوسطها ${f1(sh[0])} مقابل ${f1(sh[1])}.`, `خارج أرضه: ${P(away[0])} مقابل ${away[1]}.`, `وفي آخر ربع ساعة: سجل ${late[0][0]} واستقبل ${late[0][1]} هذا الموسم، مقابل ${late[1][0]} و${late[1][1]} في الموسم الماضي.`, TAG].join("\n\n"),
        art: { k: "table", title: "ماذا تغير في سنة؟", sub: SUB, heads: TWO, rows: [line("المركز", r.map(q => q.pos), -1), line("النقاط", r.map(q => q.pts), 1), line("الأهداف له", r.map(q => q.gf), 1), line("الأهداف عليه", r.map(q => q.ga), -1), line("نقاط خارج الأرض", away, 1), line("عدد المسجلين", s.map(q => q.length), 1), line("تسديدات في المباراة", sh.map(q => Math.round(q * 10) / 10), 1, f1), line("تسديدات الخصم", op.map(q => Math.round(q * 10) / 10), -1, f1)] } };
    }],
    ["vote", 3, "سؤال للجمهور", "تغريدة تفاعل: الجمهور يخمن الموسم من الأرقام فقط.", () => {
      const o = [1, 0, 2].map(i => ({ i, r: R(i), h: rec(of(SE[i], Z).filter(x => x.home)) })), A = ["أ", "ب", "ج"];
      return { text: put(`❓ | خمّن الموسم من الأرقام`, `ثلاثة أدوار أولى لـ${Z}، أي رقم لأي موسم؟`, o.map((q, k) => `(${A[k]}) ${wdl(q.r)}`).join("\n"), `المواسم: ${SE.slice().reverse().join("، ")}`), art: { k: "table", title: "خمّن الموسم من الأرقام", sub: `ثلاثة أدوار أولى للزلفي: ${SE.slice().reverse().join(" و")}`, heads: A, rows: [["الفوز", q => q.r.w], ["التعادل", q => q.r.d], ["الخسارة", q => q.r.l], ["الأهداف له", q => q.r.gf], ["الأهداف عليه", q => q.r.ga], ["نقاط على أرضه", q => q.h.pts]].map(([t, f]) => line(t, o.map(f), 0)), plain: true }, answer: o.map((q, k) => `${A[k]} = ${SE[q.i]}`).join("، ") };
    }]
  ];

  // ---------- الواجهة
  const cur = () => TOPICS.find(t => t[0] === U.S().hf) || TOPICS[0];
  const build = () => { const k = cur()[0] + "|" + U.S().hfMan; if (!last || last.k !== k || last.a !== ALL || last.d !== APP_DATA.results) last = { k, a: ALL, d: APP_DATA.results, v: cur()[4]() }; return last.v; };
  const text = () => { if (!ALL || !U) return ""; const st = U.S(); return st.hfText != null ? st.hfText : build().text.replace(/لـال/g, "لل").replace(/([A-Za-z]+)(?=[^A-Za-z\n]*\d)/g, "$1\u200f"); };
  function set(k, v) { const st = U.S(); st.hfText = null; st[k] = v; render(); }
  function typed(v) { U.S().hfText = v; const l = document.getElementById("hfLen"); if (l) l.textContent = U.tweetLen(v) + " من 280"; clearTimeout(typed.t); typed.t = setTimeout(nzStudio._test.draw, 400); }
  function view(u) {
    U = u; const { chip, lab, sel, opt, esc } = u, st = u.S(); if (!asked) load();
    if (failed) return `<div class="ittihad-card p-8 text-center text-sm space-y-3"><p>ما قدرنا نفتح نتائج المواسم الماضية.</p><button type="button" onclick="nzHalves.reload()" class="btn-nz-solid px-5 min-h-[44px]">حاول مرة ثانية</button></div>`;
    if (!ALL) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">نجهز أرقام المواسم...</div>`;
    const t = cur(), b = build(), txt = text(), n = u.tweetLen(txt);
    const card = (s, i) => { const r = R(i); return `<div class="ittihad-card p-4 sm:p-5 min-w-0 ${i ? "" : "border-[#E85F12]"}"><div class="flex items-center justify-between gap-2 text-xs font-bold"><span class="text-[#A9A9B2]">${WHEN[i]}</span><span class="${i ? "text-[#A9A9B2]" : "text-[#FF8A45]"}" dir="ltr">${s}</span></div>
      <div class="flex items-end justify-between gap-2 mt-3"><div><div class="text-3xl font-black text-white leading-none" dir="ltr">${r.pts}</div><div class="text-xs text-[#A9A9B2] mt-1">نقطة من ${r.n * 3}</div></div><div class="text-left"><div class="text-lg font-black text-white leading-none">${u.ord(r.pos)}</div><div class="text-xs text-[#A9A9B2] mt-1">المركز</div></div></div>
      <div class="flex h-2 rounded-full overflow-hidden mt-4 gap-[2px]" aria-hidden="true"><span class="bg-[#22C55E]" style="flex:${r.w}"></span><span class="bg-[#6B7280]" style="flex:${r.d}"></span><span class="bg-[#EF4444]" style="flex:${r.l}"></span></div>
      <div class="flex justify-between text-xs text-[#D1D5DB] mt-2"><span>${r.w} فوز</span><span>${r.d} تعادل</span><span>${r.l} خسارة</span></div><div class="flex justify-between text-xs text-[#A9A9B2] mt-2 pt-2 border-t border-[#34343D]"><span>له ${r.gf}، عليه ${r.ga}</span><span>${r.cs} شباك نظيفة</span></div></div>`; };
    return `<div class="space-y-5"><div><h2 class="text-xl font-black text-white">مقارنة الدور الأول</h2><p class="text-xs text-[#A9A9B2] mt-1 leading-relaxed">الزلفي بعد 17 جولة في آخر ثلاثة مواسم. اختر موضوع من تحت، ويطلع لك نصه وصورته.</p></div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">${SE.map(card).join("")}</div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">
      ${GROUPS.map((g, i) => `<div>${lab(g)}<div class="flex flex-wrap gap-2">${TOPICS.filter(q => q[1] === i).map(q => chip(q === t, `nzHalves.set('hf','${q[0]}')`, q[2])).join("")}</div></div>`).join("")}
      <p class="text-xs text-[#A9A9B2] leading-relaxed">${t[3]}</p>
      ${t[0] === "man" && pair().length ? `<div>${lab("اللاعب")}${sel("nzHalves.set('hfMan', this.value)", pair().map((q, i) => opt(q.p.id, u.nameOf(q.p), st.hfMan ? q.p.id === st.hfMan : !i)).join(""))}</div>` : ""}
      ${b.answer ? `<p class="text-xs font-bold text-[#FF8A45]">الإجابة لك أنت: ${b.answer}</p>` : ""}
      <div>${lab(/مقال/.test(t[2]) ? "المقال، وتقدر تعدل عليه" : "التغريدة، وتقدر تعدل عليها")}<textarea id="studioText" rows="${Math.min(20, Math.max(10, txt.split("\n").length + 2))}" oninput="nzHalves.typed(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(txt)}</textarea>
        <div class="flex items-center justify-between text-xs text-[#A9A9B2] mt-1"><span id="hfLen">${n} من 280</span>${st.hfText != null ? `<button type="button" onclick="nzHalves.set('hfText', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        ${n > 280 ? `<p class="text-xs text-[#A9A9B2] mt-1">أطول من 280، يناسب الحساب الموثق.</p>` : ""}
        <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ النص</button><button type="button" onclick="nzStudio.post()" class="min-h-[46px] btn-nz-outline text-sm">فتحها في تويتر</button></div></div></div>${u.preview()}</div></div>`;
  }

  // ---------- الرسم، بنفس ألوان صور الإحصائيات
  const GREEN = "#1E8A4E", ORANGE = "#F28C28", RES = { w: GREEN, d: "#8A7B69", l: "#B5472F" }, MARK = ["#D9660A", GREEN, "#7A5BA6"];
  async function draw(cv) {
    const a = build().art, size = U.S().size; if (!a) return;
    const wide = size === "wide", story = size === "story", { c, W, H } = await U.base(cv, size, "", U.SIZES[size][1]), X = W - 64, top = story ? 340 : wide ? 90 : 240, bottom = H - (story ? 240 : 112);
    if (a.k === "bars") return U.drawBars(c, W, H, size, top, bottom, X, a);
    const put = (t, x, y, px, w, room, col, al) => { c.textAlign = al || "center"; U.fit(c, t, Math.round(px), w, room, 11); c.fillStyle = col; c.fillText(t, x, y); };
    put(a.title, X, top - (wide ? 0 : 20), wide ? 42 : 52, 900, W - 270, c.K.ink, "right"); put(a.sub, X, top + (wide ? 38 : 26), 25, 700, W - 270, c.K.soft, "right");
    await (a.k === "lines" ? lines : tableArt)(c, W, H, a, { wide, X, top, bottom, put }); c.direction = "rtl"; c.textAlign = "right"; U.foot(c, W, H, size);
  }
  async function tableArt(c, W, H, a, { wide, X, top, bottom, put }) {
    const n = a.rows.length, k = a.heads.length, logos = await Promise.all(a.rows.map(r => r.club && crest(r.club))), inner = await Promise.all(a.rows.map(r => Promise.all(r.cells.map(q => q.duo ? Promise.all([crest(Z), crest(q.duo)]) : q.club && crest(q.club))))), face = a.face && await U.img(a.face);
    const note = a.foot || (a.rows.some(r => r.cells.some(q => q.best)) ? "الأخضر: الأفضل في كل سطر" : a.key ? "أخضر فوز، رمادي تعادل، أحمر خسارة" : ""), end = bottom - (note ? 46 : 0), y0 = top + (wide ? 70 : 74), hh = wide ? 54 : 66, h = Math.min(a.rows.some(r => r.cells.some(q => q.duo)) ? 330 : n < 5 ? 180 : wide ? 120 : 132, (end - y0 - hh - 10) / n), nameW = a.slim ? 60 : wide ? 420 : k > 3 ? 236 : 320, x0 = X - nameW, cw = (x0 - 64) / k, gap = 8, y1 = y0 + hh + 10;
    a.heads.forEach((t, i) => { const x = x0 - i * cw, on = !i && !a.plain && k < 4; U.rr(c, x - cw + gap / 2, y0, cw - gap, hh, 14); c.fillStyle = on ? ORANGE : "rgba(23,19,15,.88)"; c.fill(); put(t, x - cw / 2, y0 + hh / 2 + 11, 30, 900, cw - 30, on ? "#17130F" : "#fff"); });
    if (face) { const s = hh * 1.0; c.save(); c.beginPath(); c.arc(X - nameW / 2, y0 + hh / 2, s / 2, 0, 7); c.fillStyle = "#D9CBB8"; c.fill(); c.clip(); U.cover(c, face, X - nameW / 2 - s / 2, y0, s, s, .05); c.restore(); }
    a.rows.forEach((r, i) => {
      const y = y1 + i * h, m = y + h / 2, hot = r.club === Z, px = Math.min(33, Math.max(17, h * .42)); U.rr(c, 40, y + 2, W - 80, h - 5, 14); c.fillStyle = hot ? "rgba(242,140,40,.34)" : i % 2 ? "rgba(255,255,255,.34)" : "rgba(255,255,255,.62)"; c.fill();
      let lx = X - 4; if (r.club) { U.inside(c, logos[i], X - h * .36, m, h * .68); lx = X - h * .78; } put(r.label, lx, m + px * .36, px, hot ? 900 : 800, nameW - (X - lx) - 14, c.K.ink, "right");
      r.cells.forEach((q, j) => {
        const mid = x0 - j * cw - cw / 2, col = q.res ? RES[q.res] : q.best ? GREEN : "", num = /^[\d+\-./%:\s]+$/.test(q.t), big = Math.min(q.club || !num ? 30 : n < 4 ? 64 : 40, h * (q.s ? .4 : .5)); if (!q.t) return;
        if (q.duo) { const s = Math.min(84, h * .4, cw * .4), w = Math.min(cw - 26, 170), b = Math.min(56, h * .27); [1, -1].forEach((e, z) => U.inside(c, inner[i][j][z], mid + e * cw * .23, m - h * .17, s)); U.rr(c, mid - w / 2, m + h * .11, w, h * .3, 12); c.fillStyle = RES[q.res]; c.fill(); c.direction = "ltr"; put(q.t.replace("-", " - "), mid, m + h * .26 + b * .36, b, 900, w - 16, "#fff"); c.direction = "rtl"; return; }
        if (col) { const w = Math.min(cw - 26, 190); U.rr(c, mid - w / 2, m - h * .37, w, h * .74, 12); c.fillStyle = col; c.fill(); }
        const ink = col ? "#fff" : c.K.ink; c.direction = num ? "ltr" : "rtl"; const up = q.s ? -h * .08 : 0; let tx = mid; if (q.club) { U.inside(c, inner[i][j], mid + cw * .26, m, Math.min(h * .6, 58)); tx = mid - 24; }
        put(q.t, tx, m + up + big * .36, big, q.small ? 700 : 900, cw - (q.club ? 100 : 30), ink); c.direction = "rtl"; if (q.s) put(q.s, mid, m + h * .27, Math.min(30, Math.max(15, h * .19)), 700, cw - 34, ink);
      });
    });
    if (note) put(note, X, Math.min(end + 34, y1 + n * h + 36), 23, 800, W - 128, c.K.soft, "right");
  }
  async function lines(c, W, H, a, { wide, X, top, bottom, put }) {
    const y0 = top + (wide ? 90 : 110), y1 = bottom - 70, xr = X - 50, xl = wide ? 330 : 270, span = a.max - a.min || 1, px = i => xr - (xr - xl) * i / (LAST - 1), py = v => { const q = (v - a.min) / span; return a.flip ? y0 + (y1 - y0) * q : y1 - (y1 - y0) * q; };
    a.ticks.forEach(t => { c.strokeStyle = "rgba(23,19,15,.14)"; c.lineWidth = 2; c.beginPath(); c.moveTo(xl, py(t)); c.lineTo(xr + 8, py(t)); c.stroke(); put(String(t), xr + 34, py(t) + 8, 23, 800, 50, c.K.soft); });
    [1, 5, 9, 13, 17].forEach(r => put(String(r), px(r - 1), y1 + 42, 23, 800, 60, c.K.soft)); put("الجولة", X, y1 + 74, 22, 800, 120, c.K.soft, "right");
    const ends = a.v.map((v, i) => ({ i, v: v[LAST - 1], y: py(v[LAST - 1]) })).sort((p, q) => p.y - q.y || p.i - q.i), room = 96; ends.forEach((e, j) => { if (j) e.y = Math.max(e.y, ends[j - 1].y + room); }); const over = ends[2].y - (y1 - 10); if (over > 0) { ends[2].y -= over; for (let j = 1; j >= 0; j--) ends[j].y = Math.min(ends[j].y, ends[j + 1].y - room); }
    [2, 1, 0].forEach(i => { const v = a.v[i]; c.lineJoin = "round"; c.lineCap = "round"; [["rgba(250,244,235,.95)", i ? 13 : 18], [MARK[i], i ? 6 : 10]].forEach(([s, w]) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); v.forEach((q, j) => j ? c.lineTo(px(j), py(q)) : c.moveTo(px(j), py(q))); c.stroke(); }); c.beginPath(); c.arc(px(LAST - 1), py(v[LAST - 1]), i ? 10 : 14, 0, 7); c.fillStyle = MARK[i]; c.fill(); c.lineWidth = 4; c.strokeStyle = "#FAF4EB"; c.stroke(); });
    ends.forEach(e => { const x = xl - 34; c.strokeStyle = MARK[e.i]; c.lineWidth = 3; c.beginPath(); c.moveTo(px(LAST - 1) - 16, py(e.v)); c.lineTo(x + 6, e.y); c.stroke(); c.fillStyle = MARK[e.i]; U.rr(c, x - 6, e.y - 36, 9, 72, 4); c.fill(); put(a.pos ? `المركز ${e.v}` : String(e.v), x - 20, e.y + 4, a.pos ? 34 : 46, 900, x - 84, c.K.ink, "right"); put(SE[e.i], x - 20, e.y + 36, 24, 800, x - 84, c.K.soft, "right"); });
  }
  window.nzHalves = { view, text, set, typed, draw, reload: load, art: () => Boolean(ALL && U && build().art), who: () => null, name: () => cur()[0], _test: { TOPICS, GROUPS, table, of, row, build, mine, scorers, pair, goals, avg, played } };
})();
