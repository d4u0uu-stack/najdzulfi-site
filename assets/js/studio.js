/* استوديو طواحين نجد: إحصائيات اللاعبين والمقالات. يُحمَّل من صفحة ‎#/db فقط.
   كل رقم هنا محسوب من ملفات المباريات (assets/ext/pm-…) ونتائج data.json، ولا يوجد نص بلا رقم وراءه. */
(function () {
  const ZULFI = "الزلفي", SEASON = "2026/27", PREV = "2025/26", PREV2 = "2024/25";
  const PM = {};
  // لاعبون من خارج الفريق (تحت المتابعة): يظهرون في إحصائيات اللاعبين هنا فقط، ولا يدخلون في أرقام الزلفي
  const SCOUT_IDS = ["862029"], GUESTS = [];
  // مواسم لاعبي الفريق مع أنديتهم السابقة ومبارياتهم فيها. تظهر في إحصائيات اللاعبين فقط ولا تدخل في مقالات الزلفي
  let CAREER = {};
  let loading = null, ready = false;

  // ---------- العدد والمعدود
  function count(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    const r = n % 100;
    return n + " " + (r >= 3 && r <= 10 ? few : many);
  }
  const N = {
    match: n => count(n, "مباراة واحدة", "مباراتين", "مباريات", "مباراة"),
    goal: n => count(n, "هدفًا واحدًا", "هدفين", "أهداف", "هدفًا"),
    goalG: n => count(n, "هدف واحد", "هدفين", "أهداف", "هدفًا"),
    assist: n => count(n, "تمريرة حاسمة واحدة", "تمريرتين حاسمتين", "تمريرات حاسمة", "تمريرة حاسمة"),
    win: n => count(n, "فوز واحد", "فوزين", "انتصارات", "انتصارًا"),
    ball: n => count(n, "كرة واحدة", "كرتين", "كرات", "كرة"),
    pass: n => count(n, "تمريرة واحدة", "تمريرتين", "تمريرات", "تمريرة"),
    okpass: n => count(n, "تمريرة صحيحة واحدة", "تمريرتين صحيحتين", "تمريرات صحيحة", "تمريرة صحيحة"),
    saveG: n => count(n, "تصدٍ واحد", "تصديين", "تصديات", "تصديًا"),
    minute: n => count(n, "دقيقة واحدة", "دقيقتين", "دقائق", "دقيقة"),
    save: n => count(n, "تصديًا واحدًا", "تصديين", "تصديات", "تصديًا"),
    tackle: n => count(n, "تدخلًا واحدًا", "تدخلين", "تدخلات", "تدخلًا"),
    clear: n => count(n, "تشتيتًا واحدًا", "تشتيتين", "تشتيتات", "تشتيتًا"),
    inter: n => count(n, "اعتراضًا واحدًا", "اعتراضين", "اعتراضات", "اعتراضًا"),
    recov: n => count(n, "مرة واحدة", "مرتين", "مرات", "مرة"),
    chance: n => count(n, "فرصة واحدة", "فرصتين", "فرص", "فرصة"),
    point: n => count(n, "نقطة واحدة", "نقطتين", "نقاط", "نقطة"),
    line: n => count(n, "خطًا دفاعيًا واحدًا", "خطين دفاعيين مختلفين", "خطوط دفاعية مختلفة", "خطًا دفاعيًا مختلفًا")
  };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const esc = s => escAttr(String(s == null ? "" : s));
  const join = a => a.join(" و");
  const ORD = ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر", "الحادي عشر", "الثاني عشر", "الثالث عشر", "الرابع عشر", "الخامس عشر", "السادس عشر", "السابع عشر", "الثامن عشر"];
  const ord = n => ORD[Number(n)] || String(n);
  const some = n => n === 1 ? "واحدة" : n === 2 ? "اثنتان" : String(n); // «منها واحدة»
  const by = t => (/^\d/.test(t) ? "بـ" : "ب") + t;
  const to = n => /^ال/.test(n) ? "لل" + n.slice(2) : "ل" + n;

  // ---------- المباريات
  function pmOf(m) { return pmId(m); }
  function allMatches() {
    const by = APP_DATA.resultsBySeason || {};
    const rows = (APP_DATA.results || []).map(m => [SEASON, m]);
    Object.keys(by).forEach(s => { if (s !== SEASON) (by[s] || []).forEach(m => rows.push([s, m])); });
    return rows.map(([season, m]) => {
      const home = m.home === ZULFI, gf = Number(home ? m.hs : m.as), ga = Number(home ? m.as : m.hs), std = m.stadium || "";
      return { m, season, side: home ? "home" : "away", home, opp: home ? m.away : m.home, gf, ga, res: gf > ga ? "w" : gf < ga ? "l" : "d",
        t: parseArDateMs(m.date), round: (/الجولة\s*(\d+)/.exec(std) || [])[1] || "", friendly: /ودي/.test(std), cup: /كأس/.test(std) };
    }).filter(x => !isNaN(x.t)).sort((a, b) => b.t - a.t);
  }
  const official = list => list.filter(x => !x.friendly);

  // ---------- ربط أسماء التشكيلات بلاعبي الفريق
  const norm = s => String(s || "").toLowerCase().replace(/\b(al|el)[\s-]+/g, "").replace(/[^a-z\u0600-\u06ff]/g, "");
  function squad() { return (APP_DATA.players || []).filter(p => !isCoachRecord(p)); }
  const pool = () => state.dbTab === "articles" ? squad() : [...squad(), ...GUESTS];
  const nameOf = p => (p.first + " " + p.last).trim();
  const lastName = n => { const w = String(n).trim().split(/\s+/); return w[w.length - 1]; };
  function resolver() {
    const map = {}, num = {};
    squad().forEach(p => { map[norm(nameOf(p))] = p; map[norm((p.firstEn || "") + " " + (p.lastEn || ""))] = p; if (/^\d+$/.test(p.num || "")) num[p.num] = p; });
    const first = n => norm(String(n).trim().split(/\s+/)[0]);
    // «ثيو يولو» في التشكيلة = «يولو جوليان» عندنا: نفس الرقم وكلمة مشتركة في الاسم
    const shared = (a, b) => { const w = String(b).trim().split(/\s+/).map(norm); return String(a).trim().split(/\s+/).map(norm).some(q => q.length > 2 && w.includes(q)); };
    // نفس الرقم هذا الموسم + نفس الاسم الأول = نفس اللاعب («علي عبدالهادي النخلي» = «علي النخلي»)
    return (pl, season) => { const p = num[pl.num]; return map[norm(pl.name)] || (season === SEASON && p && (/[a-z]/i.test(pl.name) || first(pl.name) === first(p.first) || shared(pl.name, nameOf(p))) ? p : null); };
  }
  // كل ظهور للاعب: المباراة + أرقامه فيها
  let CACHE = null;
  function appearances() {
    if (CACHE && CACHE.src === APP_DATA.results && CACHE.ps === APP_DATA.players) return CACHE;
    const find = resolver(), byId = {}, alias = {}, matches = official(allMatches());
    matches.forEach(x => {
      const lu = x.m.matchLineups || {}, stats = PM[pmOf(x.m)] || {};
      x.hasStats = Object.keys(stats).length > 0;
      x.team = [];
      [...(lu[x.side] || []).map(p => [p, true]), ...(lu[x.side + "Subs"] || []).map(p => [p, false])].forEach(([pl, start]) => {
        const st = stats[(x.home ? "h" : "a") + pl.num], p = find(pl, x.season);
        if (p) alias[AR(pl.name)] = nameOf(p);
        const row = { x, start, name: p ? nameOf(p) : AR(pl.name), p, s: st && st.s, played: Boolean(st && st.s && st.s.minutes_played) };
        x.team.push(row);
        if (p) (byId[p.id] = byId[p.id] || []).push(row);
      });
    });
    GUESTS.forEach(g => {
      byId[g.id] = g.matches.map(m => ({ start: m.start, p: g, name: nameOf(g), s: m.s, played: true, x: { m: { id: m.id, date: m.date }, season: g.season, side: m.home ? "home" : "away", home: m.home, opp: m.opp, club: g.club,
        gf: m.gf, ga: m.ga, res: m.gf > m.ga ? "w" : m.gf < m.ga ? "l" : "d", t: parseArDateMs(m.date), round: "", hasStats: true, team: [] } }));
    });
    // كل مباريات اللاعب: مع الزلفي ومع أنديته السابقة، الأحدث أول
    const all = {};
    squad().forEach(p => {
      const old = ((CAREER[p.id] || {}).matches || []).map(m => ({ start: m.start, p, name: nameOf(p), s: m.s, played: true, x: { m: { id: m.id, date: m.date }, season: m.slot, label: m.season, side: m.home ? "home" : "away", home: m.home, opp: m.opp,
        club: m.club === ZULFI ? "" : m.club, gf: m.gf, ga: m.ga, res: m.gf > m.ga ? "w" : m.gf < m.ga ? "l" : "d", t: parseArDateMs(m.date), round: "", cup: m.comp === "كأس الملك", hasStats: true, team: [] } }));
      all[p.id] = [...(byId[p.id] || []), ...old].sort((a, b) => b.x.t - a.x.t);
    });
    return CACHE = { src: APP_DATA.results, ps: APP_DATA.players, matches, byId, alias, all };
  }

  // ---------- الجمع
  const PAIRS = ["accurate_passes", "dribbles_succeeded", "accurate_crosses", "long_balls_accurate", "ground_duels_won", "aerials_won", "tackles", "ShotsOnTarget", "shot_accuracy"];
  function sum(rows) {
    const o = { n: 0, starts: 0, v: {}, t: {}, ratings: [], clean: 0 };
    rows.filter(r => r.played).forEach(r => {
      o.n++; if (r.start) o.starts++;
      if (r.x.ga === 0 && r.s.minutes_played >= 60) o.clean++;
      Object.entries(r.s).forEach(([k, v]) => {
        if (k === "rating_title") { o.ratings.push(Number(v)); return; }
        if (Array.isArray(v)) { o.v[k] = (o.v[k] || 0) + (Number(v[0]) || 0); o.t[k] = (o.t[k] || 0) + (Number(v[1]) || 0); }
        else o.v[k] = (o.v[k] || 0) + (Number(v) || 0);
      });
    });
    o.rating = o.ratings.length ? o.ratings.reduce((a, b) => a + b, 0) / o.ratings.length : 0;
    o.get = k => Math.round((o.v[k] || 0) * 100) / 100;
    return o;
  }
  function role(p) {
    const g = p.group || p.pos || "";
    return /حراس|حارس/.test(g) ? "gk" : /دفاع/.test(g) ? "def" : /وسط/.test(g) ? "mid" : "att";
  }

  // [المفتاح، الاسم، القيمة]
  const pair = (k) => a => a.t[k] ? `${a.get(k)}/${a.t[k]}` : String(a.get(k));
  const ratio = (k) => a => a.t[k] ? pct(a.v[k], a.t[k]) + "%" : "";
  const val = k => a => String(a.get(k));
  const METRICS = [
    ["rating", "متوسط التقييم", a => a.rating ? a.rating.toFixed(a.n === 1 ? 1 : 2) : ""],
    ["goals", "الأهداف", val("goals")],
    ["assists", "التمريرات الحاسمة", val("assists")],
    ["contrib", "المساهمات بالأهداف", a => String(a.get("goals") + a.get("assists"))],
    ["minutes", "الدقائق", val("minutes_played")],
    ["n", "المباريات", a => String(a.n)],
    ["passpct", "دقة التمرير", ratio("accurate_passes")],
    ["passes", "التمريرات الصحيحة", pair("accurate_passes")],
    ["chances", "صناعة الفرص", val("chances_created")],
    ["bigc", "فرص محققة صنعها", val("big_chance_created_team_title")],
    ["shots", "التسديدات", val("total_shots")],
    ["sot", "تسديدات على المرمى", val("ShotsOnTarget")],
    ["box", "لمسات داخل المنطقة", val("touches_opp_box")],
    ["missed", "فرص محققة ضائعة", val("big_chance_missed_title")],
    ["third", "تمريرات للثلث الأخير", val("passes_into_final_third")],
    ["drib", "المراوغات الناجحة", pair("dribbles_succeeded")],
    ["cross", "العرضيات الناجحة", pair("accurate_crosses")],
    ["long", "الكرات الطويلة", pair("long_balls_accurate")],
    ["touches", "اللمسات", val("touches")],
    ["duels", "الالتحامات الناجحة", a => { const w = a.get("duel_won"), l = a.get("duel_lost"); return w + l ? `${w}/${w + l}` : ""; }],
    ["ground", "الالتحامات الأرضية", pair("ground_duels_won")],
    ["aerial", "الالتحامات الهوائية", pair("aerials_won")],
    ["tackles", "التدخلات", val("tackles")],
    ["inter", "اعتراض الكرة", val("interceptions")],
    ["clear", "التشتيت", val("clearances")],
    ["blocks", "صد التسديدات", val("shot_blocks")],
    ["recov", "استعادة الكرة", val("recoveries")],
    ["fouled", "أخطاء حصل عليها", val("was_fouled")],
    ["fouls", "أخطاء ارتكبها", val("fouls")],
    ["saves", "التصديات", val("saves")],
    ["savepct", "نسبة التصدي", a => { const s = a.get("saves"), c = a.get("goals_conceded"); return s + c ? pct(s, s + c) + "%" : ""; }],
    ["inbox", "تصديات من داخل المنطقة", val("saves_inside_box")],
    ["conceded", "أهداف استقبلها", val("goals_conceded")],
    ["clean", "شباك نظيفة", a => String(a.clean)],
    ["claims", "كرات عالية التقطها", val("keeper_high_claim")]
  ];
  const BY_KEY = Object.fromEntries(METRICS.map(m => [m[0], m]));
  const ROLE_KEYS = {
    gk: ["saves", "savepct", "clean", "conceded", "inbox", "claims", "passpct", "long", "minutes"],
    def: ["tackles", "inter", "clear", "duels", "aerial", "blocks", "passpct", "recov", "minutes"],
    mid: ["goals", "assists", "chances", "passpct", "third", "recov", "duels", "tackles", "minutes"],
    att: ["goals", "assists", "sot", "shots", "box", "chances", "drib", "passpct", "minutes"]
  };
  const SUMMARY_KEYS = ["n", "goals", "assists", "contrib"]; // المتوفر لما ما يكون للمباريات تفاصيل
  const GK_ONLY = ["saves", "savepct", "inbox", "conceded", "claims"];

  // ---------- الاختيارات
  function S() {
    if (!state.studio) state.studio = { period: "last5", match: "", size: "post", keys: null, photo: "", art: "player", off: {}, seed: 0, artMatch: "", artPeriod: "season", text: null, open: {}, scope: "season", club: "", cmp: "all", cmpOn: {} };
    const st = state.studio, ap = appearances();
    if (!pool().some(p => p.id === st.player)) {
      const last = ap.matches.find(x => x.hasStats), best = last && last.team.filter(r => r.played && r.p).sort((a, b) => b.s.rating_title - a.s.rating_title)[0];
      st.player = best ? best.p.id : (squad()[0] || {}).id;
    }
    return st;
  }
  const player = () => pool().find(p => p.id === S().player);
  const playedBy = p => { const c = appearances(); return ((state.dbTab !== "articles" && c.all[p.id]) || c.byId[p.id] || []).filter(r => r.played); };
  // آخر 3 مواسم للاعب: الموسم الحالي من ملفات المباريات، والسابقة من سجله (وفيه مباريات ما لها تفاصيل)
  function seasonsOf(p) {
    if (p.seasons) return p.seasons;
    const saved = (CAREER[p.id] || {}).seasons || {}, rows = playedBy(p);
    return [SEASON, PREV, PREV2].map(slot => {
      const own = rows.filter(r => r.x.season === slot), a = sum(own), k = saved[slot];
      if (!own.length && !k) return null;
      const full = !k || own.length >= k.n, base = k && !full ? k : { n: a.n, goals: a.get("goals"), assists: a.get("assists") };
      return { slot, season: k ? k.season : slot, club: k ? k.club : ZULFI, comp: k ? k.comp : own.some(r => r.x.cup) ? "دوري الأولى وكأس الملك" : "دوري الأولى",
        n: base.n, goals: base.goals, assists: base.assists, covered: a.n, part: Boolean(k && k.part), rating: a.rating && a.ratings.length >= base.n / 2 ? a.rating.toFixed(2) : "-" };
    }).filter(Boolean);
  }
  // مجموع الفترة. لو سجل اللاعب فيه مباريات أكثر من اللي عندنا تفاصيلها، نأخذ المباريات والأهداف والصناعة من السجل
  function totals(p, period, rows) {
    const a = sum(rows); a.covered = a.n;
    const slots = { prev: [PREV], prev2: [PREV2], sum: [SEASON, PREV, PREV2] }[period];
    if (!slots || p.seasons) return a;
    const list = seasonsOf(p).filter(q => slots.includes(q.slot)), t = k => list.reduce((n, q) => n + q[k], 0);
    if (t("n") > a.n) { a.n = t("n"); a.v.goals = t("goals"); a.v.assists = t("assists"); }
    return a;
  }
  function rowsFor(p, period, matchId) {
    const rows = playedBy(p);
    if (period === "match") { const r = rows.find(r => r.x.m.id === matchId) || rows[0]; return r ? [r] : []; }
    if (period === "last5") return rows.slice(0, 5);
    if (p.matches && (period === "season" || period === "prev")) return rows;
    if (period === "season") return rows.filter(r => r.x.season === SEASON);
    if (period === "prev") return rows.filter(r => r.x.season === PREV);
    if (period === "prev2") return rows.filter(r => r.x.season === PREV2);
    if (period === "sum") return rows.filter(r => [SEASON, PREV, PREV2].includes(r.x.season));
    return rows;
  }
  function periodTitle(period, rows) {
    const x = rows[0] && rows[0].x, p = player();
    if (state.dbTab !== "articles" && p && !p.seasons) {
      if (period === "all" || period === "sum") return period === "sum" ? "مجموع آخر 3 مواسم" : "آخر 3 مواسم";
      const q = { prev: PREV, prev2: PREV2 }[period], k = q && seasonsOf(p).find(z => z.slot === q);
      if (q) return k ? `موسم ${k.season} مع ${k.club}` : "موسم " + q;
    }
    if (x && x.club && (period === "season" || period === "prev")) return `موسم ${x.season} مع ${x.club}`;
    if (x && x.club && period === "career") return "مسيرته كاملة";
    if (x && x.club && period === "all") return "آخر 3 مواسم";
    if (period === "match" && x) return `أمام ${x.opp}، ${x.m.date}`;
    if (period === "last5") return rows.length === 5 ? "آخر 5 مباريات" : `آخر ${N.match(rows.length)}`;
    if (period === "season") return "موسم " + SEASON;
    if (period === "prev") return "موسم " + PREV;
    return "مع الزلفي منذ موسم " + (rows.length ? rows[rows.length - 1].x.season : PREV);
  }
  function resultWords(x) {
    if (x.res === "d") return `تعادل مع ${x.opp} ${x.gf}-${x.ga}`;
    return x.res === "w" ? `فوز على ${x.opp} ${x.gf}-${x.ga}` : `خسارة من ${x.opp} ${x.ga}-${x.gf}`;
  }
  function endedWith(x) {
    if (x.res === "d") return `بالتعادل مع ${x.opp} ${x.gf}-${x.ga}`;
    return x.res === "w" ? `بفوز الزلفي على ${x.opp} ${x.gf}-${x.ga}` : `بخسارة الزلفي من ${x.opp} ${x.ga}-${x.gf}`;
  }
  function chosenKeys(p, a) {
    const st = S(), none = a.covered === 0 && a.n > 0, has = k => { const v = BY_KEY[k][2](a); return v !== "" && !/^0(\/0)?$/.test(v); };
    if (st.keys) return st.keys;
    if (none) return SUMMARY_KEYS;
    const base = ROLE_KEYS[role(p)], good = base.filter(k => has(k) || ["goals", "assists", "saves", "conceded", "clean"].includes(k));
    const extra = ["recov", "touches", "duels", "passes", "fouled", "tackles", "inter", "n"].filter(k => !good.includes(k) && has(k));
    return [...good, ...extra].slice(0, 9);
  }

  // ---------- المقالات: كل عنصر فقرة مستقلة [المعرّف، النص]
  function rec(list) { return { n: list.length, w: list.filter(x => x.res === "w").length, d: list.filter(x => x.res === "d").length, l: list.filter(x => x.res === "l").length, gf: list.reduce((a, x) => a + x.gf, 0), ga: list.reduce((a, x) => a + x.ga, 0) }; }
  function recWords(r, who) { return join([["فاز", r.w], ["تعادل", r.d], ["خسر", r.l]].filter(q => q[1]).map((q, i) => `${q[0]}${who && !i ? " " + who : ""} ${N.recov(q[1])}`)); }
  function squadRank(p, fn, rows) {
    const v = squad().map(q => [q.id, fn(sum(rows(q)))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const mine = v.find(x => x[0] === p.id);
    return mine ? 1 + v.filter(x => x[1] > mine[1]).length : 0;
  }
  function streak(list, ok) { let n = 0; for (const x of list) { if (!ok(x)) break; n++; } return n; }

  function artPlayer(p, period) {
    const out = [], rows = rowsFor(p, period), a = sum(rows), r = role(p), name = nameOf(p), v = S().seed % 2;
    if (!a.n) return [["none", `${name} ما عنده مباريات مسجلة في هذه الفترة`]];
    const when = { last5: "في آخر " + N.match(a.n), season: "هذا الموسم", prev: "في موسم " + PREV, all: "مع الزلفي منذ موسم " + rows[rows.length - 1].x.season, match: "أمام " + rows[0].x.opp }[period];
    const g = a.get("goals"), s = a.get("assists"), each = q => rowsFor(q, period);
    const team = rows.length && period !== "all" ? rec(period === "last5" ? rows.map(x => x.x) : appearances().matches.filter(x => x.season === rows[0].x.season && x.hasStats)) : null;
    const topG = g > 1 && squadRank(p, x => x.get("goals"), each) === 1, topA = s > 1 && squadRank(p, x => x.get("assists"), each) === 1, topR = a.n >= 3 && squadRank(p, x => x.n >= 3 ? x.rating : 0, each) === 1;
    const tieG = topG && squad().filter(q => sum(each(q)).get("goals") === g).length > 1;
    const season = period === "season";
    out.push(["title", season && topG ? `${name}، ${tieG ? "على رأس هدافي" : "هداف"} الزلفي ${when}` : season && topR ? `${name}، الأعلى تقييمًا في الزلفي ${when}` : season && topA ? `${name}، ${"أكثر من صنع أهداف الزلفي"} ${when}` : v ? `${name} ${when}.. الأرقام تتحدث` : `${name} بالأرقام ${when}`]);
    if (period === "match") {
      const x = rows[0].x;
      out.push(["play", `${rows[0].start ? "بدأ أساسيًا" : "شارك بديلًا"} ولعب ${N.minute(a.get("minutes_played"))}، والمباراة انتهت ${endedWith(x)}`]);
    } else out.push(["play", `${period === "last5" ? `لعب آخر ${N.match(a.n)} له` : `${v ? "لعب" : "شارك في"} ${N.match(a.n)} ${when}`}${a.starts === a.n ? "، كلها أساسيًا" : a.starts ? `، منها ${a.starts} أساسيًا` : "، كلها بديلًا"}، بمجموع ${N.minute(a.get("minutes_played"))}`]);
    if (g || s) {
      let t = g && s ? `سجل ${N.goal(g)} وقدّم ${N.assist(s)}` : g ? `سجل ${N.goal(g)}` : `قدّم ${N.assist(s)}`;
      if (g + s > 1 && team && team.gf) t += `، ليساهم في ${g + s} من أهداف الزلفي الـ${team.gf}${period === "last5" ? " في هذه المباريات" : ""} (${pct(g + s, team.gf)}%)`;
      out.push(["goals", t]);
      if (g + s > 1 && a.n > 1) out.push(["rate", `يساهم بهدف كل ${N.minute(Math.round(a.get("minutes_played") / (g + s)))} تقريبًا`]);
    }
    if (r === "gk") {
      const sv = a.get("saves"), c = a.get("goals_conceded");
      out.push(["gk", sv ? `تصدى ${to(N.ball(sv))} من أصل ${sv + c} على مرماه، بنسبة ${pct(sv, sv + c)}%${a.get("saves_inside_box") ? `، منها ${some(a.get("saves_inside_box"))} من داخل المنطقة` : ""}` : `لم يحتج إلى أي تصدٍ${c ? `، واستقبل ${N.goal(c)}` : ""}`]);
      if (a.n > 1 || a.clean) out.push(["clean", a.clean ? `حافظ على نظافة شباكه في ${N.match(a.clean)}` : `استقبل ${N.goal(c)} ولم يخرج بشباك نظيفة`]);
    } else {
      const sh = a.get("total_shots"), so = a.get("ShotsOnTarget"), ch = a.get("chances_created"), bx = a.get("touches_opp_box");
      if (r !== "def" && sh > 1) out.push(["shots", `سدد ${N.recov(sh)}${so === sh ? "، كلها على المرمى" : so ? `، منها ${some(so)} على المرمى` : ""}${bx ? `، ولمس الكرة ${N.recov(bx)} داخل منطقة الخصم` : ""}`]);
      if (ch) out.push(["chances", `صنع ${N.chance(ch)} لزملائه${a.get("big_chance_created_team_title") ? (ch === 1 ? " وكانت محققة" : `، منها ${some(a.get("big_chance_created_team_title"))} محققة`) : ""}`]);
      const tk = a.get("tackles"), it = a.get("interceptions"), cl = a.get("clearances"), rc = a.get("recoveries");
      const def = [tk && N.tackle(tk), it && N.inter(it), cl && N.clear(cl)].filter(Boolean);
      if (def.length) out.push(["def", `دفاعيًا، قدّم ${join(def)}${rc ? `، واستعاد الكرة ${N.recov(rc)}` : ""}`]);
      const w = a.get("duel_won"), l = a.get("duel_lost");
      if (w + l > 4) out.push(["duels", `كسب ${w} من أصل ${w + l} في الالتحامات (${pct(w, w + l)}%)${a.t.aerials_won >= 3 && a.get("aerials_won") ? `، و${a.get("aerials_won")} من ${a.t.aerials_won} في الكرات الهوائية` : ""}`]);
    }
    const th = a.get("passes_into_final_third");
    if (a.t.accurate_passes) out.push(["pass", `بلغت دقة تمريراته ${pct(a.v.accurate_passes, a.t.accurate_passes)}%، ${by(N.okpass(a.get("accurate_passes")))} من أصل ${a.t.accurate_passes}${th ? `، وأرسل ${N.pass(th)} إلى الثلث الأخير` : ""}`]);
    if (a.rating) {
      const best = rows.filter(q => q.s.rating_title).sort((x, y) => y.s.rating_title - x.s.rating_title)[0];
      out.push(["rating", a.n === 1 ? `حصل على تقييم ${a.rating.toFixed(1)}${(() => { const t = rows[0].x.team.filter(q => q.played && q.s.rating_title); return t.every(q => q.s.rating_title <= a.rating) ? "، الأعلى في الزلفي" : ""; })()}` : `متوسط تقييمه ${a.rating.toFixed(2)}، وأعلاه ${Number(best.s.rating_title).toFixed(1)} أمام ${best.x.opp}`]);
    }
    if (season) {
      const all = appearances().matches.filter(x => x.season === SEASON && x.hasStats), ids = new Set(rows.map(q => q.x.m.id));
      const out2 = rec(all.filter(x => !ids.has(x.m.id))), inn = rec(all.filter(x => ids.has(x.m.id)));
      if (out2.n >= 2) out.push(["without", `بمشاركته ${inn.w ? `فاز الزلفي ${N.recov(inn.w)}` : "لم يفز الزلفي"} في ${N.match(inn.n)}، ومن دونه ${out2.w ? `فاز ${N.recov(out2.w)}` : "لم يفز"} في ${N.match(out2.n)}`]);
      const f = sum(rowsFor(p, "last5")), fg = f.get("goals"), fs = f.get("assists");
      if (a.n > 5 && fg + fs) out.push(["form", `في آخر ${N.match(f.n)} له ${join([fg && "سجل " + N.goal(fg), fs && (fg ? "قدّم " : "قدّم ") + N.assist(fs)].filter(Boolean))}`]);
    }
    const nx = nextLine(); if (nx && period !== "prev") out.push(["next", nx]);
    return out;
  }
  function nextLine() {
    const n = APP_DATA.nextMatch; if (!n || !n.home || new Date(n.targetIso).getTime() < Date.now()) return "";
    const home = n.home === ZULFI, rd = (/الجولة\s*(\d+)/.exec(n.stadium || "") || [])[1];
    return `المباراة القادمة ${home ? "على أرض الطواحين أمام" : "خارج الأرض أمام"} ${home ? n.away : n.home}${rd ? ` في الجولة ${rd}` : ""}، ${String(n.dateText || "").split("|")[0].trim()}`;
  }
  function tableRow(club) { return (APP_DATA.standings || []).find(r => r.club === club); }

  function artMatch(x) {
    const out = [], a = [], L = appearances().matches, i = L.indexOf(x), st = x.m.matchStats || [], ev = evs(x);
    const get = n => { const r = st.find(q => q.name === n); return r ? [x.home ? r.home : r.away, x.home ? r.away : r.home] : null; };
    out.push(["title", x.res === "w" ? `الزلفي يفوز على ${x.opp} ${x.gf}-${x.ga}` : x.res === "l" ? `الزلفي يخسر من ${x.opp} ${x.ga}-${x.gf}` : `الزلفي يتعادل مع ${x.opp} ${x.gf}-${x.ga}`]);
    out.push(["where", `${x.home ? "على أرض الطواحين" : "خارج الأرض"}${x.round ? ` في الجولة ${x.round} من دوري الأولى` : x.cup ? " في كأس الملك" : ""}، ${x.m.date}`]);
    const sc = {}; ev.filter(e => e.type === "goal" && e.side === x.side && e.note !== "own").forEach(e => (sc[e.name] = sc[e.name] || []).push(e.min + (e.note === "pen" ? " من ركلة جزاء" : "")));
    if (Object.keys(sc).length) out.push(["scorers", "سجل للزلفي: " + Object.entries(sc).map(([n, m]) => `${n} (الدقيقة ${m.join(" و")})`).join("، ")]);
    const as = [...new Set(ev.filter(e => e.type === "goal" && e.side === x.side && e.assist).map(e => e.assist))];
    if (as.length) out.push(["assists", "صناعة الأهداف: " + as.join("، ")]);
    const pos = get("الاستحواذ"), sh = get("إجمالي التسديدات"), on = get("التسديدات على المرمى");
    if (pos && sh) out.push(["stats", `استحوذ الزلفي على الكرة بنسبة ${pos[0]}، وسدد ${N.recov(Number(sh[0]))}${on && Number(on[0]) ? `، منها ${some(Number(on[0]))} على المرمى` : ""}، مقابل ${N.recov(Number(sh[1]))} ${to(x.opp)}`]);
    const ht = halfScore(x, "first"); if (ht) out.push(["ht", ht[0] === ht[1] ? `انتهى الشوط الأول بالتعادل ${ht[0]}-${ht[1]}` : ht[0] > ht[1] ? `تقدم الزلفي في الشوط الأول ${ht[0]}-${ht[1]}` : `تأخر الزلفي في الشوط الأول ${ht[1]}-${ht[0]}`]);
    out.push(...lines("big|box where pass half cross drib duel air def save corner foul card off", [x]));
    const top = x.team.filter(r => r.played && r.s.rating_title).sort((p, q) => q.s.rating_title - p.s.rating_title)[0];
    if (top) {
      const t = sum([top]), bits = [t.get("goals") && N.goalG(t.get("goals")), t.get("assists") && N.assist(t.get("assists")), t.get("chances_created") && `صناعة ${N.chance(t.get("chances_created"))}`, t.get("saves") && N.saveG(t.get("saves"))].filter(Boolean);
      out.push(["top", `${top.name} الأعلى تقييمًا في الزلفي بـ${t.rating.toFixed(1)}${bits.length ? "، مع " + join(bits) : ""}`]);
    }
    const prev = L.slice(i).filter(q => q.season === x.season), un = streak(prev, q => q.res !== "l"), wn = streak(prev, q => q.res === "w"), cs = streak(prev, q => q.ga === 0);
    if (wn > 1) out.push(["streak", `هذا الفوز ${ord(wn)} على التوالي للزلفي`]);
    else if (un > 2) out.push(["streak", `الزلفي بلا خسارة في آخر ${N.match(un)}`]);
    if (cs > 1) out.push(["clean", `شباك الزلفي نظيفة في آخر ${N.match(cs)}`]);
    const z = tableRow(ZULFI); if (i === 0 && z) out.push(["table", `الزلفي في المركز ${ord(z.pos)} برصيد ${N.point(Number(z.pts))} بعد ${N.match(Number(z.p))}`]);
    const nx = i === 0 && nextLine(); if (nx) out.push(["next", nx]);
    return out;
  }

  function artPreview() {
    const n = APP_DATA.nextMatch, out = []; if (!n || !n.home) return [["none", "ما فيه مباراة قادمة مسجلة"]];
    const home = n.home === ZULFI, opp = home ? n.away : n.home, L = appearances().matches, cur = L.filter(x => x.season === SEASON);
    const rd = (/الجولة\s*(\d+)/.exec(n.stadium || "") || [])[1];
    out.push(["title", `${n.home} × ${n.away}.. قبل المواجهة بالأرقام`]);
    out.push(["where", `${home ? "يستضيف الزلفي" : "يحل الزلفي ضيفًا على"} ${opp}${rd ? ` في الجولة ${rd} من دوري الأولى` : ""}، ${String(n.dateText || "").replace(/\s*\|\s*/, "، ")}`]);
    const h = L.filter(x => x.opp === opp);
    if (h.length) {
      const r = rec(h), x = h[0];
      out.push(["h2h", `التقى الفريقان ${N.recov(h.length)} منذ موسم ${h[h.length - 1].season}، ${recWords(r, "الزلفي")}`]);
      out.push(["last", `آخر مواجهة انتهت ${endedWith(x)}، ${x.m.date}`]);
    }
    const z = tableRow(ZULFI), o = tableRow(opp);
    if (z && o) out.push(["table", `الزلفي في المركز ${ord(z.pos)} برصيد ${N.point(Number(z.pts))}، و${opp} في المركز ${ord(o.pos)} برصيد ${N.point(Number(o.pts))}`]);
    const f = cur.slice(0, 5), r = rec(f);
    if (f.length) out.push(["form", `في آخر ${N.match(f.length)} ${recWords(r, "الزلفي")}، و${r.gf ? `سجل ${N.goal(r.gf)}` : "لم يسجل"} و${r.ga ? `استقبل ${N.goal(r.ga)}` : "لم يستقبل أي هدف"}`]);
    if (o) out.push(["opp", `${opp} سجل ${N.goal(Number(o.gf))} واستقبل ${N.goal(Number(o.ga))} في ${N.match(Number(o.p))} بالدوري`]);
    const w = streak(cur, x => x.res === "w"); if (w > 1) out.push(["streak", `يدخل الزلفي المباراة ${by(N.win(w))} على التوالي`]);
    const side = rec(cur.filter(x => x.home === home)); if (side.n) out.push(["venue", `${home ? "على أرضه" : "خارج أرضه"} هذا الموسم ${recWords(side, "الزلفي")} في ${N.match(side.n)}`]);
    const s = squad().map(p => [p, sum(rowsFor(p, "season")).get("goals")]).sort((a, b) => b[1] - a[1]), tops = s.filter(q => q[1] && q[1] === s[0][1]);
    if (tops.length) out.push(["scorer", tops.length > 1 ? `${join(tops.map(q => nameOf(q[0])))} يتقاسمون صدارة هدافي الزلفي ${by(N.goalG(tops[0][1]))} لكل لاعب`.replace(tops.length === 2 ? "يتقاسمون" : "\u0000", "يتقاسمان") : `${nameOf(tops[0][0])} هداف الزلفي هذا الموسم ${by(N.goalG(tops[0][1]))}`]);
    return out;
  }

  function artTeam() {
    const L = appearances().matches.filter(x => x.season === SEASON), out = [], r = rec(L), z = tableRow(ZULFI);
    if (!L.length) return [["none", "ما فيه مباريات مسجلة هذا الموسم"]];
    out.push(["title", `الزلفي هذا الموسم بالأرقام`]);
    out.push(["rec", `خاض الزلفي ${N.match(r.n)} رسمية، ${recWords(r)}`]);
    out.push(["goals", `سجل ${N.goal(r.gf)} واستقبل ${N.goal(r.ga)}، بمعدل ${(r.gf / r.n).toFixed(1)} هدف له و${(r.ga / r.n).toFixed(1)} عليه في المباراة`]);
    if (z) out.push(["table", `يحتل المركز ${ord(z.pos)} في الدوري برصيد ${N.point(Number(z.pts))}`]);
    const cs = L.filter(x => x.ga === 0).length; if (cs) out.push(["clean", `خرج بشباك نظيفة في ${N.match(cs)} من أصل ${r.n}`]);
    const w = streak(L, x => x.res === "w"), u = streak(L, x => x.res !== "l");
    if (w > 1) out.push(["win", `فاز في آخر ${N.match(w)} على التوالي`]); else if (u > 2) out.push(["un", `بلا خسارة في آخر ${N.match(u)}`]);
    const h = rec(L.filter(x => x.home)), a = rec(L.filter(x => !x.home));
    if (h.n && a.n) { out.push(["home", `على أرضه ${recWords(h)} في ${N.match(h.n)}`]); out.push(["away", `خارج أرضه ${recWords(a)} في ${N.match(a.n)}`]); }
    const big = L.filter(x => x.res === "w").sort((p, q) => (q.gf - q.ga) - (p.gf - p.ga) || q.gf - p.gf)[0];
    if (big) out.push(["big", `أكبر انتصار كان على ${big.opp} ${big.gf}-${big.ga}، ${big.m.date}`]);
    const sc = squad().filter(p => sum(rowsFor(p, "season")).get("goals") > 0).length; if (sc > 1) out.push(["sc", `${count(sc, "لاعب واحد سجل", "لاعبان سجلا", "لاعبين سجلوا", "لاعبًا سجلوا")} للزلفي هذا الموسم`]);
    return out;
  }

  function artLines() {
    const L = appearances().matches.filter(x => x.season === SEASON && x.m.matchLineups), map = new Map();
    L.slice().reverse().forEach(x => {
      const n = Number(String(x.m.matchLineups[x.side + "Formation"] || "").split("-")[0]); if (!(n >= 3 && n <= 5)) return;
      const k = x.team.filter(r => r.start).slice(1, n + 1).map(r => lastName(r.name)).join(" – ");
      map.set(k, [...(map.get(k) || []), x]);
    });
    if (!map.size) return [["none", "ما فيه تشكيلات مسجلة"]];
    const list = [...map].sort((a, b) => b[1].length - a[1].length), tot = list.reduce((s, q) => s + q[1].length, 0), ch = APP_DATA.coach && APP_DATA.coach.name;
    return [["title", `بدأ الزلفي ${N.match(tot)} هذا الموسم${ch ? ` مع ${ch}` : ""} ${by(N.line(list.length))}`],
      ["list", (list.length > 1 ? "الخطوط الدفاعية من الأكثر استخدامًا:" : "الخط الدفاعي:") + "\n" + list.map(([k, m], i) => `${i + 1}- ${k} (${N.match(m.length)})`).join("\n")],
      ["best", (() => { const r = rec(list[0][1]); return `الخط الأكثر استخدامًا ${r.ga ? `استقبل ${N.goal(r.ga)}` : "لم يستقبل أي هدف"} في ${N.match(r.n)}، وخرج بشباك نظيفة ${list[0][1].some(x => !x.ga) ? "في " + N.match(list[0][1].filter(x => !x.ga).length) : "ولا مرة"}`.replace("وخرج بشباك نظيفة ولا مرة", "ولم يخرج بشباك نظيفة"); })()]];
  }
  // ---------- أرقام الفريق من إحصائيات المباراة أو الشوط
  const FIRST = "first", SECOND = "second", HALF_AR = { first: "الشوط الأول", second: "الشوط الثاني" };
  const AR = n => NAMES_AR[n] || n;
  const sameName = n => appearances().alias[AR(n)] || AR(n);
  const evs = x => (x.m.matchEvents || []).map(e => ({ ...e, name: sameName(e.name), assist: sameName(e.assist), out: sameName(e.out) }));
  const oneDp = n => String(Math.round(n * 10) / 10);
  const goalHalf = e => parseInt(e.min, 10) <= 45 ? FIRST : SECOND;
  const goalsOf = (x, h) => evs(x).filter(e => e.type === "goal" && (!h || goalHalf(e) === h));
  function halfScore(x, h) {
    const g = goalsOf(x), z = g.filter(e => e.side === x.side).length;
    if (z !== x.gf || g.length - z !== x.ga) return null; // أحداث ناقصة: لا نخمن
    const q = goalsOf(x, h), a = q.filter(e => e.side === x.side).length; return [a, q.length - a];
  }
  function cell(x, name, h) {
    const r = ((h ? (x.m.matchHalves || {})[h] : x.m.matchStats) || []).find(q => q.name === name); if (!r) return null;
    const z = parseFloat(x.home ? r.home : r.away), o = parseFloat(x.home ? r.away : r.home); return isNaN(z) || isNaN(o) ? null : [z, o];
  }
  // مجموع الرقم في مباريات عدة: [الزلفي، الخصوم، عدد المباريات]
  function tot(list, name, h) { const v = list.map(x => cell(x, name, h)).filter(Boolean); return v.length ? { z: v.reduce((a, q) => a + q[0], 0), o: v.reduce((a, q) => a + q[1], 0), n: v.length } : null; }
  // أسطر الأرقام: جملة واحدة لكل موضوع، بصيغة المباراة الواحدة أو المعدل
  function statLine(key, list, h) {
    const one = list.length === 1, x = list[0], T = n => tot(list, n, h), per = h ? "في الشوط" : "في المباراة", vs = one ? to(x.opp) : "للخصوم";
    const A = (t, k) => oneDp(t[k || "z"] / t.n);
    const t = T({ pos: "الاستحواذ", shots: "إجمالي التسديدات", where: "تسديدات داخل المنطقة", box: "لمسات داخل منطقة الخصم", big: "فرص محققة", pass: "التمريرات الصحيحة", half: "تمريرات في نصف ملعب الخصم", long: "تمريرات طويلة صحيحة", cross: "عرضيات صحيحة", drib: "مراوغات ناجحة", duel: "صراعات ثنائية ناجحة", air: "صراعات هوائية ناجحة", def: "الافتكاكات", save: "تصديات الحارس", corner: "الركنيات", foul: "الأخطاء", off: "التسلل", card: "بطاقات صفراء" }[key]);
    if (!t) return "";
    if (key === "pos") return one ? `استحوذ الزلفي على الكرة بنسبة ${oneDp(t.z)}% مقابل ${oneDp(t.o)}% ${vs}` : `متوسط استحواذ الزلفي ${A(t)}%`;
    if (key === "shots") {
      const on = T("التسديدات على المرمى");
      return one ? `سدد الزلفي ${N.recov(t.z)}${on && on.z ? on.z === t.z ? "، كلها على المرمى" : `، منها ${some(on.z)} على المرمى` : ""}، مقابل ${N.recov(t.o)} ${vs}${on && on.o ? ` (${some(on.o)} على المرمى)` : ""}`
        : `معدل تسديدات الزلفي ${A(t)} ${per}${on ? `، منها ${A(on)} على المرمى` : ""}، مقابل ${A(t, "o")} ${vs}`;
    }
    if (key === "where") { const out = T("تسديدات خارج المنطقة"); return out && t.z + out.z ? `${pct(t.z, t.z + out.z)}% من تسديدات الزلفي كانت من داخل المنطقة (${t.z} من ${t.z + out.z})` : ""; }
    if (key === "box") return one ? `لمس لاعبو الزلفي الكرة ${N.recov(t.z)} داخل منطقة ${x.opp}، مقابل ${N.recov(t.o)} للخصم` : `معدل لمسات الزلفي داخل منطقة الخصم ${A(t)} ${per}، مقابل ${A(t, "o")} ${vs}`;
    if (key === "big") { const m = T("فرص محققة ضائعة"); return t.z ? `صنع الزلفي ${N.chance(t.z)} محققة${m && m.z ? `، أهدر منها ${m.z}` : ""}، مقابل ${t.o ? one ? some(t.o) : t.o : "لا شيء"} ${vs}`.replace("فرصتين محققة", "فرصتين محققتين") : t.o ? `لم يصنع الزلفي أي فرصة محققة، مقابل ${one ? some(t.o) : t.o} ${vs}` : ""; }
    if (key === "pass") { const all = T("التمريرات"); return all && all.z ? one ? `بلغت دقة تمرير الزلفي ${pct(t.z, all.z)}% (${t.z} من ${all.z})، مقابل ${pct(t.o, all.o)}% ${vs}` : `معدل التمريرات الصحيحة ${A(t)} ${per} بدقة ${pct(t.z, all.z)}%، مقابل ${A(t, "o")} ${vs}` : ""; }
    if (key === "half") return one ? `مرر الزلفي ${N.okpass(t.z)} في نصف ملعب الخصم، مقابل ${t.o} ${vs}` : `معدل تمريرات الزلفي في نصف ملعب الخصم ${A(t)} ${per}، مقابل ${A(t, "o")} ${vs}`;
    if (key === "long") return one ? `نجح الزلفي في ${t.z} من الكرات الطويلة، مقابل ${t.o} ${vs}` : `معدل الكرات الطويلة الناجحة ${A(t)} ${per}، مقابل ${A(t, "o")} ${vs}`;
    if (key === "cross") return one ? `العرضيات الناجحة: ${t.z} للزلفي مقابل ${t.o} ${vs}` : `معدل العرضيات الناجحة ${A(t)} ${per}، مقابل ${A(t, "o")} ${vs}`;
    if (key === "drib") return one ? `المراوغات الناجحة: ${t.z} للزلفي مقابل ${t.o} ${vs}` : `معدل المراوغات الناجحة ${A(t)} ${per}، مقابل ${A(t, "o")} ${vs}`;
    if (key === "duel") return t.z + t.o ? `كسب الزلفي ${pct(t.z, t.z + t.o)}% من الالتحامات (${t.z} من ${t.z + t.o})` : "";
    if (key === "air") return t.z + t.o ? `في الكرات الهوائية كسب الزلفي ${t.z} من ${t.z + t.o} (${pct(t.z, t.z + t.o)}%)` : "";
    if (key === "def") { const i = T("الاعتراضات"), c = T("التشتيتات"); return i && c ? one ? `دفاعيًا، قدّم الزلفي ${join([t.z && N.tackle(t.z), i.z && N.inter(i.z), c.z && N.clear(c.z)].filter(Boolean)) || "أرقامًا محدودة"}` : `معدل الزلفي الدفاعي ${per}: ${A(t)} تدخل و${A(i)} اعتراض و${A(c)} تشتيت` : ""; }
    if (key === "save") return one ? t.z || t.o ? `تصديات الحارس: ${t.z} للزلفي مقابل ${t.o} ${vs}` : "" : `معدل تصديات حراس الزلفي ${A(t)} ${per}`;
    if (key === "corner") return one ? `الركنيات: ${t.z} للزلفي مقابل ${t.o} ${vs}` : `معدل ركنيات الزلفي ${A(t)} ${per}، مقابل ${A(t, "o")} ${vs}`;
    if (key === "foul") return one ? `ارتكب الزلفي ${t.z} من الأخطاء، مقابل ${t.o} ${vs}` : `معدل أخطاء الزلفي ${A(t)} ${per}، مقابل ${A(t, "o")} ${vs}`;
    if (key === "off") return one ? `التسلل: ${t.z} على الزلفي و${t.o} على ${x.opp}` : `معدل وقوع الزلفي في التسلل ${A(t)} ${per}`;
    if (key === "card") { const r = T("بطاقات حمراء"), w = r && (r.z || r.o) ? `، والحمراء: ${r.z} للزلفي و${r.o} ${vs}` : ""; return `البطاقات الصفراء: ${t.z} للزلفي و${t.o} ${vs}${w}`; }
    return "";
  }
  // أسطر جاهزة؛ ما بعد «|» يكون غير مختار في البداية ويضيفه المستخدم
  function lines(keys, list, h) {
    const [on, off] = keys.split("|"), mk = (s, extra) => (s || "").split(" ").filter(Boolean).map(k => ["s-" + k, statLine(k, list, h), extra]);
    return [...mk(on, false), ...mk(off, true)].filter(f => f[1]);
  }

  // ---------- نطاق المقال
  const SCOPES = [["match", "مباراة واحدة"], ["last5", "آخر 5 مباريات"], ["season", "هذا الموسم"], ["prev", "الموسم الماضي"]];
  function scoped() {
    const st = S(), L = appearances().matches, cur = L.filter(x => x.season === SEASON);
    if (st.scope === "match") return [L.find(x => x.m.id === st.artMatch) || L[0]];
    return st.scope === "last5" ? L.slice(0, 5) : st.scope === "prev" ? L.filter(x => x.season === PREV) : cur;
  }
  const scopeWords = list => { const st = S(); return st.scope === "match" ? `أمام ${list[0].opp}` : st.scope === "last5" ? `في آخر ${N.match(list.length)}` : st.scope === "prev" ? `في موسم ${PREV}` : "هذا الموسم"; };
  const names = (list, n) => list.slice(0, n).map(q => `${q[0]} (${q[1]})`).join("، ");
  const tally = list => { const o = {}; list.forEach(n => { if (n) o[n] = (o[n] || 0) + 1; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  const zGoals = (list, h) => list.flatMap(x => goalsOf(x, h).filter(e => e.side === x.side).map(e => ({ ...e, x })));
  const oGoals = (list, h) => list.flatMap(x => goalsOf(x, h).filter(e => e.side !== x.side).map(e => ({ ...e, x })));
  const times = (n, verb) => `${verb} ${N.recov(n)}`;
  function squadTop(list, fn, min) {
    const by = {}; // من تشكيلات المباريات نفسها، فيدخل من غادر الفريق أيضًا
    list.forEach(x => x.team.forEach(r => (by[r.name] = by[r.name] || []).push(r)));
    return Object.entries(by).map(([n, rows]) => { const a = sum(rows); return [n, a.n >= (min || 1) ? fn(a) : 0]; }).filter(q => q[1] > 0).sort((a, b) => b[1] - a[1]);
  }
  const opener = x => goalsOf(x).slice().sort((a, b) => parseInt(a.min, 10) - parseInt(b.min, 10) || String(a.min).length - String(b.min).length)[0];

  function artHalf(h) {
    const list = scoped(), one = list.length === 1, x = list[0], hn = HALF_AR[h], out = [], when = scopeWords(list), other = h === FIRST ? SECOND : FIRST;
    const known = list.filter(q => halfScore(q, h)), sc = known.map(q => halfScore(q, h)), gf = sc.reduce((a, q) => a + q[0], 0), ga = sc.reduce((a, q) => a + q[1], 0);
    out.push(["title", `أداء الزلفي في ${hn} ${when}`]);
    if (one && sc.length) {
      const how = gf > ga ? `بتقدم الزلفي ${gf}-${ga}` : gf < ga ? `بتقدم ${x.opp} ${ga}-${gf}` : `بالتعادل ${gf}-${ga}`;
      out.push(["score", h === FIRST ? `انتهى الشوط الأول ${how}، والمباراة انتهت ${endedWith(x)}` : `${gf > ga ? `كسب الزلفي الشوط الثاني وحده ${gf}-${ga}` : gf < ga ? `خسر الزلفي الشوط الثاني وحده ${ga}-${gf}` : `انتهى الشوط الثاني وحده بالتعادل ${gf}-${ga}`}، والمباراة انتهت ${endedWith(x)}`]);
      const g = zGoals(list, h); if (g.length) out.push(["scorers", `أهداف الزلفي في الشوط: ${g.map(e => `${e.note === "own" ? "هدف عكسي" : e.name} (الدقيقة ${e.min}${e.note === "pen" ? " من ركلة جزاء" : ""}${e.assist ? `، صناعة ${e.assist}` : ""})`).join("، ")}`]);
      const og = oGoals(list, h); if (og.length) out.push(["against", `استقبل الزلفي ${N.goal(og.length)} في الدقيقة ${join(og.map(e => e.min))}`]);
    } else if (sc.length) {
      const w = sc.filter(q => q[0] > q[1]).length, d = sc.filter(q => q[0] === q[1]).length, l = sc.length - w - d, tg = known.reduce((a, q) => a + q.gf, 0);
      out.push(["goals", `سجل الزلفي ${N.goal(gf)} في ${hn}${tg ? ` (${pct(gf, tg)}% من أهدافه)` : ""}، واستقبل ${ga ? N.goal(ga) : "لا شيء"} في ${N.match(sc.length)}`]);
      out.push(["rec", h === FIRST ? `أنهى الشوط الأول متقدمًا ${N.recov(w)}، ومتعادلًا ${N.recov(d)}، ومتأخرًا ${N.recov(l)}` : `لو حُسب الشوط الثاني وحده: ${recWords({ w, d, l }, "الزلفي")}`]);
      if (h === FIRST) {
        const up = known.filter(q => { const s = halfScore(q, h); return s[0] > s[1]; }), dn = known.filter(q => { const s = halfScore(q, h); return s[0] < s[1]; });
        if (up.length) out.push(["keep", `من ${N.match(up.length)} تقدم فيها بالشوط الأول، ${up.filter(q => q.res === "w").length ? times(up.filter(q => q.res === "w").length, "فاز") : "لم يفز"}`]);
        if (dn.length) out.push(["back", `من ${N.match(dn.length)} تأخر فيها بالشوط الأول، ${dn.some(q => q.res !== "l") ? `عاد بنتيجة إيجابية ${N.recov(dn.filter(q => q.res !== "l").length)}` : "لم يعد بأي نتيجة إيجابية"}`]);
      } else {
        const late = zGoals(known).filter(e => parseInt(e.min, 10) > 75).length, bad = oGoals(known).filter(e => parseInt(e.min, 10) > 75).length;
        if (late || bad) out.push(["late", `بعد الدقيقة 75 ${late ? `سجل ${N.goal(late)}` : "لم يسجل"} و${bad ? `استقبل ${N.goal(bad)}` : "لم يستقبل أي هدف"}`]);
        const dec = known.filter(q => { const s = halfScore(q, FIRST); return q.res === "w" && s[0] <= s[1]; }).length; if (dec) out.push(["turn", `حسم الفوز ${N.recov(dec)} بعد أن أنهى الشوط الأول دون تقدم`]);
      }
      const top = tally(zGoals(known, h).filter(e => e.note !== "own").map(e => e.name)); if (top.length) out.push(["scorers", `أكثر من سجل للزلفي في ${hn}: ${names(top, 3)}`]);
      const as = tally(zGoals(known, h).map(e => e.assist)); if (as.length) out.push(["assists", `أكثر من صنع في ${hn}: ${names(as, 3)}`, true]);
      const cs = sc.filter(q => !q[1]).length; if (cs) out.push(["clean", `خرج من ${hn} بشباك نظيفة ${N.recov(cs)}`, true]);
      const best = known.slice().sort((a, b) => { const p = halfScore(a, h), q = halfScore(b, h); return (q[0] - q[1]) - (p[0] - p[1]) || q[0] - p[0]; })[0], bs = halfScore(best, h);
      if (bs[0] > bs[1]) out.push(["best", `أفضل ${h === FIRST ? "شوط أول" : "شوط ثانٍ"} له كان أمام ${best.opp} بنتيجة ${bs[0]}-${bs[1]}`, true]);
    }
    out.push(...lines("pos shots box big pass duel|where half cross drib long air def save corner foul card off", list, h));
    const a = tot(list, "إجمالي التسديدات", h), b = tot(list, "إجمالي التسديدات", other), p = tot(list, "الاستحواذ", h), q = tot(list, "الاستحواذ", other);
    if (a && b && p && q) { const u = one ? a.z : oneDp(a.z / a.n), v = one ? b.z : oneDp(b.z / b.n), P = oneDp(p.z / p.n), Q = oneDp(q.z / q.n), w = (m, n, hi, lo) => Number(m) > Number(n) ? hi : Number(m) < Number(n) ? lo : "بنفس الرقم"; out.push(["versus", `مقارنة ب${HALF_AR[other]}: التسديدات ${w(u, v, "أكثر", "أقل")} (${u} مقابل ${v})، والاستحواذ ${w(P, Q, "أعلى", "أقل")} (${P}% مقابل ${Q}%)`]); }
    if (h === SECOND) {
      const sb = list.flatMap(m => evs(m).filter(e => e.type === "sub" && e.side === m.side && goalHalf(e) === SECOND));
      if (one && sb.length) out.push(["subs", `تبديلات الزلفي في الشوط: ${sb.map(e => `${e.name} بدل ${e.out} (${e.min})`).join("، ")}`, true]);
    }
    return out.filter(f => f[1]);
  }

  function artHalves() {
    const list = scoped(), one = list.length === 1, out = [["title", `الزلفي بين الشوطين ${scopeWords(list)}`]], known = list.filter(x => halfScore(x, FIRST));
    const add = (h, k) => known.reduce((a, x) => a + halfScore(x, h)[k], 0);
    if (known.length) {
      const f = [add(FIRST, 0), add(FIRST, 1)], s = [add(SECOND, 0), add(SECOND, 1)];
      out.push(["goals", `سجل الزلفي ${f[0] ? N.goal(f[0]) : "لا شيء"} في الشوط الأول و${s[0] ? N.goal(s[0]) : "لا شيء"} في الثاني`]);
      out.push(["against", `استقبل ${f[1] ? N.goal(f[1]) : "لا شيء"} في الشوط الأول و${s[1] ? N.goal(s[1]) : "لا شيء"} في الثاني`]);
      if (f[0] - f[1] !== s[0] - s[1]) out.push(["best", `الشوط ${f[0] - f[1] > s[0] - s[1] ? "الأول" : "الثاني"} هو الأفضل للزلفي بفارق الأهداف`]);
    }
    [["pos", "الاستحواذ", "%"], ["shots", "إجمالي التسديدات", ""], ["sot", "التسديدات على المرمى", ""], ["box", "لمسات داخل منطقة الخصم", ""], ["big", "فرص محققة", ""], ["pass", "التمريرات الصحيحة", ""], ["duel", "صراعات ثنائية ناجحة", ""], ["corner", "الركنيات", ""], ["tackle", "الافتكاكات", "", 1], ["inter", "الاعتراضات", "", 1], ["clear", "التشتيتات", "", 1], ["save", "تصديات الحارس", "", 1], ["foul", "الأخطاء", "", 1], ["card", "بطاقات صفراء", "", 1]].forEach(([k, n, u, extra]) => {
      const a = tot(list, n, FIRST), b = tot(list, n, SECOND); if (!a || !b) return;
      const v = t => (one ? oneDp(t.z) : oneDp(t.z / t.n)) + u; out.push(["h-" + k, `${n}${one || k === "pos" ? "" : " (معدل)"}: ${v(a)} في الشوط الأول، ${v(b)} في الثاني`, Boolean(extra)]);
    });
    return out.length > 1 ? out : [["none", "ما فيه تفاصيل أشواط مسجلة لهذه الفترة"]];
  }

  function artTiming() {
    const all = scoped(), list = all.filter(x => halfScore(x, FIRST)), out = [["title", `متى يسجل الزلفي ومتى يستقبل ${scopeWords(all)}؟`]];
    if (!list.length) return [["none", "ما فيه أوقات أهداف مسجلة لهذه الفترة"]];
    const B = [["1 إلى 15", 0], ["16 إلى 30", 1], ["31 إلى نهاية الشوط الأول", 2], ["46 إلى 60", 3], ["61 إلى 75", 4], ["76 إلى نهاية المباراة", 5]], slot = e => { const m = parseInt(e.min, 10); return m > 90 ? 5 : Math.min(5, Math.floor((m - 1) / 15)); };
    const bins = g => { const c = [0, 0, 0, 0, 0, 0]; g.forEach(e => c[slot(e)]++); return c; }, z = bins(zGoals(list)), o = bins(oGoals(list)), tz = zGoals(list).length, to_ = oGoals(list).length;
    if (tz || to_) out.push(["bins", `الأهداف حسب الدقائق:\n${B.map(([n, i]) => `من ${n}: سجل ${z[i]}، استقبل ${o[i]}`).join("\n")}`]);
    const peak = (c, t) => { const m = Math.max(...c), k = c.map((v, i) => v === m ? B[i][0] : "").filter(Boolean); return m > 1 && k.length === 1 ? [k[0], m, pct(m, t)] : null; }, pz = peak(z, tz), po = peak(o, to_);
    if (pz) out.push(["peak", `أخطر فترات الزلفي من الدقيقة ${pz[0]}، وسجل فيها ${N.goal(pz[1])} (${pz[2]}%)`]);
    if (po) out.push(["weak", `أكثر فترة يستقبل فيها الأهداف من الدقيقة ${po[0]}، ${by(N.goalG(po[1]))}`]);
    const first = list.filter(x => opener(x)), mine = first.filter(x => opener(x).side === x.side), his = first.filter(x => opener(x).side !== x.side);
    if (mine.length) out.push(["open", `افتتح الزلفي التسجيل ${N.recov(mine.length)}، ${mine.some(x => x.res === "w") ? times(mine.filter(x => x.res === "w").length, "فاز منها") : "ولم يفز في أي منها"}`]);
    if (his.length) out.push(["behind", `سجل الخصم أولًا ${N.recov(his.length)}، ${his.some(x => x.res !== "l") ? `وتجنب الزلفي الخسارة ${N.recov(his.filter(x => x.res !== "l").length)}` : "وخسرها الزلفي كلها"}`]);
    const e = zGoals(list).sort((a, b) => parseInt(a.min, 10) - parseInt(b.min, 10))[0]; if (e) out.push(["fast", `أسرع هدف للزلفي سجله ${e.note === "own" ? "الخصم بالخطأ" : e.name} في الدقيقة ${e.min} أمام ${e.x.opp}`]);
    const late = zGoals(list).filter(g => parseInt(g.min, 10) >= 85); if (late.length) out.push(["late", `سجل ${N.goal(late.length)} من الدقيقة 85 فما بعد: ${late.slice(0, 4).map(g => `${g.note === "own" ? "هدف عكسي" : g.name} أمام ${g.x.opp}`).join("، ")}`]);
    return out;
  }

  function artAttack() {
    const list = scoped(), one = list.length === 1, r = rec(list), out = [["title", `هجوم الزلفي ${scopeWords(list)}`]];
    out.push(["goals", one ? `سجل الزلفي ${r.gf ? N.goal(r.gf) : "لا شيء"} في المباراة` : `سجل الزلفي ${N.goal(r.gf)} في ${N.match(r.n)}، بمعدل ${oneDp(r.gf / r.n)} في المباراة`]);
    const sh = tot(list, "إجمالي التسديدات"); { const own = zGoals(list).filter(e => e.note === "own").length, g = r.gf - own; if (sh && sh.n === r.n && g > 0) out.push(["rate", `حوّل الزلفي ${pct(g, sh.z)}% من تسديداته إلى أهداف (${g} من ${sh.z})`]); }
    const g = zGoals(list), top = tally(g.filter(e => e.note !== "own").map(e => e.name)), as = tally(g.map(e => e.assist));
    if (top.length) out.push(["scorers", `الهدافون: ${names(top, 5)}`]);
    if (as.length) out.push(["assists", `الصنّاع: ${names(as, 5)}`]);
    out.push(...lines("shots where box big|corner cross drib half off", list));
    const pen = g.filter(e => e.note === "pen").length; if (pen) out.push(["pen", `سجل من ركلات الجزاء ${N.goal(pen)}`, true]);
    if (!one) { const z = list.filter(x => !x.gf).length, m = list.filter(x => x.gf >= 3).length; out.push(["blank", z ? `لم يسجل في ${N.match(z)}` : "سجل في كل مبارياته"]); if (m) out.push(["three", `سجل 3 أهداف أو أكثر في ${N.match(m)}`]); }
    const ch = squadTop(list, a => a.get("chances_created")); if (ch.length) out.push(["chances", `أكثر من صنع الفرص: ${names(ch, 3)}`, true]);
    const st = squadTop(list, a => a.get("total_shots")); if (st.length) out.push(["shooters", `الأكثر تسديدًا: ${names(st, 3)}`, true]);
    const bx = squadTop(list, a => a.get("touches_opp_box")); if (bx.length) out.push(["boxers", `الأكثر لمسًا للكرة داخل منطقة الخصم: ${names(bx, 3)}`, true]);
    return out;
  }
  function artDefence() {
    const list = scoped(), one = list.length === 1, r = rec(list), cs = list.filter(x => !x.ga).length, out = [["title", `دفاع الزلفي ${scopeWords(list)}`]];
    out.push(["goals", one ? r.ga ? `استقبل الزلفي ${N.goal(r.ga)} في المباراة` : "خرج الزلفي بشباك نظيفة" : `استقبل الزلفي ${r.ga ? N.goal(r.ga) : "لا شيء"} في ${N.match(r.n)}، بمعدل ${oneDp(r.ga / r.n)} في المباراة`]);
    if (!one) out.push(["clean", cs ? `حافظ على نظافة شباكه في ${N.match(cs)} (${pct(cs, r.n)}%)` : "لم يخرج بشباك نظيفة"]);
    const sh = tot(list, "إجمالي التسديدات"), on = tot(list, "التسديدات على المرمى"); if (sh && on) out.push(["faced", one ? `واجه ${count(sh.o, "تسديدة واحدة", "تسديدتين", "تسديدات", "تسديدة")}، منها ${some(on.o)} على المرمى` : `معدل التسديدات عليه ${oneDp(sh.o / sh.n)} في المباراة، منها ${oneDp(on.o / on.n)} على المرمى`]);
    out.push(...lines("def duel air save|foul card", list));
    [["tk", "التدخلات", "tackles"], ["it", "اعتراض الكرة", "interceptions"], ["cl", "التشتيت", "clearances", 1], ["rc", "استعادة الكرة", "recoveries", 1], ["ar", "الكرات الهوائية", "aerials_won", 1], ["bl", "صد التسديدات", "shot_blocks", 1]].forEach(([k, n, f, extra]) => { const t = squadTop(list, a => a.get(f)); if (t.length) out.push(["p-" + k, `الأكثر في ${n}: ${names(t, 3)}`, Boolean(extra)]); });
    const pen = oGoals(list).filter(e => e.note === "pen").length; if (pen) out.push(["pen", `استقبل من ركلات الجزاء ${N.goal(pen)}`, true]);
    return out;
  }
  function artPassing() {
    const list = scoped(), out = [["title", `الاستحواذ والتمرير في الزلفي ${scopeWords(list)}`], ...lines("pos pass half long cross drib|", list)];
    if (list.length > 1) {
      const p = list.map(x => [x, cell(x, "الاستحواذ")]).filter(q => q[1]).sort((a, b) => b[1][0] - a[1][0]);
      if (p.length) { out.push(["max", `أعلى استحواذ له كان ${p[0][1][0]}% أمام ${p[0][0].opp}، وأقله ${p[p.length - 1][1][0]}% أمام ${p[p.length - 1][0].opp}`]);
        const more = p.filter(q => q[1][0] > 50).map(q => q[0]), less = p.filter(q => q[1][0] < 50).map(q => q[0]);
        if (more.length && less.length) out.push(["split", `عندما استحوذ أكثر من خصمه: ${recWords(rec(more), "")}. وعندما استحوذ أقل: ${recWords(rec(less), "")}`]); }
    }
    const min = list.length > 4 ? 3 : 1, ps = squadTop(list, a => a.get("accurate_passes")), th = squadTop(list, a => a.get("passes_into_final_third")), ac = squadTop(list, a => a.t.accurate_passes >= 20 * min ? pct(a.v.accurate_passes, a.t.accurate_passes) : 0, min);
    if (ps.length) out.push(["p-pass", `الأكثر تمريرًا: ${names(ps, 3)}`]);
    if (ac.length) out.push(["p-acc", `الأدق تمريرًا: ${ac.slice(0, 3).map(q => `${q[0]} (${q[1]}%)`).join("، ")}`]);
    if (th.length) out.push(["p-third", `الأكثر تمريرًا للثلث الأخير: ${names(th, 3)}`, true]);
    const dr = squadTop(list, a => a.get("dribbles_succeeded")); if (dr.length) out.push(["p-drib", `الأكثر مراوغة: ${names(dr, 3)}`, true]);
    return out.length > 1 ? out : [["none", "ما فيه أرقام تمرير مسجلة لهذه الفترة"]];
  }
  function artVenue() {
    if (S().scope === "match") return [["none", "اختر فترة أطول من مباراة واحدة"]];
    const list = scoped(), out = [["title", `الزلفي على أرضه وخارجها ${scopeWords(list)}`]], h = list.filter(x => x.home), a = list.filter(x => !x.home);
    [["h", "على أرضه", h], ["a", "خارج أرضه", a]].forEach(([k, n, l]) => {
      if (!l.length) return; const r = rec(l), sh = tot(l, "إجمالي التسديدات"), ps = tot(l, "الاستحواذ"), cs = l.filter(x => !x.ga).length;
      out.push([k + "rec", `${n} ${recWords(r, "الزلفي")} في ${N.match(r.n)}`], [k + "goals", `${n} ${r.gf ? `سجل ${N.goal(r.gf)}` : "لم يسجل"} و${r.ga ? `استقبل ${N.goal(r.ga)}` : "لم يستقبل أي هدف"}`]);
      if (cs) out.push([k + "cs", `${n} خرج بشباك نظيفة ${N.recov(cs)}`]);
      if (sh && ps) out.push([k + "st", `${n} يستحوذ بمعدل ${oneDp(ps.z / ps.n)}% ويسدد ${oneDp(sh.z / sh.n)} في المباراة`]);
      const b = l.filter(x => x.res === "w").sort((p, q) => (q.gf - q.ga) - (p.gf - p.ga) || q.gf - p.gf)[0]; if (b && l.length > 1) out.push([k + "big", `أكبر انتصار ${n} كان على ${b.opp} ${b.gf}-${b.ga}`, true]);
    });
    return out;
  }
  function artSubs() {
    const list = scoped(), out = [["title", `بدلاء الزلفي ${scopeWords(list)}`]], ev = list.flatMap(x => evs(x).filter(e => e.type === "sub" && e.side === x.side).map(e => ({ ...e, x })));
    if (!ev.length) return [["none", "ما فيه تبديلات مسجلة لهذه الفترة"]];
    const wit = new Set(ev.map(e => e.x.m.id)).size, rows = list.flatMap(x => x.team.filter(r => !r.start && r.played)), g = rows.filter(r => r.s.goals).map(r => [r.name, r.s.goals]), a = rows.filter(r => r.s.assists).map(r => [r.name, r.s.assists]);
    const add = l => { const o = {}; l.forEach(([n, v]) => { o[n] = (o[n] || 0) + v; }); return Object.entries(o).sort((p, q) => q[1] - p[1]); }, G = add(g), A = add(a), t = l => l.reduce((s, q) => s + q[1], 0);
    if (list.length === 1) out.push(["list", `التبديلات: ${ev.map(e => `${e.name} بدل ${e.out} (${e.min})`).join("، ")}`]);
    else { out.push(["n", `أجرى الزلفي ${count(ev.length, "تبديلًا واحدًا", "تبديلين", "تبديلات", "تبديلًا")} في ${N.match(wit)}، بمعدل ${oneDp(ev.length / wit)} في المباراة`]);
      const first = list.map(x => ev.filter(e => e.x === x).map(e => parseInt(e.min, 10)).sort((p, q) => p - q)[0]).filter(Boolean); out.push(["first", `متوسط أول تبديل عند الدقيقة ${Math.round(first.reduce((s, m) => s + m, 0) / first.length)}`]); }
    out.push(["goals", G.length ? `سجل البدلاء ${N.goal(t(G))}: ${names(G, 5)}${G.length > 5 ? " وغيرهم" : ""}` : "لم يسجل البدلاء أي هدف"]);
    if (A.length) out.push(["assists", `صنع البدلاء ${N.goal(t(A))}: ${names(A, 5)}${A.length > 5 ? " وغيرهم" : ""}`]);
    if (list.length > 1) { out.push(["most", `أكثر من دخل بديلًا: ${names(tally(ev.map(e => e.name)), 3)}`], ["off", `أكثر من خرج مستبدلًا: ${names(tally(ev.map(e => e.out)), 3)}`]); }
    const best = rows.filter(r => r.s.rating_title && r.s.minutes_played >= 10).sort((p, q) => q.s.rating_title - p.s.rating_title)[0]; if (best) out.push(["best", `أعلى تقييم لبديل: ${best.name} بـ${Number(best.s.rating_title).toFixed(1)} أمام ${best.x.opp}`]);
    return out;
  }
  function artCards() {
    const list = scoped(), one = list.length === 1, out = [["title", `بطاقات الزلفي وأخطاؤه ${scopeWords(list)}`]], ev = t => list.flatMap(x => evs(x).filter(e => e.type === t && e.side === x.side).map(e => ({ ...e, x })));
    out.push(...lines("card foul off|", list)); const y = ev("yellow"), r = ev("red");
    if (y.length) out.push(["y", one ? `البطاقات الصفراء للزلفي: ${y.map(e => `${e.name} (${e.min})`).join("، ")}` : `الأكثر إنذارًا: ${names(tally(y.map(e => e.name)), 5)}`]);
    if (r.length) out.push(["r", `حالات الطرد: ${r.map(e => `${e.name} أمام ${e.x.opp} (الدقيقة ${e.min})`).join("، ")}`]); else out.push(["r", `لم يتعرض أي لاعب من الزلفي للطرد`]);
    const f = squadTop(list, a => a.get("fouls")), w = squadTop(list, a => a.get("was_fouled")); if (f.length) out.push(["f", `الأكثر ارتكابًا للأخطاء: ${names(f, 3)}`]); if (w.length) out.push(["w", `الأكثر حصولًا على الأخطاء: ${names(w, 3)}`]);
    return out;
  }
  function artStars() {
    const list = scoped(), min = list.length >= 10 ? 5 : list.length >= 5 ? 3 : 1, out = [["title", `الأفضل في الزلفي ${scopeWords(list)}`]];
    [["g", "الهدافون", a => a.get("goals")], ["a", "صناعة الأهداف", a => a.get("assists")], ["r", "الأعلى تقييمًا", a => a.rating, 0, 1], ["c", "صناعة الفرص", a => a.get("chances_created")], ["s", "التسديد على المرمى", a => a.get("ShotsOnTarget")], ["d", "المراوغات الناجحة", a => a.get("dribbles_succeeded")], ["t", "التدخلات", a => a.get("tackles")], ["v", "استعادة الكرة", a => a.get("recoveries")], ["i", "اعتراض الكرة", a => a.get("interceptions"), 1], ["l", "التشتيت", a => a.get("clearances"), 1], ["p", "التمريرات الصحيحة", a => a.get("accurate_passes"), 1], ["u", "الالتحامات الناجحة", a => a.get("duel_won"), 1], ["m", "الأكثر لعبًا بالدقائق", a => a.get("minutes_played"), 1], ["k", "التصديات", a => a.get("saves"), 1]].forEach(([k, n, fn, extra, rate]) => {
      const t = squadTop(list, fn, rate ? min : 1); if (t.length) out.push([k, `${n}: ${rate ? t.slice(0, 3).map(q => `${q[0]} (${q[1].toFixed(list.length > 1 ? 2 : 1)})`).join("، ") : names(t, 3)}`, Boolean(extra)]);
    });
    return out;
  }
  function artYears() {
    const L = appearances().matches, cur = L.filter(x => x.season === SEASON && x.round), n = cur.length, prev = L.filter(x => x.season === PREV && x.round && Number(x.round) <= Math.max(...cur.map(q => Number(q.round))));
    if (!n || !prev.length) return [["none", "ما فيه مباريات كافية للمقارنة"]];
    const a = rec(cur), b = rec(prev), P = r => r.w * 3 + r.d, d = P(a) - P(b), cs = l => l.filter(x => !x.ga).length, out = [["title", `الزلفي بعد ${N.match(n)} في الدوري: هذا الموسم والموسم الماضي`]];
    out.push(["pts", `جمع ${N.point(P(a))} هذا الموسم مقابل ${P(b)} ${prev.length === n ? "في نفس الفترة من" : `من ${N.match(prev.length)} في`} الموسم الماضي${d ? `، بفارق ${d > 0 ? "إيجابي" : "سلبي"} قدره ${Math.abs(d)}` : ""}`]);
    out.push(["rec", `هذا الموسم ${recWords(a, "الزلفي")}، والموسم الماضي ${recWords(b, "")}`], ["gf", `سجل ${a.gf} هذا الموسم مقابل ${b.gf}، واستقبل ${a.ga} مقابل ${b.ga}`], ["cs", `الشباك النظيفة: ${cs(cur)} هذا الموسم مقابل ${cs(prev)}`]);
    [["pos", "الاستحواذ", "%"], ["shots", "إجمالي التسديدات", ""], ["sot", "التسديدات على المرمى", ""], ["big", "فرص محققة", ""], ["pass", "التمريرات الصحيحة", "", 1], ["corner", "الركنيات", "", 1], ["box", "لمسات داخل منطقة الخصم", "", 1]].forEach(([k, name, u, extra]) => { const p = tot(cur, name), q = tot(prev, name); if (p && q) out.push(["y-" + k, `معدل ${name}: ${oneDp(p.z / p.n)}${u} هذا الموسم مقابل ${oneDp(q.z / q.n)}${u}`, Boolean(extra)]); });
    return out;
  }
  // مقال حر: كل معلومات الأنواع الثانية في مكان واحد، والمستخدم يختار
  const FREE = [["match", "ملخص المباراة", x => x], ["half1"], ["half2"], ["halves"], ["timing"], ["attack"], ["defence"], ["passing"], ["venue"], ["subs"], ["cards"], ["stars"], ["team"], ["years"], ["lines"], ["preview"], ["player"]];
  function freeGroups() {
    return FREE.map(([k]) => [k, (ARTS.find(a => a[0] === k) || [])[1], factsOf(k).filter(f => f[0] !== "none" && f[0] !== "title").map(f => [`${k}:${f[0]}`, f[1], true])]).filter(g => g[2].length);
  }

  const ARTS = [["player", "مقال عن لاعب"], ["match", "ملخص مباراة"], ["half1", "أداء الشوط الأول"], ["half2", "أداء الشوط الثاني"], ["halves", "مقارنة الشوطين"], ["preview", "قبل المباراة"], ["team", "أرقام الفريق"], ["timing", "توقيت الأهداف"], ["attack", "الهجوم"], ["defence", "الدفاع"], ["passing", "الاستحواذ والتمرير"], ["stars", "الأفضل في الفريق"], ["subs", "البدلاء"], ["venue", "الأرض وخارجها"], ["cards", "البطاقات والأخطاء"], ["years", "مقارنة بالموسم الماضي"], ["lines", "الخطوط الدفاعية"], ["free", "مقال حر"]];
  const NO_SCOPE = ["player", "match", "preview", "team", "years", "lines"];
  function factsOf(k) {
    const st = S();
    if (k === "player") return artPlayer(player(), st.artPeriod);
    if (k === "match") { const L = appearances().matches; return artMatch(L.find(x => x.m.id === st.artMatch) || L[0]); }
    return { preview: artPreview, team: artTeam, lines: artLines, half1: () => artHalf(FIRST), half2: () => artHalf(SECOND), halves: artHalves, timing: artTiming, attack: artAttack, defence: artDefence, passing: artPassing, venue: artVenue, subs: artSubs, cards: artCards, stars: artStars, years: artYears }[k]();
  }
  function facts() {
    const st = S(); if (st.art !== "free") return factsOf(st.art);
    return [["title", "الزلفي بالأرقام"], ...freeGroups().flatMap(g => g[2])];
  }
  // الثالث true: معلومة إضافية لا تدخل المقال إلا باختيارها
  const picked = f => S().off[f[0]] === undefined ? !f[2] : !S().off[f[0]];
  function articleText() {
    const st = S();
    if (st.text != null) return st.text;
    return facts().filter(picked).map(f => f[1]).join("\n\n") + "\n\n#الزلفي #طواحين_نجد";
  }

  // ---------- مقارنة الزلفي بأي نادٍ من الدوري (assets/ext/clubs.json)
  let CLUBS = {};
  const CMP = [["all", "شامل"], ["results", "النتائج"], ["stats", "الإحصائيات"], ["goals", "الهدافين"], ["goal_assist", "الأعلى صناعة"], ["rating", "الأعلى تقييمًا"], ["_goals_and_goal_assist", "المساهمات"], ["total_att_assist", "صناعة الفرص"], ["h2h", "المواجهات المباشرة"]];
  const CMP_LIST = { goals: "هدافو الفريقين هذا الموسم", goal_assist: "الأعلى صناعة في الفريقين هذا الموسم", rating: "الأعلى تقييمًا في الفريقين هذا الموسم", _goals_and_goal_assist: "الأكثر مساهمة بالأهداف هذا الموسم", total_att_assist: "الأكثر صناعة للفرص هذا الموسم" };
  // [المفتاح، الاسم، الأفضل: 1 الأعلى، -1 الأقل، 0 بلا أفضلية، منازل، لاحقة، مختار من البداية]
  const CMP_STATS = [["rating_team", "تقييم الفريق", 1, 2, "", 1], ["possession_percentage_team", "الاستحواذ", 1, 1, "%", 1], ["ontarget_scoring_att_team", "تسديدات على المرمى في المباراة", 1, 1, "", 1], ["big_chance_team", "فرص محققة", 1, 0, "", 1], ["touches_in_opp_box_team", "لمسات داخل منطقة الخصم", 1, 0, "", 1], ["accurate_pass_team", "تمريرات صحيحة في المباراة", 1, 1, "", 1], ["clean_sheet_team", "شباك نظيفة", 1, 0, "", 1], ["total_tackle_team", "تدخلات في المباراة", 1, 1, "", 1], ["interception_team", "اعتراضات في المباراة", 1, 1, "", 1], ["corner_taken_team", "ركنيات", 1, 0, "", 1],
    ["big_chance_missed_team", "فرص محققة ضائعة", -1, 0, ""], ["accurate_long_balls_team", "كرات طويلة ناجحة في المباراة", 1, 1, ""], ["accurate_cross_team", "عرضيات ناجحة في المباراة", 1, 1, ""], ["_set_piece_goals_team", "أهداف من كرات ثابتة", 1, 0, ""], ["_set_piece_goals_conceded_team", "أهداف عليه من كرات ثابتة", -1, 0, ""], ["penalty_won_team", "ركلات جزاء له", 1, 0, ""], ["penalty_conceded_team", "ركلات جزاء عليه", -1, 0, ""], ["effective_clearance_team", "تشتيتات في المباراة", 0, 1, ""], ["poss_won_att_3rd_team", "استعادة الكرة في الثلث الأخير", 1, 1, ""], ["saves_team", "تصديات في المباراة", 0, 1, ""], ["fk_foul_lost_team", "أخطاء في المباراة", -1, 1, ""], ["total_yel_card_team", "بطاقات صفراء", -1, 0, ""], ["total_red_card_team", "بطاقات حمراء", -1, 0, ""]];
  const ZERO_OK = ["penalty_won_team", "penalty_conceded_team", "total_red_card_team", "_set_piece_goals_team", "_set_piece_goals_conceded_team", "clean_sheet_team"]; // المصدر لا يذكر من رقمه صفر
  const rivals = () => (APP_DATA.standings || []).map(r => r.club).filter(c => c !== ZULFI && CLUBS[c]);
  function rival() {
    const st = S(), all = rivals(), n = APP_DATA.nextMatch || {}, nx = n.home === ZULFI ? n.away : n.home;
    if (!all.includes(st.club)) st.club = all.includes(nx) ? nx : all[0];
    return st.club;
  }
  const cres = c => ((CLUBS[c] || {}).results || []).map(([day, home, opp, gf, ga]) => ({ day, home: Boolean(home), opp, gf, ga, res: gf > ga ? "w" : gf < ga ? "l" : "d" }));
  const wdl = l => { const r = rec(l); return `${r.w} فوز، ${r.d} تعادل، ${r.l} خسارة`; };
  // صف: [المفتاح، الاسم، قيمة الزلفي، قيمة الخصم، من الأفضل (1 الزلفي، -1 الخصم، 0)، مختار من البداية]
  function cmpRows(kind) {
    const o = rival(), a = tableRow(ZULFI) || {}, b = tableRow(o) || {}, A = CLUBS[ZULFI] || { stats: {}, players: {} }, B = CLUBS[o] || { stats: {}, players: {} }, out = [];
    const win = (x, y, dir) => !dir || x === y || isNaN(x) || isNaN(y) ? 0 : (x > y) === (dir > 0) ? 1 : -1;
    const num = (k, l, x, y, dir, on = true, show = String) => out.push([k, l, show(x), show(y), win(Number(x), Number(y), dir), on]);
    const stat = ([k, l, dir, dp, u, on]) => { const f = C => C.stats[k] ? C.stats[k][0] : ZERO_OK.includes(k) ? 0 : null, x = f(A), y = f(B); if (x == null || y == null) return; num(k, l, x, y, dir, Boolean(on), v => Number(v).toFixed(dp) + u); };
    const topOf = (C, k) => { const l = C.players[k] || []; return l.length ? `${l[0][0]} (${k === "rating" ? l[0][1].toFixed(2) : l[0][1]})` : "-"; };
    const best = (k, l) => out.push([k, l, topOf(A, k), topOf(B, k), win(((A.players[k] || [])[0] || [])[1], ((B.players[k] || [])[0] || [])[1], 1), true]);
    const ra = cres(ZULFI), rb = cres(o), both = ra.length && rb.length;
    if (kind === "all" || kind === "results") {
      num("pos", "المركز", a.pos, b.pos, -1); num("pts", "النقاط", a.pts, b.pts, 1);
      num("w", "الفوز", a.w, b.w, 1); num("d", "التعادل", a.d, b.d, 0); num("l", "الخسارة", a.l, b.l, -1);
      num("gf", "الأهداف له", a.gf, b.gf, 1); num("ga", "الأهداف عليه", a.ga, b.ga, -1);
    }
    if (kind === "all") { ["clean_sheet_team", "possession_percentage_team", "rating_team"].forEach(k => stat(CMP_STATS.find(s => s[0] === k))); best("goals", "الهداف"); best("goal_assist", "الأعلى صناعة"); best("rating", "الأعلى تقييمًا"); }
    if (kind === "results" && both) {
      const pts = l => l.reduce((s, x) => s + (x.res === "w" ? 3 : x.res === "d" ? 1 : 0), 0), two = (k, l, f, on) => { const x = f(ra), y = f(rb); out.push([k, l, x[0], y[0], win(x[1], y[1], 1), on]); };
      two("five", "نقاط آخر 5 مباريات", l => [String(pts(l.slice(0, 5))), pts(l.slice(0, 5))], true);
      two("home", "نقاطه على أرضه", l => [String(pts(l.filter(x => x.home))), pts(l.filter(x => x.home))], true);
      two("away", "نقاطه خارج أرضه", l => [String(pts(l.filter(x => !x.home))), pts(l.filter(x => !x.home))], true);
      const big = (l, r) => l.filter(x => x.res === r).sort((p, q) => Math.abs(q.gf - q.ga) - Math.abs(p.gf - p.ga) || q.gf + q.ga - p.gf - p.ga)[0], say = x => x ? `${Math.max(x.gf, x.ga)}-${Math.min(x.gf, x.ga)} ${x.res === "w" ? "على" : "من"} ${x.opp}` : "";
      out.push(["bigw", "أكبر فوز", say(big(ra, "w")) || "لم يفز", say(big(rb, "w")) || "لم يفز", 0, true], ["bigl", "أكبر خسارة", say(big(ra, "l")) || "لم يخسر", say(big(rb, "l")) || "لم يخسر", 0, true]);
      two("run", "مباريات متتالية بلا خسارة", l => { const n = streak(l, x => x.res !== "l"); return [String(n), n]; }, false);
      two("blank", "مباريات لم يسجل فيها", l => { const n = l.filter(x => !x.gf).length; return [String(n), -n]; }, false);
      const opp = new Set(rb.map(x => x.opp + x.home)), sh = ra.filter(x => x.opp !== o && opp.has(x.opp + x.home)), keys = new Set(sh.map(x => x.opp + x.home)), sb = rb.filter(x => keys.has(x.opp + x.home));
      if (sh.length > 2) out.push(["same", `نقاط أمام نفس الخصوم (${N.match(sh.length)})`, String(pts(sh)), String(pts(sb)), win(pts(sh), pts(sb), 1), false]);
    }
    if (kind === "stats") { num("gpm", "أهداف في المباراة", a.gf / a.p, b.gf / b.p, 1, true, v => Number(v).toFixed(1)); num("gapm", "أهداف عليه في المباراة", a.ga / a.p, b.ga / b.p, -1, true, v => Number(v).toFixed(1)); CMP_STATS.forEach(stat); }
    return out;
  }
  const h2h = () => appearances().matches.filter(x => x.opp === rival());
  function cmpData() {
    const st = S(), kind = st.cmp, o = rival();
    if (CMP_LIST[kind]) { const f = c => ((CLUBS[c] || { players: {} }).players[kind] || []).map(p => [p[0], kind === "rating" ? p[1].toFixed(2) : String(p[1]), p[2]]); return { title: CMP_LIST[kind], lists: [f(ZULFI), f(o)] }; }
    if (kind === "h2h") {
      const l = h2h(), r = rec(l); return { title: l.length ? `مواجهات الفريقين منذ موسم ${l[l.length - 1].season}` : "المواجهات المباشرة", games: l, rows: l.length ? [["w", "الفوز", String(r.w), String(r.l), Math.sign(r.w - r.l), true], ["g", "الأهداف", String(r.gf), String(r.ga), Math.sign(r.gf - r.ga), true]] : [] };
    }
    const rows = cmpRows(kind); return { title: { all: `مقارنة شاملة، موسم ${SEASON}`, results: `النتائج في الدوري، موسم ${SEASON}`, stats: `إحصائيات الفريقين، موسم ${SEASON}` }[kind], all: rows, rows: rows.filter(r => { const k = kind + ":" + r[0]; return st.cmpOn[k] === undefined ? r[5] : st.cmpOn[k]; }) };
  }
  function cmpText() {
    const o = rival(), d = cmpData(), z = d.rows || [], up = z.filter(r => r[4] > 0).length, dn = z.filter(r => r[4] < 0).length, L = [`الزلفي × ${o} | ${d.title}`];
    if (d.lists) [ZULFI, o].forEach((c, i) => L.push(`${c}:\n` + (d.lists[i].map((p, n) => `${n + 1}- ${p[0]}: ${p[1]}`).join("\n") || "لا توجد أرقام")));
    else if (d.games) {
      if (!d.games.length) L.push(`لا توجد مواجهات مسجلة بين الفريقين منذ موسم ${PREV}`);
      else L.push(`التقى الفريقان ${N.recov(d.games.length)}، ${recWords(rec(d.games), "الزلفي")}`, d.games.map(x => `• ${x.m.date}: الزلفي ${x.gf}-${x.ga} ${o}${x.cup ? " (الكأس)" : ""}`).join("\n"));
    } else {
      L.push(z.map(r => `• ${r[1]}: الزلفي ${r[2]} | ${o} ${r[3]}`).join("\n"));
      if (up + dn > 2) L.push(up === dn ? `الفريقان متساويان في عدد الأرقام المتفوق فيها (${up} لكل فريق)` : `${up > dn ? "الزلفي" : o} يتفوق في ${count(Math.max(up, dn), "رقم واحد", "رقمين", "أرقام", "رقمًا")} من أصل ${z.length} في هذه المقارنة`);
    }
    return L.join("\n\n") + "\n\n#الزلفي #طواحين_نجد";
  }
  async function drawClubs(cv) {
    const st = S(), size = st.size, wide = size === "wide", story = size === "story", o = rival(), d = cmpData();
    const { c, W, H } = await base(cv, size, st.photo, H0(size)); if (st.photo) { c.fillStyle = "rgba(11,11,14,.78)"; c.fillRect(0, 0, W, H); }
    const logos = await Promise.all([ZULFI, o].map(n => img((tableRow(n) || {}).logo))), ls = wide ? 120 : 170, ly = story ? 320 : wide ? 48 : 170, cx = [W * .75, W * .25];
    c.textAlign = "center";
    [ZULFI, o].forEach((n, i) => { const g = logos[i]; if (g) { const k = Math.min(ls / g.width, ls / g.height); c.drawImage(g, cx[i] - g.width * k / 2, ly + (ls - g.height * k) / 2, g.width * k, g.height * k); } fit(c, n, wide ? 40 : 50, 900, W * .4, 26); c.fillStyle = i ? "#fff" : "#FF7A2E"; c.fillText(n, cx[i], ly + ls + (wide ? 46 : 62)); });
    font(c, 54, 900); c.fillStyle = "#A9A9B2"; c.fillText("×", W / 2, ly + ls / 2 + 18);
    let y = ly + ls + (wide ? 66 : 92); const bh = wide ? 56 : 70, bottom = H - (story ? 240 : wide ? 92 : 108);
    rr(c, 64, y, W - 128, bh, 22); c.fillStyle = "#E85F12"; c.fill(); fit(c, d.title, wide ? 28 : 32, 800, W - 190, 20); c.fillStyle = "#0B0B0E"; c.fillText(d.title, W / 2, y + bh * .66); y += bh + 20;
    const box = (x, yy, w, h) => { rr(c, x, yy, w, h, 20); c.fillStyle = "rgba(33,33,39,.94)"; c.fill(); c.strokeStyle = "#34343D"; c.lineWidth = 2; c.stroke(); };
    if (d.lists) {
      const n = Math.max(1, ...d.lists.map(l => l.length)), gap = 14, h = Math.min(120, (bottom - y - gap * (n - 1)) / n), w = (W - 128 - 24) / 2;
      d.lists.forEach((l, i) => l.forEach((p, q) => { const x = i ? 64 : 64 + w + 24, yy = y + q * (h + gap), m = yy + h / 2, k = Math.min(1, h / 90); box(x, yy, w, h); c.textAlign = "left"; c.direction = "ltr"; font(c, 44 * k, 900); c.fillStyle = q ? "#fff" : "#FF7A2E"; const vw = c.measureText(p[1]).width; c.fillText(p[1], x + 22, m + 15 * k); c.direction = "rtl"; c.textAlign = "right"; fit(c, p[0], Math.round(34 * k), 800, w - vw - 62, 16); c.fillStyle = "#fff"; c.fillText(p[0], x + w - 22, m + 12 * k); }));
    } else {
      const games = (d.games || []).slice(0, wide ? 4 : 7), rows = d.rows || [], n = rows.length + games.length, cols = wide && n > 6 ? 2 : 1, per = Math.ceil(n / cols), gap = 12, h = Math.min(104, (bottom - y - gap * (per - 1)) / Math.max(1, per)), w = (W - 128 - 24 * (cols - 1)) / cols, k = Math.min(1, h / 60);
      const at = i => [64 + (cols - 1 - Math.floor(i / per)) * (w + 24), y + (i % per) * (h + gap)];
      rows.forEach((r, i) => { const [x, yy] = at(i), m = yy + h / 2, long = r[2].length > 9 || r[3].length > 9, side = long ? .34 : .24; box(x, yy, w, h); c.textAlign = "center";
        c.direction = "rtl"; fit(c, r[1], Math.round(30 * k), 700, w * (1 - 2 * side) - 16, 13); c.fillStyle = "#C9C9D1"; c.fillText(r[1], x + w / 2, m + 10 * k);
        [[r[2], x + w * (1 - side / 2), r[4] > 0], [r[3], x + w * side / 2, r[4] < 0]].forEach(([v, px, on]) => { c.direction = long ? "rtl" : "ltr"; fit(c, v, Math.round((long ? 28 : 42) * k), 900, w * side - 24, 13); c.fillStyle = on ? "#FF7A2E" : "#fff"; c.fillText(v, px, m + (long ? 10 : 15) * k); }); });
      games.forEach((g, j) => { const [x, yy] = at(rows.length + j), m = yy + h / 2; box(x, yy, w, h); c.textAlign = "center"; c.direction = "rtl"; font(c, Math.round(27 * k), 700); c.fillStyle = "#C9C9D1"; c.fillText(g.m.date + (g.cup ? "، الكأس" : ""), x + w * .5, m + 9 * k); font(c, Math.round(44 * k), 900); c.fillStyle = g.res === "w" ? "#FF7A2E" : "#fff"; c.fillText(String(g.gf), x + w * .88, m + 15 * k); c.fillStyle = g.res === "l" ? "#FF7A2E" : "#fff"; c.fillText(String(g.ga), x + w * .12, m + 15 * k); });
      if (!n) { font(c, 36, 700); c.fillStyle = "#C9C9D1"; c.fillText("لا توجد أرقام لهذه المقارنة", W / 2, y + 120); }
    }
    foot(c, W, H, size);
  }
  const H0 = size => SIZES[size][1];
  function viewClubs() {
    if (!rivals().length || !CLUBS[ZULFI]) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">تعذر فتح أرقام الأندية. حدّث الصفحة بعد شوي.</div>`;
    const st = S(), o = rival(), d = cmpData(), cell_ = (v, on) => `<span class="font-black text-sm break-words ${on ? "text-[#FF7A2E]" : "text-white"}">${esc(v)}</span>`;
    const head = `<div class="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center py-2">${[ZULFI, "", o].map(c => c ? `<div class="flex flex-col items-center gap-2 min-w-0"><img src="${esc((tableRow(c) || {}).logo)}" alt="" class="w-14 h-14 object-contain" /><b class="text-sm">${esc(c)}</b></div>` : `<span class="text-[#A9A9B2] font-black">×</span>`).join("")}</div>`;
    const body = d.lists ? `<div class="grid grid-cols-2 gap-3">${d.lists.map(l => `<div class="space-y-2 min-w-0">${l.map((p, i) => `<div class="p-3 rounded-xl bg-[#212127] border border-[#34343D] flex items-center justify-between gap-2"><span class="min-w-0"><b class="block text-[13px] break-words">${esc(p[0])}</b><small class="text-[#A9A9B2]">${p[2] ? esc(N.match(p[2])) : ""}</small></span>${cell_(p[1], !i)}</div>`).join("") || `<p class="text-xs text-[#A9A9B2]">ما فيه أرقام مسجلة</p>`}</div>`).join("")}</div>`
      : `<div class="space-y-2">${(d.rows || []).map(r => `<div class="grid grid-cols-[1fr_1.2fr_1fr] items-center gap-2 text-center p-3 rounded-xl bg-[#212127] border border-[#34343D]">${cell_(r[2], r[4] > 0)}<span class="text-xs text-[#C9C9D1]">${esc(r[1])}</span>${cell_(r[3], r[4] < 0)}</div>`).join("")}
        ${(d.games || []).map(g => `<div class="grid grid-cols-[1fr_1.2fr_1fr] items-center gap-2 text-center p-3 rounded-xl bg-[#212127] border border-[#34343D]">${cell_(g.gf, g.res === "w")}<span class="text-xs text-[#C9C9D1]">${esc(g.m.date)}${g.cup ? "، الكأس" : ""}</span>${cell_(g.ga, g.res === "l")}</div>`).join("")}
        ${d.games && !d.games.length ? `<p class="text-sm text-[#A9A9B2] text-center py-4">ما فيه مواجهات مسجلة بين الفريقين منذ موسم ${PREV}.</p>` : ""}</div>`;
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">
      <div>${lab("قارن الزلفي مع")}${sel("nzStudio.set('club', this.value)", rivals().map(c => opt(c, c, c === o)).join(""))}</div>
      <div>${lab("نوع المقارنة")}<div class="flex flex-wrap gap-2">${CMP.map(([k, n]) => chip(st.cmp === k, `nzStudio.set('cmp','${k}')`, n)).join("")}</div></div>
      ${head}${body}
      ${d.all ? `<div>${lab(`الأرقام في المقارنة (${d.rows.length})`)}<div class="flex flex-wrap gap-2">${d.all.map(r => chip(d.rows.includes(r), `nzStudio.cmpKey('${st.cmp}:${r[0]}', ${!d.rows.includes(r)})`, esc(r[1]))).join("")}</div></div>` : ""}
      <div>${lab("النص")}<textarea id="studioText" rows="10" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(cmpText())}</textarea>
        <button type="button" onclick="nzStudio.copy()" class="mt-2 w-full min-h-[44px] btn-nz-outline text-sm">نسخ النص</button></div>
      <p class="text-xs text-[#A9A9B2]">${st.cmp === "h2h" ? `المواجهات المسجلة عندنا منذ موسم ${PREV}، وتشمل الكأس.` : "الأرقام من مباريات الدوري هذا الموسم، والأفضل باللون البرتقالي."}</p></div>${preview()}</div>`;
  }

  // ---------- الرسم
  const SIZES = { post: [1080, 1350, "منشور"], story: [1080, 1920, "ستوري"], wide: [1600, 900, "إكس"] };
  const IMG = {};
  function img(src) {
    if (!src) return Promise.resolve(null);
    if (!IMG[src]) IMG[src] = new Promise(res => { const i = new Image(); if (/^https?:/.test(src)) i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
    return IMG[src];
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
  function cover(c, i, x, y, w, h, top) {
    const k = Math.max(w / i.width, h / i.height), iw = i.width * k, ih = i.height * k;
    c.drawImage(i, x + (w - iw) / 2, y + (h - ih) * (top == null ? .5 : top), iw, ih);
  }
  function font(c, px, w) { c.font = `${w || 800} ${px}px Cairo, sans-serif`; }
  function fit(c, t, px, w, max, min) { do font(c, px, w); while (c.measureText(t).width > max && (px -= 2) > (min || 18)); return px; }
  function wrap(c, t, max) {
    const out = []; t.split("\n").forEach(line => { let cur = ""; line.split(" ").forEach(w => { const n = cur ? cur + " " + w : w; if (c.measureText(n).width > max && cur) { out.push(cur); cur = w; } else cur = n; }); out.push(cur); }); return out;
  }
  async function base(cv, size, photo, ph) {
    const [W, H] = SIZES[size]; cv.width = W; cv.height = H;
    const c = cv.getContext("2d"); c.direction = "rtl"; c.textAlign = "right"; c.textBaseline = "alphabetic";
    c.fillStyle = "#0B0B0E"; c.fillRect(0, 0, W, H);
    const pic = photo && await img(photo);
    if (pic) {
      cover(c, pic, 0, 0, W, ph, .2);
      const g = c.createLinearGradient(0, 0, 0, ph); g.addColorStop(0, "rgba(11,11,14,.55)"); g.addColorStop(.35, "rgba(11,11,14,.1)"); g.addColorStop(1, "#0B0B0E"); c.fillStyle = g; c.fillRect(0, 0, W, ph + 2);
    } else {
      const g = c.createRadialGradient(W, 0, 0, W, 0, W * .95); g.addColorStop(0, "rgba(232,95,18,.42)"); g.addColorStop(1, "rgba(232,95,18,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    const logo = await img(APP_DATA.siteConfig && APP_DATA.siteConfig.customLogo);
    const top = size === "story" ? 150 : 56;
    if (logo) c.drawImage(logo, 60, top - 14, 128, 128);
    return { c, W, H, pic, top };
  }
  function foot(c, W, H, size) {
    const y = H - (size === "story" ? 170 : 52); font(c, 26, 700); c.fillStyle = "#A9A9B2"; c.textAlign = "right"; c.fillText("طواحين نجد", W - 64, y);
    c.textAlign = "left"; c.direction = "ltr"; c.fillText("@najdzulfi", 64, y); c.direction = "rtl"; c.textAlign = "right";
  }
  const threeSeasons = p => S().period === "all" && seasonsOf(p).length > 0;
  const career = p => S().period === "career" && p.career;
  const seasonTotals = p => { const t = k => seasonsOf(p).reduce((a, r) => a + r[k], 0); return [N.match(t("n")), N.goalG(t("goals")), N.assist(t("assists"))]; };
  function drawSeasons(c, p, W, y, bottom, wide) {
    const bh = 76, gap = 18, list = seasonsOf(p), n = list.length, h = Math.min(230, (bottom - y - bh - 24 - gap * (n - 1)) / n), line = seasonTotals(p).join(" · ");
    rr(c, 64, y, W - 128, bh, 24); c.fillStyle = "#E85F12"; c.fill(); fit(c, line, 32, 800, W - 190, 20); c.fillStyle = "#0B0B0E"; c.textAlign = "center"; c.fillText(line, W / 2, y + 50); y += bh + 24;
    list.forEach(r => {
      rr(c, 64, y, W - 128, h, 28); c.fillStyle = "rgba(33,33,39,.94)"; c.fill(); c.strokeStyle = "#34343D"; c.lineWidth = 2; c.stroke();
      const mid = y + h / 2, tw = wide ? 420 : 320, k = Math.min(1, h / 165); c.textAlign = "right"; c.direction = "rtl";
      font(c, 40 * k, 900); c.fillStyle = "#FF7A2E"; c.fillText("موسم " + r.season, W - 96, mid - 30 * k);
      fit(c, r.club, 32 * k, 800, tw, 14); c.fillStyle = "#fff"; c.fillText(r.club, W - 96, mid + 14 * k);
      fit(c, r.comp, 24 * k, 700, tw, 14); c.fillStyle = "#C9C9D1"; c.fillText(r.comp, W - 96, mid + 52 * k);
      const cells = [["المباريات", r.n], ["الأهداف", r.goals], ["صناعة", r.assists], ["التقييم", r.rating]], area = W - 128 - tw - 70, cw = area / 4;
      c.textAlign = "center";
      cells.forEach(([l, v], q) => { const cx = 84 + area - cw * (q + .5); c.direction = "ltr"; font(c, 48 * k, 900); c.fillStyle = "#fff"; c.fillText(String(v), cx, mid + 6 * k); c.direction = "rtl"; font(c, 24 * k, 700); c.fillStyle = "#C9C9D1"; c.fillText(l, cx, mid + 48 * k); });
      y += h + gap;
    });
    c.textAlign = "right";
  }
  async function drawStats(cv) {
    const st = S(), p = player(), rows = rowsFor(p, st.period, st.match), a = totals(p, st.period, rows), size = st.size, wide = size === "wide";
    const { c, W, H, top } = await base(cv, size, st.photo, wide ? SIZES.wide[1] : size === "story" ? 1000 : 640);
    if (wide && st.photo) { c.fillStyle = "rgba(11,11,14,.72)"; c.fillRect(0, 0, W, H); }
    const X = W - 64; let y;
    const head = !st.photo && await img(p.photo), hs = wide ? 230 : 250, hy = wide ? 60 : size === "story" ? 330 : 190;
    if (head) { c.save(); rr(c, X - hs, hy, hs, hs, 40); c.clip(); c.fillStyle = "#D9DADF"; c.fillRect(X - hs, hy, hs, hs); cover(c, head, X - hs, hy, hs, hs, 0); c.restore(); }
    const tx = head ? X - hs - 36 : X, room = tx - (wide ? 230 : 64);
    y = st.photo ? (wide ? 150 : size === "story" ? 850 : 520) : hy + 62;
    font(c, 30, 700); c.fillStyle = "#FF8A45"; c.fillText([p.pos, /^\d+$/.test(p.num || "") && "رقم " + p.num, p.matches && p.nat, p.matches && p.age + " سنة"].filter(Boolean).join(" · "), tx, y);
    fit(c, nameOf(p), 78, 900, room, 40); c.fillStyle = "#fff"; c.fillText(nameOf(p), tx, y + 84);
    fit(c, periodTitle(st.period, rows), 32, 700, room, 22); c.fillStyle = "#D3D3DA"; c.fillText(periodTitle(st.period, rows), tx, y + 140);
    y = st.photo ? y + 185 : hy + hs + 46;
    if (st.period === "match" && rows[0]) {
      const x = rows[0].x, bh = 84; rr(c, 64, y, W - 128, bh, 24); c.fillStyle = "#E85F12"; c.fill();
      const line = `${x.club ? x.club + ": " : ""}${resultWords(x)}${x.round ? ` · الجولة ${x.round}` : ""}${a.rating ? ` · التقييم ${a.rating.toFixed(1)}` : ""}`; fit(c, line, 34, 800, W - 190, 22); c.fillStyle = "#0B0B0E"; c.textAlign = "center"; c.fillText(line, W / 2, y + 55); c.textAlign = "right"; y += bh + 24;
    } else if (threeSeasons(p)) {
      drawSeasons(c, p, W, y, H - (size === "story" ? 240 : 108), wide); foot(c, W, H, size); return;
    } else if (a.n) {
      const line = career(p) ? "مع كل أنديته" : `${N.match(a.n)}${a.covered && a.covered < a.n ? ` · الأرقام التفصيلية من ${a.covered} منها` : a.rating ? ` · متوسط التقييم ${a.rating.toFixed(2)}` : ""}`; const bh = 76; rr(c, 64, y, W - 128, bh, 24); c.fillStyle = "#E85F12"; c.fill(); font(c, 32, 800); c.fillStyle = "#0B0B0E"; c.textAlign = "center"; c.fillText(line, W / 2, y + 50); c.textAlign = "right"; y += bh + 24;
    }
    const keys = !a.n ? [] : career(p) || chosenKeys(p, a).map(k => [BY_KEY[k][1], BY_KEY[k][2](a)]).filter(k => k[1] !== ""), cols = wide ? Math.min(5, Math.max(3, Math.ceil(keys.length / 2))) : keys.length <= 4 ? 2 : 3, rn = Math.ceil(keys.length / cols), gap = 18;
    const bottom = H - (size === "story" ? 240 : 108), bw = (W - 128 - gap * (cols - 1)) / cols, bhh = Math.min(size === "story" ? 220 : 210, (bottom - y - gap * (rn - 1)) / Math.max(1, rn));
    keys.forEach((k, i) => {
      const cx = X - (i % cols) * (bw + gap) - bw, cy = y + Math.floor(i / cols) * (bhh + gap);
      rr(c, cx, cy, bw, bhh, 28); c.fillStyle = "rgba(33,33,39,.94)"; c.fill(); c.strokeStyle = "#34343D"; c.lineWidth = 2; c.stroke();
      const v = k[1]; c.textAlign = "center"; c.direction = "ltr"; fit(c, v, Math.min(72, bhh * .42), 900, bw - 30, 26); c.fillStyle = i < 2 ? "#FF7A2E" : "#fff"; c.fillText(v, cx + bw / 2, cy + bhh * .54);
      c.direction = "rtl"; fit(c, k[0], 28, 700, bw - 26, 18); c.fillStyle = "#C9C9D1"; c.fillText(k[0], cx + bw / 2, cy + bhh * .82); c.textAlign = "right";
    });
    if (!a.n) { font(c, 38, 700); c.fillStyle = "#C9C9D1"; c.textAlign = "center"; c.fillText("ما فيه أرقام مسجلة في هذه الفترة", W / 2, y + 120); }
    foot(c, W, H, size);
  }
  async function drawArticle(cv) {
    const st = S(), size = st.size, wide = size === "wide", ph = wide ? 900 : size === "story" ? 800 : 480;
    const parts = articleText().replace(/#\S+/g, "").trim().split(/\n\s*\n/).map(s => s.trim()).filter(Boolean), title = parts.shift() || "";
    const { c, W, H } = await base(cv, size, st.photo, ph);
    if (wide && st.photo) { c.fillStyle = "rgba(11,11,14,.78)"; c.fillRect(0, 0, W, H); }
    const X = W - 64, bottom = H - (size === "story" ? 250 : 120); let y0 = st.photo && !wide ? ph - 90 : size === "story" ? 360 : wide ? 110 : 150;
    const head = st.art === "player" && !st.photo && await img(player().photo); let tr = X;
    if (head) { const hs = wide ? 150 : 190; c.save(); rr(c, X - hs, y0 - 70, hs, hs, 34); c.clip(); c.fillStyle = "#D9DADF"; c.fillRect(X - hs, y0 - 70, hs, hs); cover(c, head, X - hs, y0 - 70, hs, hs, 0); c.restore(); tr = X - hs - 32; }
    font(c, wide ? 46 : 52, 900); c.fillStyle = "#fff"; const tl = wrap(c, title, tr - (st.photo && !wide ? 64 : 215)); let y = y0; tl.forEach(l => { c.fillText(l, tr, y); y += wide ? 62 : 70; });
    y = Math.max(y, head ? y0 + (wide ? 100 : 140) : 0) + 30;
    let px = 40, lines; const gap = () => px * .85, total = () => { font(c, px, 600); lines = parts.map(p => wrap(c, p, W - 170)); return lines.reduce((s, l) => s + l.length * px * 1.6, 0) + gap() * (lines.length - 1); };
    while (total() > bottom - y && px > 16) px--;
    const tip = document.getElementById("studioTip"); if (tip) tip.hidden = px >= 22;
    lines.forEach(l => { c.fillStyle = "#E85F12"; rr(c, X - 6, y + 4, 6, l.length * px * 1.6 - 8, 3); c.fill(); font(c, px, 600); c.fillStyle = "#EDEDF1"; l.forEach(t => { c.fillText(t, X - 30, y + px * 1.12); y += px * 1.6; }); y += gap(); });
    foot(c, W, H, size);
  }
  let drawNo = 0;
  async function draw() {
    const cv = document.getElementById("studioCanvas"); if (!cv || !ready) return;
    const no = ++drawNo, off = document.createElement("canvas");
    try { await Promise.all([600, 700, 800, 900].map(w => document.fonts.load(`${w} 40px Cairo`, "طواحين نجد 123"))); } catch (e) {}
    await (state.dbTab === "articles" ? drawArticle(off) : state.dbTab === "clubs" ? drawClubs(off) : drawStats(off));
    if (no !== drawNo || !cv.isConnected) return;
    cv.width = off.width; cv.height = off.height; cv.getContext("2d").drawImage(off, 0, 0);
  }

  function statsText() {
    const st = S(), p = player(), rows = rowsFor(p, st.period, st.match), a = totals(p, st.period, rows);
    if (career(p)) return `${nameOf(p)} | مسيرته كاملة\n\n` + p.career.map(r => `• ${r[0]}: ${r[1]}`).join("\n") + "\n\n#الزلفي #طواحين_نجد";
    if (threeSeasons(p)) return `${nameOf(p)} | آخر 3 مواسم\n\n` + seasonsOf(p).map(r => `• ${r.season} مع ${r.club} (${r.comp}): ${[N.match(r.n), r.goals && N.goalG(r.goals), r.assists && N.assist(r.assists)].filter(Boolean).join("، ")}${r.rating === "-" ? "" : `، التقييم ${r.rating}`}`).join("\n") + `\n\nالمجموع: ${seasonTotals(p).join("، ")}` + "\n\n#الزلفي #طواحين_نجد";
    if (!a.n) return `${nameOf(p)} | ${periodTitle(st.period, rows)}\n\nما فيه مباريات مسجلة له في هذه الفترة`;
    return `${nameOf(p)} | ${periodTitle(st.period, rows)}\n\n` + chosenKeys(p, a).filter(k => BY_KEY[k][2](a) !== "").map(k => `• ${BY_KEY[k][1]}: ${BY_KEY[k][2](a)}`).join("\n") + (a.covered < a.n ? (a.covered ? `\n\nالأرقام التفصيلية من ${a.covered} مباراة من أصل ${a.n}` : "") : a.rating ? `\n• ${a.n > 1 ? "متوسط التقييم" : "التقييم"}: ${a.rating.toFixed(a.n > 1 ? 2 : 1)}` : "") + "\n\n#الزلفي #طواحين_نجد";
  }

  // ---------- الواجهة
  const chip = (on, act, label) => `<button type="button" onclick="${act}" ${on ? 'aria-pressed="true"' : ""} class="min-h-[40px] px-3.5 rounded-xl text-xs font-bold border ${on ? "bg-[#E85F12] border-[#E85F12] text-black" : "bg-[#212127] border-[#34343D] text-[#D1D5DB] hover:border-[#E85F12]"}">${label}</button>`;
  const lab = t => `<div class="text-xs font-bold text-[#A9A9B2] mb-2">${t}</div>`;
  const sel = (act, opts) => `<select onchange="${act}" class="w-full min-h-[44px] bg-[#0B0B0B] border border-[#34343D] rounded-xl px-3 text-sm font-bold text-white">${opts}</select>`;
  const opt = (v, t, on) => `<option value="${esc(v)}" ${on ? "selected" : ""}>${esc(t)}</option>`;
  function playerPicker() {
    const st = S(), by = appearances().byId, groups = ["حراسة المرمى", "خط الدفاع", "خط الوسط", "خط الهجوم"];
    return sel("nzStudio.set('player', this.value)", groups.map(g => `<optgroup label="${g}">${squad().filter(p => p.group === g).map(p => { const n = state.dbTab === "articles" ? (by[p.id] || []).filter(r => r.played).length : seasonsOf(p).length; return opt(p.id, `${nameOf(p)}${n ? "" : " (بدون مباريات)"}`, st.player === p.id); }).join("")}</optgroup>`).join("") + (state.dbTab !== "articles" && GUESTS.length ? `<optgroup label="من خارج الفريق">${GUESTS.map(p => opt(p.id, nameOf(p), st.player === p.id)).join("")}</optgroup>` : ""));
  }
  function matchOpts(list, cur) { return list.map(x => opt(x.m.id, `${x.home ? (x.club || ZULFI) + " × " + x.opp : x.opp + " × " + (x.club || ZULFI)}، ${x.m.date}`, x.m.id === cur)).join(""); }
  function preview() {
    const st = S();
    return `<div class="ittihad-card p-4 sm:p-5 space-y-4">
      <div class="flex flex-wrap gap-2">${Object.entries(SIZES).map(([k, v]) => chip(st.size === k, `nzStudio.set('size','${k}')`, v[2])).join("")}
        <label class="min-h-[40px] px-3.5 rounded-xl text-xs font-bold border border-[#34343D] bg-[#212127] text-[#D1D5DB] flex items-center cursor-pointer">${st.photo ? "تغيير صورة الخلفية" : "صورة خلفية من جهازك"}<input type="file" accept="image/*" class="hidden" onchange="nzStudio.photo(this)" /></label>
        ${st.photo ? chip(false, "nzStudio.set('photo','')", "حذف الصورة") : ""}</div>
      <canvas id="studioCanvas" role="img" aria-label="معاينة الصورة" class="block w-full mx-auto rounded-xl bg-[#0B0B0E]" style="aspect-ratio:${SIZES[st.size][0]}/${SIZES[st.size][1]};max-width:${st.size === "wide" ? 640 : st.size === "story" ? 330 : 440}px"></canvas>
      <button type="button" onclick="nzStudio.download()" class="w-full min-h-[48px] btn-nz-solid text-sm">تنزيل الصورة</button></div>`;
  }
  function seasonNotes(p, period, a) {
    if (p.seasons || !["prev", "prev2", "all", "sum"].includes(period)) return [];
    const slots = { prev: [PREV], prev2: [PREV2] }[period] || [SEASON, PREV, PREV2], list = seasonsOf(p), out = [];
    slots.forEach(q => {
      const k = list.find(z => z.slot === q);
      if (!k) out.push(`موسم ${q}: ما لقينا له مباريات مسجلة في المصادر.`);
      else if (k.part) out.push(`موسم ${k.season}: المسجل في المصادر جزء من مبارياته فقط، وممكن لعب أكثر.`);
      else if (k.covered < k.n) out.push(`موسم ${k.season}: لعب ${N.match(k.n)}${k.covered ? `، وعندنا تفاصيل ${k.covered} منها` : "، والمتوفر عددها وأهدافه وصناعته فقط"}.`);
    });
    return out;
  }
  function viewStats() {
    const st = S(), p = player(), mine = playedBy(p), rows = rowsFor(p, st.period, st.match), a = totals(p, st.period, rows), keys = chosenKeys(p, a), gk = role(p) === "gk";
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5">
      <div>${lab("اللاعب")}${playerPicker()}</div>
      <div>${lab("الفترة")}<div class="flex flex-wrap gap-2">${(p.matches ? [["match", "مباراة واحدة"], ["last5", "آخر 5 مباريات"], ["season", "موسم " + p.season], ["all", "آخر 3 مواسم"], ["career", "مسيرته كاملة"]] : [["match", "مباراة واحدة"], ["last5", "آخر 5 مباريات"], ["season", "موسم " + SEASON], ["prev", "موسم " + PREV], ["prev2", "موسم " + PREV2], ["all", "آخر 3 مواسم"], ["sum", "مجموع الـ3 مواسم"]]).map(([k, t]) => chip(st.period === k || (p.matches && k === "season" && st.period === "prev"), `nzStudio.set('period','${k}')`, t)).join("")}</div></div>
      ${st.period === "match" && mine.length ? `<div>${lab("المباراة")}${sel("nzStudio.set('match', this.value)", matchOpts(mine.map(r => r.x), (rows[0] || {}).x ? rows[0].x.m.id : ""))}</div>` : ""}
      <div class="${threeSeasons(p) || career(p) ? "hidden" : ""}">${lab(`الأرقام في الصورة (${keys.length} من 9)`)}<div class="flex flex-wrap gap-2">${METRICS.filter(m => a.n && (gk || !GK_ONLY.includes(m[0])) && m[0] !== "rating" && (a.covered || SUMMARY_KEYS.includes(m[0]))).map(m => { const v = m[2](a); return v === "" ? "" : chip(keys.includes(m[0]), `nzStudio.key('${m[0]}')`, `${m[1]} <span dir="ltr">${v}</span>`); }).join("")}</div>
        ${st.keys ? `<button type="button" onclick="nzStudio.set('keys', null)" class="mt-3 text-xs font-bold text-[#FF8A45] underline">رجّع اختيار الموقع</button>` : ""}</div>
      <div>${lab("النص")}<textarea id="studioText" rows="9" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(statsText())}</textarea>
        <button type="button" onclick="nzStudio.copy()" class="mt-2 w-full min-h-[44px] btn-nz-outline text-sm">نسخ النص</button></div>
      ${seasonNotes(p, st.period, a).map(t => `<p class="text-xs text-[#A9A9B2] leading-relaxed">${t}</p>`).join("")}</div>${preview()}</div>`;
  }
  const tick = ([k, x, extra]) => `<label class="flex items-start gap-3 py-2 cursor-pointer text-[13px] leading-relaxed text-[#D1D5DB]"><input type="checkbox" class="mt-1 w-4 h-4 accent-[#E85F12] shrink-0" ${picked([k, x, extra]) ? "checked" : ""} onchange="nzStudio.fact('${k}', this.checked)" /><span>${esc(x.split("\n")[0])}</span></label>`;
  function viewArticles() {
    const st = S(), f = facts(), L = appearances().matches, t = articleText();
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5">
      <div>${lab("نوع المقال")}<div class="flex flex-wrap gap-2">${ARTS.map(([k, n]) => chip(st.art === k, `nzStudio.set('art','${k}')`, n)).join("")}</div></div>
      ${st.art === "player" ? `<div>${lab("اللاعب")}${playerPicker()}</div><div>${lab("الفترة")}<div class="flex flex-wrap gap-2">${[["match", "آخر مباراة له"], ["last5", "آخر 5 مباريات"], ["season", "هذا الموسم"], ["prev", "الموسم الماضي"], ["all", "الموسمين"]].map(([k, n]) => chip(st.artPeriod === k, `nzStudio.set('artPeriod','${k}')`, n)).join("")}</div></div>` : ""}
      ${st.art !== "free" && NO_SCOPE.includes(st.art) ? "" : `<div>${lab("الفترة")}<div class="flex flex-wrap gap-2">${SCOPES.filter(q => st.art !== "venue" || q[0] !== "match").map(([k, n]) => chip(st.scope === k, `nzStudio.set('scope','${k}')`, n)).join("")}</div></div>`}
      ${st.art === "match" || st.art === "free" || (!NO_SCOPE.includes(st.art) && st.scope === "match") ? `<div>${lab("المباراة")}${sel("nzStudio.set('artMatch', this.value)", matchOpts(L, st.artMatch || (L[0] && L[0].m.id)))}</div>` : ""}
      <div>${lab(`المعلومات اللي تبيها في المقال (${f.filter(picked).length} من ${f.length})`)}${st.art === "free" ? tick(f[0]) + freeGroups().map(g => `<details class="border-t border-[#34343D]" ${st.open[g[0]] ? "open" : ""} ontoggle="nzStudio.open('${g[0]}', this.open)"><summary class="py-3 text-sm font-bold cursor-pointer">${g[1]} (${g[2].filter(picked).length} من ${g[2].length})</summary>${g[2].map(tick).join("")}</details>`).join("") : `<div class="space-y-1">${f.map(tick).join("")}</div>`}
        <p id="studioTip" hidden class="text-xs text-[#FF8A45] mt-2">المعلومات كثيرة وصار الخط في الصورة صغير. خفف منها أو استخدم مقاس الستوري.</p></div>
      <div>${lab("المقال، وتقدر تعدل عليه")}<textarea id="studioText" rows="14" oninput="nzStudio.typed(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(t)}</textarea>
        <div class="flex items-center justify-between text-xs text-[#A9A9B2] mt-1"><span id="studioLen">${t.length} حرف</span>${st.text != null ? `<button type="button" onclick="nzStudio.set('text', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        <div class="grid ${st.art === "player" ? "grid-cols-2" : ""} gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ المقال</button>${st.art === "player" ? `<button type="button" onclick="nzStudio.set('seed', ${st.seed + 1})" class="min-h-[46px] btn-nz-outline text-sm">صياغة ثانية</button>` : ""}</div></div></div>${preview()}</div>`;
  }

  let typing = 0;
  window.nzStudio = {
    view(tab) {
      if (!ready) {
        if (!loading) {
          const ids = [...new Set(allMatches().map(x => pmOf(x.m)).filter(Boolean))].filter(id => !PM[id]);
          const scouts = SCOUT_IDS.map(id => fetch(`/assets/ext/scout-${id}.json`).then(r => r.ok ? r.json() : null).then(g => { if (g) GUESTS.push(g); }).catch(() => {}));
          const clubs = fetch(`/assets/ext/clubs.json?v=${APP_DATA._updatedAt || ""}`).then(r => r.ok ? r.json() : null).then(d => { if (d) CLUBS = d.clubs; }).catch(() => {});
          const past = fetch(`/assets/ext/career.json?v=${APP_DATA._updatedAt || ""}`).then(r => r.ok ? r.json() : null).then(d => { if (d) CAREER = d; }).catch(() => {});
          loading = Promise.all(scouts.concat(clubs, past, ids.map(id => fetch(`/assets/ext/pm-${id}.json`).then(r => r.ok ? r.json() : null).then(d => { if (d) PM[id] = d; }).catch(() => {})))).then(() => { ready = true; loading = null; CACHE = null; render(); });
        }
        return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">نجهز أرقام المباريات...</div>`;
      }
      if (!squad().length) return `<div class="ittihad-card p-8 text-center text-sm">ما فيه لاعبين مسجلين.</div>`;
      setTimeout(draw, 0);
      return tab === "articles" ? viewArticles() : tab === "clubs" ? viewClubs() : viewStats();
    },
    set(k, v) {
      const st = S(); st[k] = v;
      if (k === "player" && (st.period === "career" || (player() && player().matches && ["prev2", "sum"].includes(st.period)))) st.period = "all";
      if (["player", "period"].includes(k)) st.keys = null;
      if (["player", "art", "artPeriod", "artMatch", "seed", "scope"].includes(k)) { st.text = null; if (k !== "seed") st.off = {}; }
      render();
    },
    key(k) {
      const st = S(), p = player(), cur = chosenKeys(p, totals(p, st.period, rowsFor(p, st.period, st.match))).slice();
      if (cur.includes(k)) cur.splice(cur.indexOf(k), 1); else if (cur.length >= 9) { showToast("الصورة تكفي 9 أرقام، شيل واحد أول"); return; } else cur.push(k);
      st.keys = cur; render();
    },
    fact(k, on) { const st = S(); st.off[k] = !on; st.text = null; render(); },
    open(k, on) { S().open[k] = on; },
    cmpKey(k, on) { S().cmpOn[k] = on; render(); },
    typed(v) { S().text = v; const l = document.getElementById("studioLen"); if (l) l.textContent = v.length + " حرف"; clearTimeout(typing); typing = setTimeout(draw, 400); },
    photo(input) {
      const f = input.files && input.files[0]; if (!f) return;
      const r = new FileReader(); r.onload = () => { S().photo = r.result; render(); }; r.readAsDataURL(f);
    },
    async copy() {
      const el = document.getElementById("studioText"); if (!el) return;
      try { await navigator.clipboard.writeText(el.value); } catch (e) { el.select(); try { document.execCommand("copy"); } catch (x) {} }
      showToast("انتسخ النص");
    },
    async download() {
      await draw();
      const cv = document.getElementById("studioCanvas"), st = S(); if (!cv) return;
      const name = `najdzulfi-${state.dbTab === "articles" ? st.art : state.dbTab === "clubs" ? "zulfi-vs-" + ((tableRow(st.club) || {}).clubEn || "club").replace(/\s+/g, "-").toLowerCase() : st.player}-${st.size}.png`;
      try {
        cv.toBlob(b => {
          if (!b) { showToast("تعذر تجهيز الصورة"); return; }
          const a = document.createElement("a"); a.href = URL.createObjectURL(b);
          a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); showToast("نزلت الصورة");
        }, "image/png");
      } catch (e) { showToast("تعذر تجهيز الصورة"); }
    },
    _test: { seasonsOf, totals, playedBy, seasonNotes, chosenKeys, metrics: METRICS, ARTS, SCOPES, CMP, rivals, cmpData, cmpText, factsOf, articleText, halfScore, clubs: () => CLUBS, appearances, rowsFor, sum, squad, facts, artPlayer, artMatch, S, nameOf, statsText, draw }
  };
})();
