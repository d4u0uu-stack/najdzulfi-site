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
  const pool = () => ["articles", "tweets", "today"].includes(state.dbTab) ? squad() : [...squad(), ...GUESTS];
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
      const lu = trueLineups(x.m) || {}, stats = PM[pmOf(x.m)] || {};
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
    ["n", "المباريات", a => String(a.n)],
    ["minutes", "الدقائق", val("minutes_played")],
    ["rating", "متوسط التقييم", a => a.rating ? a.rating.toFixed(a.n === 1 ? 1 : 2) : ""],
    ["starts", "أساسي", a => a.covered == null || a.covered === a.n ? String(a.starts) : ""],
    ["subs", "بديل", a => a.covered == null || a.covered === a.n ? String(a.n - a.starts) : ""],
    ["goals", "الأهداف", val("goals")],
    ["assists", "التمريرات الحاسمة", val("assists")],
    ["contrib", "المساهمات بالأهداف", a => String(a.get("goals") + a.get("assists"))],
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
  const LEAD_KEYS = ["n", "minutes", "rating", "starts", "subs"], MAX_KEYS = 12, inOrder = l => [...LEAD_KEYS.filter(k => l.includes(k)), ...l.filter(k => !LEAD_KEYS.includes(k))]; // هذي أول الصورة دايمًا وبهذا الترتيب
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
  const playedBy = p => { const c = appearances(); return ((!["articles", "tweets", "today"].includes(state.dbTab) && c.all[p.id]) || c.byId[p.id] || []).filter(r => r.played); };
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
  const in26 = x => /2026/.test(x.m.date) && !x.club; // عام 2026 مع الزلفي
  function rowsFor(p, period, matchId) {
    const rows = playedBy(p);
    if (period === "y26") return rows.filter(r => in26(r.x));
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
    if (period === "y26") return "عام 2026 مع الزلفي";
    if (!["articles", "tweets", "today"].includes(state.dbTab) && p && !p.seasons) {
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
    if (st.keys) return inOrder(st.keys);
    if (none) return SUMMARY_KEYS;
    const lead = LEAD_KEYS.filter(k => (a.n > 1 || !["n", "starts", "subs"].includes(k)) && BY_KEY[k][2](a) !== ""), base = ROLE_KEYS[role(p)].filter(k => !lead.includes(k)), good = base.filter(k => has(k) || ["goals", "assists", "saves", "conceded", "clean"].includes(k));
    const extra = ["recov", "touches", "duels", "passes", "fouled", "tackles", "inter"].filter(k => !good.includes(k) && has(k));
    return [...lead, ...good, ...extra].slice(0, MAX_KEYS);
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
    const when = { last5: "في آخر " + N.match(a.n), season: "هذا الموسم", y26: "في عام 2026", prev: "في موسم " + PREV, all: "مع الزلفي منذ موسم " + rows[rows.length - 1].x.season, match: "أمام " + rows[0].x.opp }[period];
    const g = a.get("goals"), s = a.get("assists"), each = q => rowsFor(q, period);
    const team = rows.length && period !== "all" ? rec(period === "last5" ? rows.map(x => x.x) : period === "y26" ? appearances().matches.filter(x => in26(x) && x.hasStats) : appearances().matches.filter(x => x.season === rows[0].x.season && x.hasStats)) : null;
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
      out.push(["h2h", `التقى الفريقان ${N.recov(h.length)} ${h[h.length - 1].season === SEASON ? "هذا الموسم" : `منذ موسم ${h[h.length - 1].season}`}، ${recWords(r, "الزلفي")}`]);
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
    const L = appearances().matches.filter(x => x.season === SEASON && trueLineups(x.m)), map = new Map();
    L.slice().reverse().forEach(x => {
      const n = Number(String(trueLineups(x.m)[x.side + "Formation"] || "").split("-")[0]); if (!(n >= 3 && n <= 5)) return;
      const k = x.team.filter(r => r.start).slice(1, n + 1).map(r => lastName(r.name)).join(" – ");
      map.set(k, [...(map.get(k) || []), x]);
    });
    if (!map.size) return [["none", "ما فيه تشكيلات مسجلة"]];
    const list = [...map].sort((a, b) => b[1].length - a[1].length), tot = list.reduce((s, q) => s + q[1].length, 0), ch = APP_DATA.coach && APP_DATA.coach.name;
    return [["title", `بدأ الزلفي ${N.match(tot)} هذا الموسم${ch ? ` مع ${ch}` : ""} ${by(N.line(list.length))}`],
      ["list", (list.length > 1 ? "الخطوط الدفاعية من الأكثر استخدامًا:" : "الخط الدفاعي:") + "\n" + list.map(([k, m], i) => `${i + 1}- ${k} (${N.match(m.length)})`).join("\n")],
      ["best", (() => { const r = rec(list[0][1]); return `الخط الأكثر استخدامًا ${r.ga ? `استقبل ${N.goal(r.ga)}` : "لم يستقبل أي هدف"} في ${N.match(r.n)}، وخرج بشباك نظيفة ${list[0][1].some(x => !x.ga) ? "في " + N.match(list[0][1].filter(x => !x.ga).length) : "ولا مرة"}`.replace("وخرج بشباك نظيفة ولا مرة", "ولم يخرج بشباك نظيفة"); })()]];
  }
  // خط الوسط والهجوم من الرسم: قدام مهاجم واحد نحسب جناحيه معه (4-1-4-1، 4-2-3-1)، والباقي وسط
  function bandsOf(x) {
    const f = String(trueLineups(x.m)[x.side + "Formation"] || "").split("-").map(Number), S11 = x.team.filter(r => r.start); if (f.length < 3 || f.reduce((a, b) => a + b, 0) !== 10 || S11.length !== 11) return null;
    let i = 1; const b = f.map(n => S11.slice(i, i += n)), last = b[b.length - 1], prev = b[b.length - 2]; let mid = b.slice(1, -2).flat(), att = last;
    if (last.length === 1 && prev.length > 1) { att = [prev[0], last[0], prev[prev.length - 1]]; mid = mid.concat(prev.slice(1, -1)); } else mid = mid.concat(prev);
    return { mid, att };
  }
  function artBand(kind) { // نفس الأسماء خط واحد ولو تبادلوا المراكز
    const L = appearances().matches.filter(x => x.season === SEASON && trueLineups(x.m)), map = new Map(), at = kind === "att", ch = APP_DATA.coach && APP_DATA.coach.name;
    L.forEach(x => { const b = bandsOf(x), rows = b && b[kind]; if (!rows || !rows.length) return; const k = rows.map(r => r.name).sort().join("|"), q = map.get(k) || { name: rows.map(r => lastName(r.name)).join(" – "), xs: [], rows: [] }; q.xs.push(x); q.rows.push(...rows.filter(r => r.played)); map.set(k, q); });
    if (!map.size) return [["none", "ما فيه تشكيلات مسجلة"]];
    const list = [...map.values()].sort((a, b) => b.xs.length - a.xs.length), tot = list.reduce((s, q) => s + q.xs.length, 0), top = list[0], r = rec(top.xs), a = sum(top.rows), n = list.length, show = list.slice(0, 5), one = list.filter(q => q.xs.length === 1).length, w = at ? "هجوم" : "وسط", gs = l => l.reduce((s, x) => s + x.gf, 0) / l.length;
    const out = [["title", `بدأ الزلفي ${N.match(tot)} هذا الموسم${ch ? ` مع ${ch}` : ""} ${n === 1 ? `بخط ${w} واحد` : n === 2 ? `بخطي ${w} مختلفين` : `بـ${n} ${n <= 10 ? "خطوط" : "خط"} ${w} ${n <= 10 ? "مختلفة" : "مختلف"}`}`],
      ["list", (n > 1 ? `خطوط ال${w} من الأكثر استخدامًا:` : `خط ال${w}:`) + "\n" + show.map((q, i) => `${i + 1}- ${q.name} (${N.match(q.xs.length)})`).join("\n")]];
    const g = a.get("goals"), s = a.get("assists"), own = [g && `سجل لاعبوه ${N.goal(g)}`, s && `${g ? "" : "لاعبوه "}قدموا ${N.assist(s)}`].filter(Boolean).join(" و");
    out.push(["best", at ? `الخط الأكثر استخدامًا سجل معه الزلفي ${r.gf ? N.goal(r.gf) : "صفر أهداف"} في ${N.match(r.n)}${own ? `، ${own}` : ""}` : `الخط الأكثر استخدامًا بدأ ${N.match(r.n)}: ${recWords(r, "الزلفي")}${own ? `، و${own}` : ""}`]);
    if (at) out.push(["rec", `النتائج معه: ${recWords(r, "الزلفي")}`]);
    else { const z = [a.get("recoveries") && `استعاد لاعبوه الكرة ${N.recov(a.get("recoveries"))}`, a.get("chances_created") && `صنعوا ${N.chance(a.get("chances_created"))}`].filter(Boolean); if (z.length) out.push(["work", `في هذه المباريات ${z.join(" و")}`]); }
    const alt = list.filter(q => q !== top && q.xs.length >= 3).sort((x, y) => at ? gs(y.xs) - gs(x.xs) : ppg(y.xs) - ppg(x.xs))[0];
    if (alt && (at ? gs(alt.xs) > gs(top.xs) : Number(ppg(alt.xs)) > Number(ppg(top.xs)))) out.push(["alt", at ? `الأعلى تهديفًا ${alt.name}، بمعدل ${gs(alt.xs).toFixed(1)} هدف في المباراة مقابل ${gs(top.xs).toFixed(1)} للخط الأكثر استخدامًا` : `الأعلى نقاطًا ${alt.name}، بمعدل ${ppg(alt.xs)} نقطة في المباراة مقابل ${ppg(top.xs)} للخط الأكثر استخدامًا`]);
    if (one > 1) out.push(["once", `${count(one, "خط واحد بدأ", "خطان بدآ", "خطوط بدأت", "خطًا بدأ")} مباراة واحدة فقط`, true]);
    return out;
  }
  const artMidLines = () => artBand("mid"), artAttLines = () => artBand("att");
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
  const SCOPES = [["match", "مباراة واحدة"], ["last5", "آخر 5 مباريات"], ["y26", "عام 2026"], ["season", "هذا الموسم"], ["prev", "الموسم الماضي"]];
  function scoped() {
    const st = S(), L = appearances().matches, cur = L.filter(x => x.season === SEASON);
    if (st.scope === "match") return [L.find(x => x.m.id === st.artMatch) || L[0]];
    return st.scope === "last5" ? L.slice(0, 5) : st.scope === "y26" ? L.filter(in26) : st.scope === "prev" ? L.filter(x => x.season === PREV) : cur;
  }
  const scopeWords = list => { const st = S(); return st.scope === "match" ? `أمام ${list[0].opp}` : st.scope === "last5" ? `في آخر ${N.match(list.length)}` : st.scope === "y26" ? "في عام 2026" : st.scope === "prev" ? `في موسم ${PREV}` : "هذا الموسم"; };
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
    const list = scoped(), out = [["title", `🔄 | بدلاء الزلفي ${scopeWords(list)}`]], ev = list.flatMap(x => evs(x).filter(e => e.type === "sub" && e.side === x.side).map(e => ({ ...e, x })));
    if (!ev.length) return [["none", "ما فيه تبديلات مسجلة لهذه الفترة"]];
    const wit = new Set(ev.map(e => e.x.m.id)).size, rows = list.flatMap(x => x.team.filter(r => !r.start && r.played)), g = rows.filter(r => r.s.goals).map(r => [r.name, r.s.goals]), a = rows.filter(r => r.s.assists).map(r => [r.name, r.s.assists]);
    const add = l => { const o = {}; l.forEach(([n, v]) => { o[n] = (o[n] || 0) + v; }); return Object.entries(o).sort((p, q) => q[1] - p[1]); }, G = add(g), A = add(a), t = l => l.reduce((s, q) => s + q[1], 0);
    if (list.length === 1) out.push(["list", `التبديلات: ${ev.map(e => `${e.name} بدل ${e.out} (${e.min})`).join("، ")}`]);
    else { out.push(["n", `أجرى الزلفي ${count(ev.length, "تبديلًا واحدًا", "تبديلين", "تبديلات", "تبديلًا")} في ${N.match(wit)}، بمعدل ${oneDp(ev.length / wit)} في المباراة`]);
      const first = list.map(x => ev.filter(e => e.x === x).map(e => parseInt(e.min, 10)).sort((p, q) => p - q)[0]).filter(Boolean); out.push(["first", `متوسط أول تبديل عند الدقيقة ${Math.round(first.reduce((s, m) => s + m, 0) / first.length)}`]); }
    const both = [...new Set([...G, ...A].map(q => q[0]))].map(n => [n, (G.find(q => q[0] === n) || [0, 0])[1], (A.find(q => q[0] === n) || [0, 0])[1]]).sort((p, q) => q[1] + q[2] - p[1] - p[2] || q[1] - p[1]), rows_ = (head, l) => `${head}\n${l.map(q => `${q[0]}: ${q[1]}`).join("\n")}`;
    out.push(["goals", both.length ? rows_("⚽ مساهمات البدلاء:", both.slice(0, 5).map(q => [q[0], [q[1] && nmG(q[1]), q[2] && nA(q[2])].filter(Boolean).join(" و")])) : "لم يسجل البدلاء أي هدف", false, `مساهمات البدلاء (${t(G)} تسجيل، ${t(A)} صناعة)`]);
    if (list.length > 1) out.push(["most", rows_("🔄 الأكثر دخولًا كبدلاء:", tally(ev.map(e => e.name)).slice(0, 3).map(q => [q[0], nmT(q[1])]))], ["off", rows_("↩️ الأكثر استبدالًا:", tally(ev.map(e => e.out)).slice(0, 3).map(q => [q[0], nmT(q[1])]))]);
    const best = rows.filter(r => r.s.rating_title && r.s.minutes_played >= 10).sort((p, q) => q.s.rating_title - p.s.rating_title)[0]; if (best) out.push(["best", `⭐ أعلى تقييم لبديل: ${best.name} (${Number(best.s.rating_title).toFixed(1)}) أمام ${best.x.opp}`]);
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
    const L = appearances().matches, cur = L.filter(x => x.season === SEASON && x.round), n = cur.length, prev = chrono(L.filter(x => x.season === PREV && x.round)).slice(0, n);
    if (!n || !prev.length) return [["none", "ما فيه مباريات كافية للمقارنة"]];
    const a = rec(cur), b = rec(prev), P = r => r.w * 3 + r.d, d = P(a) - P(b), cs = l => l.filter(x => !x.ga).length, out = [["title", `الزلفي بعد ${N.match(n)} في الدوري: هذا الموسم والموسم الماضي`]];
    out.push(["pts", `جمع ${N.point(P(a))} هذا الموسم مقابل ${P(b)} ${prev.length === n ? "في نفس الفترة من" : `من ${N.match(prev.length)} في`} الموسم الماضي${d ? `، بفارق ${d > 0 ? "إيجابي" : "سلبي"} قدره ${Math.abs(d)}` : ""}`]);
    out.push(["rec", `هذا الموسم ${recWords(a, "الزلفي")}، والموسم الماضي ${recWords(b, "")}`], ["gf", `سجل ${a.gf} هذا الموسم مقابل ${b.gf}، واستقبل ${a.ga} مقابل ${b.ga}`], ["cs", `الشباك النظيفة: ${cs(cur)} هذا الموسم مقابل ${cs(prev)}`]);
    [["pos", "الاستحواذ", "%"], ["shots", "إجمالي التسديدات", ""], ["sot", "التسديدات على المرمى", ""], ["big", "فرص محققة", ""], ["pass", "التمريرات الصحيحة", "", 1], ["corner", "الركنيات", "", 1], ["box", "لمسات داخل منطقة الخصم", "", 1]].forEach(([k, name, u, extra]) => { const p = tot(cur, name), q = tot(prev, name); if (p && q) out.push(["y-" + k, `معدل ${name}: ${oneDp(p.z / p.n)}${u} هذا الموسم مقابل ${oneDp(q.z / q.n)}${u}`, Boolean(extra)]); });
    return out;
  }
  // مقال حر: كل معلومات الأنواع الثانية في مكان واحد، والمستخدم يختار
  const FREE = [["match", "ملخص المباراة", x => x], ["half1"], ["half2"], ["halves"], ["timing"], ["attack"], ["defence"], ["passing"], ["venue"], ["subs"], ["cards"], ["stars"], ["team"], ["years"], ["lines"], ["midlines"], ["attlines"], ["preview"], ["player"]];
  function freeGroups() {
    return FREE.map(([k]) => [k, (ARTS.find(a => a[0] === k) || [])[1], factsOf(k).filter(f => f[0] !== "none" && f[0] !== "title").map(f => [`${k}:${f[0]}`, f[1], true])]).filter(g => g[2].length);
  }

  const ARTS = [["player", "مقال عن لاعب"], ["deep", "مقال تحليلي"], ["match", "ملخص مباراة"], ["half1", "أداء الشوط الأول"], ["half2", "أداء الشوط الثاني"], ["halves", "مقارنة الشوطين"], ["preview", "قبل المباراة"], ["team", "أرقام الفريق"], ["timing", "توقيت الأهداف"], ["attack", "الهجوم"], ["defence", "الدفاع"], ["passing", "الاستحواذ والتمرير"], ["stars", "الأفضل في الفريق"], ["subs", "البدلاء"], ["venue", "الأرض وخارجها"], ["cards", "البطاقات والأخطاء"], ["years", "مقارنة بالموسم الماضي"], ["lines", "الخطوط الدفاعية"], ["midlines", "خطوط الوسط"], ["attlines", "الخطوط الهجومية"], ["free", "مقال حر"]];
  const NO_SCOPE = ["deep", "player", "match", "preview", "team", "years", "lines", "midlines", "attlines"];
  function factsOf(k) {
    const st = S();
    if (k === "player") return artPlayer(player(), st.artPeriod);
    if (k === "match") { const L = appearances().matches; return artMatch(L.find(x => x.m.id === st.artMatch) || L[0]); }
    return { deep: artDeep, preview: artPreview, team: artTeam, lines: artLines, midlines: artMidLines, attlines: artAttLines, half1: () => artHalf(FIRST), half2: () => artHalf(SECOND), halves: artHalves, timing: artTiming, attack: artAttack, defence: artDefence, passing: artPassing, venue: artVenue, subs: artSubs, cards: artCards, stars: artStars, years: artYears }[k]();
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
    return artShape(facts().filter(picked)) + "\n\n#طواحين_نجد";
  }
  // شكل كل المقالات: «✍️ | العنوان»، وكل معلومة فقرة، والقوائم (ثلاثة عناصر فأكثر بعد النقطتين) تصير نقاط
  function artShape(l) {
    return l.map(f => {
      const s = f[1]; if (f[0] === "none") return s; if (f[0] === "title") return / \| /.test(s) ? s : `📊 | ${s}`; if (/\n/.test(s)) return s.split("\n").map((q, i) => !i || /^▪️/.test(q) ? q : `▪️ ${dot(q)}`).join("\n");
      const m = /^([^:]{3,90}): (.+)$/.exec(s), q = m ? m[2].split(/، (?![^(]*\))/) : [];
      return q.length > 2 ? `${m[1]}:\n${q.map(t => `▪️ ${dot(t.replace(/^و(?=\S+ [\d(])/, ""))}`).join("\n")}` : dot(s);
    }).join("\n\n");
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
  const DUELS = n => count(n, "رقم واحد", "رقمين", "أرقام", "رقمًا");
  function cmpText() {
    const o = rival(), d = cmpData(), z = d.rows || [], up = z.filter(r => r[4] > 0).length, dn = z.filter(r => r[4] < 0).length, L = [], end = b => `${b}\n\n${matchEnd(b)}`;
    if (d.lists) {
      const [e, say] = { goals: ["⚽", nmG], goal_assist: ["🎯", nA], rating: ["⭐", String], _goals_and_goal_assist: ["🔥", v => count(Number(v), "مساهمة واحدة", "مساهمتان", "مساهمات", "مساهمة")], total_att_assist: ["🔑", v => count(Number(v), "فرصة واحدة", "فرصتان", "فرص", "فرصة")] }[S().cmp];
      return end([`${e} | ${d.title} في دوري الأولى`, ...[ZULFI, o].map((c, i) => `${c}:\n` + (d.lists[i].map((p, n) => `${n + 1}- ${p[0]}: ${say(S().cmp === "rating" ? p[1] : Number(p[1]))}`).join("\n") || "لا توجد أرقام"))].join("\n\n"));
    }
    if (d.games) return end(d.games.length ? h2hBody(d.games, o) : `📊 | الزلفي × ${o}\n\nلا توجد مواجهات مسجلة بين الفريقين منذ موسم ${PREV2}.`);
    L.push(`📊 | الزلفي × ${o}\n${d.title}`, z.map(r => `• ${r[1]}: ${r[2]} | ${r[3]}`).join("\n"));
    if (up + dn > 2) L.push(up === dn ? `الفريقان متساويان، وكل منهما يتفوق في ${DUELS(up)} من أصل ${z.length}.` : `يتفوق ${up > dn ? "الزلفي" : o} في ${DUELS(Math.max(up, dn))} من أصل ${z.length}.`);
    return end(L.join("\n\n"));
  }
  async function drawClubs(cv) {
    const st = S(), size = st.size, wide = size === "wide", story = size === "story", o = rival(), d = cmpData();
    const { c, W, H } = await base(cv, size, st.photo, H0(size)); if (st.photo) { c.fillStyle = "rgba(11,11,14,.78)"; c.fillRect(0, 0, W, H); }
    const logos = await Promise.all([ZULFI, o].map(n => img((tableRow(n) || {}).logo))), ls = wide ? 120 : 170, ly = story ? 320 : wide ? 48 : 170, cx = [W * .75, W * .25];
    c.textAlign = "center";
    [ZULFI, o].forEach((n, i) => { const g = logos[i]; if (g) { const k = Math.min(ls / g.width, ls / g.height); c.drawImage(g, cx[i] - g.width * k / 2, ly + (ls - g.height * k) / 2, g.width * k, g.height * k); } fit(c, n, wide ? 40 : 50, 900, W * .4, 26); c.fillStyle = i ? c.K.ink : c.K.hot; c.fillText(n, cx[i], ly + ls + (wide ? 46 : 62)); });
    font(c, 54, 900); c.fillStyle = c.K.soft; c.fillText("×", W / 2, ly + ls / 2 + 18);
    let y = ly + ls + (wide ? 66 : 92); const bh = wide ? 56 : 70, bottom = H - (story ? 240 : wide ? 92 : 108);
    glass(c, 64, y, W - 128, bh, 22, "232,95,18"); fit(c, d.title, wide ? 28 : 32, 800, W - 190, 20); c.fillStyle = c.K.on; c.fillText(d.title, W / 2, y + bh * .66); y += bh + 20;
    const box = (x, yy, w, h) => { glass(c, x, yy, w, h, 20); };
    if (d.lists) {
      const n = Math.max(1, ...d.lists.map(l => l.length)), gap = 14, h = Math.min(120, (bottom - y - gap * (n - 1)) / n), w = (W - 128 - 24) / 2;
      const faces = await Promise.all(d.lists.map((l, i) => Promise.all(l.map(p => img(faceByName(p[0], i ? o : ZULFI))))));
      d.lists.forEach((l, i) => l.forEach((p, q) => { const x = i ? 64 : 64 + w + 24, yy = y + q * (h + gap), m = yy + h / 2, k = Math.min(1, h / 90), fs = h - 16, fx = x + w - 8 - fs, pic = faces[i][q]; box(x, yy, w, h);
        c.save(); rr(c, fx, yy + 8, fs, fs, 14); c.clip(); c.fillStyle = pic ? c.K.face : c.K.none; c.fillRect(fx, yy + 8, fs, fs); if (pic && !i) cover(c, pic, fx - fs * .3, yy + 8, fs * 1.6, fs * 1.6, 0); else if (pic) cover(c, pic, fx, yy + 8, fs, fs, 0); else if (logos[i]) { const z = Math.min(fs * .66 / logos[i].width, fs * .66 / logos[i].height); c.drawImage(logos[i], fx + fs / 2 - logos[i].width * z / 2, yy + 8 + fs / 2 - logos[i].height * z / 2, logos[i].width * z, logos[i].height * z); } c.restore(); c.textAlign = "left"; c.direction = "ltr"; font(c, 44 * k, 900); c.fillStyle = q ? c.K.ink : c.K.hot; const vw = c.measureText(p[1]).width; c.fillText(p[1], x + 22, m + 15 * k); c.direction = "rtl"; c.textAlign = "right"; fit(c, p[0], Math.round(34 * k), 800, w - vw - fs - 62, 14); c.fillStyle = c.K.ink; c.fillText(p[0], fx - 14, m + 12 * k); }));
    } else {
      const games = (d.games || []).slice(0, wide ? 4 : 7), rows = d.rows || [], n = rows.length + games.length, cols = wide && n > 6 ? 2 : 1, per = Math.ceil(n / cols), gap = 12, h = Math.min(104, (bottom - y - gap * (per - 1)) / Math.max(1, per)), w = (W - 128 - 24 * (cols - 1)) / cols, k = Math.min(1, h / 60);
      const at = i => [64 + (cols - 1 - Math.floor(i / per)) * (w + 24), y + (i % per) * (h + gap)];
      rows.forEach((r, i) => { const [x, yy] = at(i), m = yy + h / 2, long = r[2].length > 9 || r[3].length > 9, side = long ? .34 : .24; box(x, yy, w, h); c.textAlign = "center";
        c.direction = "rtl"; fit(c, r[1], Math.round(30 * k), 700, w * (1 - 2 * side) - 16, 13); c.fillStyle = c.K.soft; c.fillText(r[1], x + w / 2, m + 10 * k);
        [[r[2], x + w * (1 - side / 2), r[4] > 0], [r[3], x + w * side / 2, r[4] < 0]].forEach(([v, px, on]) => { c.direction = long ? "rtl" : "ltr"; fit(c, v, Math.round((long ? 28 : 42) * k), 900, w * side - 24, 13); c.fillStyle = on ? c.K.hot : c.K.ink; c.fillText(v, px, m + (long ? 10 : 15) * k); }); });
      games.forEach((g, j) => { const [x, yy] = at(rows.length + j), m = yy + h / 2; box(x, yy, w, h); c.textAlign = "center"; c.direction = "rtl"; font(c, Math.round(27 * k), 700); c.fillStyle = c.K.soft; c.fillText(g.m.date + (g.cup ? "، الكأس" : ""), x + w * .5, m + 9 * k); font(c, Math.round(44 * k), 900); c.fillStyle = g.res === "w" ? c.K.hot : c.K.ink; c.fillText(String(g.gf), x + w * .88, m + 15 * k); c.fillStyle = g.res === "l" ? c.K.hot : c.K.ink; c.fillText(String(g.ga), x + w * .12, m + 15 * k); });
      if (!n) { font(c, 36, 700); c.fillStyle = c.K.soft; c.fillText("لا توجد أرقام لهذه المقارنة", W / 2, y + 120); }
    }
    foot(c, W, H, size);
  }
  const H0 = size => SIZES[size][1];
  function viewClubs() {
    if (!rivals().length || !CLUBS[ZULFI]) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">تعذر فتح أرقام الأندية. حدّث الصفحة بعد شوي.</div>`;
    const st = S(), o = rival(), d = cmpData(), cell_ = (v, on) => `<span class="font-black text-sm break-words ${on ? "text-[#FF7A2E]" : "text-white"}">${esc(v)}</span>`;
    const head = `<div class="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center py-2">${[ZULFI, "", o].map(c => c ? `<div class="flex flex-col items-center gap-2 min-w-0"><img src="${esc((tableRow(c) || {}).logo)}" alt="" class="w-14 h-14 object-contain" /><b class="text-sm">${esc(c)}</b></div>` : `<span class="text-[#A9A9B2] font-black">×</span>`).join("")}</div>`;
    const body = d.lists ? `<div class="grid grid-cols-2 gap-3">${d.lists.map((l, s) => `<div class="space-y-2 min-w-0">${l.map((p, i) => `<div class="p-2.5 rounded-xl bg-[#212127] border border-[#34343D] flex items-center gap-2">${faceTag(faceByName(p[0], s ? o : ZULFI), s ? o : ZULFI, 40)}<span class="min-w-0 flex-1"><b class="block text-[13px] break-words">${esc(p[0])}</b><small class="text-[#A9A9B2]">${p[2] ? esc(N.match(p[2])) : ""}</small></span>${cell_(p[1], !i)}</div>`).join("") || `<p class="text-xs text-[#A9A9B2]">ما فيه أرقام مسجلة</p>`}</div>`).join("")}</div>`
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
  // زجاج مغبش: نسخة مموهة من اللي ورا المربع، وفوقها لمعة وحبيبات وحد مضيء. التمويه بالتصغير والتكبير لأن سفاري ما يدعم filter
  const mini = (src, w, h) => { const q = document.createElement("canvas"); q.width = Math.max(1, Math.round(w)); q.height = Math.max(1, Math.round(h)); const g = q.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, q.width, q.height); return q; };
  let grain = null;
  function frost() {
    if (grain) return grain; grain = document.createElement("canvas"); grain.width = grain.height = 160; const g = grain.getContext("2d"), d = g.createImageData(160, 160); let s = 7;
    for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = s % 20; } g.putImageData(d, 0, 0); return grain;
  }
  // ألوان الصور: الفاتح هو الأساس، والغامق فقط إذا انحطت صورة خلفية
  const DARK = { ink: "#fff", soft: "#C9C9D1", hot: "#FF7A2E", bar: "#E85F12", dim: "#6B6B78", on: "#0B0B0E", face: "#D9DADF", none: "#212127" };
  const LIGHT = { ink: "#17130F", soft: "#5F5347", hot: "#B84A05", bar: "#F28C28", dim: "#C9B79F", on: "#fff", face: "#D9CBB8", none: "#fff" };
  function glass(c, x, y, w, h, r, tint) {
    if (c.K === LIGHT) {
      const cv = c.canvas; if (!c.soft) { let q = cv; [4, 12, 30].forEach(k => { q = mini(q, cv.width / k, cv.height / k); }); [12, 4].forEach(k => { q = mini(q, cv.width / k, cv.height / k); }); c.soft = q; }
      c.save(); c.shadowColor = "rgba(60,40,20,.2)"; c.shadowBlur = 18; c.shadowOffsetY = 6; rr(c, x, y, w, h, r); c.fillStyle = tint ? GREEN : CREAM; c.fill(); c.restore(); if (tint) return;
      c.save(); rr(c, x, y, w, h, r); c.clip(); c.drawImage(c.soft, 0, 0, cv.width, cv.height); const g = c.createLinearGradient(x, y, x + w * .35, y + h); g.addColorStop(0, "rgba(255,255,255,.72)"); g.addColorStop(1, "rgba(255,255,255,.42)"); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore();
      rr(c, x + 1.5, y + 1.5, w - 3, h - 3, Math.max(1, r - 1)); c.strokeStyle = "rgba(30,138,78,.6)"; c.lineWidth = 3; c.stroke(); return;
    }
    const cv = c.canvas; if (!c.soft) { let q = cv; [4, 12, 30].forEach(k => { q = mini(q, cv.width / k, cv.height / k); }); [12, 4].forEach(k => { q = mini(q, cv.width / k, cv.height / k); }); c.soft = q; }
    c.save(); c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = 22; c.shadowOffsetY = 8; rr(c, x, y, w, h, r); c.fillStyle = "#15151A"; c.fill(); c.restore();
    c.save(); rr(c, x, y, w, h, r); c.clip(); c.drawImage(c.soft, 0, 0, cv.width, cv.height);
    if (c.dim) { c.fillStyle = "rgba(11,11,14,.5)"; c.fillRect(x, y, w, h); } // فوق صورة: تعتيم حتى تبقى الأرقام واضحة
    if (tint) { c.fillStyle = `rgba(${tint},.86)`; c.fillRect(x, y, w, h); }
    const g = c.createLinearGradient(x, y, x + w * .35, y + h); g.addColorStop(0, "rgba(255,255,255,.24)"); g.addColorStop(.5, "rgba(255,255,255,.11)"); g.addColorStop(1, "rgba(255,255,255,.07)"); c.fillStyle = g; c.fillRect(x, y, w, h);
    c.fillStyle = c.createPattern(frost(), "repeat"); c.fillRect(x, y, w, h); c.restore();
    const e = c.createLinearGradient(x, y, x, y + h); e.addColorStop(0, "rgba(255,255,255,.55)"); e.addColorStop(.45, "rgba(255,255,255,.14)"); e.addColorStop(1, "rgba(255,255,255,.26)"); rr(c, x + 1, y + 1, w - 2, h - 2, Math.max(1, r - 1)); c.strokeStyle = e; c.lineWidth = 2; c.stroke();
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
  // مكان الوجه في صور لاعبينا (assets/ext/faces.json): [المنتصف أفقيًا، المنتصف عموديًا، الارتفاع]، حتى تطلع الوجوه كلها بنفس المستوى والحجم
  let FACES = {};
  const faceOf = i => i && i.src && FACES[(/([^/]+)\.\w+(?:\?.*)?$/.exec(i.src) || [])[1]];
  function cover(c, i, x, y, w, h, top) {
    const f = top != null && w === h && faceOf(i);
    if (f) { const s = Math.min(i.width, f[2] * i.height / .46), sx = Math.max(0, Math.min(i.width - s, f[0] * i.width - s / 2)), sy = Math.max(0, Math.min(i.height - s, f[1] * i.height - s * .48)); c.drawImage(i, sx, sy, s, s, x, y, w, h); return; }
    const k = Math.max(w / i.width, h / i.height), iw = i.width * k, ih = i.height * k;
    c.drawImage(i, x + (w - iw) / 2, y + (h - ih) * (top == null ? .5 : top), iw, ih);
  }
  function font(c, px, w) { c.font = `${w || 800} ${px}px Cairo, sans-serif`; }
  function fit(c, t, px, w, max, min) { do font(c, px, w); while (c.measureText(t).width > max && (px -= 2) > (min || 18)); return px; }
  function wrap(c, t, max) {
    const out = []; t.split("\n").forEach(line => { let cur = ""; line.split(" ").forEach(w => { const n = cur ? cur + " " + w : w; if (c.measureText(n).width > max && cur) { out.push(cur); cur = w; } else cur = n; }); out.push(cur); }); return out;
  }
  // عنوان بأكثر من سطر: نوزع كلماته حتى تتقارب أطوال الأسطر وما تبقى كلمة لحالها
  function even(c, t, max) {
    let out = wrap(c, t, max); const n = out.length; if (n < 2) return out;
    for (let w = max - 12; w > max * .45; w -= 12) { const l = wrap(c, t, w); if (l.length > n || l.some(q => c.measureText(q).width > w)) break; out = l; }
    return out;
  }
  // أسطر فوق بعض بمسافة متساوية من حد الحرف لحد الحرف، حتى ما تلمس نقاط السطر اللي تحته
  function stack(c, list, x, gap) {
    const L = list.filter(q => q[0]).map(([t, px, w, col, g]) => { font(c, px, w); const m = c.measureText(t); return { t, px, w, col, g: g == null ? gap : g, a: m.actualBoundingBoxAscent, d: Math.max(m.actualBoundingBoxDescent, 0) }; });
    const h = L.reduce((a, q, i) => a + q.a + q.d + (i ? q.g : 0), 0);
    return { h, at(y) { L.forEach((q, i) => { y += (i ? q.g : 0) + q.a; font(c, q.px, q.w); c.fillStyle = q.col; c.fillText(q.t, x, y); y += q.d; }); return y; } };
  }
  async function base(cv, size, photo, ph) {
    const [W, H] = SIZES[size]; cv.width = W; cv.height = H;
    const c = cv.getContext("2d"); c.direction = "rtl"; c.textAlign = "right"; c.textBaseline = "alphabetic";
    const pic = photo && await img(photo); c.K = pic ? DARK : LIGHT;
    if (!pic) { // نفس ألوان بطاقة التوقعات: بيج وأخضر وبرتقالي، ووراها إضاءة خفيفة حتى يبان الزجاج
      paintLight(c, W, H);
      [[.04, .62, .62, "242,140,40", .34], [.96, .84, .5, "30,138,78", .26], [.5, .4, .4, "242,140,40", .16]].forEach(([a, b, r, t, o]) => { const g = c.createRadialGradient(W * a, H * b, 0, W * a, H * b, W * r); g.addColorStop(0, `rgba(${t},${o})`); g.addColorStop(1, `rgba(${t},0)`); c.fillStyle = g; c.fillRect(0, 0, W, H); });
    } else {
      c.fillStyle = "#0B0B0E"; c.fillRect(0, 0, W, H);
      cover(c, pic, 0, 0, W, ph, .2);
      const g = c.createLinearGradient(0, 0, 0, ph); g.addColorStop(0, "rgba(11,11,14,.55)"); g.addColorStop(.35, "rgba(11,11,14,.1)"); g.addColorStop(1, "#0B0B0E"); c.fillStyle = g; c.fillRect(0, 0, W, ph + 2); c.fillStyle = "#0B0B0E"; c.fillRect(0, ph, W, H - ph); c.dim = true;
    }
    const logo = pic ? await img(APP_DATA.siteConfig && APP_DATA.siteConfig.customLogo) : await inkLogo(INK);
    const top = size === "story" ? 150 : 56;
    if (logo) (c.imageSmoothingQuality = "high", c).drawImage(logo, 60, top - 14, 128, 128);
    return { c, W, H, pic, top };
  }
  function foot(c, W, H, size) {
    if (c.K === LIGHT) return lightFoot(c, W, H, size, "طواحين نجد");
    const y = H - (size === "story" ? 170 : 52); font(c, 26, 700); c.fillStyle = c.K.soft; c.textAlign = "right"; c.fillText("طواحين نجد", W - 64, y);
    c.textAlign = "left"; c.direction = "ltr"; c.fillText("@najdzulfi", 64, y); c.direction = "rtl"; c.textAlign = "right";
  }
  const threeSeasons = p => S().period === "all" && seasonsOf(p).length > 0;
  const career = p => S().period === "career" && p.career;
  const seasonTotals = p => { const t = k => seasonsOf(p).reduce((a, r) => a + r[k], 0); return [N.match(t("n")), N.goalG(t("goals")), N.assist(t("assists"))]; };
  function drawSeasons(c, p, W, y, bottom, wide) {
    const bh = 76, gap = 18, list = seasonsOf(p), n = list.length, h = Math.min(230, (bottom - y - bh - 24 - gap * (n - 1)) / n), line = seasonTotals(p).join(" · ");
    glass(c, 64, y, W - 128, bh, 24, "232,95,18"); fit(c, line, 32, 800, W - 190, 20); c.fillStyle = c.K.on; c.textAlign = "center"; c.fillText(line, W / 2, y + 50); y += bh + 24;
    list.forEach(r => {
      glass(c, 64, y, W - 128, h, 28);
      const mid = y + h / 2, tw = wide ? 420 : 320, k = Math.min(1, h / 165); c.textAlign = "right"; c.direction = "rtl";
      font(c, 40 * k, 900); c.fillStyle = c.K.hot; c.fillText("موسم " + r.season, W - 96, mid - 30 * k);
      fit(c, r.club, 32 * k, 800, tw, 14); c.fillStyle = c.K.ink; c.fillText(r.club, W - 96, mid + 14 * k);
      fit(c, r.comp, 24 * k, 700, tw, 14); c.fillStyle = c.K.soft; c.fillText(r.comp, W - 96, mid + 52 * k);
      const cells = [["المباريات", r.n], ["الأهداف", r.goals], ["صناعة", r.assists], ["التقييم", r.rating]], area = W - 128 - tw - 70, cw = area / 4;
      c.textAlign = "center";
      cells.forEach(([l, v], q) => { const cx = 84 + area - cw * (q + .5); c.direction = "ltr"; font(c, 48 * k, 900); c.fillStyle = c.K.ink; c.fillText(String(v), cx, mid + 6 * k); c.direction = "rtl"; font(c, 24 * k, 700); c.fillStyle = c.K.soft; c.fillText(l, cx, mid + 48 * k); });
      y += h + gap;
    });
    c.textAlign = "right";
  }
  // تعديل يدوي على بطاقة الإحصائيات: الاسم والسطر الثاني وكل خانة
  const edited = (k, f, v) => { const e = ((S().edit || {})[k] || {})[f]; return e == null || (f === "k" && !e.trim()) ? v : e; };
  async function drawStats(cv) {
    const st = S(), p = player(), rows = rowsFor(p, st.period, st.match), a = totals(p, st.period, rows), size = st.size, wide = size === "wide";
    const { c, W, H, top } = await base(cv, size, st.photo, wide ? SIZES.wide[1] : size === "story" ? 1000 : 640);
    if (wide && st.photo) { c.fillStyle = "rgba(11,11,14,.72)"; c.fillRect(0, 0, W, H); }
    const X = W - 64; let y;
    const head = !st.photo && await img(p.photo), hs = wide ? 230 : 250, hy = wide ? 60 : size === "story" ? 330 : 190;
    if (head) { c.save(); rr(c, X - hs, hy, hs, hs, 40); c.clip(); c.fillStyle = c.K.face; c.fillRect(X - hs, hy, hs, hs); cover(c, head, X - hs, hy, hs, hs, 0); c.restore(); }
    const tx = head ? X - hs - 36 : X, room = tx - (wide ? 230 : 64);
    y = st.photo ? (wide ? 150 : size === "story" ? 850 : 520) : hy + 62;
    const nm = edited("_", "name", nameOf(p)), pt = edited("_", "sub", periodTitle(st.period, rows)), tag = [p.pos, /^\d+$/.test(p.num || "") && "رقم " + p.num, p.matches && p.nat, p.matches && p.age + " سنة"].filter(Boolean).join(" · ");
    const hd = stack(c, [[tag, fit(c, tag, 32, 700, room, 20), 700, c.K.hot], [nm, fit(c, nm, 80, 900, room, 40), 900, c.K.ink], [pt, fit(c, pt, 34, 700, room, 22), 700, c.K.soft]], tx, 26);
    if (st.photo) y = hd.at(y - 30) + 44; else { hd.at(hy + (hs - hd.h) / 2); y = hy + hs + 46; }
    if (st.period === "match" && rows[0]) {
      const x = rows[0].x, bh = 84; glass(c, 64, y, W - 128, bh, 24, "232,95,18");
      const line = `${x.club ? x.club + ": " : ""}${resultWords(x)}${x.round ? ` · الجولة ${x.round}` : ""}${a.rating ? ` · التقييم ${a.rating.toFixed(1)}` : ""}`; fit(c, line, 34, 800, W - 190, 22); c.fillStyle = c.K.on; c.textAlign = "center"; c.fillText(line, W / 2, y + 55); c.textAlign = "right"; y += bh + 24;
    } else if (threeSeasons(p)) {
      drawSeasons(c, p, W, y, H - (size === "story" ? 240 : 108), wide); foot(c, W, H, size); return;
    } else if (a.n) {
      const line = edited("_", "bar", career(p) ? "مع كل أنديته" : `${N.match(a.n)}${a.covered && a.covered < a.n ? ` · الأرقام التفصيلية من ${a.covered} منها` : ""}`); const bh = 76; glass(c, 64, y, W - 128, bh, 24, "232,95,18"); font(c, 32, 800); c.fillStyle = c.K.on; c.textAlign = "center"; c.fillText(line, W / 2, y + 50); c.textAlign = "right"; y += bh + 24;
    }
    const keys = !a.n ? [] : career(p) || chosenKeys(p, a).map(k => [edited(k, "k", BY_KEY[k][1]), edited(k, "v", BY_KEY[k][2](a))]).filter(k => k[1] !== ""), cols = wide ? Math.min(5, Math.max(3, Math.ceil(keys.length / 2))) : keys.length <= 4 ? 2 : 3, rn = Math.ceil(keys.length / cols), gap = 18;
    const bottom = H - (size === "story" ? 240 : 108), bw = (W - 128 - gap * (cols - 1)) / cols, bhh = Math.min(size === "story" ? 220 : 210, (bottom - y - gap * (rn - 1)) / Math.max(1, rn));
    keys.forEach((k, i) => {
      const cx = X - (i % cols) * (bw + gap) - bw, cy = y + Math.floor(i / cols) * (bhh + gap);
      glass(c, cx, cy, bw, bhh, 28);
      const v = k[1]; c.textAlign = "center"; c.direction = "ltr"; fit(c, v, Math.min(72, bhh * .42), 900, bw - 30, 26); c.fillStyle = i < 3 ? c.K.hot : c.K.ink; c.fillText(v, cx + bw / 2, cy + bhh * .54);
      c.direction = "rtl"; fit(c, k[0], 28, 700, bw - 26, 18); c.fillStyle = c.K.soft; c.fillText(k[0], cx + bw / 2, cy + bhh * .82); c.textAlign = "right";
    });
    if (!a.n) { font(c, 38, 700); c.fillStyle = c.K.soft; c.textAlign = "center"; c.fillText("ما فيه أرقام مسجلة في هذه الفترة", W / 2, y + 120); }
    foot(c, W, H, size);
  }
  async function drawArticle(cv) {
    const st = S(), size = st.size, wide = size === "wide", ph = wide ? 900 : size === "story" ? 800 : 480;
    const parts = plainText(articleText()).replace(/▪️/g, "•").split(/\n\s*\n/).map(s => s.trim()).filter(Boolean), title = (parts.shift() || "").replace(/^\S+ \| /, ""); // الرمز في النص فقط
    const { c, W, H } = await base(cv, size, st.photo, ph);
    if (wide && st.photo) { c.fillStyle = "rgba(11,11,14,.78)"; c.fillRect(0, 0, W, H); }
    const X = W - 64, bottom = H - (size === "story" ? 250 : 120); let y0 = st.photo && !wide ? ph - 90 : size === "story" ? 360 : wide ? 110 : 150;
    const head = st.art === "player" && !st.photo && await img(player().photo); let tr = X;
    if (head) { const hs = wide ? 150 : 190; c.save(); rr(c, X - hs, y0 - 70, hs, hs, 34); c.clip(); c.fillStyle = c.K.face; c.fillRect(X - hs, y0 - 70, hs, hs); cover(c, head, X - hs, y0 - 70, hs, hs, 0); c.restore(); tr = X - hs - 32; }
    font(c, wide ? 46 : 52, 900); c.fillStyle = c.K.ink; const tl = wrap(c, title, tr - (st.photo && !wide ? 64 : 215)); let y = y0; tl.forEach(l => { c.fillText(l, tr, y); y += wide ? 62 : 70; });
    y = Math.max(y, head ? y0 + (wide ? 100 : 140) : 0) + 30;
    let px = 40, lines; const gap = () => px * .85, total = () => { font(c, px, 600); lines = parts.map(p => wrap(c, p, W - 170)); return lines.reduce((s, l) => s + l.length * px * 1.6, 0) + gap() * (lines.length - 1); };
    while (total() > bottom - y && px > 16) px--;
    const tip = document.getElementById("studioTip"); if (tip) tip.hidden = px >= 22;
    lines.forEach(l => { c.fillStyle = c.K.bar; rr(c, X - 6, y + 4, 6, l.length * px * 1.6 - 8, 3); c.fill(); font(c, px, 600); c.fillStyle = c.K.ink; l.forEach(t => { c.fillText(t, X - 30, y + px * 1.12); y += px * 1.6; }); y += gap(); });
    foot(c, W, H, size);
  }
  // ---------- أشكال الصور مثل تصاميم الحساب: «بطاقة الأرقام» البيج، و«ماقبل المواجهة» على صورة، و«زجاجي»
  const LOOKS = [["card", "بطاقة الأرقام"], ["photo", "على صورة"], ["glass", "زجاجي"]];
  const PLUG = () => ({ opta: window.nzOpta, halves: window.nzHalves, year: window.nzYear, month: window.nzMonth, moplayer: window.nzMonth, mosum: window.nzMonth })[state.dbTab]; // صفحات لها ملفها ورسمها الخاص
  const ART = () => ["opta", "halves", "year", "month", "moplayer", "mosum"].includes(state.dbTab) ? PLUG() && PLUG().art() && "تصميم جاهز" : state.dbTab === "compare" ? "وجه لوجه" : "";
  const look = () => { const k = (S().looks || {})[state.dbTab] || (state.dbTab === "prematch" ? "photo" : ""), a = ART(); return k === "art" ? a ? k : "card" : k || (a && PLUG() ? "art" : "card"); };
  const INK = "#17130F", BEIGE = "#EEE4D9", CREAM = "#F8F1E7", GREEN = "#1E8A4E", ORANGE = "#F28C28", isTags = l => /^[\s|\u200f]*(#\S+[\s|]*)+$/.test(l);
  const isTw = () => ["tweets", "prematch"].includes(state.dbTab);
  const plainText = t => { const l = t.replace(/\u200f/g, "").trim().split("\n"); while (l.length > 1 && (!l[l.length - 1].trim() || isTags(l[l.length - 1]))) l.pop(); return l.join("\n").replace(/#/g, "").replace(/(\p{L})_(?=\p{L})/gu, "$1 "); };
  const lookText = () => state.dbTab === "articles" ? articleText() : state.dbTab === "clubs" ? cmpText() : state.dbTab === "compare" ? pairText() : state.dbTab === "preds" ? nzPreds.text() : state.dbTab === "cover" ? nzCover.text() : PLUG() ? PLUG().text() : state.dbTab === "absence" ? nzAbsence.text() : ["tweets", "prematch", "today"].includes(state.dbTab) ? imageText() : statsText();
  const dirFix = t => t.replace(/([A-Za-z]+)(?=[^A-Za-z]*\d)/g, "$1\u200f"); // رقم بعد اسم إنجليزي يبقى في مكانه
  // صور المشاركين في دوري التوقعات: نترك فراغًا يمين الاسم داخل النص، وبعد الكتابة نرسم فيه الصورة الدائرية
  let CAST = null, CASTRE = null;
  async function loadCast() {
    CAST = null; if (!["preds", "absence"].includes(state.dbTab)) return; const k = (state.dbTab === "preds" ? nzPreds : nzAbsence).cast(); await Promise.all(k.P.map(async p => { p.img = p.face && await img(p.face); }));
    const l = k.P.filter(p => p.img).sort((a, b) => b.n.length - a.n.length); if (l.length) { const n = l.map(p => p.n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"); CASTRE = [new RegExp(`(^|[\\s(،])(و?)(${n})(?=$|[\\s،:.)])`, "gu"), new RegExp(`(\u00a0+)و?(${n})`, "gu")]; k.by = Object.fromEntries(l.map(p => [p.n, p.img])); CAST = k; }
  }
  const spot = (c, t, em) => { if (!CAST || !t) return t; const f = c.font; font(c, 100, 800); const nb = "\u00a0".repeat(Math.ceil(em * 100 / c.measureText("\u00a0").width)); c.font = f; return t.replace(CASTRE[0], (m, a, w, n) => a + nb + w + n); };
  const portraits = (c, t, right, base, px) => { if (!CAST) return; for (const m of t.matchAll(CASTRE[1])) { const run = c.measureText(m[1]).width, d = run - px * .28, cx = right - c.measureText(t.slice(0, m.index)).width - d / 2, cy = base - px * .35; c.save(); c.shadowColor = "transparent"; c.beginPath(); c.arc(cx, cy, d / 2, 0, 7); c.clip(); cover(c, CAST.by[m[2]], cx - d / 2, cy - d / 2, d, d, 0); c.restore(); } };
  const EMO = /^\p{Extended_Pictographic}\ufe0f?(?:\p{Extended_Pictographic}\ufe0f?)* ?/u, BUL = /^(?:▪️|•) ?/;
  // النص إلى عنوان وفقرات وأسطر: السطر «الوصف: الرقم»، أو «الوصف: رقم | رقم»، أو جملة
  function parse(t) {
    const parts = plainText(t).split(/\n\s*\n/).map(b => b.split("\n").map(l => l.trim()).filter(Boolean)).filter(b => b.length), head = parts.shift() || [""], title = head[0].replace(EMO, "").replace(/^\| /, "").replace(/:$/, "");
    const row = l => {
      const x = l.replace(BUL, "").replace(/\.$/, ""), two = /^(.+?): (\S+(?: \S+)?) \| (\S+(?: \S+)?)$/.exec(x); if (two && !/:/.test(two[2] + two[3])) return [{ k: two[1], a: two[2], b: two[3] }];
      if (/ \| /.test(x) && x.split(" | ").every(q => /^[^:]+: \S+$/.test(q))) return x.split(" | ").map(q => ({ k: q.split(": ")[0], v: q.split(": ")[1] }));
      const one = /^(.+?): (.+)$/.exec(x), dash = /^(\S+) — (.+)$/.exec(x), num = /^(\p{Extended_Pictographic}\ufe0f? ?)?(\d[\d.,%]*) (.+)$/u.exec(x); const who = one && /^(\D+) \(([\d.,%]+)\)$/.exec(one[2]); return [who ? { k: `${one[1]}: ${who[1]}`, v: who[2] } : one ? { k: one[1], v: one[2] } : dash ? { k: dash[1], v: dash[2] } : num && num[3].length < 46 && !/ \d{4}$/.test(num[3]) ? { k: (num[1] || "") + num[3].replace(/^(\S+?)ًا(?= |$)/, "$1").replace(/^هدف (مسجل|مستقبل)ًا/, "هدف $1"), v: num[2] } : { t: x }];
    };
    const listy = l => BUL.test(l) || EMO.test(l) || /^\d+- /.test(l) || (/^[^:]{2,28}: \S/.test(l) && l.length < 60) || /^\S+ — /.test(l) || / \| /.test(l);
    const blocks = [], push = b => {
      if (b.length === 1 && !BUL.test(b[0]) && !(EMO.test(b[0]) && /: \S/.test(b[0]))) return blocks.push({ p: b[0] });
      let h = ""; const ends = /:(?: ?\p{Extended_Pictographic}\ufe0f?)?$/u; if (b.length > 1 && (ends.test(b[0]) || (!BUL.test(b[0]) && !listy(b[0]))) && b.slice(1).every(listy)) h = b.shift().replace(BUL, "").replace(ends, "");
      if (!h && !b.every(listy)) return b.forEach(l => blocks.push({ p: l })); blocks.push({ h, rows: b.flatMap(row) });
    }; parts.forEach(push);
    return { title, sub: head.slice(1).join(" "), blocks };
  }
  const inked = {}; async function inkLogo(color) { // شعار الطواحين بلون غامق على الخلفية الفاتحة
    if (inked[color]) return inked[color]; const g = await img(APP_DATA.siteConfig && APP_DATA.siteConfig.customLogo); if (!g) return null;
    const q = document.createElement("canvas"); const k = Math.min(1, 380 / Math.max(g.width, g.height)); q.width = Math.round(g.width * k); q.height = Math.round(g.height * k); const x = q.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(g, 0, 0, q.width, q.height); x.globalCompositeOperation = "source-in"; x.fillStyle = color; x.fillRect(0, 0, q.width, q.height); return inked[color] = q;
  }
  // شعار النادي بلون واحد على كل التصاميم: فوق يمين، وإذا المكان مشغول ياخذ أقرب مكان فاضي
  const CLUB = "./assets/zulfi-crest-line.png", clubInk = {};
  async function clubLogo(color) {
    if (clubInk[color]) return clubInk[color]; const g = await img(CLUB); if (!g) return null;
    const q = document.createElement("canvas"); q.width = g.width; q.height = g.height; const x = q.getContext("2d"); x.drawImage(g, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = color; x.fillRect(0, 0, q.width, q.height); return clubInk[color] = q;
  }
  async function club(c, cx, cy, s, color) { inside(c, await clubLogo(color), cx, cy, s); c.clubDone = true; }
  function watch(c) { // يسجل أماكن النصوص والصور والصناديق حتى ما يجي الشعار فوقها
    const boxes = [], add = (x0, y0, x1, y1) => { const m = c.getTransform(), q = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]), X = q.map(k => k[0]), Y = q.map(k => k[1]), b = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; if ((b[2] - b[0]) * (b[3] - b[1]) < c.canvas.width * c.canvas.height * .35) boxes.push(b); };
    const own = n => CanvasRenderingContext2D.prototype[n];
    c.fillText = function (t, x, y, ...o) { const m = c.measureText(t); if (String(t).trim()) add(x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent, x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent); return own("fillText").call(c, t, x, y, ...o); };
    c.drawImage = function (g, ...a) { const k = a.length > 4 ? a.slice(4) : a; add(k[0], k[1], k[0] + (k[2] || g.width), k[1] + (k[3] || g.height)); return own("drawImage").call(c, g, ...a); };
    c.roundRect = function (x, y, w, h, q) { add(x, y, x + w, y + h); return own("roundRect").call(c, x, y, w, h, q); };
    return boxes;
  }
  async function placeClub(c, boxes, size) {
    if (c.clubDone) return; const W = c.canvas.width, top = size === "story" ? 138 : 44, g = await clubLogo(INK); if (!g) return;
    // فوق يمين أول ولو صغر شوي، وبعده أقرب مكان فاضي
    const big = size === "wide" ? [108, 92, 78] : [122, 108, 96], spots = [...big.map(h => [h, 1]), ...big.map(h => [h, 0])];
    const free = (x, y, w, h) => !boxes.some(b => b[0] < x + w + 12 && b[2] > x - 12 && b[1] < y + h + 6 && b[3] > y - 6);
    for (const [h, right] of spots) {
      const w = h * g.width / g.height, x = right ? [W - 64 - w] : [214, 64, (W - w) / 2].concat(Array.from({ length: 30 }, (_, i) => W - 64 - w - i * 30).filter(v => v >= 64));
      const at = x.find(v => free(v, top, w, h)); if (at == null) continue;
      let light = true; try { const d = c.getImageData(at, top, Math.ceil(w), h).data; let t = 0, n = 0; for (let i = 0; i < d.length; i += 64) { t += .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; n++; } light = t / n > 140; } catch (e) {}
      await club(c, at + w / 2, top + h / 2, h, light ? INK : "#fff"); return;
    }
    const h = 68, w = h * g.width / g.height, y = c.canvas.height - (size === "story" ? 210 : 92); if (free((W - w) / 2, y, w, h)) await club(c, W / 2, y + h / 2, h, c.K && c.dim ? "#fff" : INK); // الرأس مليان: نص التذييل
  }
  const crestOf = c => img((tableRow(c) || {}).logo), clubIn = t => / × /.test(t) ? undefined : [ZULFI, ...leagueClubsAll()].find(c => t === c || t.startsWith(c + "،") || t.startsWith(c + " ")), leagueClubsAll = () => (APP_DATA.standings || []).map(r => r.club);
  const inside = (c, g, cx, cy, s) => { if (!g) return; const k = Math.min(s / g.width, s / g.height); c.imageSmoothingQuality = "high"; c.drawImage(g, cx - g.width * k / 2, cy - g.height * k / 2, g.width * k, g.height * k); };
  const personIn = t => squad().find(p => t.includes(nameOf(p)));
  function sides(P) { // اسما الطرفين لأسطر «رقم | رقم»
    const x = P.title.replace(/^بين (?=.+ × )/, "").split(" × "), s = / (\d+)-(\d+) /.exec(P.title), y = /(\d{4}) مقابل (\d{4})/.exec(P.title);
    if (state.dbTab === "preds") return CAST && CAST.duo; if (state.dbTab === "cover") return nzCover.duo(); if (state.dbTab === "absence") return null; if (state.dbTab === "compare") return pairOf().map(p => ({ n: p.n, club: p.c, face: facePhoto(p) })); const a = x.length === 2 ? x : s ? P.title.split(s[0]) : y ? [y[1], y[2]] : null; return a && a.map(n => ({ n, club: clubIn(n) }));
  }
  function paintLight(c, W, H) { c.fillStyle = BEIGE; c.fillRect(0, 0, W, H); const g = c.createRadialGradient(W, 0, 0, W, 0, W); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  // شارة الجولة أو الموسم أسفل الصورة: يختارها المشرف، وبدونها افتراضيًا، ويتذكرها الجهاز
  const tagMode = () => { if (S().tag == null) { try { S().tag = localStorage.getItem("nz_img_tag") || ""; } catch (e) { S().tag = ""; } } return S().tag; };
  function lightFoot(c, W, H, size, note) {
    const y = H - (size === "story" ? 170 : 50), n = APP_DATA.nextMatch || {}, z = tableRow(ZULFI), rnd = state.dbTab === "halves" ? 17 : state.dbTab === "cover" ? nzCover.round() : state.dbTab === "absence" && nzAbsence.round() || z && z.p, mode = tagMode(), pill = mode === "round" && rnd ? `الجولة ${rnd}` : mode === "season" ? (state.dbTab === "year" ? "عام 2026" : `موسم ${SEASON}`) : ""; c.direction = "rtl"; c.textAlign = "right"; fit(c, note, 25, 700, W * .55, 14); c.fillStyle = INK; c.fillText(note, W - 64, y);
    let w = -18; if (pill) { font(c, 24, 800); w = c.measureText(pill).width + 44; rr(c, 64, y - 34, w, 48, 24); c.fillStyle = INK; c.fill(); c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(pill, 64 + w / 2, y); } c.direction = "ltr"; c.textAlign = "left"; font(c, 24, 700); c.fillStyle = "#6B5F53"; c.fillText("@najdzulfi", 64 + w + 18, y); c.direction = "rtl"; c.textAlign = "right";
  }
  async function drawCard(cv) {
    const st = S(), size = st.size, wide = size === "wide", story = size === "story", [W, H] = SIZES[size], c = cv.getContext("2d"); cv.width = W; cv.height = H; c.direction = "rtl"; c.textAlign = "right"; c.textBaseline = "alphabetic"; paintLight(c, W, H);
    const P = parse(lookText()), who = state.dbTab === "cover" ? nzCover.who() : PLUG() ? PLUG().who() : state.dbTab === "absence" ? nzAbsence.who() : state.dbTab === "articles" || !["tweets", "prematch", "today", "clubs", "compare", "preds"].includes(state.dbTab) ? (state.dbTab === "articles" && st.art !== "player" ? personIn(P.title) : player()) : personIn(P.title), top = story ? 150 : 48, X = W - 64, pair = sides(P);
    const one = CAST && CAST.one, F = t => spot(c, t, 1.75), F2 = t => spot(c, t, 1.5), pic = st.photo ? await img(st.photo) : one && one.face ? await img(one.face) : who && who.photo && !pair ? await img(who.photo) : null, logo = await inkLogo(INK); let y = top, room = W - 64 - 64 - 150, headH = 150;
    if (pic) { // صورة اللاعب أو المدرب في الجهة اليسار واسمه تحتها
      const ph = wide ? 220 : story ? 340 : 280, pw = ph; c.save(); rr(c, 64, top, pw, ph, 40); c.clip(); c.fillStyle = "#D9CBB8"; c.fillRect(64, top, pw, ph); cover(c, pic, 64, top, pw, ph, 0); c.restore(); rr(c, 64, top, pw, ph, 40); c.lineWidth = 6; c.strokeStyle = GREEN; c.stroke();
      room = W - 64 - 64 - pw - 40; headH = ph + 24; await club(c, X - 48, y + 46, 116, INK); inside(c, logo, X - 176, y + 44, 116); y += 112;
      if ((one || who) && !st.photo) { headH += 14; const n = one ? one.n : nameOf(who); fit(c, n, 28, 800, pw - 40, 14); const w = Math.max(150, c.measureText(n).width + 44); rr(c, 64 + pw / 2 - w / 2, top + ph - 30, w, 52, 26); c.fillStyle = ORANGE; c.fill(); c.textAlign = "center"; c.fillStyle = INK; c.fillText(n, 64 + pw / 2, top + ph + 6); c.textAlign = "right"; }
    } else { inside(c, logo, 64 + 62, top + 52, 128); await club(c, X - 50, top + 56, 122, INK); room -= 126; }
    const TX = pic ? X : X - 126; // العنوان جنب شعار النادي
    let tp = wide ? 46 : 54, tl; do { font(c, tp, 900); tl = even(c, P.title, room); } while (tl.length > (pic ? 3 : 2) && (tp -= 2) > 26); c.fillStyle = INK; tl.forEach(l => { c.fillText(l, TX, y + tp); y += tp * 1.34; });
    if (P.sub) { fit(c, P.sub, 30, 800, room, 18); c.fillStyle = "#D9640F"; c.fillText(P.sub, TX, y + 40); y += 58; }
    const B = P.blocks, framed = B.length > 0 && B.every(b => b.p); y = Math.max(y + 14, top + headH) + (framed ? 34 : 0); const bottom = H - (story ? 250 : 104) - (framed ? 34 : 0), clubs = B.filter(b => b.rows && b.h && clubIn(b.h)), split = clubs.length === 2;
    if (split) clubs.forEach(b => b.rows.forEach(r => { if (r.v) r.v = r.v.replace(/^(\d+) أهداف$|^(\d+) هدفًا$/, "$1$2").replace(/^هدفان$/, "2").replace(/^هدف واحد$/, "1"); }));
    // أعمدة: بطاقتا الفريقين جنب بعض، والعريض يوزع البطاقات على عمودين
    const cards = B.filter(b => b.rows), paras = i => B.map((b, j) => [b, j]).filter(q => q[0].p); let L; // ترتيب الرسم: صفوف، كل صف فيه بطاقة أو بطاقتين
    if (split) { const first = B.indexOf(clubs[0]), i2 = B.indexOf(clubs[1]); L = B.map((b, j) => j === i2 ? null : j === first ? [clubs[0], clubs[1]] : [b]).filter(Boolean); }
    else if (wide && cards.length > 1) { L = []; B.forEach(b => { const l = L[L.length - 1]; if (b.rows && l && l.length === 1 && l[0].rows) l.push(b); else L.push([b]); }); }
    else if (wide && cards.length === 1 && cards[0].rows.length > 5) { L = B.map(b => b.rows ? (n => [{ h: b.h, rows: b.rows.slice(0, n), twin: 1 }, { h: "", rows: b.rows.slice(n), twin: 1 }])(Math.ceil(b.rows.length / 2)) : [b]); }
    else if (wide && framed && B.length > 4) { const n = Math.ceil(B.length / 2); L = B.slice(0, n).map((b, i) => B[i + n] ? [b, B[i + n]] : [b, { p: " " }]); } // المقال الطويل في العريض: عمودين
    else L = B.map(b => [b]);
    const VL = state.dbTab === "absence" ? 44 : 16; // سبب الغياب يبقى في خانته ولو طال
    const gap = 16, dual = b => b.rows.some(r => r.a != null), hh = b => b.h || (dual(b) && pair), long = (r, w, px) => { if (r.t == null && !(r.v && r.v.length > VL)) return 1; font(c, px, 700); return Math.min(CAST ? 4 : 3, wrap(c, F2(r.t != null ? r.t : `${r.k}: ${r.v}`), w - 76).length); };
    const colW = r => (W - 128 - (r.length - 1) * gap) / r.length, rowsH = (b, w, k) => b.rows.reduce((a, r) => { const n = long(r, w, 30 * k); return a + (n > 1 ? n * 42 * k + 24 * k : 66 * k) + 9 * k; }, 0), blockH = (b, w, k) => { if (b.p) { font(c, 33 * k, 700); return wrap(c, F2(b.p), w - 24).length * 50 * k; } return 32 * k + (hh(b) ? (dual(b) && pair ? 108 : 74) * k : 0) + rowsH(b, w, k); };
    const total = k => L.reduce((a, r) => a + Math.max(...r.map(b => blockH(b, colW(r), k))), 0) + gap * (L.length - 1); let k = cards.length ? 1.8 : 1.5; while (total(k) > bottom - y && k > .4) k -= .02;
    const free = bottom - y - total(k); y += Math.max(0, free / 2 - 10) * (story ? .8 : .7);
    const faces = {}; for (const b of cards) { const n = b.h && clubIn(b.h); if (n) faces[b.h] = await crestOf(n); } const pics = pair ? await Promise.all(pair.map(async p => (p.face && await img(p.face)) || (p.club && await crestOf(p.club)) || (p.logo && await img(p.logo)))) : [];
    const hot = v => /^(الأول|1)$/.test(v);
    if (framed) { const t = total(k); c.save(); c.shadowColor = "rgba(60,40,20,.22)"; c.shadowBlur = 18; c.shadowOffsetY = 6; rr(c, 40, y - 34, W - 80, t + 68, 30); c.fillStyle = GREEN; c.fill(); c.restore(); rr(c, 54, y - 20, W - 108, t + 40, 20); c.fillStyle = CREAM; c.fill(); } // نص بدون جدول: نفس الإطار الأخضر
    for (const r of L) {
      const w = colW(r), rh = Math.max(...r.map(b => blockH(b, w, k)));
      r.forEach((b, ci) => {
        const x = W - 64 - w - ci * (w + gap); let yy = y;
        if (b.p) { font(c, 33 * k, 700); c.fillStyle = INK; c.textAlign = "right"; wrap(c, F2(b.p), w - 24).forEach(l => { l = dirFix(l); c.fillText(l, x + w - (framed ? 12 : 0), yy + 36 * k); portraits(c, l, x + w - (framed ? 12 : 0), yy + 36 * k, 33 * k); yy += 50 * k; }); return; }
        c.save(); c.shadowColor = "rgba(60,40,20,.22)"; c.shadowBlur = 18; c.shadowOffsetY = 6; rr(c, x, y, w, rh, 30); c.fillStyle = GREEN; c.fill(); c.restore(); yy += 16 * k;
        if (hh(b) && dual(b) && pair) { // رأس المواجهة: طرف على كل جهة
          pair.forEach((p, i) => { const s = 88 * k, cx = i ? x + 24 + s / 2 : x + w - 24 - s / 2, cy = yy + 50 * k; c.beginPath(); c.arc(cx, cy, s / 2, 0, 7); c.fillStyle = "#fff"; if (pics[i]) { c.fill(); if (p.face) { c.save(); c.clip(); cover(c, pics[i], cx - s / 2, cy - s / 2, s, s, 0); c.restore(); } else inside(c, pics[i], cx, cy, s * .68); } const off = pics[i] ? s + 16 : 0; c.textAlign = i ? "left" : "right"; fit(c, p.n, Math.round(34 * k), 900, w / 2 - off - 50, 14); c.fillStyle = "#fff"; c.fillText(p.n, i ? x + 24 + off : x + w - 24 - off, cy + 12 * k); }); c.textAlign = "center"; font(c, 34 * k, 900); c.fillStyle = "#fff"; c.fillText("×", x + w / 2, yy + 62 * k); c.textAlign = "right"; yy += 108 * k;
        } else if (b.h) { const g = faces[b.h], s = 56 * k; let hx = x + w - 26; if (g) { c.beginPath(); c.arc(hx - s / 2, yy + 32 * k, s / 2, 0, 7); c.fillStyle = "#fff"; c.fill(); inside(c, g, hx - s / 2, yy + 32 * k, s * .7); hx -= s + 14; } c.textAlign = "right"; const t = b.h.replace(EMO, ""); fit(c, t, Math.round(34 * k), 900, hx - x - 24, 14); c.fillStyle = "#fff"; c.fillText(t, hx, yy + 44 * k); yy += 74 * k; }
        const vals = b.rows.filter(q => q.v && q.v.length <= VL).map(q => { font(c, 32 * k, 900); return c.measureText(F(q.v)).width; }), bw = Math.min(w * .46, Math.max(96 * k, Math.max(0, ...vals) + 40 * k)), extra = (rh - blockH(b, w, k)) / b.rows.length;
        b.rows.forEach(q => {
          const n = long(q, w, 30 * k), h = (n > 1 ? n * 42 * k + 24 * k : 66 * k) + (n > 1 || b.rows.length < 2 ? 0 : Math.max(0, Math.min(extra, 40 * k))), bx = x + 16, w0 = w - 32, m = yy + h / 2; rr(c, bx, yy, w0, h, 16 * k); c.fillStyle = CREAM; c.fill();
          const box = (px, pw, v, on) => { v = F(v); rr(c, px, yy, pw, h, 16 * k); c.fillStyle = on ? ORANGE : "#E6D8C6"; c.fill(); const ar = /\p{L}/u.test(v); c.direction = ar ? "rtl" : "ltr"; c.textAlign = "center"; const f = fit(c, v, Math.round((ar ? 30 : 36) * k), 900, pw - 18, 12); c.fillStyle = INK; c.fillText(v, px + pw / 2, m + f * .35); portraits(c, v, px + pw / 2 + c.measureText(v).width / 2, m + f * .35, f); c.direction = "rtl"; };
          if (q.a != null) { const pw = Math.min(w0 * .26, 190 * k), num = v => parseFloat(v), low = /المركز|الخسارة|الخسائر|خسر|استقبل|عليه|الأخطاء|بطاقات|ضائعة|التسلل/.test(q.k), A = num(q.a), D = num(q.b), win = isNaN(A) || isNaN(D) || A === D || /التعادل|تعادل|^المباريات/.test(q.k) ? 0 : (A > D) !== low ? 1 : -1; box(bx + w0 - pw, pw, q.a, win > 0); box(bx, pw, q.b, win < 0); c.textAlign = "center"; const f = fit(c, q.k, Math.round(30 * k), 800, w0 - pw * 2 - 20, 12); c.fillStyle = INK; c.fillText(q.k, bx + w0 / 2, m + f * .35); }
          else if (q.v && q.v.length <= VL) { box(bx, bw, q.v, true); c.textAlign = "right"; const t = dirFix(F(q.k)), f = fit(c, t, Math.round(31 * k), 800, w0 - bw - 40, 12); c.fillStyle = INK; c.fillText(t, bx + w0 - 20, m + f * .35); portraits(c, t, bx + w0 - 20, m + f * .35, f); }
          else { font(c, 30 * k, 700); const t = F2(q.t != null ? q.t : `${q.k}: ${q.v}`), l = wrap(c, t, w0 - 44).slice(0, 4).map(dirFix); c.textAlign = "right"; c.fillStyle = INK; const f = 30 * k; l.forEach((z, i) => { const b0 = l.length === 1 ? m + f * .35 : yy + 12 * k + (i + .74) * 42 * k; c.fillText(z, bx + w0 - 20, b0); portraits(c, z, bx + w0 - 20, b0, f); }); }
          yy += h + 9 * k;
        }); c.textAlign = "right";
      }); y += rh + gap;
    }
    const n_ = (tableRow(ZULFI) || {}).p; lightFoot(c, W, H, size, pair && pair.every(p => p.club) && n_ && !["compare", "cover", "absence"].includes(state.dbTab) && !/إحصائيات|مواجهات/.test(P.sub) ? `أرقام دوري الأولى، موسم ${SEASON}` : "طواحين نجد");
    const tip = document.getElementById("studioTip"); if (tip) tip.hidden = k > .62;
  }
  // لون الخصم من شعاره: أكثر لون مشبع فيه، ونفتحه حتى يبان على الغامق
  const tones = {}; async function toneOf(club) {
    if (tones[club]) return tones[club]; const g = await crestOf(club); let out = "#F3E3CF"; if (g) try { const q = document.createElement("canvas"); q.width = q.height = 32; const x = q.getContext("2d"); x.drawImage(g, 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data, bin = {}; for (let i = 0; i < d.length; i += 4) { const [r, e, b, a] = d.slice(i, i + 4), hi = Math.max(r, e, b), lo = Math.min(r, e, b); if (a < 200 || hi - lo < 50) continue; const h = Math.floor((hi === r ? ((e - b) / (hi - lo) + 6) % 6 : hi === e ? (b - r) / (hi - lo) + 2 : (r - e) / (hi - lo) + 4) * 4); (bin[h] = bin[h] || []).push(h * 15 + 7); }
      const t = Object.values(bin).sort((p, z) => z.length - p.length)[0]; if (t && t.length > 25) out = `hsl(${t[0]},75%,68%)`; } catch (e) {} return tones[club] = out;
  }
  // نماذج «على صورة»: نفس الكلام بترتيبات مختلفة، والخلفية يختارها المشرف
  const TPLS = [["show", "غلاف البرامج (المعتمد)"], ["mid", "على الصورة"], ["side", "بخط برتقالي"], ["rows", "صفوف ملونة"], ["panel", "صورة ولوحة"]];
  const BGS = [["pitch", "ملعب الزلفي", "./assets/zulfi_stadium_pitch.jpg"], ["night", "ملعب محايد", "./assets/match-bg.svg"], ["train", "التدريبات", "./assets/zulfi_media_2.jpg"], ["stand", "المدرجات", "./assets/facility-stadium.webp"], ["green", "أخضر", ""], ["dark", "أسود", ""]];
  // كل نموذج يحتفظ بخلفيته، وألوان نموذج الصفوف محفوظة في الجهاز
  const tplOf = () => S().tpl || "show", bgOf = () => (S().bgs || {})[tplOf()] || (tplOf() === "rows" ? "green" : "pitch");
  const INKS = [["bg", "الخلفية", "#0F4A2C"], ["box", "الصفوف", "#2A5F45"], ["hot", "الأرقام والخط", "#FFB070"], ["text", "الكلام", "#FFFFFF"]];
  const inks = () => { if (!S().inks) { try { S().inks = JSON.parse(localStorage.getItem("nz_rows_inks")) || {}; } catch (e) { S().inks = {}; } } return S().inks; };
  const isLight = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return r * .299 + g * .587 + b * .114 > 150; };
  const SEGS = ["", "الطواحين بالأرقام", "ما قبل المواجهة", "ما بعد المواجهة", "تحت المجهر", "none"];
  async function drawPhoto(cv) {
    const st = S(), size = st.size, wide = size === "wide", story = size === "story", [W, H] = SIZES[size], c = cv.getContext("2d"); cv.width = W; cv.height = H; c.direction = "rtl"; c.textBaseline = "alphabetic";
    const tpl = tplOf(), P = parse(lookText()), bk = BGS.find(b => b[0] === bgOf()) || BGS[0], ink = tpl === "rows" ? inks() : {}, flatBg = ink.bg && !st.photo && !bk[2] ? ink.bg : "", day = !!flatBg && isLight(flatBg), onBg = ink.text || (day ? INK : "#fff"), onBox = ink.text || (ink.box ? isLight(ink.box) ? INK : "#fff" : onBg), hotC = ink.hot || (day || (ink.box && isLight(ink.box)) ? "#B84A06" : "#FFB070"), src = st.photo || bk[2], bg = src ? await img(src) : null, focus = st.photo ? .2 : .5;
    const plain = (x, y, w, h) => { if (flatBg) { c.fillStyle = flatBg; c.fillRect(x, y, w, h); return; } const g = c.createLinearGradient(x, y, x + w, y + h); (bk[0] === "green" ? ["#0F4A2C", "#07180F"] : ["#1B1B20", "#08080A"]).forEach((q, i) => g.addColorStop(i, q)); c.fillStyle = g; c.fillRect(x, y, w, h); }, back = (x, y, w, h) => { plain(x, y, w, h); if (bg) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); cover(c, bg, x, y, w, h, focus); c.restore(); } };
    const shade = (x, y, w, h, stops) => { if (!bg) return; const g = c.createLinearGradient(0, y, 0, y + h); stops.forEach(([p, a]) => g.addColorStop(p, `rgba(8,8,11,${a})`)); c.fillStyle = g; c.fillRect(x, y, w, h); };
    const top = story ? 150 : 48, bottom = H - (story ? 170 : 52), logo = await img(APP_DATA.siteConfig && APP_DATA.siteConfig.customLogo), X = W - 64;
    const n = nextInfo(), txt = P.title + " " + P.sub, art = state.dbTab === "articles" ? st.art === "deep" ? st.deep || "evo" : st.art : "", key = isTw() ? tweet()[0] : state.dbTab === "today" ? (dayTweets(st.day || 0)[st.dayPick || 0] || {}).key : "", before = n.real && (state.dbTab === "prematch" || NEXT_KEYS.concat(TAG_ONLY, ["preview", "scout"]).includes(art || key) || (state.dbTab === "clubs")), after = art === "match" || ["result", "mstats", "mhalf", "best1", "match"].includes(key), last = appearances().matches[0];
    const seg = st.seg === "none" ? "" : st.seg || (state.dbTab === "preds" ? "توقعات الطواحين" : before ? "ما قبل المواجهة" : after ? "ما بعد المواجهة" : "الطواحين بالأرقام");
    const opp = leagueClubsAll().find(o => o !== ZULFI && txt.includes(o)), names_ = [[ZULFI, "#FF7A2E"], ["الطواحين", "#FF7A2E"]].concat(opp ? [[opp, await toneOf(opp)]] : []);
    // سطر تتلون فيه أسماء الفرق، يبدأ من حده الأيمن
    const colored = (l, right, y) => { const marks = new Array(l.length).fill(""); names_.forEach(([t, z]) => { let i = -1; while ((i = l.indexOf(t, i + 1)) >= 0) for (let j = i; j < i + t.length; j++) marks[j] = z; }); let x = right, p = 0; c.textAlign = "right"; l.split(" ").forEach(w => { c.fillStyle = (!ink.text && !flatBg && marks[p + Math.min(1, w.length - 1)]) || onBg; c.fillText(w, x, y); x -= c.measureText(w + " ").width; p += w.length + 1; }); };
    const say = r => r.t != null ? r.t : r.a != null ? `${r.k}: ${r.a} | ${r.b}` : `${r.k}: ${r.v}`;
    const list = P.blocks.flatMap((b, i) => [...(i ? [null] : []), ...(b.p ? [[b.p]] : [...(b.h ? [[b.h.replace(EMO, "") + ":", 1]] : []), ...(wide && b.rows.length > 2 && P.blocks.length > 2 ? [[b.rows.map(say).join("، ")]] : b.rows.map(r => [say(r)]))])]);
    const title = (px, area, max) => { let tl; do { font(c, px, 900); tl = even(c, spot(c, P.title, 1.4), area); } while (tl.length > max && (px -= 2) > 28); return { tl, px }; };
    const body = (px, area, room) => { let out, h; do { out = []; list.forEach(q => { if (!q) return out.push(null); font(c, px, q[1] ? 900 : 700); wrap(c, spot(c, q[0], 1.5), area).forEach(t => out.push([t, q[1]])); }); h = out.reduce((a, q) => a + px * (q ? 1.72 : .7), 0); } while (h > room && --px > 14); const tip = document.getElementById("studioTip"); if (tip) tip.hidden = px >= 22; return { out, px, h }; };
    const write = (B, x, y, col, hot) => B.out.forEach(q => { if (!q) { y += B.px * .7; return; } font(c, B.px, q[1] ? 900 : 700); const t = dirFix(q[0]), r = x; c.textAlign = "right"; c.fillStyle = q[1] ? hot : col; c.fillText(t, r, y + B.px); portraits(c, t, r, y + B.px, B.px); y += B.px * 1.72; });
    const pillAt = (x, y, dark) => { if (!seg) return; font(c, 26, 800); const pw = c.measureText(seg).width + 48; rr(c, x - pw, y, pw, 54, 27); c.fillStyle = dark ? INK : CREAM; c.fill(); c.textAlign = "center"; c.fillStyle = dark ? "#fff" : INK; c.fillText(seg, x - pw / 2, y + 36); };
    const pairC = before ? (n.home ? [ZULFI, n.o] : [n.o, ZULFI]) : after ? (last.home ? [ZULFI, last.opp] : [last.opp, ZULFI]) : [ZULFI], cs = await Promise.all(pairC.map(crestOf));
    const crests = (x, y, s, box) => cs.forEach((q, i) => { const xx = x - s - i * (s + 12); if (box) { rr(c, xx, y, s, s, 16); c.fillStyle = CREAM; c.fill(); } inside(c, q, xx + s / 2, y + s / 2, s * (box ? .74 : 1)); });
    const tagText = before ? nextTag() : after ? glue(last.home ? ZULFI : last.opp, last.home ? last.opp : ZULFI) : "#طواحين_نجد", footer = col => { c.textAlign = "left"; fit(c, tagText, 32, 800, W - 330, 18); c.fillStyle = col; c.fillText(tagText, 64, bottom - 10); c.textAlign = "right"; };
    const glow = on => { c.shadowColor = on ? "rgba(0,0,0,.6)" : "transparent"; c.shadowBlur = on ? 12 : 0; };

    if (tpl === "show") { // مثل أغلفة «ما قبل الـ90» في تيك توك: خلفية بيج وصورة بحواف دائرية والعنوان على شريط
      paintLight(c, W, H); inside(c, await inkLogo(INK), 64 + 62, top + 56, 132); c.textAlign = "right"; c.fillStyle = INK; const hd = seg || "طواحين نجد"; await club(c, X - 50, top + 56, 122, INK); fit(c, hd, 58, 900, W - 456, 30); c.fillText(hd, X - 126, top + 58); const sub = P.sub || (before ? `${n.home ? ZULFI : n.o} × ${n.home ? n.o : ZULFI}` : "طواحين نجد"); fit(c, sub, 34, 700, W - 456, 18); c.fillStyle = "#6B5F53"; c.fillText(sub, X - 126, top + 112);
      const y0 = top + (wide ? 140 : 164), bw = W - 128, bh = H - y0 - (story ? 170 : 56); c.save(); rr(c, 64, y0, bw, bh, 36); c.clip(); back(64, y0, bw, bh); shade(64, y0, bw, bh, [[0, .2], [.35, .5], [1, .92]]); c.restore();
      const T = title(wide ? 52 : 62, bw - 150, 2), th = T.tl.length * T.px * 1.55, B = body(wide ? 32 : 38, bw - 110, bh - th - 206), free = bh - th - B.h - 176; let y = y0 + Math.max(40, free * .7);
      T.tl.forEach(l => { font(c, T.px, 900); const w = c.measureText(l).width + 40; c.fillStyle = "#FFBF86"; c.fillRect(X - 34 - w, y, w, T.px * 1.45); c.fillStyle = INK; c.textAlign = "right"; c.fillText(l, X - 54, y + T.px * 1.06); portraits(c, l, X - 54, y + T.px * 1.06, T.px); y += T.px * 1.52; }); y += 38; glow(true); write(B, X - 40, y, "#fff", "#FFBF86"); glow(false);
      crests(X - 34, y0 + bh - 104, 74); c.textAlign = "left"; fit(c, tagText, 28, 800, bw - 330, 16); c.fillStyle = "#fff"; c.fillText(tagText, 64 + 34, y0 + bh - 56); c.textAlign = "right"; return;
    }
    if (tpl === "panel") { // صورة فوق ولوحة كريمية تحتها، وفي العريض جنب بعض
      const pw = wide ? 620 : W, ph = wide ? H : story ? 640 : 430, area = wide ? W - pw - 128 : W - 128, x0 = wide ? pw : 0; paintLight(c, W, H); back(0, 0, pw, ph); shade(0, 0, pw, ph, [[0, .45], [.5, .1], [1, .35]]); c.fillStyle = ORANGE; c.fillRect(wide ? pw - 10 : 0, wide ? 0 : ph - 10, wide ? 10 : W, wide ? H : 10); inside(c, logo, 64 + 58, top + 46, 124); await club(c, wide ? pw - 112 : X - 46, top + 52, 112, "#fff"); if (wide) pillAt(X, top, 1); else pillAt(X - 114, top + 24);
      const y0 = wide ? top + 84 : ph + 34, end = bottom - 104, T = title(wide ? 48 : 58, area, wide ? 3 : 2), hh = T.tl.length * T.px * 1.34 + (P.sub ? 58 : 0) + 40, B = body(wide ? 32 : 38, area, end - y0 - hh); let y = y0 + Math.max(0, (end - y0 - hh - B.h) * .4);
      T.tl.forEach(l => { font(c, T.px, 900); c.fillStyle = INK; c.textAlign = "right"; c.fillText(l, X, y + T.px); portraits(c, l, X, y + T.px, T.px); y += T.px * 1.34; }); if (P.sub) { fit(c, P.sub, 30, 800, area, 18); c.fillStyle = "#C2560A"; c.fillText(P.sub, X, y + 40); y += 58; } y += 40; write(B, X, y, INK, "#17703F");
      crests(X, bottom - 64, 74); c.textAlign = "left"; fit(c, tagText, 30, 800, area - 200, 16); c.fillStyle = INK; c.fillText(tagText, x0 + 64, bottom - 14); c.textAlign = "right"; return;
    }
    back(0, 0, W, H); shade(0, 0, W, H, [[0, .78], [.3, .5], [.55, .66], [1, .93]]); if (tpl === "side" || tpl === "mid") { const g = c.createLinearGradient(W, 0, W * .1, 0); g.addColorStop(0, "rgba(8,8,11,.72)"); g.addColorStop(1, "rgba(8,8,11,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    inside(c, day ? await inkLogo(INK) : logo, 64 + 58, top + 46, 124); await club(c, X - (wide ? 38 : 46), top + (wide ? 40 : 52), wide ? 92 : 112, day ? INK : "#fff"); pillAt(X - (wide ? 96 : 114), top + (wide ? 13 : 24), day); const y0 = top + (wide ? 100 : 150), end = bottom - 110;
    if (tpl === "rows") { // كل معلومة في صف زجاجي، والرقم على اليسار
      const flat = P.blocks.flatMap(b => b.p ? [{ t: b.p }] : [...(b.h ? [{ h: b.h.replace(EMO, "") }] : []), ...b.rows]), T = title(wide ? 50 : 62, W - (wide ? 420 : 128), 2), hh = T.tl.length * T.px * 1.3 + (P.sub ? 60 : 0) + 36, two = wide && flat.length > 4 && !flat.some(r => r.h), cols = two ? 2 : 1, w = (W - 128 - (cols - 1) * 16) / cols; let k = 1.25, hs; const long = r => r.t != null || (r.v && r.v.length > 20);
      const rowH = r => { if (r.h) return 58 * k; if (!long(r)) return 74 * k; font(c, 30 * k, 700); return wrap(c, spot(c, say(r), 1.5), w - 60).length * 44 * k + 26 * k; }; const lay = () => { hs = flat.map(rowH); let t = 0; for (let i = 0; i < flat.length; i += cols) t += Math.max(...hs.slice(i, i + cols)) + 10; return t; }; while (lay() > end - y0 - hh && k > .4) k -= .02; const tot = lay(); const tip = document.getElementById("studioTip"); if (tip) tip.hidden = k > .62;
      let y = y0 + Math.max(0, (end - y0 - hh - tot) * .5); glow(!day); T.tl.forEach(l => { font(c, T.px, 900); colored(l, X, y + T.px); portraits(c, l, X, y + T.px, T.px); y += T.px * 1.3; }); if (P.sub) { fit(c, P.sub, 30, 800, W - 128, 18); c.fillStyle = ink.text || (day ? INK : CREAM); c.textAlign = "right"; c.fillText(P.sub, X, y + 42); y += 60; } y += 36; glow(false);
      for (let i = 0; i < flat.length; i += cols) { const h = Math.max(...hs.slice(i, i + cols)); flat.slice(i, i + cols).forEach((r, j) => { const x = X - w - j * (w + 16); c.textAlign = "right"; if (r.h) { font(c, 32 * k, 900); c.fillStyle = ink.hot || (day ? "#B84A06" : "#FF9A5A"); c.fillText(r.h, x + w - 6, y + 40 * k); return; } rr(c, x, y, w, h, 18 * k); c.fillStyle = ink.box || (day ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.13)"); c.fill(); if (!ink.box) { c.lineWidth = 1.5; c.strokeStyle = day ? "rgba(0,0,0,.14)" : "rgba(255,255,255,.22)"; c.stroke(); } if (!flatBg || ink.hot !== flatBg) { c.fillStyle = ink.hot || ORANGE; rr(c, x + w - 8, y + 12 * k, 8, h - 24 * k, 4); c.fill(); }
          if (long(r)) { font(c, 30 * k, 700); c.fillStyle = onBox; wrap(c, spot(c, say(r), 1.5), w - 60).map(dirFix).forEach((l, q) => { const b = y + 13 * k + (q + .74) * 44 * k; c.textAlign = "right"; c.fillText(l, x + w - 28, b); portraits(c, l, x + w - 28, b, 30 * k); }); return; }
          const v = r.a != null ? `${r.a} | ${r.b}` : /^\d+-\d+ \p{L}/u.test(r.v) ? "\u061C" + r.v : r.v, ar = /\p{L}/u.test(v), t = spot(c, r.k, 1.5); c.direction = ar || r.a != null ? "rtl" : "ltr"; c.textAlign = "left"; const vf = fit(c, v, Math.round(38 * k), 900, w * .42, 14); c.fillStyle = hotC; c.fillText(v, x + 28, y + h / 2 + vf * .35); const vw = c.measureText(v).width; c.direction = "rtl"; c.textAlign = "right"; const f = fit(c, t, Math.round(32 * k), 800, w - vw - 90, 13); c.fillStyle = onBox; c.fillText(dirFix(t), x + w - 28, y + h / 2 + f * .35); portraits(c, t, x + w - 28, y + h / 2 + f * .35, f); }); y += h + 10; }
    } else {
      const area = W - (wide ? 420 : 190), T = title(wide ? 58 : story ? 78 : 70, area, wide ? 2 : 3), hh = T.tl.length * T.px * 1.3 + (P.sub ? 62 : 0) + 44, B = body(wide ? 34 : 40, area, end - y0 - hh); let y = y0 + Math.max(0, (end - y0 - hh - B.h) * (st.photo ? .9 : .5)); const xr = tpl === "side" ? X - 34 : X, y1 = y; glow(true);
      T.tl.forEach(l => { font(c, T.px, 900); colored(l, xr, y + T.px); portraits(c, l, xr, y + T.px, T.px); y += T.px * 1.3; }); if (P.sub) { fit(c, P.sub, 32, 800, area, 18); c.textAlign = "right"; c.fillStyle = CREAM; c.fillText(P.sub, xr, y + 44); y += 62; } y += 44; write(B, xr, y, "#F4F4F6", "#FF7A2E"); glow(false);
      if (tpl === "side") { c.fillStyle = ORANGE; rr(c, X - 10, y1 + 12, 10, hh + B.h - 12, 5); c.fill(); }
    }
    crests(X, bottom - 60, 74, true); footer(onBg);
  }
  let drawNo = 0;
  async function draw() {
    const cv = document.getElementById("studioCanvas"); if (!cv || !ready) return;
    const no = ++drawNo, off = document.createElement("canvas"), boxes = watch(off.getContext("2d"));
    try { await Promise.all([600, 700, 800, 900].map(w => document.fonts.load(`${w} 40px Cairo`, "طواحين نجد 123"))); } catch (e) {}
    await loadCast(); const lk = look(), chart = state.dbTab === "today" ? (dayTweets(S().day || 0)[S().dayPick || 0] || {}).chart : isTable();
    await (lk === "art" ? PLUG() ? PLUG().draw(off) : loadOpta().then(() => nzOpta.duel(off, kit())) : lk === "card" && !chart ? drawCard(off) : lk === "photo" && !chart ? drawPhoto(off) : state.dbTab === "articles" ? drawArticle(off) : state.dbTab === "clubs" ? drawClubs(off) : state.dbTab === "compare" ? drawPair(off) : ["tweets", "prematch", "today", "preds", "cover", "absence", "opta", "halves", "year", "month"].includes(state.dbTab) ? drawTweet(off) : drawStats(off));
    await placeClub(off.getContext("2d"), boxes, S().size);
    if (no !== drawNo || !cv.isConnected) return;
    cv.width = off.width; cv.height = off.height; cv.getContext("2d").drawImage(off, 0, 0);
  }

  function statsText() {
    const st = S(), p = player(), rows = rowsFor(p, st.period, st.match), a = totals(p, st.period, rows), top = `📊 | ${nameOf(p)} `, end = "\n\n#طواحين_نجد", per = { all: "في آخر 3 مواسم", sum: "في مجموع آخر 3 مواسم", career: "في مسيرته كاملة" }[st.period], t = periodTitle(st.period, rows), when = per || (/^أمام|^مع|^مجموع/.test(t) ? t : `في ${t}`);
    if (career(p)) return `${top}في مسيرته كاملة\n\n` + p.career.map(r => `▪️ ${r[0]}: ${r[1]}`).join("\n") + end;
    if (threeSeasons(p)) return `${top}في آخر 3 مواسم\n\n` + seasonsOf(p).map(r => `▪️ ${r.season} مع ${r.club} (${r.comp}): ${[N.match(r.n), r.goals && N.goalG(r.goals), r.assists && N.assist(r.assists)].filter(Boolean).join("، ")}${r.rating === "-" ? "" : `، التقييم ${r.rating}`}`).join("\n") + `\n\nالمجموع: ${seasonTotals(p).join("، ")}.` + end;
    if (!a.n) return `${top}${when}\n\nما فيه مباريات مسجلة له في هذه الفترة`;
    return `${top}${when}\n\n` + chosenKeys(p, a).filter(k => BY_KEY[k][2](a) !== "").map(k => `▪️ ${edited(k, "k", BY_KEY[k][1])}: ${edited(k, "v", BY_KEY[k][2](a))}`).join("\n") + (a.covered < a.n ? (a.covered ? `\n\nالأرقام التفصيلية من ${a.covered} مباراة من أصل ${a.n}` : "") : "") + end;
  }

  // ---------- المقال التحليلي: قراءة أعمق من أرقام المباريات
  const words = l => recWords(rec(l));
  const scoredConceded = (f, a) => !f && !a ? "لم يسجل الزلفي ولم يستقبل" : `${f ? `سجل الزلفي ${N.goal(f)}` : "لم يسجل الزلفي"} و${a ? `استقبل ${N.goal(a)}` : "لم يستقبل"}`;
  const DEEP = [["evo", "تطور لاعب", 1], ["trio", "ثلاثي الهجوم"], ["duo", "الشراكات"], ["sub", "البديل المؤثر", 1], ["back", "عودة لاعب", 1], ["gone", "الزلفي بدون لاعب", 1], ["wall", "شباك الزلفي"], ["late", "الدقائق الأخيرة"], ["mind", "شخصية الفريق"], ["curve", "منحنى الموسم"], ["scout", "تحليل الخصم القادم"]];
  const seasonOf_ = s => appearances().matches.filter(x => x.season === s);
  const chrono = l => l.slice().reverse();
  const NTH = ["", "أكثر", "ثاني أكثر", "ثالث أكثر", "رابع أكثر", "خامس أكثر"];
  const mins = r => Number(r.s.minutes_played) || 0;
  const rowOf = (x, name) => x.team.find(r => r.name === name && r.played);
  const m1 = e => parseInt(e.min, 10);
  // فترة وجود اللاعب في الملعب [دخل، خرج]، وترتيب الأهداف في نفس الدقيقة لصالح من كان في الملعب
  function onPitch(x, name) {
    const r = rowOf(x, name); if (!r) return null;
    const ev = evs(x).filter(e => e.side === x.side), i = ev.find(e => e.type === "sub" && e.name === name), o = ev.find(e => e.type === "sub" && e.out === name), red = ev.find(e => e.type === "red" && e.name === name);
    return { r, from: r.start ? 0 : i ? m1(i) : 90 - mins(r), to: o ? m1(o) : red ? m1(red) : 999, left: Boolean(o || red) };
  }
  function withPlayer(list, name) {
    const a = { on: 0, min: 0, gf: 0, ga: 0 }, b = { min: 0, gf: 0, ga: 0 }, exit = { n: 0, min: 0, gf: 0, ga: 0 };
    list.filter(x => x.hasStats && goalsOf(x).length === x.gf + x.ga).forEach(x => {
      const p = onPitch(x, name), all = goalsOf(x);
      const inn = e => p && m1(e) >= p.from && m1(e) <= p.to, len = p ? Math.min(90, p.to) - p.from : 0;
      a.min += len; b.min += 90 - len; if (p) a.on++;
      all.forEach(e => { const t = inn(e) ? a : b; t[e.side === x.side ? "gf" : "ga"]++; });
      if (p && p.left && p.to < 90) { exit.n++; exit.min += 90 - p.to; all.filter(e => m1(e) > p.to).forEach(e => exit[e.side === x.side ? "gf" : "ga"]++); }
    });
    return { a, b, exit };
  }
  function longestRun(list, ok) { let best = [], cur = []; list.forEach(x => { cur = ok(x) ? [...cur, x] : []; if (cur.length > best.length) best = cur; }); return best; }
  const perWords = (g, m) => g ? `هدفًا كل ${N.minute(Math.round(m / g))}` : "صفر أهداف";
  const placeIn = (list, name) => { const i = list.findIndex(q => q[0] === name); return i < 0 ? 0 : 1 + list.filter(q => q[1] > list[i][1]).length; };

  function deepEvo(p) {
    const name = nameOf(p), cur = seasonOf_(SEASON), rows = playedBy(p).filter(r => r.x.season === SEASON && !r.x.club), a = sum(rows), out = [];
    if (!a.n) return [["none", `${name} لم يشارك هذا الموسم`]];
    const table = squadTop(cur, q => q.get("minutes_played")), at = placeIn(table, name), mine = a.get("minutes_played"), old = seasonsOf(p).find(q => q.slot === PREV), wasHere = old && old.club === ZULFI;
    out.push(["title", `${name}، ${!old ? "موسمه الأول تحت الأضواء" : wasHere ? "من موسم إلى موسم" : `أول موسم بقميص الطواحين`}`]);
    out.push(["intro", at === 1 ? `فرض نفسه أكثر لاعبي الزلفي مشاركة هذا الموسم بـ${N.minute(mine)}` : `جمع ${N.minute(mine)} هذا الموسم${at <= 5 ? ` ليصبح ${NTH[at]} لاعبي الزلفي مشاركة` : `، وترتيبه ${ord(at)} بين لاعبي الزلفي في المشاركة`}، بفارق ${N.minute(table[0][1] - mine)} خلف ${table[0][0]}`]);
    out.push(["play", `خاض ${N.match(a.n)}${a.starts === a.n ? "، كلها أساسيًا" : a.starts ? `، منها ${a.starts} أساسيًا` : "، كلها بديلًا"}، ${a.get("goals") || a.get("assists") ? join([a.get("goals") && `سجل ${N.goal(a.get("goals"))}`, a.get("assists") && `قدّم ${N.assist(a.get("assists"))}`].filter(Boolean)) : "دون مساهمة مباشرة بالأهداف"}، ومركزه ${p.pos}`]);
    if (old) {
      const per = q => q.goals + q.assists, now = a.get("goals") + a.get("assists");
      out.push(["old", `في موسم ${old.season} لعب ${N.match(old.n)} مع ${old.club}${per(old) ? `، وساهم ${by(N.goalG(per(old)))} تسجيلًا وصناعة` : " دون مساهمة بالأهداف"}${old.part ? " (المسجل جزء من الموسم)" : ""}`]);
      if (!old.part && old.n >= 5 && a.n >= 5) { const x = now / a.n, y = per(old) / old.n; if (now + per(old) > 1 && Math.abs(x - y) > .03) out.push(["rate", `معدل مساهماته ${x > y ? "ارتفع" : "نزل"} من ${y.toFixed(2)} إلى ${x.toFixed(2)} في المباراة الواحدة`]); }
      const prevRows = ((appearances().all || {})[p.id] || []).filter(r => r.played && r.x.season === PREV), b = sum(prevRows);
      if (b.n >= 5) {
        const p90 = (s, k) => s.get(k) / Math.max(1, s.get("minutes_played")) * 90, ups = [["chances_created", "صناعة الفرص"], ["duel_won", "الالتحامات المكسوبة"], ["recoveries", "استعادة الكرة"], ["tackles", "التدخلات"], ["total_shots", "التسديدات"], ["passes_into_final_third", "التمريرات للثلث الأخير"]].map(([k, l]) => [l, p90(b, k), p90(a, k)]).filter(q => q[1] >= .3 || q[2] >= .3).sort((q, w) => (w[2] - w[1]) / (w[1] + .5) - (q[2] - q[1]) / (q[1] + .5));
        const g = ups.filter(q => q[2] > q[1] * 1.1).slice(0, 3), d = ups.filter(q => q[2] < q[1] * .9).slice(-2), say = q => `${q[0]} (${q[1].toFixed(1)} إلى ${q[2].toFixed(1)})`;
        if (g.length) out.push(["up", `أرقامه لكل 90 دقيقة تحسنت في ${g.map(say).join("، ")}`]);
        if (d.length) out.push(["down", `وتراجعت في ${d.map(say).join("، ")}`]);
        if (a.rating && b.rating) out.push(["rt", `متوسط تقييمه ${Math.abs(a.rating - b.rating) < .05 ? `ثابت عند ${a.rating.toFixed(2)}` : `${a.rating > b.rating ? "ارتفع" : "نزل"} من ${b.rating.toFixed(2)} إلى ${a.rating.toFixed(2)}`}`]);
      }
    }
    const L = LEAGUE.players.find(q => q.i === String(p.fotmobId)); if (L) { const top = leagueRank(L).slice(0, 3); if (top.length) out.push(["lg", `بين لاعبي مركزه في الدوري، يظهر ${top.map(q => `في المركز ${ord(q[1])} في ${q[0]}`).join("، و")}`]); }
    if (a.n >= 8) { const f = sum(rows.slice(0, 5)), e = sum(rows.slice(-5)); if (f.rating && e.rating) out.push(["trend", Math.abs(f.rating - e.rating) < .1 ? `حافظ على مستواه من بداية الموسم، بتقييم ${e.rating.toFixed(2)} في أول 5 مباريات له و${f.rating.toFixed(2)} في آخر 5` : `بدأ الموسم بتقييم ${e.rating.toFixed(2)} في أول 5 مباريات له، و${f.rating > e.rating ? "ارتفع" : "نزل"} إلى ${f.rating.toFixed(2)} في آخر 5`]); }
    const c = streak(cur, x => { const r = rowOf(x, name); return r && r.start; }); if (c > 2) out.push(["run", `بدأ أساسيًا في آخر ${N.match(c)} متتالية`]);
    return out;
  }
  function deepTrio() {
    const L = seasonOf_(SEASON).filter(x => !x.cup), g = zGoals(L), own = g.filter(e => e.note === "own").length, sc = tally(g.filter(e => e.note !== "own").map(e => e.name)), as = Object.fromEntries(tally(g.map(e => e.assist))), out = [];
    if (sc.length < 3) return [["none", "ما فيه ثلاثة هدافين للحين"]];
    const t = sc.slice(0, 3), nm = t.map(q => q[0]), tot_ = t.reduce((s, q) => s + q[1], 0), inv = g.filter(e => (e.note !== "own" && nm.includes(e.name)) || nm.includes(e.assist)).length;
    const share = c => { const l = (CLUBS[c] || { players: {} }).players.goals || [], r = tableRow(c); return l.length >= 3 && r && Number(r.gf) ? [c, l.slice(0, 3).reduce((s, q) => s + q[1], 0), Number(r.gf)] : null; };
    const all = (APP_DATA.standings || []).map(r => share(r.club)).filter(Boolean).sort((a, b) => b[1] - a[1]), at = placeIn(all, ZULFI);
    out.push(["title", at === 1 ? "لا أحد يمتلك ثلاثيًا كهذا" : `${lastName(nm[0])} و${lastName(nm[1])} و${lastName(nm[2])}.. ثلاثي الطواحين`]);
    if (at) out.push(["rank", at === 1 ? `الزلفي يملك أكثر ثلاثي تسجيلًا في دوري الأولى هذا الموسم` : `ثلاثي الزلفي في المركز ${ord(at)} بين أندية دوري الأولى في عدد الأهداف، والأول ثلاثي ${all[0][0]} ${by(N.goalG(all[0][1]))}`]);
    out.push(["list", `${names(t, 3)}، سجل الثلاثي مجتمعًا ${N.goal(tot_)} من أصل ${g.length} للفريق في الدوري، أي ما يعادل ${pct(tot_, g.length)}% من إجمالي أهداف الزلفي`]);
    out.push(["inv", `بإضافة الصناعة، شارك واحد منهم على الأقل في ${inv} من أهداف الفريق الـ${g.length} (${pct(inv, g.length)}%)`]);
    const link = g.filter(e => e.note !== "own" && nm.includes(e.name) && nm.includes(e.assist)).length; out.push(["link", link ? `${count(link, "هدف واحد جاء", "هدفان جاءا", "أهداف جاءت", "هدفًا جاء")} من صناعة لاعب في الثلاثي لزميله` : "لم يأتِ أي هدف بينهم مباشرة، وكل واحد منهم يسجل من صناعة بقية الفريق"]);
    const tg = L.filter(x => nm.every(n => { const r = rowOf(x, n); return r && r.start; })), rest = L.filter(x => !tg.includes(x));
    if (tg.length) { const r = rec(tg); out.push(["xi", `بدأ الثلاثة معًا في ${N.match(tg.length)}، ${recWords(r, "الزلفي")} وسجل ${N.goal(r.gf)}`]); }
    if (tg.length > 2 && rest.length > 2) out.push(["ppg", `معدل نقاط الزلفي ${ppg(tg)} في المباراة بوجودهم معًا من البداية، و${ppg(rest)} في بقية المباريات`]);
    const others = g.length - own - tot_; out.push(["rest", `بقية الفريق سجلت ${N.goal(others)} عبر ${count(sc.length - 3, "لاعب واحد", "لاعبين اثنين", "لاعبين", "لاعبًا")}${own ? `، و${count(own, "هدف واحد", "هدفان", "أهداف", "هدفًا")} بالخطأ من الخصوم` : ""}`]);
    return out;
  }
  const ppg = l => { const r = rec(l); return ((r.w * 3 + r.d) / Math.max(1, r.n)).toFixed(2); };
  function deepDuo() {
    const L = seasonOf_(SEASON), g = zGoals(L).filter(e => e.assist && e.note !== "own"), pairs = tally(g.map(e => `${e.assist} إلى ${e.name}`)), any = tally(g.map(e => [e.assist, e.name].sort().join(" و"))), out = [["title", "من يفهم من في الزلفي؟"]];
    if (!g.length) return [["none", "ما فيه أهداف بصناعة مسجلة"]];
    const all = zGoals(L).filter(e => e.note !== "own").length; out.push(["n", `${g.length} من أهداف الزلفي الـ${all} جاءت بتمريرة حاسمة (${pct(g.length, all)}%)`]);
    out.push(["best", `أكثر خط تهديفي: ${names(pairs, 3)}`]); if (any[0][1] > 1) out.push(["any", `أكثر ثنائي بينهما أهداف بالاتجاهين: ${names(any, 2)}`]);
    const by_ = {}; g.forEach(e => (by_[e.assist] = by_[e.assist] || new Set()).add(e.name)); const w = Object.entries(by_).map(([n, s]) => [n, s.size]).sort((a, b) => b[1] - a[1]); if (w[0][1] > 1) out.push(["wide", `${w[0][0]} صنع لـ${w[0][1]} لاعبين مختلفين، الأكثر تنوعًا في الفريق`]);
    const duo = {}; L.forEach(x => { const s = x.team.filter(r => r.start).map(r => r.name); s.forEach((a, i) => s.slice(i + 1).forEach(b => { const k = [a, b].sort().join(" و"); (duo[k] = duo[k] || []).push(x); })); });
    const ok = Object.entries(duo).filter(q => q[1].length >= Math.max(4, L.length * .35)).map(([k, l]) => [k, l, Number(ppg(l))]).sort((a, b) => b[2] - a[2] || b[1].length - a[1].length);
    if (ok.length) { out.push(["start", `أفضل ثنائي بالنتائج عند البدء معًا: ${ok[0][0]}، بمعدل ${ok[0][2].toFixed(2)} نقطة في ${N.match(ok[0][1].length)}`]); const m = ok.slice().sort((a, b) => b[1].length - a[1].length)[0]; out.push(["most", `أكثر ثنائي بدأ معًا: ${m[0]} في ${N.match(m[1].length)}`]); }
    return out;
  }
  function deepSub(p) {
    const L = seasonOf_(SEASON), name = nameOf(p), rows = L.map(x => [x, onPitch(x, name)]).filter(q => q[1] && !q[1].r.start), out = [];
    if (!rows.length) return [["none", `${name} لم يدخل بديلًا هذا الموسم`]];
    const a = sum(rows.map(q => q[1].r)), g = a.get("goals"), s = a.get("assists"), m = a.get("minutes_played"), avg = Math.round(rows.reduce((t, q) => t + q[1].from, 0) / rows.length);
    const bench = L.flatMap(x => x.team.filter(r => !r.start && r.played)), tb = {}; bench.forEach(r => tb[r.name] = (tb[r.name] || 0) + (r.s.goals || 0) + (r.s.assists || 0)); const order = Object.entries(tb).filter(q => q[1]).sort((q, w) => w[1] - q[1]), at = placeIn(order, name);
    out.push(["title", at === 1 && g + s > 1 ? `${name}.. رصاصة من مقاعد البدلاء` : `${name}، الورقة البديلة`]);
    out.push(["n", `دخل بديلًا في ${N.match(rows.length)} هذا الموسم، ومتوسط دخوله عند الدقيقة ${avg}، وجمع منها ${N.minute(m)}`]);
    out.push(["ga", g + s ? `ساهم ${by(N.goalG(g + s))} وهو بديل (${[g && `سجل ${g}`, s && `صنع ${s}`].filter(Boolean).join(" و")})، بمعدل مساهمة كل ${N.minute(Math.round(m / (g + s)))}${at === 1 ? "، الأعلى بين بدلاء الزلفي" : ""}` : "لم يسجل أو يصنع من مقاعد البدلاء حتى الآن"]);
    let gf = 0, ga = 0, up = 0; rows.forEach(([x, q]) => { const z = goalsOf(x).filter(e => m1(e) >= q.from), f = z.filter(e => e.side === x.side).length, c = z.length - f; gf += f; ga += c; const bf = x.gf - f - (x.ga - c), af = x.gf - x.ga; if (Math.sign(af) > Math.sign(bf)) up++; });
    out.push(["after", `بعد دخوله ${scoredConceded(gf, ga)}${up ? `، وتحسنت النتيجة لصالح الزلفي في ${N.match(up)}` : ""}`]);
    const st = sum(L.map(x => rowOf(x, name)).filter(r => r && r.start)); if (st.n && st.rating && a.rating) out.push(["vs", `تقييمه بديلًا ${a.rating.toFixed(2)}، وأساسيًا ${st.rating.toFixed(2)} في ${N.match(st.n)}`]);
    const w = a.get("duel_won"), l = a.get("duel_lost"), ch = a.get("chances_created"), dr = a.get("dribbles_succeeded"); const e = [ch && `صنع ${N.chance(ch)}`, dr && `راوغ بنجاح ${N.recov(dr)}`, w + l > 4 && `كسب ${pct(w, w + l)}% من التحاماته`].filter(Boolean); if (e.length) out.push(["what", `ما يقدمه عند الدخول: ${e.join("، و")}`]);
    if (order.length) out.push(["bench", `أكثر بدلاء الزلفي مساهمة بالأهداف: ${names(order, 3)}`, true]);
    return out;
  }
  // صيغة «عودة لاعب»: عنوان، ثم فقرات قصيرة، ودقائق كل مباراة في نقاط
  const THESE = ["", "هذه المباراة", "هاتين المباراتين", "الثلاث", "الأربع", "الخمس", "الست", "السبع", "الثمان", "التسع", "العشر"];
  function deepBack(p) {
    const name = nameOf(p), last_ = p.last || name, L = chrono(seasonOf_(SEASON).filter(x => x.hasStats)), out = []; if (!L.some(x => rowOf(x, name))) return [["none", `${name} لم يشارك هذا الموسم`]];
    let run = 0; for (const x of L.slice().reverse()) { if (!rowOf(x, name)) break; run++; }
    const upto = L.slice(0, L.length - run), gone = run ? (() => { let n = 0; for (const x of upto.slice().reverse()) { if (rowOf(x, name)) break; n++; } return n; })() : 0, last = L.slice(-run || L.length), out_ = run ? 0 : streak(L.slice().reverse(), x => !rowOf(x, name));
    const wins = r => r.w === r.n ? `حقق الزلفي ${nWw(r.w)}` : recWords(r, "الزلفي"), rate = l => { const v = Number(ppg(l)); return `بمعدل ${Number.isInteger(v) && v ? N.point(v) : `${v || "صفر"} نقطة`} في المباراة`; };
    if (!run) {
      out.push(["title", `📉 | ${name} خارج الحسابات مؤقتًا`], ["away", `غاب ${name} عن آخر ${out_ === 1 ? "مباراة" : N.match(out_)} للزلفي${p.injury ? `، والسبب ${p.injury.reason || p.injury}` : ""}.`]); const r = rec(L.slice(-out_)), a = sum(L.map(x => rowOf(x, name)).filter(Boolean));
      out.push(["bef", `قبل غيابه شارك في ${N.match(a.n)} هذا الموسم، وجمع خلالها ${N.minute(a.get("minutes_played"))}${a.rating ? `، بمتوسط تقييم ${a.rating.toFixed(2)}` : ""}.`], ["res", `وخلال غيابه، ${wins(r)}، ${rate(L.slice(-out_))}.`]); return out;
    }
    const now = sum(last.map(x => rowOf(x, name))), before = sum(upto.map(x => rowOf(x, name)).filter(Boolean)), whole = gone < 2;
    out.push(["title", `📈 | ${whole ? `${name}، حضور لا ينقطع` : `${name} يستعيد مكانه${rowOf(last[last.length - 1], name).start ? " في التشكيلة الأساسية" : ""}`}`]);
    if (!whole) out.push(["gap", `غاب ${name} عن ${N.match(gone)}، قبل أن يعود للمشاركة أمام ${last[0].opp} في ${last[0].m.date.replace(/ \d{4}$/, "")}.`]);
    const how = run === 1 ? (now.starts ? "، وبدأها أساسيًا" : "، ودخلها بديلًا") : now.starts === run ? "، جميعها أساسيًا" : now.starts ? `، منها ${now.starts} أساسيًا` : "، جميعها بديلًا";
    out.push(["run", `${whole ? `${name} شارك` : "منذ عودته، شارك"} في ${N.match(run)}${run > 2 ? " متتالية" : run === 2 ? " متتاليتين" : ""}${how}، وجمع خلالها ${N.minute(now.get("minutes_played"))}.`]);
    const f = last.slice(-5); out.push(["mins", `${run > 5 ? "دقائقه في آخر 5 مباريات:\n" : ""}${f.map(x => `▪️ أمام ${x.opp}: ${N.minute(mins(rowOf(x, name)))}.`).join("\n")}`, false, `دقائقه في كل مباراة (${f.length})`]);
    const ga = now.get("goals") + now.get("assists"); if (ga) { const x = last.slice().reverse().find(q => rowOf(q, name).s.goals || rowOf(q, name).s.assists); out.push(["ga", `ساهم ${last_} ${by(N.goalG(ga))} خلال هذه السلسلة، ${ga === 1 ? "وكان ذلك" : ga === 2 ? "كان آخرهما" : "كان آخرها"} أمام ${x.opp}.`]); }
    if (!whole && before.n && before.rating && now.rating) { const a = before.rating.toFixed(2), b = now.rating.toFixed(2); out.push(["cmp", `وعلى مستوى التقييم، ${a === b ? `حافظ على متوسطه قبل الغياب وبعد العودة (${a})` : `${Number(b) > Number(a) ? "ارتفع" : "تراجع"} متوسطه من ${a} قبل الغياب إلى ${b} بعد العودة`}.`]); }
    out.push(["team", `وخلال ${run < 3 ? THESE[run] : THESE[run] ? `هذه المباريات ${THESE[run]}` : `هذه المباريات الـ${run}`}، ${wins(rec(last))}.`]);
    return out;
  }
  function deepGone(p) {
    const name = nameOf(p), L = seasonOf_(SEASON).filter(x => x.hasStats), w = withPlayer(L, name), inn = L.filter(x => rowOf(x, name)), no = L.filter(x => !rowOf(x, name)), out = []; if (!inn.length) return [["none", `${name} لم يشارك هذا الموسم`]];
    out.push(["title", `ماذا يحدث للزلفي بدون ${name}؟`]);
    out.push(["rec", no.length ? `بمشاركته لعب الزلفي ${N.match(inn.length)} بمعدل ${ppg(inn)} نقطة، ومن دونه ${N.match(no.length)} بمعدل ${ppg(no)}` : `لم يغب عن أي مباراة هذا الموسم، ومعدل نقاط الزلفي ${ppg(inn)} في المباراة`]);
    out.push(["on", `وهو في الملعب (${N.minute(w.a.min)}) يسجل الزلفي ${perWords(w.a.gf, w.a.min)}، ويستقبل ${perWords(w.a.ga, w.a.min)}`]);
    if (w.b.min >= 45) out.push(["off", `وهو خارجه (${N.minute(w.b.min)}) يسجل ${perWords(w.b.gf, w.b.min)}، ويستقبل ${perWords(w.b.ga, w.b.min)}`]);
    if (w.exit.n) out.push(["exit", `خرج مستبدلًا أو مطرودًا في ${N.match(w.exit.n)}، وبعد خروجه ${scoredConceded(w.exit.gf, w.exit.ga)} في ${N.minute(w.exit.min)}`]);
    if (w.b.min >= 180) { const d = w.b.ga / w.b.min - w.a.ga / w.a.min, g = w.a.gf / w.a.min - w.b.gf / w.b.min; out.push(["say", Math.abs(d) * 90 < .15 && Math.abs(g) * 90 < .15 ? "الفارق بين وجوده وغيابه بسيط، والفريق يحافظ على توازنه" : `الأثر الأوضح ${Math.abs(d) >= Math.abs(g) ? `دفاعي: الفريق يستقبل ${d > 0 ? "أكثر" : "أقل"} في غيابه` : `هجومي: الفريق يسجل ${g > 0 ? "أكثر" : "أقل"} بوجوده`}`]); }
    const st = squad().map(q => { const v = withPlayer(L, nameOf(q)); return v.a.min >= 270 ? [nameOf(q), (v.a.gf - v.a.ga) / v.a.min * 90] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1]), at = placeIn(st, name);
    if (at) out.push(["rank", `فارق الأهداف وهو في الملعب ${st[at - 1][1] >= 0 ? "+" : ""}${((w.a.gf - w.a.ga) / w.a.min * 90).toFixed(2)} لكل 90 دقيقة، وترتيبه ${ord(at)} بين ${st.length} لاعبًا في الزلفي لعبوا 270 دقيقة فأكثر`, true]);
    return out;
  }
  function deepWall() {
    const L = seasonOf_(SEASON), o = chrono(L), r = rec(L), cs = L.filter(x => !x.ga).length, l10 = L.slice(0, 10), cs10 = l10.filter(x => !x.ga).length, run = streak(L, x => x.ga > 0), cr = streak(L, x => !x.ga), best = longestRun(o, x => !x.ga), worst = longestRun(o, x => x.ga > 0), out = [], g = oGoals(L);
    if (!L.length) return [["none", "ما فيه مباريات"]];
    out.push(["title", "شباك الزلفي تحت المجهر"]);
    out.push(["cs", `حافظ الزلفي على نظافة شباكه في ${N.match(cs)} من أصل ${r.n} هذا الموسم، ${cs10 ? `منها ${N.match(cs10)}` : "ولا واحدة منها"} خلال آخر ${l10.length} مواجهات`]);
    if (run > 1) out.push(["run", `وصل إلى ${N.match(run)} متتالية يستقبل خلالها هدفًا واحدًا على الأقل`]); else if (cr > 1) out.push(["run", `آخر ${N.match(cr)} له انتهت بشباك نظيفة`]);
    out.push(["long", `أطول سلسلة بشباك نظيفة هذا الموسم ${N.match(best.length)}، وأطول سلسلة استقبل في كل مبارياتها ${N.match(worst.length)}`]);
    out.push(["split", `استقبل ${N.goal(rec(L.filter(x => x.home)).ga)} على أرضه و${N.goal(rec(L.filter(x => !x.home)).ga)} خارجها`]);
    if (g.length) { const b = [[0, 15], [16, 30], [31, 45], [46, 60], [61, 75], [76, 200]].map(([p, q]) => [p, q, g.filter(e => m1(e) >= p && m1(e) <= q).length]).sort((p, q) => q[2] - p[2])[0]; out.push(["when", `أكثر فترة استقبل فيها ${b[1] > 90 ? "بعد الدقيقة 75" : `بين الدقيقتين ${b[0] || 1} و${b[1]}`}، ${by(N.goalG(b[2]))} من أصل ${g.length}`]); const pen = g.filter(e => e.note === "pen").length, own = g.filter(e => e.note === "own").length; if (pen || own) out.push(["how", `من هذه الأهداف: ${join([pen && `${pen} من ركلات جزاء`, own && `${own} بالخطأ في مرماه`].filter(Boolean))}`, true]); }
    const sh = tot(L, "إجمالي التسديدات"), on = tot(L, "التسديدات على المرمى"), bg = tot(L, "فرص محققة"); if (sh) out.push(["allow", `يسمح لخصومه بـ${oneDp(sh.o / sh.n)} تسديدة في المباراة${on ? `، منها ${oneDp(on.o / on.n)} على المرمى` : ""}${bg ? `، و${oneDp(bg.o / bg.n)} فرصة محققة` : ""}`]);
    if (L.length >= 10 && sh) { const f = tot(L.slice(0, 5), "إجمالي التسديدات"), e = tot(o.slice(0, 5), "إجمالي التسديدات"); if (f && e) out.push(["trend", `في أول 5 مباريات سدد عليه الخصوم ${oneDp(e.o / e.n)} في المباراة، وفي آخر 5 ${oneDp(f.o / f.n)}`]); }
    const ex = squad().map(p => [nameOf(p), withPlayer(L, nameOf(p)).exit]).filter(q => q[1].ga > 1 && q[1].n > 1).sort((a, b) => b[1].ga / b[1].min - a[1].ga / a[1].min)[0]; if (ex) out.push(["exit", `استقبل الزلفي ${N.goal(ex[1].ga)} بعد خروج ${ex[0]} في ${N.match(ex[1].n)} استُبدل فيها، الأعلى نسبة بين لاعبي الفريق`]);
    return out;
  }
  function scoreAt(x, min) { const g = goalsOf(x).filter(e => m1(e) <= min), z = g.filter(e => e.side === x.side).length; return z - (g.length - z); }
  // النتيجة بعد كل هدف بالترتيب، مع فصل أهداف الوقت بدل الضائع (90+4 قبل 90+12)
  const minKey = e => { const q = String(e.min).match(/\d+/g) || [0]; return Number(q[0]) * 100 + Number(q[1] || 0); };
  function running(x) { let d = 0; return goalsOf(x).slice().sort((a, b) => minKey(a) - minKey(b)).map(e => d += e.side === x.side ? 1 : -1); }
  const ptsOf = d => d > 0 ? 3 : d ? 0 : 1;
  function deepLate() {
    const L = seasonOf_(SEASON).filter(x => goalsOf(x).length === x.gf + x.ga), late = e => m1(e) >= 76, z = zGoals(L), o = oGoals(L), zl = z.filter(late), ol = o.filter(late), out = []; if (!L.length) return [["none", "ما فيه أحداث مسجلة"]];
    const ch = L.map(x => [x, ptsOf(x.gf - x.ga) - ptsOf(scoreAt(x, 75))]), won = ch.filter(q => q[1] > 0), lost = ch.filter(q => q[1] < 0), W = won.reduce((s, q) => s + q[1], 0), D = -lost.reduce((s, q) => s + q[1], 0);
    out.push(["title", W > D ? "الزلفي لا يستسلم حتى الصافرة" : D > W ? "الدقائق الأخيرة تكلف الزلفي" : "ربع الساعة الأخير في مباريات الزلفي"]);
    out.push(["n", `بعد الدقيقة 75 سجل الزلفي ${N.goal(zl.length)} من أصل ${z.length} (${pct(zl.length, z.length)}%)، واستقبل ${N.goal(ol.length)} من أصل ${o.length} (${pct(ol.length, o.length)}%)`]);
    out.push(["pts", `الأهداف المتأخرة أضافت له ${W ? N.point(W) : "صفر نقاط"} وأفقدته ${D ? N.point(D) : "صفر نقاط"}`]);
    if (won.length) out.push(["won", `كسب نقاطًا متأخرة أمام ${won.map(q => q[0].opp).join("، ")}`]); if (lost.length) out.push(["lost", `وفقد نقاطًا متأخرة أمام ${lost.map(q => q[0].opp).join("، ")}`]);
    if (zl.length) out.push(["who", `الأكثر تسجيلًا في هذه الدقائق: ${names(tally(zl.filter(e => e.note !== "own").map(e => e.name)), 3)}`]);
    const add = z.filter(e => m1(e) >= 90).length, addo = o.filter(e => m1(e) >= 90).length; if (add + addo) out.push(["add", `من الدقيقة 90 وما بعدها: ${add ? `سجل ${N.goal(add)}` : "لم يسجل"}، و${addo ? `استقبل ${N.goal(addo)}` : "لم يستقبل"}`]);
    const s2 = tot(L, "إجمالي التسديدات", SECOND), s1 = tot(L, "إجمالي التسديدات", FIRST); if (s1 && s2) out.push(["shots", `يسدد خصومه ${oneDp(s1.o / s1.n)} في الشوط الأول و${oneDp(s2.o / s2.n)} في الثاني، ويسدد الزلفي ${oneDp(s1.z / s1.n)} ثم ${oneDp(s2.z / s2.n)}`]);
    const lead = L.filter(x => scoreAt(x, 75) > 0), keep = lead.filter(x => x.res === "w").length; if (lead.length) out.push(["keep", `كان متقدمًا عند الدقيقة 75 في ${N.match(lead.length)}، وفاز في ${keep} منها`]);
    return out;
  }
  function deepMind() {
    const L = seasonOf_(SEASON).filter(x => goalsOf(x).length === x.gf + x.ga), marks = running, beh = L.filter(x => marks(x).some(d => d < 0)), ahead = L.filter(x => marks(x).some(d => d > 0)), out = []; if (!L.length) return [["none", "ما فيه أحداث مسجلة"]];
    const rb = rec(beh), ra = rec(ahead), got = rb.w * 3 + rb.d, drop = ra.d * 2 + ra.l * 3;
    out.push(["title", "شخصية الزلفي حين يتقدم وحين يتأخر"]);
    if (ahead.length) out.push(["ahead", `تقدم في النتيجة في ${N.match(ra.n)}: ${words(ahead)}، ${drop ? `وفرّط في ${N.point(drop)}` : "ولم يفرّط في أي نقطة"}`]);
    if (beh.length) out.push(["behind", `تأخر في ${N.match(rb.n)}: ${words(beh)}، ${got ? `واستعاد ${N.point(got)}` : "ولم يستعد أي نقطة"}`]);
    const one = L.filter(x => Math.abs(x.gf - x.ga) === 1), ro = rec(one); if (one.length) out.push(["one", `${count(one.length, "مباراة واحدة حُسمت", "مباراتان حُسمتا", "مباريات حُسمت", "مباراة حُسمت")} بفارق هدف، ${recWords(ro, "الزلفي")}`]);
    const after = chrono(L).filter((x, i, a) => i && a[i - 1].res === "l"); if (after.length) out.push(["resp", `بعد كل خسارة، في المباراة التالية ${words(after)}`]);
    const top = L.filter(x => (tableRow(x.opp) || {}).pos <= 6), low = L.filter(x => (tableRow(x.opp) || {}).pos > 12); if (top.length && low.length) out.push(["big", `أمام أول 6 في الترتيب معدله ${ppg(top)} نقطة، وأمام آخر 6 ${ppg(low)}`]);
    const z = L.filter(x => !goalsOf(x).length).length; if (z) out.push(["nil", `انتهت ${N.match(z)} بالتعادل السلبي`]);
    const h1 = L.filter(x => scoreAt(x, 45) === 0), rh = rec(h1); if (h1.length > 2) out.push(["ht", `إذا انتهى الشوط الأول بالتعادل، يفوز في ${pct(rh.w, rh.n)}% من المباريات (${rh.w} من ${rh.n})`]);
    return out;
  }
  function deepCurve() {
    const o = chrono(seasonOf_(SEASON).filter(x => !x.cup)), out = []; if (o.length < 6) return [["none", "نحتاج 6 مباريات على الأقل في الدوري"]];
    const parts = []; for (let i = 0; i < o.length; i += 5) parts.push(o.slice(i, i + 5)); if (parts[parts.length - 1].length < 3) parts[parts.length - 2].push(...parts.pop());
    const v = parts.map(l => [l, rec(l)]), p = r => r.w * 3 + r.d, best = v.slice().sort((a, b) => p(b[1]) / b[1].n - p(a[1]) / a[1].n)[0], half = Math.ceil(o.length / 2), A = o.slice(0, half), B = o.slice(half), range = l => `الجولات ${l[0].round} إلى ${l[l.length - 1].round}`;
    out.push(["title", Number(ppg(B)) > Number(ppg(A)) + .1 ? "منحنى الزلفي يصعد" : Number(ppg(B)) < Number(ppg(A)) - .1 ? "بداية أقوى من الاستمرار" : "موسم على إيقاع واحد"]);
    out.push(["half", `في أول ${N.match(A.length)} جمع الزلفي ${N.point(p(rec(A)))} بمعدل ${ppg(A)}، وفي ${N.match(B.length)} بعدها ${N.point(p(rec(B)))} بمعدل ${ppg(B)}`]);
    out.push(["parts", "النقاط على فترات:\n" + v.map(([l, r]) => `${range(l)}: ${p(r)} من ${r.n * 3} (له ${r.gf}، عليه ${r.ga})`).join("\n")]);
    out.push(["best", `أفضل فتراته ${range(best[0])}، ${recWords(best[1])}`]);
    const ab = rec(A), bb = rec(B); out.push(["goals", `هجوميًا انتقل من ${(ab.gf / ab.n).toFixed(1)} إلى ${(bb.gf / bb.n).toFixed(1)} هدف في المباراة، ودفاعيًا من ${(ab.ga / ab.n).toFixed(1)} إلى ${(bb.ga / bb.n).toFixed(1)}`]);
    const pv = chrono(seasonOf_(PREV).filter(x => !x.cup)).slice(0, o.length); if (pv.length === o.length) { const x = p(rec(o)), y = p(rec(pv)); out.push(["prev", `بعد نفس العدد من المباريات في الموسم الماضي كان رصيده ${N.point(y)}، واليوم ${N.point(x)}${x === y ? "" : `، ${x > y ? "بزيادة" : "بنقص"} ${N.point(Math.abs(x - y))}`}`]); }
    const poss = [tot(A, "الاستحواذ"), tot(B, "الاستحواذ")]; if (poss[0] && poss[1]) out.push(["poss", `الاستحواذ تغيّر من ${Math.round(poss[0].z / poss[0].n)}% إلى ${Math.round(poss[1].z / poss[1].n)}%`, true]);
    return out;
  }
  function deepScout() {
    const c = rival(), C = CLUBS[c], n = APP_DATA.nextMatch || {}, isNext = n.home === c || n.away === c, zHome = !isNext || n.home === ZULFI, R = cres(c), r = rec(R), t = tableRow(c) || {}, out = []; if (!C) return [["none", "ما فيه أرقام لهذا النادي"]];
    out.push(["title", `${c} بالأرقام.. ماذا ينتظر الزلفي؟`]);
    out.push(["tab", `${c} في المركز ${ord(t.pos)} برصيد ${N.point(Number(t.pts))}: ${words(R)}، وسجل ${N.goal(r.gf)} واستقبل ${N.goal(r.ga)}`]);
    const l5 = R.slice(0, 5); out.push(["form", `في آخر 5 مباريات: ${words(l5)}، وسجل ${N.goal(rec(l5).gf)} واستقبل ${N.goal(rec(l5).ga)}`]);
    const v = R.filter(x => x.home === !zHome); if (v.length) out.push(["ven", `${zHome ? "خارج أرضه" : "على أرضه"} لعب ${N.match(v.length)}: ${words(v)}، بمعدل ${ppg(v)} نقطة`]);
    const all = CMP_STATS.filter(s => s[2] && C.stats[s[0]]).map(s => { const val_ = q => ((CLUBS[q].stats || {})[s[0]] || [null])[0], vs = Object.keys(CLUBS).map(val_).filter(x => x != null), m = val_(c); return [s[1], 1 + vs.filter(x => s[2] > 0 ? x > m : x < m).length, `${Number(m).toFixed(s[3])}${s[4]}`]; }).sort((a, b) => a[1] - b[1]);
    const g = all.filter(q => q[1] <= 5 && !/بطاقات|جزاء/.test(q[0])).slice(0, 3), b = all.filter(q => q[1] >= 13).slice(-3).reverse(), say = q => `${q[0]} (${q[2]}، المركز ${q[1]})`;
    if (g.length) out.push(["good", `أقوى أرقامه بين أندية الدوري: ${g.map(say).join("، ")}`]); if (b.length) out.push(["bad", `وأضعفها: ${b.map(say).join("، ")}`]);
    const P = k => (C.players[k] || [])[0]; if (P("goals")) out.push(["men", `أخطر لاعبيه ${P("goals")[0]} هداف الفريق بـ${P("goals")[1]}${P("goal_assist") ? `، و${P("goal_assist")[0]} الأكثر صناعة بـ${P("goal_assist")[1]}` : ""}`]);
    const blank = R.filter(x => !x.gf).length, cs = R.filter(x => !x.ga).length; out.push(["cs", `لم يسجل في ${blank ? N.match(blank) : "أي مباراة"}`.replace("لم يسجل في أي مباراة", "سجل في كل مبارياته") + `، و${cs ? `خرج بشباك نظيفة في ${N.match(cs)}` : "لم يخرج بشباك نظيفة هذا الموسم"}`]);
    const co = coachOf(c); if (co && co.n >= 3) out.push(["coach", `يدربه ${co.name} في ${N.match(co.n)}، بمعدل ${co.ppg} نقطة`]);
    const h = appearances().matches.filter(x => x.opp === c); out.push(["h2h", h.length ? `المواجهات المسجلة بين الفريقين منذ موسم ${PREV2}: ${recWords(rec(h), "الزلفي")}، وآخرها ${h[0].gf}-${h[0].ga} للزلفي و${c}`.replace(` للزلفي و${c}`, ` (${h[0].res === "w" ? "فوز الزلفي" : h[0].res === "l" ? "خسارة الزلفي" : "تعادل"})`) : `لم يلتقِ الفريقان منذ موسم ${PREV2}`]);
    const z = CLUBS[ZULFI]; if (z) { const key = all.filter(q => q[1] >= 11 && !/بطاقات|جزاء/.test(q[0])).map(q => CMP_STATS.find(s => s[1] === q[0])).map(s => { const val_ = q => ((CLUBS[q].stats || {})[s[0]] || [null])[0], m = val_(ZULFI); return m == null ? null : [s[1], 1 + Object.keys(CLUBS).map(val_).filter(x => x != null && (s[2] > 0 ? x > m : x < m)).length]; }).filter(q => q && q[1] <= 6).slice(0, 2); if (key.length) out.push(["edge", `أين يتفوق الزلفي عليه؟ ${key.map(q => `${q[0]} (المركز ${q[1]} للزلفي)`).join("، ")}`]); }
    return out;
  }
  function artDeep() {
    const k = S().deep || "evo", f = { evo: deepEvo, trio: deepTrio, duo: deepDuo, sub: deepSub, back: deepBack, gone: deepGone, wall: deepWall, late: deepLate, mind: deepMind, curve: deepCurve, scout: deepScout }[k];
    return f(player());
  }

  // ---------- مقارنة أي لاعبين في الدوري (assets/ext/league.json)
  let LEAGUE = { players: [], coaches: {} };
  let PAST = {}; // صور من غادر الزلفي: {الاسم: ملف الصورة} (assets/ext/past.json)
  let PEOPLE = {}; // صور لاعبي الدوري ومن مثّل الزلفي منهم (assets/ext/people.json)
  function coachOf(c) {
    const k = LEAGUE.coaches[c]; if (!k) return null;
    const n = k.w + k.d + k.l; return { ...k, name: k.n || NAMES_AR[k.en] || k.en, n, ppg: n ? oneDp((k.w * 3 + k.d) / n) : "0" };
  }
  const leagueClubs = () => (APP_DATA.standings || []).map(r => r.club).filter(c => LEAGUE.players.some(p => p.c === c));
  const lplayers = c => LEAGUE.players.filter(p => p.c === c).sort((a, b) => b.min - a.min);
  const POS_AR = { GK: "حارس مرمى", DEF: "مدافع", MID: "لاعب وسط", FWD: "مهاجم" };
  // [المفتاح، الاسم، الأفضل، منازل، لاحقة، لمن (g حارس، f غيره)، مختار من البداية]
  const LG = [["m", "المباريات", 0, 0, "", "", 1], ["min", "الدقائق", 0, 0, "", "", 1], ["goals", "الأهداف", 1, 0, "", "f", 1], ["goal_assist", "الصناعة", 1, 0, "", "f", 1], ["ga", "المساهمات بالأهداف", 1, 0, "", "f", 1], ["rating", "التقييم", 1, 2, "", "", 1], ["clean_sheet", "شباك نظيفة", 1, 0, "", "g", 1], ["_save_percentage", "نسبة التصدي", 1, 0, "%", "g", 1], ["saves", "تصديات في المباراة", 1, 1, "", "g", 1], ["goals_conceded", "أهداف عليه في المباراة", -1, 1, "", "g", 1], ["total_high_claim", "كرات عالية التقطها", 1, 0, "", "g"],
    ["total_att_assist", "صناعة الفرص", 1, 0, "", "f", 1], ["big_chance_created", "فرص محققة صنعها", 1, 0, "", "f"], ["ontarget_scoring_att", "تسديد على المرمى لكل 90 دقيقة", 1, 1, "", "f", 1], ["total_scoring_att", "تسديدات لكل 90 دقيقة", 1, 1, "", "f"], ["touches_in_opp_box", "لمسات منطقة الخصم لكل 90 دقيقة", 1, 1, "", "f"], ["won_contest", "مراوغات ناجحة لكل 90 دقيقة", 1, 1, "", "f", 1], ["accurate_pass", "تمريرات صحيحة لكل 90 دقيقة", 1, 1, "", "", 1], ["accurate_long_balls", "كرات طويلة ناجحة لكل 90 دقيقة", 1, 1, "", ""],
    ["total_tackle", "تدخلات لكل 90 دقيقة", 1, 1, "", "f"], ["interception", "اعتراضات لكل 90 دقيقة", 1, 1, "", "f"], ["effective_clearance", "تشتيت لكل 90 دقيقة", 1, 1, "", "f"], ["ball_recovery", "استعادة الكرة لكل 90 دقيقة", 1, 1, "", ""], ["poss_won_att_3rd", "استعادة في ثلث الخصم لكل 90 دقيقة", 1, 1, "", "f"], ["big_chance_missed", "فرص محققة ضائعة", -1, 0, "", "f"], ["fouls", "أخطاء لكل 90 دقيقة", -1, 1, "", "f"], ["yellow_card", "بطاقات صفراء", -1, 0, "", ""], ["red_card", "بطاقات حمراء", -1, 0, "", ""]];
  const LG_ZERO = ["goals", "goal_assist", "ga", "big_chance_created", "big_chance_missed", "yellow_card", "red_card", "clean_sheet"]; // المصدر لا يذكر الصفر
  function lval(p, k) { if (k === "m") return p.m; if (k === "min") return p.min; if (k === "ga") return (p.s.goals || 0) + (p.s.goal_assist || 0); return p.s[k] != null ? p.s[k] : LG_ZERO.includes(k) ? 0 : null; }
  function leagueRank(p) { // ترتيبه بين لاعبي مركزه، لمن لعب 5 مباريات فأكثر
    const same = LEAGUE.players.filter(q => q.g === p.g && q.min >= 450); if (p.min < 450) return [];
    return LG.filter(s => s[2] > 0 && s[5] !== (p.g === "GK" ? "f" : "g")).map(s => { const v = lval(p, s[0]); return v ? [s[1], 1 + same.filter(q => lval(q, s[0]) > v).length] : null; }).filter(q => q && q[1] <= 10).sort((a, b) => a[1] - b[1]);
  }
  function pairOf() {
    const st = S(), cl = leagueClubs(); if (!cl.length) return null;
    if (!cl.includes(st.ca)) st.ca = ZULFI; if (!cl.includes(st.cb)) st.cb = cl.includes(rival()) ? rival() : cl.find(c => c !== ZULFI);
    const A = lplayers(st.ca), B = lplayers(st.cb); let a = A.find(p => p.i === st.pa) || A.find(p => p.g === "FWD") || A[0], b = B.find(p => p.i === st.pb && p.i !== a.i) || B.find(p => p.g === a.g && p.i !== a.i) || B.find(p => p.i !== a.i);
    st.pa = a.i; st.pb = b.i; return [a, b];
  }
  function pairRows() {
    const [a, b] = pairOf(), gk = p => p.g === "GK", all = LG.filter(s => !s[5] || (s[5] === "g" ? gk(a) && gk(b) : !gk(a) || !gk(b))).map(([k, l, dir, dp, u, , on]) => { const x = lval(a, k), y = lval(b, k); return x == null && y == null ? null : [k, l, x == null ? "-" : Number(x).toFixed(dp) + u, y == null ? "-" : Number(y).toFixed(dp) + u, !dir || x == null || y == null || x === y ? 0 : (x > y) === (dir > 0) ? 1 : -1, on]; }).filter(Boolean);
    const st = S(); return { all, rows: all.filter(r => { const k = "lg:" + r[0]; return st.cmpOn[k] === undefined ? Boolean(r[5]) : st.cmpOn[k]; }) };
  }
  function pairText() {
    const [a, b] = pairOf(), { rows } = pairRows(), up = rows.filter(r => r[4] > 0).length, dn = rows.filter(r => r[4] < 0).length, n = APP_DATA.nextMatch || {}, ours = [n.home, n.away].every(c => [a.c, b.c].includes(c));
    return `📊 | بين ${a.n} × ${b.n}\nدوري الأولى – موسم ${SEASON}\n\n${rows.map(r => `• ${r[1]}: ${r[2]} | ${r[3]}`).join("\n")}\n\n${up === dn ? "التعادل سيد الموقف بين اللاعبين." : `يتفوق ${up > dn ? a.n : b.n} في ${DUELS(Math.max(up, dn))} من أصل ${rows.length}.`}\n\n${ours ? `${glue(n.home, n.away)} | #دوري_الأولى\n#طواحين_نجد` : "#دوري_الأولى | #طواحين_نجد"}`;
  }
  // لاعب الزلفي بصورته في الموقع، وغيره بصورته من مصدر الأرقام
  const facePhoto = p => { if (!p) return ""; const q = squad().find(x => String(x.fotmobId) === p.i); return (q && q.photo) || ((PEOPLE[p.i] || {}).ph ? `./assets/ext/f-${p.i}.webp` : ""); };
  const faceByName = (name, club) => { const q = club === ZULFI && squad().find(x => nameOf(x) === name); return (q && q.photo) || (club === ZULFI && PAST[name] ? `./assets/ext/${PAST[name]}.webp` : facePhoto(LEAGUE.players.find(p => p.c === club && p.n === name))); };
  const faceTag = (src, club, size) => `<span class="grid place-items-center shrink-0 overflow-hidden rounded-xl ${src ? "bg-[#D9DADF]" : "bg-[#212127]"}" style="width:${size}px;height:${size}px"><img src="${esc(src || (tableRow(club) || {}).logo)}" alt="" loading="lazy" style="${src ? `width:100%;height:100%;object-fit:cover;object-position:top${club === ZULFI && size < 60 ? ";transform:scale(1.6);transform-origin:top" : ""}` : "width:66%;height:66%;object-fit:contain"}" /></span>`;
  async function drawPair(cv) {
    const st = S(), size = st.size, wide = size === "wide", story = size === "story", P = pairOf(), { rows } = pairRows(), { c, W, H } = await base(cv, size, st.photo, H0(size)); if (st.photo) { c.fillStyle = "rgba(11,11,14,.8)"; c.fillRect(0, 0, W, H); }
    const pics = await Promise.all(P.map(p => img(facePhoto(p) || (tableRow(p.c) || {}).logo))), logos = await Promise.all(P.map(p => img((tableRow(p.c) || {}).logo))), hs = wide ? 150 : story ? 260 : 220, hy = story ? 300 : wide ? 44 : 150, cx = [W * .75, W * .25];
    c.textAlign = "center";
    P.forEach((p, i) => {
      const x = cx[i] - hs / 2; c.save(); rr(c, x, hy, hs, hs, 44); c.clip(); c.fillStyle = facePhoto(p) ? c.K.face : c.K.none; c.fillRect(x, hy, hs, hs);
      if (pics[i]) { if (facePhoto(p)) cover(c, pics[i], x, hy, hs, hs, 0); else { const k = Math.min(hs * .66 / pics[i].width, hs * .66 / pics[i].height); c.drawImage(pics[i], cx[i] - pics[i].width * k / 2, hy + hs / 2 - pics[i].height * k / 2, pics[i].width * k, pics[i].height * k); } } c.restore();
      if (facePhoto(p) && logos[i]) { const k = Math.min(64 / logos[i].width, 64 / logos[i].height); c.drawImage(logos[i], x - 18, hy + hs - 52, logos[i].width * k, logos[i].height * k); }
      fit(c, p.n, wide ? 38 : 46, 900, W * .44, 22); c.fillStyle = i ? c.K.ink : c.K.hot; c.fillText(p.n, cx[i], hy + hs + (wide ? 44 : 60)); font(c, wide ? 22 : 27, 700); c.fillStyle = c.K.soft; c.fillText(`${p.c} · ${POS_AR[p.g] || ""}`, cx[i], hy + hs + (wide ? 76 : 102));
    });
    font(c, 54, 900); c.fillStyle = c.K.soft; c.fillText("×", W / 2, hy + hs / 2 + 18);
    let y = hy + hs + (wide ? 100 : 136); const bh = wide ? 48 : 62, line = `دوري الأولى، موسم ${SEASON}`; glass(c, 64, y, W - 128, bh, 20, "232,95,18"); font(c, wide ? 24 : 29, 800); c.fillStyle = c.K.on; c.fillText(line, W / 2, y + bh * .67); y += bh + 16;
    const bottom = H - (story ? 240 : wide ? 88 : 104), cols = wide && rows.length > 6 ? 2 : 1, per = Math.ceil(rows.length / cols), gap = 10, h = Math.min(96, (bottom - y - gap * (per - 1)) / Math.max(1, per)), w = (W - 128 - 24 * (cols - 1)) / cols, k = Math.min(1, h / 58);
    rows.forEach((r, i) => { const x = 64 + (cols - 1 - Math.floor(i / per)) * (w + 24), yy = y + (i % per) * (h + gap), m = yy + h / 2; glass(c, x, yy, w, h, 18);
      c.direction = "rtl"; fit(c, r[1], Math.round(28 * k), 700, w * .56, 12); c.fillStyle = c.K.soft; c.fillText(r[1], x + w / 2, m + 9 * k);
      [[r[2], x + w * .89, r[4] > 0], [r[3], x + w * .11, r[4] < 0]].forEach(([v, px, on]) => { c.direction = "ltr"; fit(c, v, Math.round(38 * k), 900, w * .2, 13); c.fillStyle = on ? c.K.hot : c.K.ink; c.fillText(v, px, m + 13 * k); }); });
    c.direction = "rtl"; foot(c, W, H, size);
  }
  function viewPair() {
    if (!LEAGUE.players.length) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">تعذر فتح أرقام لاعبي الدوري. حدّث الصفحة بعد شوي.</div>`;
    const st = S(), P = pairOf(), d = pairRows(), cl = leagueClubs();
    const side = (i, ck, pk) => `<div class="space-y-2 min-w-0">${lab(i ? "اللاعب الثاني" : "اللاعب الأول")}${sel(`nzStudio.set('${ck}', this.value)`, cl.map(c => opt(c, c, c === st[ck])).join(""))}${sel(`nzStudio.set('${pk}', this.value)`, ["FWD", "MID", "DEF", "GK"].map(g => { const l = lplayers(st[ck]).filter(p => p.g === g); return l.length ? `<optgroup label="${{ FWD: "الهجوم", MID: "الوسط", DEF: "الدفاع", GK: "الحراسة" }[g]}">${l.map(p => opt(p.i, `${p.n} (${p.m})`, p.i === st[pk])).join("")}</optgroup>` : ""; }).join(""))}</div>`;
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0"><div class="grid sm:grid-cols-2 gap-4">${side(0, "ca", "pa")}${side(1, "cb", "pb")}</div>
      <div class="space-y-2"><div class="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">${P.map((p, i) => `<div class="min-w-0 flex flex-col items-center">${faceTag(facePhoto(p), p.c, 84)}<b class="block text-sm break-words mt-2">${esc(p.n)}</b><span class="text-xs text-[#A9A9B2]">${esc(p.c)}، ${POS_AR[p.g] || ""}</span></div>${i ? "" : `<span class="text-[#A9A9B2] font-black">×</span>`}`).join("")}</div>
      ${d.rows.map(r => `<div class="grid grid-cols-[1fr_1.6fr_1fr] items-center gap-2 text-center p-3 rounded-xl bg-[#212127] border border-[#34343D]"><span class="font-black text-sm ${r[4] > 0 ? "text-[#FF7A2E]" : "text-white"}" dir="ltr">${r[2]}</span><span class="text-xs text-[#C9C9D1]">${r[1]}</span><span class="font-black text-sm ${r[4] < 0 ? "text-[#FF7A2E]" : "text-white"}" dir="ltr">${r[3]}</span></div>`).join("")}</div>
      ${P.map(p => { const l = leagueRank(p).slice(0, 4); return l.length ? `<p class="text-xs text-[#C9C9D1] leading-relaxed"><b class="text-white">${esc(p.n)}</b> بين لاعبي مركزه: ${l.map(q => `${q[0]} (${q[1]})`).join("، ")}</p>` : ""; }).join("")}
      ${look() === "art" ? `<div>${lab("صور اللاعبين في التصميم")}<div class="flex flex-wrap gap-2">${P.map((p, i) => { const k = i ? "duB" : "duA", on = st[k]; return `<label class="min-h-[44px] px-3.5 rounded-xl text-xs font-bold border border-[#34343D] bg-[#212127] text-[#D1D5DB] flex items-center cursor-pointer">${on ? "تغيير" : "ارفع"} صورة ${esc(p.n)}<input type="file" accept="image/*" class="hidden" onchange="nzStudio.photo(this, '${k}')" /></label>${on ? chip(false, `nzStudio.set('${k}','')`, "حذفها") : ""}`; }).join("")}</div><p class="text-xs text-[#A9A9B2] mt-2 leading-relaxed">صور لاعبي الأندية الثانية صغيرة عندنا، فارفع صورة كبيرة خلفيتها غامقة عشان تطلع واضحة.</p></div>` : ""}
      <div>${lab(`الأرقام في المقارنة (${d.rows.length})`)}<div class="flex flex-wrap gap-2">${d.all.map(r => chip(d.rows.includes(r), `nzStudio.cmpKey('lg:${r[0]}', ${!d.rows.includes(r)})`, r[1])).join("")}</div></div>
      <div>${lab("النص")}<textarea id="studioText" rows="10" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(pairText())}</textarea><button type="button" onclick="nzStudio.copy()" class="mt-2 w-full min-h-[44px] btn-nz-outline text-sm">نسخ النص</button></div>
      <p class="text-xs text-[#A9A9B2]">الأرقام من مباريات الدوري هذا الموسم وتتحدث لحالها. علامة - تعني أن المصدر ما ذكر الرقم للاعب.</p></div>${preview()}</div>`;
  }

  // ---------- صانع التغريدات: كل قالب ينحسب من الخصم المختار، والافتراضي خصم المباراة القادمة
  const tag = c => "#" + c.replace(/\s+/g, "_"), END = "\n\n#طواحين_نجد", RIGHT = "\u200f";
  const nG = n => count(n, "هدف واحد", "هدفان", "أهداف", "هدفًا"), nM = n => count(n, "مباراة واحدة", "مباراتان", "مباريات", "مباراة"), sheets = l => l.filter(x => !x.ga).length;
  const nW = n => count(n, "انتصار واحد", "انتصاران", "انتصارات", "انتصارًا"), nD = n => count(n, "تعادل واحد", "تعادلان", "تعادلات", "تعادلًا"), nL = n => count(n, "خسارة واحدة", "خسارتان", "خسائر", "خسارة"), nWw = n => count(n, "انتصارًا واحدًا", "انتصارين", "انتصارات", "انتصارًا"), nDw = n => count(n, "تعادل واحد", "تعادلين", "تعادلات", "تعادلًا"), nLw = n => count(n, "خسارة واحدة", "خسارتين", "خسائر", "خسارة"), nA = n => count(n, "أسيست واحد", "أسيستان", "أسيست", "أسيست");
  // وسم المباراة القادمة: صاحب الأرض ثم الضيف، مثل «#العدالة_الزلفي | #دوري_الأولى»
  const glue = (h, a) => "#" + [h, a].map(c => c.replace(/\s+/g, "_")).join("_"), nextTag = () => { const i = nextInfo(); return i.real ? glue(i.home ? ZULFI : i.o, i.home ? i.o : ZULFI) : ""; }, isCup = () => /كأس/.test((APP_DATA.nextMatch || {}).stadium || "");
  const matchEnd = body => { const t = nextTag(); return !t ? "#طواحين_نجد" : /#دوري_الأولى/.test(body) || isCup() ? `${t} | #طواحين_نجد` : `${t} | #دوري_الأولى\n#طواحين_نجد`; };
  // «حقق الزلفي 4 انتصارات مقابل خسارة واحدة»
  const versus = (r, who = "الزلفي", verb = "حقق") => { const rest = join([r.d && nDw(r.d), r.l && nLw(r.l)].filter(Boolean)); return r.w ? `${verb} ${who} ${nWw(r.w)}${rest ? ` مقابل ${rest}` : " دون أي تعادل أو خسارة"}` : `لم يحقق ${who} أي انتصار، مقابل ${rest}`; };
  const h2hLines = l => l.map(x => `▪️ ${x.m.date}: الزلفي ${x.gf}-${x.ga} ${x.opp}${x.cup ? " (الكأس)" : ""}`).join("\n");
  const h2hBody = (l, o) => { const r = rec(l); return `📊 | الزلفي × ${o}\nمواجهات الفريقين منذ موسم ${l[l.length - 1].season}\n\nالتقى الفريقان في ${count(r.n, "مناسبة واحدة", "مناسبتين", "مناسبات", "مناسبة")}، ${versus(r, "الزلفي", "حقق خلالها")}.\n\n${h2hLines(l)}`; };
  const topList = (c, kind, say, n = 5) => (((CLUBS[c] || { players: {} }).players[kind]) || []).slice(0, n).map((p, i) => `${i + 1}- ${p[0]}: ${say(p[1])}`).join("\n") || "لا توجد أرقام";
  function nextInfo() { const n = APP_DATA.nextMatch || {}, o = rival(), real = n.home === o || n.away === o; return { o, real, home: real ? n.home === ZULFI : true, n }; }
  function twVenue(c, home) {
    const l = cres(c).filter(x => x.home === home), r = rec(l), z = c === ZULFI; if (!l.length) return "";
    return `📊 | ${c} ${home ? "داخل" : "خارج"} أرضه هذا الموسم${z ? " 🟠" : ""}\n\n▪️ لعب: ${nM(r.n)}\n▪️ فاز: ${r.w}\n▪️ تعادل: ${r.d}\n▪️ خسر: ${r.l}\n▪️ سجل: ${nG(r.gf)}\n▪️ استقبل: ${nG(r.ga)}\n▪️ ${nM(sheets(l))} بشباك نظيفة${z ? " 🧤🧡" : ""}`;
  }
  function twCoach(c) { const k = coachOf(c); return k && k.n ? `👤 | ${k.name} مع ${c}:\n\n▪️ ${nM(k.n)}\n▪️ ${nW(k.w)}\n▪️ ${nD(k.d)}\n▪️ ${nL(k.l)}\n▪️ ${k.ppg} نقطة في المباراة الواحدة` : ""; }
  const block = (l, head) => { const r = rec(l); return `${head}\n🏟️ ${nM(r.n)}\n✅ فوز: ${r.w} | 🤝 تعادل: ${r.d} | ❌ خسارة: ${r.l}\n⚽️ سجّل: ${r.gf}\n🥅 استقبل: ${r.ga}\n🧤 شباك نظيفة: ${sheets(l)}`; };
  const leagueH2h = o => appearances().matches.filter(x => x.opp === o && !x.cup);
  const ORDF = n => ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر"][n] || `رقم ${n}`;
  function gains() {
    const { o, home, real, n } = nextInfo(), cur = seasonOf_(SEASON).filter(x => !x.cup), out = [], r = rec(cur), pts = r.w * 3 + r.d, h = leagueH2h(o), v = cur.filter(x => x.home === home), vw = rec(v).w + 1, z = tableRow(ZULFI) || {};
    if (h.length && !h.some(x => x.res === "w")) out.push(`تحقيق الفوز الأول على ${o} في دوري الأولى منذ موسم ${h[h.length - 1].season} ✅`);
    const at = s => { const l = chrono(seasonOf_(s).filter(x => !x.cup)).slice(0, cur.length + 1); return l.length === cur.length + 1 ? rec(l).w * 3 + rec(l).d : null; }, old = [PREV, PREV2].map(at).filter(x => x != null);
    if (old.length === 2 && old.every(x => pts + 3 > x)) out.push(`تحقيق أفضل بداية نقطية في آخر 3 مواسم بـ دوري الأولى (${pts + 3} نقطة بعد ${cur.length + 1} مباراة) 📈`);
    out.push(`الوصول للفوز ${ORDF(vw)} ${home ? "داخل" : "خارج"} الديار هذا الموسم 🏟️`);
    const p = (APP_DATA.standings || []).filter(q => q.club !== ZULFI && Number(q.pts) > pts + 3).length + 1; if (p < Number(z.pos)) out.push(`إمكانية التقدم حتى المركز ${ord(p)} برصيد ${pts + 3} نقطة`); else out.push(`الوصول إلى النقطة ${pts + 3} في المركز ${ord(z.pos)}`);
    const w = streak(cur, x => x.res === "w"), u = streak(cur, x => x.res !== "l"); if (w) out.push(`الفوز ${ORDF(w + 1)} على التوالي 🔥`); if (u > 2) out.push(`الوصول إلى ${N.match(u + 1)} متتالية بلا خسارة`);
    if (real && n.targetIso) { // الشهر كامل بالفوز: إذا كانت آخر مباراة في الشهر وكل ما قبلها فوز
      const d = new Date(n.targetIso), same = t => { const q = new Date(t); return q.getMonth() === d.getMonth() && q.getFullYear() === d.getFullYear(); }, mon = appearances().matches.filter(x => same(x.t)), later = (APP_DATA.fixtures || []).some(f => { const t = parseArDateMs(f.date || f.dateText || ""); return t > d.getTime() + 864e5 && same(t); });
      const months = {}; seasonOf_(SEASON).forEach(x => { const q = new Date(x.t), k = q.getFullYear() + "-" + q.getMonth(); (months[k] = months[k] || []).push(x); });
      if (mon.length && mon.every(x => x.res === "w") && !later) out.push(`تحقيق العلامة الكاملة خلال شهر${Object.values(months).some(l => l !== mon && l.length > 1 && l.every(x => x.res === "w") && l[0].m.id !== mon[0].m.id) ? "" : " لأول مرة هذا الموسم"}`);
    }
    return out;
  }
  // ---------- أرقام نادرة: لعام كامل أو للموسم (المباريات الرسمية فقط)
  const yearOf = x => new Date(x.t).getFullYear();
  function spans() { // الأعوام اللي كل مبارياتها فيها تفاصيل، وبعدها الموسم
    const all = appearances().matches, ys = [...new Set(all.map(yearOf))].filter(y => { const l = all.filter(x => yearOf(x) === y); return l.length > 4 && l.every(x => x.hasStats && goalsOf(x).length === x.gf + x.ga); });
    return [...ys.map(y => [String(y), `عام ${y}`]), ["season", `موسم ${SEASON}`]];
  }
  const span = () => { const l = spans(); return l.find(q => q[0] === S().span) || l[0]; };
  const spanList = () => { const k = span()[0]; return k === "season" ? seasonOf_(SEASON) : appearances().matches.filter(x => String(yearOf(x)) === k); };
  const inSpan = () => span()[0] === "season" ? "هذا الموسم" : "في " + span()[0];
  const big = n => Number(n).toLocaleString("en-US"), li = l => l.map(q => `▪️ ${q}`).join("\n");
  const byName = L => { const by = {}; L.forEach(x => x.team.forEach(r => r.played && (by[r.name] = by[r.name] || []).push(r))); return Object.entries(by).map(([n, rows]) => [n, sum(rows), rows]); };
  const minutesOf = a => a.get("minutes_played"), shot = x => `${x.opp} ${x.gf}-${x.ga}`;
  const marksOf = running;
  const pick1 = (L, f) => L.map(x => [x, f(x)]).filter(q => q[1] != null).sort((a, b) => b[1] - a[1])[0];
  const scorersOf = L => tally(zGoals(L).filter(e => e.note !== "own").map(e => e.name));
  const RARE = [
    ["harvest", "الحصاد الكامل", () => {
      const L = spanList(), r = rec(L), po = tot(L, "الاستحواذ"), sa = scorersOf(L), sc = sa.slice(0, 3), mn = squadTop(L, minutesOf).slice(0, 2), beh = L.filter(x => marksOf(x).some(d => d < 0)), rb = rec(beh), back = rb.w * 3 + rb.d, al = squadTop(L, a => a.get("assists")), as = al[0] && al.filter(q => q[1] === al[0][1]).slice(0, 3);
      const place = q => { const up = sa.filter(z => z[1] > q[1]).length, tie = sa.filter(z => z[1] === q[1]).length > 1; return ["هداف الفريق", "ثاني الهدافين", "ثالث الهدافين"][up] + (tie ? " بالتساوي" : ""); };
      return `📊 الحصاد الإحصائي ل${span()[1]} 🟠⚪️\n\n${li([`${N.goal(r.gf)} في ${N.match(r.n)}`, `${N.win(r.w)} و${count(r.d, "تعادل واحد", "تعادلين", "تعادلات", "تعادلًا")}`, po && `${(po.z / po.n).toFixed(2)}% متوسط الاستحواذ على الكرة`, `${N.match(sheets(L))} بشباك نظيفة`].filter(Boolean))}\n\n⚽ أبرز الهدافين:\n${li(sc.map(q => `${q[0]}: ${N.goalG(q[1])}، ${place(q)}`))}${as ? `\n\n🎯 أكثر من صنع:\n${li(as.map(q => `${q[0]}: ${N.assist(q[1])}`))}` : ""}\n\n⏱️ أكثر اللاعبين خوضًا للدقائق:\n${li(mn.map(q => `${q[0]}: ${big(q[1])} دقيقة`))}${back ? `\n\n🔥 حصد الزلفي ${N.point(back)} بعدما كان متأخرًا في النتيجة` : ""}${END}`;
    }, "أطول من 280 حرف، يناسب الحساب الموثق أو تنزله صورة."],
    ["ycomp", "العام مقابل اللي قبله", () => {
      const all = appearances().matches.filter(x => !x.cup), y = Number(span()[0]) || yearOf(all[0]), A = all.filter(x => yearOf(x) === y), B = all.filter(x => yearOf(x) === y - 1); if (A.length < 5 || B.length < 20) return "";
      const a = rec(A), b = rec(B), pa = (a.w * 3 + a.d) / a.n, pb = (b.w * 3 + b.d) / b.n, f = q => q.toFixed(2);
      return `📈 #الزلفي في #دوري_الأولى: ${y} مقابل ${y - 1}\n\n${li([`المباريات: ${a.n} | ${b.n}`, `النقاط في المباراة: ${f(pa)} | ${f(pb)}`, `نسبة الفوز: ${pct(a.w, a.n)}% | ${pct(b.w, b.n)}%`, `أهدافه في المباراة: ${f(a.gf / a.n)} | ${f(b.gf / b.n)}`, `أهداف عليه في المباراة: ${f(a.ga / a.n)} | ${f(b.ga / b.n)}`, `شباك نظيفة: ${sheets(A)} | ${sheets(B)}`])}${END}`;
    }, "الدوري فقط، وبالمعدل لأن عدد المباريات يختلف بين العامين."],
    ["ycome", "نقاط بعد التأخر", () => {
      const L = spanList(), beh = L.filter(x => marksOf(x).some(d => d < 0)), got = beh.filter(x => x.res !== "l"), r = rec(beh), p = r.w * 3 + r.d; return p ? `🔥 حصد #الزلفي ${N.point(p)} ${inSpan()} بعدما كان متأخرًا في النتيجة\n\n${chrono(got).map(x => `${x.res === "w" ? "✅" : "🤝"} ${shot(x)}`).join("\n")}\n\nتأخر في ${N.match(r.n)}، وتجنب الخسارة في ${N.match(got.length)}${END}` : "";
    }],
    ["ywin", "أصحاب هدف الفوز", () => { // الهدف الذي تجاوز به الزلفي مجموع أهداف الخصم
      const L = spanList().filter(x => x.res === "w"), t = tally(L.map(x => zGoals([x]).sort((a, b) => minKey(a) - minKey(b))[x.ga]).filter(e => e && e.note !== "own").map(e => e.name)).slice(0, 5); return t.length ? `🔑 من سجل أهداف الفوز لـ#الزلفي ${inSpan()}؟\n\n${li(t.map(q => `${q[0]}: ${N.recov(q[1])}`))}\n\nمن أصل ${N.win(L.length)}${END}` : "";
    }, "هدف الفوز هو الهدف اللي ما قدر الخصم يعادله بعده."],
    ["yrate", "مساهمة كل كم دقيقة", () => {
      const l = byName(spanList()).map(([n, a]) => [n, a.get("goals") + a.get("assists"), minutesOf(a)]).filter(q => q[2] >= 450 && q[1] > 1).sort((a, b) => a[2] / a[1] - b[2] / b[1]).slice(0, 5); return l.length ? `⏱️ الأسرع مساهمة بالأهداف بقميص #الزلفي ${inSpan()}\n\n${li(l.map(q => `${q[0]}: مساهمة كل ${N.minute(Math.round(q[2] / q[1]))} (${q[1]})`))}${END}` : "";
    }, "المساهمة هدف أو صناعة، لمن لعب 450 دقيقة فأكثر. الرقم بين القوسين مجموع مساهماته."],
    ["ybench", "أهداف من الدكة", () => {
      const L = spanList(), l = byName(L).map(([n, , rows]) => { const a = sum(rows.filter(r => !r.start)); return [n, a.get("goals"), a.get("assists")]; }).filter(q => q[1] + q[2]).sort((a, b) => b[1] + b[2] - a[1] - a[2] || b[1] - a[1]), g = l.reduce((s, q) => s + q[1], 0), k = l.reduce((s, q) => s + q[2], 0);
      return l.length ? `🔄 بدلاء #الزلفي ${inSpan()}\n\n${li([g && `سجلوا ${N.goal(g)}`, k && `قدموا ${N.assist(k)}`].filter(Boolean))}\n\nالأكثر تأثيرًا من الدكة:\n${li(l.slice(0, 4).map(q => `${q[0]}: ${[q[1] && N.goalG(q[1]), q[2] && N.assist(q[2])].filter(Boolean).join(" و")}`))}${END}` : "";
    }],
    ["yopen", "أول من يهز الشباك", () => {
      const L = spanList(), F = L.filter(x => (opener(x) || {}).side === x.side), t = tally(F.map(opener).filter(e => e.note !== "own").map(e => e.name)).slice(0, 4), r = rec(F); return F.length ? `🥅 #الزلفي سجل أولًا في ${N.match(F.length)} ${inSpan()}\n\n${recWords(r)}\n\nأكثر من افتتح التسجيل:\n${li(t.map(q => `${q[0]}: ${N.recov(q[1])}`))}${END}` : "";
    }],
    ["ylucky", "إذا سجل ما نخسر", () => {
      const L = spanList(), l = scorersOf(L).map(([n]) => [n, rec(L.filter(x => zGoals([x]).some(e => e.note !== "own" && e.name === n)))]).filter(q => q[1].n > 1 && !q[1].l).sort((a, b) => b[1].n - a[1].n || b[1].w - a[1].w).slice(0, 5); return l.length ? `🍀 لاعبون إذا سجلوا ما يخسر #الزلفي ${inSpan()}\n\n${li(l.map(([n, r]) => `${n}: سجل في ${N.match(r.n)}، ${recWords(r, "الزلفي")}`))}${END}` : "";
    }, "لمن سجل في مباراتين فأكثر بدون أي خسارة."],
    ["yking", "ملوك الأرقام", () => {
      const L = spanList(), top = (k, e, t) => { const q = squadTop(L, a => a.v.saves != null ? 0 : a.get(k))[0]; return q ? `${e} ${t}: ${q[0]} (${big(q[1])})` : ""; };
      return `👑 | أعلى الأرقام بقميص #الزلفي ${inSpan()}:\n\n${[top("chances_created", "🔑", "صناعة الفرص"), top("dribbles_succeeded", "🌀", "المراوغات الناجحة"), top("recoveries", "♻️", "استعادة الكرة"), top("interceptions", "✋", "الاعتراضات"), top("tackles", "🦵", "التدخلات"), top("aerials_won", "🪂", "الكرات الهوائية"), top("passes_into_final_third", "🎯", "التمريرات إلى الثلث الأخير")].filter(Boolean).join("\n")}${END}`;
    }],
    ["yodd", "أرقام قياسية", () => {
      const L = spanList(), z = zGoals(L), key = minKey, o = z.slice().sort((a, b) => key(a) - key(b)), a = o[0], b = o[o.length - 1], w = pick1(L.filter(x => x.res === "w"), x => (x.gf - x.ga) * 100 + x.gf), s = pick1(L, x => (cell(x, "إجمالي التسديدات") || [])[0]), p = pick1(L, x => (cell(x, "الاستحواذ") || [])[0]);
      const rate = L.flatMap(x => x.team.filter(r => r.played && r.s.rating_title).map(r => [r.name, Number(r.s.rating_title), x])).sort((q, k) => k[1] - q[1])[0];
      return a ? `📌 أرقام #الزلفي القياسية ${inSpan()}\n\n${li([`أسرع هدف: ${a.name}، الدقيقة ${a.min} أمام ${a.x.opp}`, `أكثر هدف متأخر: ${b.name}، الدقيقة ${b.min} أمام ${b.x.opp}`, w && `أكبر فوز: ${shot(w[0])}`, s && `أكثر تسديدات: ${s[1]} أمام ${s[0].opp}`, p && `أعلى استحواذ: ${p[1]}% أمام ${p[0].opp}`, rate && `أعلى تقييم: ${rate[0]} ${rate[1].toFixed(1)} أمام ${rate[2].opp}`].filter(Boolean))}${END}` : "";
    }],
    ["yposs", "نفوز بالكرة أو بدونها؟", () => {
      const L = spanList().filter(x => cell(x, "الاستحواذ")), hi = L.filter(x => cell(x, "الاستحواذ")[0] > 50), lo = L.filter(x => cell(x, "الاستحواذ")[0] < 50), f = l => { const r = rec(l); return `${N.match(r.n)}، ${recWords(r)}\nنقاط في المباراة: ${ppg(l)}`; }; return hi.length > 2 && lo.length > 2 ? `🤔 #الزلفي بالكرة أو بدونها ${inSpan()}؟\n\n🟠 استحواذ أكثر من الخصم:\n${f(hi)}\n\n⚪️ استحواذ أقل من الخصم:\n${f(lo)}${END}` : "";
    }],
    ["ystart", "أفضل نتائج مع مين؟", () => {
      const L = spanList(), min = Math.max(5, Math.ceil(L.length / 4)), l = byName(L).map(([n, , rows]) => [n, rows.filter(r => r.start).map(r => r.x)]).filter(q => q[1].length >= min).map(q => [q[0], q[1].length, Number(ppg(q[1]))]).sort((a, b) => b[2] - a[2] || b[1] - a[1]).slice(0, 5); return l.length ? `🧡 معدل نقاط #الزلفي لما يبدأون أساسيين ${inSpan()}\n\n${li(l.map(q => `${q[0]}: ${q[2].toFixed(2)} نقطة (${nM(q[1])})`))}${END}` : "";
    }],
    ["yleague", "لاعبونا بين نجوم الدوري", () => {
      if (!LEAGUE) return ""; const seen = {}, l = LEAGUE.players.filter(p => p.c === ZULFI).flatMap(p => leagueRank(p).filter(q => q[1] <= 3).map(q => [p.n, q[0], q[1], p.g])).sort((a, b) => a[2] - b[2]).filter(q => (seen[q[0]] = (seen[q[0]] || 0) + 1) < 3).slice(0, 6), g = { GK: "بين الحراس", DEF: "بين المدافعين", MID: "بين لاعبي الوسط", FWD: "بين المهاجمين" };
      return l.length ? `🏅 لاعبو #الزلفي بين الأفضل في #دوري_الأولى هذا الموسم\n\n${li(l.map(q => `${q[0]}: ${ord(q[2])} ${g[q[3]] || ""} في ${q[1]}`))}${END}` : "";
    }, "للموسم الحالي فقط، ولمن لعب 450 دقيقة فأكثر."]
  ].map(q => { q[5] = 1; return q; });
  // أرقام تخص مركز اللاعب، والصفر ما ينذكر إلا في الأرقام الأساسية
  const CARD = {
    gk: [["clean", "🧤"], ["saves", "✋"], ["savepct", "📊"], ["inbox", "🥅"], ["conceded", "🚪"], ["claims", "🙌"]],
    def: [["tackles", "🦵"], ["inter", "✋"], ["clear", "🧹"], ["aerial", "🪂"], ["duels", "⚔️"], ["blocks", "🧱"], ["goals", "⚽️"], ["assists", "🎯"]],
    mid: [["goals", "⚽️"], ["assists", "🎯"], ["chances", "🔑"], ["third", "📈"], ["passpct", "📊"], ["recov", "♻️"], ["drib", "🌀"]],
    att: [["goals", "⚽️"], ["assists", "🎯"], ["sot", "🥅"], ["box", "📍"], ["chances", "🔑"], ["drib", "🌀"], ["aerial", "🪂"]]
  };
  const CARD_BASE = { gk: ["clean", "saves"], def: ["tackles", "inter"], mid: ["goals", "assists"], att: ["goals", "assists"] };
  const ROLE_AR = { gk: "الحارس", def: "المدافع", mid: "لاعب الوسط", att: "المهاجم" };
  function cardLines(p, a, max) {
    const g = role(p); return CARD[g].map(([k, e]) => [k, e, BY_KEY[k][2](a)]).filter(q => q[2] !== "" && (CARD_BASE[g].includes(q[0]) || !/^0(\/|%|$)/.test(q[2]))).slice(0, max).map(q => `${q[1]} ${BY_KEY[q[0]][1]}: ${q[2]}`).join("\n");
  }
  function twCard(p) {
    const a = sum(playedBy(p).filter(r => r.x.season === SEASON && !r.x.club)), who = `👤 | ${ROLE_AR[role(p)]} ${nameOf(p)} هذا الموسم مع #الزلفي`;
    return a.n ? `${who}\n\n▪️ ${nM(a.n)} (${a.starts ? `${a.starts} أساسيًا` : "كلها بديلًا"})، ${big(a.get("minutes_played"))} دقيقة\n${cardLines(p, a, 6)}${a.rating ? `\n⭐️ متوسط التقييم: ${a.rating.toFixed(2)}` : ""}${END}` : `${who}\n\n▪️ لم يشارك هذا الموسم${END}`;
  }
  // لاعبو الأندية الأخرى الذين سبق لهم تمثيل الزلفي
  const past_ = p => ((PEOPLE[p.i] || {}).z || []).filter(q => q[1]); // المنتهية فقط، والعقد اللي ما بدأ ما ينحسب
  const spell = z => z.map(([a, b]) => !b || a === b ? a : `${a} - ${b}`).join("، ");
  const exZulfi = c => LEAGUE.players.filter(p => p.c !== ZULFI && (!c || p.c === c) && past_(p).length);

  // ---------- «أرقام وتفاصيل»: رمز وعنوان، ثم حقائق تبدأ بالرقم وبينها سطر فاضي. الطويلة في التبويب، وخطة اليوم تاخذ اللي يكفي 280 حرف
  const perG = n => { const v = Math.round(n * 100) / 100; return `${v} ${v > 2 && v <= 10 && v % 1 === 0 ? "أهداف" : "هدف"}`; };
  const fresh = (head, lines, facts, max, end) => {
    const e = end || END, l = facts.filter(Boolean), base = head + (lines.length ? `\n\n${lines.join("\n")}` : ""); let t = base, n = 0;
    for (const f of l) { const q = `${t}\n\n▪️ ${f}`; if (max && tweetLen(q + e) > max) continue; t = q; n++; }
    return n >= (lines.length ? 0 : 2) && (!max || tweetLen(t + e) <= max) ? t + e : "";
  };
  const wdlE = (r, more = true) => [`👕 ${nM(r.n)}`, `✅ ${r.w ? nW(r.w) : "0 انتصارات"}`, `❌ ${r.l ? nL(r.l) : "0 هزائم"}`, `⛔️ ${r.d ? nD(r.d) : "0 تعادلات"}`].concat(more ? [`⚽️ ${r.gf ? count(r.gf, "هدف واحد مسجل", "هدفان مسجلان", "أهداف مسجلة", "هدفًا مسجلًا") : "0 أهداف مسجلة"}`, `🥅 ${r.ga ? count(r.ga, "هدف واحد مستقبل", "هدفان مستقبلان", "أهداف مستقبلة", "هدفًا مستقبلًا") : "0 أهداف مستقبلة"}`] : []);
  // المركز بين أندية الدوري، ويُذكر فقط إذا كان ضمن الخمسة الأوائل، والتعادل ينكتب
  function topOf(f, words, up = true) {
    const l = (APP_DATA.standings || []).map(r => [r.club, f(r)]).filter(q => q[1] != null && !isNaN(q[1])), z = l.find(q => q[0] === ZULFI); if (!z || l.length < 10) return "";
    const at = 1 + l.filter(q => up ? q[1] > z[1] : q[1] < z[1]).length, same = l.filter(q => q[0] !== ZULFI && q[1] === z[1]).map(q => q[0]); if (at > 5 || same.length > 2) return "";
    return `${at === 1 ? words : `${NTHM[at]} ${words}`} في الدوري${same.length ? `، بالتساوي مع ${same.join(" و")}` : ""}`;
  }
  const inRow = n => n === 2 ? "مباراتان متتاليتان" : `${nM(n)} متتالية`;
  const prevAt = n => { const l = chrono(seasonOf_(PREV).filter(x => !x.cup)).slice(0, n); return l.length === n ? rec(l) : null; };
  const ptsIn = (c, home) => { const l = cres(c).filter(x => x.home === home); return l.length ? ptsAll(rec(l)) : null; };
  const isLive = () => { const n = APP_DATA.nextMatch || {}, i = nextInfo(); return i.real && new Date(n.targetIso).getTime() > Date.now(); };
  const nextEnd = () => `\n\n${nextTag() || "#دوري_الأولى"} | #طواحين_نجد`;
  const topMan = k => { const t = squadTop(seasonOf_(SEASON).filter(x => !x.cup), a => a.get(k)); return t.length && (t.length < 2 || t[1][1] < t[0][1]) ? t[0] : null; };
  const NUMS = {
    nattack: m => {
      const l = cres(ZULFI), r = rec(l); if (l.length < 5 || !r.gf) return ""; const pv = prevAt(l.length), five = rec(l.slice(0, 5)), on = l.filter(x => x.gf).length, three = l.filter(x => x.gf >= 3).length, st = streak(l, x => x.gf > 0), g = topMan("goals"), d = pv ? r.gf - pv.gf : 0;
      return fresh("🚀 هجوم الزلفي هذا الموسم", [], [`${nmG(r.gf)} في ${N.match(l.length)} بالدوري، بمعدل ${perG(r.gf / l.length)} لكل مباراة`, topOf(q => Number(q.gf), "أقوى هجوم"), d > 0 && `أكثر بـ${N.goalG(d)} من الموسم الماضي بعد نفس عدد المباريات`, `سجل في ${on} من أصل ${N.match(l.length)}`, st > 2 && `سجل في آخر ${N.match(st)} متتالية`, three > 1 && `${nmM(three)} سجل فيها 3 أهداف أو أكثر`, five.gf > 4 && `${nmG(five.gf)} في آخر 5 مباريات بالدوري`, g && `${g[0]} هداف الفريق بـ${N.goalG(g[1])}، بنسبة ${pct(g[1], r.gf)}% من أهداف الزلفي`], m);
    },
    ndefence: m => {
      const l = cres(ZULFI), r = rec(l); if (l.length < 5) return ""; const pv = prevAt(l.length), cs = sheets(l), one = l.filter(x => x.ga > 1).length, st = streak(l, x => !x.ga), d = pv ? pv.ga - r.ga : 0, hm = rec(l.filter(x => x.home));
      return fresh("🧤 دفاع الزلفي هذا الموسم", [], [`${r.ga ? nmG(r.ga) : "0 أهداف"} فقط في مرماه خلال ${N.match(l.length)} بالدوري`, topOf(q => Number(q.ga), "أقوى دفاع", false), cs && `${nmM(cs)} بشباك نظيفة، بنسبة ${pct(cs, l.length)}% من مبارياته`, d > 0 && `أقل بـ${N.goalG(d)} من الموسم الماضي بعد نفس عدد المباريات`, st > 1 && `${inRow(st)} بشباك نظيفة`, one ? `استقبل أكثر من هدف في ${N.match(one)} فقط` : "لم يستقبل أكثر من هدف في أي مباراة", hm.n > 3 && `${hm.ga ? nmG(hm.ga) : "0 أهداف"} في مرماه على أرضه خلال ${N.match(hm.n)}`].map(q => q || ""), m);
    },
    npoints: m => {
      const l = cres(ZULFI), r = rec(l), z = tableRow(ZULFI); if (l.length < 5 || !z) return ""; const p = ptsAll(r), pv = prevAt(l.length), d = pv ? p - ptsAll(pv) : 0, five = ptsAll(rec(l.slice(0, 5))), u = streak(l, x => x.res !== "l"), w = streak(l, x => x.res === "w"), a = ptsIn(ZULFI, false);
      const up = (APP_DATA.standings || []).find(q => Number(q.pos) === Number(z.pos) - 1), gap = up ? Number(up.pts) - p : 0;
      return fresh("📈 رصيد الزلفي هذا الموسم", [], [`${nmP(p)} من أصل ${l.length * 3} ممكنة، بنسبة ${pct(p, l.length * 3)}% من النقاط`, `${nW(r.w)} في ${N.match(l.length)}، مقابل ${r.l ? nLw(r.l) + (r.l < 4 ? " فقط" : "") : "0 هزائم"}`, d > 0 && `أكثر بـ${N.point(d)} من الموسم الماضي بعد نفس عدد المباريات`, `المركز ${ord(z.pos)} في جدول دوري الأولى${up && gap > 0 ? `، بفارق ${N.point(gap)} عن ${up.club}` : ""}`, w > 1 ? `${w === 2 ? "انتصاران متتاليان" : `${nW(w)} متتالية`} بالدوري` : u > 2 && `${inRow(u)} دون هزيمة`, five > 8 && `${nmP(five)} من أصل 15 في آخر 5 مباريات`, a && `${nmP(a)} حصدها خارج أرضه`], m);
    },
    nhome: m => NUMS.venue(true, m), naway: m => NUMS.venue(false, m),
    venue(home, m) {
      const l = cres(ZULFI).filter(x => x.home === home), r = rec(l); if (l.length < 4) return ""; const where = home ? "على أرضه" : "خارج أرضه", u = streak(l, x => x.res !== "l"), s = streak(l, x => x.gf > 0), cs = sheets(l), pts = ptsAll(r), lost = l.find(x => x.res === "l");
      const full = r.w === r.n ? " — العلامة الكاملة" : !r.l ? " — بلا هزيمة" : "";
      return fresh(`${home ? "🏟️" : "✈️"} الزلفي ${where} هذا الموسم${full}`, wdlE(r), [topOf(q => ptsIn(q.club, home), `أكثر فريق حصدًا للنقاط ${where}`), cs > 1 && `${nmM(cs)} بشباك نظيفة`, u > 2 && `${inRow(u)} دون هزيمة ${where}`, s > 2 && `سجل في آخر ${N.match(s)} ${where}`, `${nmP(pts)} من أصل ${l.length * 3} ممكنة، بنسبة ${pct(pts, l.length * 3)}%`, r.l === 1 && `هزيمته الوحيدة ${where} كانت أمام ${lost.opp} ${lost.ga}-${lost.gf}`], m);
    },
    nhist: m => {
      const o = rival(), l = leagueH2h(o); if (l.length < 2) return ""; const hm = l.filter(x => x.home), aw = l.filter(x => !x.home), since = l[l.length - 1].season, head = `📊 تاريخ الزلفي و${o} — دوري الأولى منذ موسم ${since}`, body = [wdlE(rec(l)).join("\n")];
      if (!m) [[hm, "🏟️ على أرض الزلفي"], [aw, `✈️ على أرض ${o}`]].forEach(([q, t]) => q.length && body.push(t, wdlE(rec(q)).join("\n")));
      const t = `${head}\n\n${body.join("\n\n")}${nextEnd()}`; return m && tweetLen(t) > m ? "" : t;
    },
    nvisits: m => {
      const o = rival(), l = leagueH2h(o).slice(0, 10); if (l.length < 2) return ""; const day = x => x.m.date.replace(/\s+/g, " ");
      for (let k = l.length; k > 1; k--) { const t = `🔙 آخر ${k === 2 ? "مباراتين" : nM(k)} بين الزلفي و${o} بالدوري\n\n${l.slice(0, k).map(x => `▪️ ${day(x)} — ${score_(x)}`).join("\n")}${nextEnd()}`; if (!m || tweetLen(t) <= m) return t; } return "";
    },
    nduel: m => {
      const i = nextInfo(), o = i.o, a = cres(ZULFI).filter(x => x.home === i.home), b = cres(o).filter(x => x.home !== i.home), z = tableRow(ZULFI), q = tableRow(o), h = leagueH2h(o); if (!i.real || !z || !q || a.length < 3 || b.length < 3) return "";
      const ra = rec(a), rb = rec(b), hr = rec(h), lastW = h[0], bl = cres(o), no = streak(bl, x => x.res !== "w"), gap = Number(z.pts) - Number(q.pts), won = n => n ? `فاز ${N.recov(n)}` : "لم يحقق أي فوز";
      return fresh(`🔥 ${i.home ? ZULFI : o} × ${i.home ? o : ZULFI}${(r => r ? ` — الجولة ${r[1]}` : "")(/الجولة\s*(\d+)/.exec(i.n.stadium || ""))}`, [], [h.length > 1 ? `الزلفي ${hr.l ? won(hr.w) : "لم يخسر"} أمام ${o} في ${N.match(hr.n)} بالدوري منذ موسم ${h[h.length - 1].season}` : "", lastW && `آخر مواجهة انتهت ${score_(lastW)}`, `الزلفي ${won(ra.w)} في ${N.match(ra.n)} ${i.home ? "على أرضه" : "خارج أرضه"} هذا الموسم`, `${o} ${won(rb.w)} في ${N.match(rb.n)} ${i.home ? "خارج أرضه" : "على أرضه"} هذا الموسم`, gap > 0 && `${nmP(gap)} تفصل الزلفي (المركز ${ord(z.pos)}) عن ${o} (المركز ${ord(q.pos)})`, no > 2 && `${o} لم يفز في آخر ${N.match(no)}`], m, nextEnd());
    },
    nman: (p, m) => {
      const rows = (appearances().byId[p.id] || []).filter(r => r.played), lg = rows.filter(r => r.x.season === SEASON && !r.x.cup), a = sum(lg), g = a.get("goals"), s = a.get("assists"), T = rec(cres(ZULFI)), name = nameOf(p); if (a.n < 5 || minutesOf(a) < 250) return "";
      const mates = squad().filter(q => q.id !== p.id && sum((appearances().byId[q.id] || []).filter(r => r.played && r.x.season === SEASON && !r.x.cup)).get("goals") === g).map(nameOf), all = sum(rows), gk = role(p) === "gk", mins = minutesOf(a), goalRun = streak(lg, r => r.s.goals > 0), at = squadRank(p, q => q.get("goals"), q => (appearances().byId[q.id] || []).filter(r => r.played && r.x.season === SEASON && !r.x.cup)), f = sum(lg.slice(0, 5)), fg = f.get("goals"), fs = f.get("assists"), pv = sum(rows.filter(r => r.x.season === PREV && !r.x.cup));
      const won = lg.filter(r => r.x.res === "w").length, duel = a.get("duel_won"), dl = duel + a.get("duel_lost"), ch = a.get("chances_created"), svs = a.get("saves"), con = a.get("goals_conceded");
      return fresh(`🔥 ${name} هذا الموسم`, [], [g ? `${nmG(g)} في ${N.match(a.n)} بالدوري${g > 2 ? `، بنسبة ${pct(g, T.gf)}% من أهداف الزلفي` : ""}` : `${nmM(a.n)} بالدوري، ${a.starts === a.n ? "كلها أساسيًا" : a.starts ? `منها ${a.starts} أساسيًا` : "كلها بديلًا"}`, g > 1 && at === 1 && `يتصدر هدافي الفريق${mates.length ? ` بالتساوي مع ${mates.join(" و")}` : ""}`, gk && svs && `${count(svs, "تصدٍ واحد", "تصديان", "تصديات", "تصديًا")} من أصل ${svs + con} كرة على مرماه، بنسبة ${pct(svs, svs + con)}%`, (gk || role(p) === "def") && a.clean > 1 && `${nmM(a.clean)} بشباك نظيفة وهو في الملعب`, g && s && `ساهم في ${N.goalG(g + s)}: سجل ${g} وصنع ${s}`, !g && s && `صنع ${N.goal(s)} لزملائه`, goalRun > 1 && `سجل في آخر ${N.match(goalRun)} له بالدوري`, fg + fs > 1 && `${count(fg + fs, "مساهمة واحدة", "مساهمتان", "مساهمات", "مساهمة")} بأهداف في آخر 5 مباريات له`, pv.n > 4 && g > pv.get("goals") && `تجاوز حصيلته في الموسم الماضي بالدوري (${N.goalG(pv.get("goals")).replace(/^0 هدفًا$/, "بدون أهداف")})`, !gk && ch > 5 && `صنع ${N.chance(ch)} لزملائه`, !gk && dl > 20 && duel / dl >= .5 && `كسب ${duel} من أصل ${dl} التحامًا، بنسبة ${pct(duel, dl)}%`, won > 2 && `فاز الزلفي في ${N.match(won)} من مشاركاته`, `${big(mins)} ${mins % 100 >= 3 && mins % 100 <= 10 ? "دقائق" : "دقيقة"} لعبها بالدوري`, all.n > a.n && `${nmM(all.n)} رسمية مع الزلفي منذ موسم ${PREV}`], m);
    },
    nline: p => { // سطر واحد عن لاعب
      const rows = (appearances().byId[p.id] || []).filter(r => r.played), a = sum(rows.filter(r => r.x.season === SEASON && !r.x.cup)), g = a.get("goals"), n = rows.length + 1, T = rec(cres(ZULFI)), name = nameOf(p);
      if (n >= 25 && n % 25 === 0) return `👕 ${name} على بعد مباراة واحدة من مباراته الرسمية رقم ${n} مع الزلفي منذ موسم ${PREV}${END}`;
      return g > 2 ? `⭐️ ${name} سجل ${N.goal(g)} في ${N.match(a.n)} بالدوري، من أصل ${T.gf} للزلفي هذا الموسم${END}` : "";
    }
  };
  // العرض بنفس الأسلوب لبقية الإحصائيات: بدون الخط بعد الرمز، وبدون نقطة آخر السطر، وسطر فاضي بين الجمل الطويلة
  function airy(t) {
    if (!t) return t; const l = t.replace(/^(\u200f?\p{Extended_Pictographic}\ufe0f?) \| /u, "$1 ").split("\n").map(q => /^▪️/.test(q) ? q.replace(/\.$/, "") : q), b = l.filter(q => /^▪️/.test(q)), tight = l.join("\n");
    if (b.length < 2 || b.reduce((a, q) => a + q.length, 0) / b.length < 30 || b.filter(q => /: /.test(q)).length * 2 > b.length) return tight;
    const wide = l.map((q, i) => /^▪️/.test(q) && /^▪️/.test(l[i + 1] || "") ? q + "\n" : q).join("\n"); return tweetLen(wide) <= 280 || tweetLen(tight) > 280 ? wide : tight;
  }
  const NUM_TAB = ["أرقام وتفاصيل", [["nattack", "هجوم الزلفي"], ["ndefence", "دفاع الزلفي"], ["npoints", "رصيد النقاط"], ["nhome", "على أرضه"], ["naway", "خارج أرضه"], ["nduel", "المباراة القادمة بالأرقام"], ["nhist", "تاريخ المواجهات مفصّل"], ["nvisits", "نتائج المواجهات بالتواريخ"]].map(([k, l]) => [k, l, () => NUMS[k](), "النص الكامل هنا. خطة اليوم تاخذ نسخة تكفي 280 حرف."]).concat([["nman", "أرقام لاعب", () => NUMS.nman(player()), "النص الكامل هنا. خطة اليوم تاخذ نسخة تكفي 280 حرف.", 1]])];
  const NUM_SAME = { nattack: ["attack"], ndefence: ["defence", "wall"], nhome: ["zhome"], naway: ["zhome"], nhist: ["h2h"], nvisits: ["h2h"], nduel: ["preview"], npoints: ["place"] }; // القديمة اللي تقول نفس الكلام في نفس اليوم
  let numMemo = null;
  function numPool() {
    const a = appearances(); if (numMemo && numMemo.a === a && numMemo.d === dayNo(0) && numMemo.c === CLUBS) return numMemo.p;
    const out = { team: [], next: [], man: [] }, add = (g, key, label, f) => { let s = ""; try { s = f(); } catch (e) { s = ""; } if (s && tweetLen(s) <= 280) out[g].push({ key, label, text: s, kind: "num" }); }, n0 = APP_DATA.nextMatch || {}, nx = n0.home === ZULFI ? n0.away : n0.home, lab_ = Object.fromEntries(NUM_TAB[1].map(q => [q[0], q[1]]));
    ["nattack", "naway", "npoints", "ndefence", "nhome"].forEach(k => add("team", k, lab_[k], () => NUMS[k](280)));
    if (rivals().includes(nx)) borrow({ club: nx }, () => isLive() && ["nduel", "nvisits", "nhist"].forEach(k => add("next", k, lab_[k], () => NUMS[k](280))));
    const men = squad().map(p => [p, sum((a.byId[p.id] || []).filter(r => r.played && r.x.season === SEASON && !r.x.cup))]).filter(q => q[1].n > 2).sort((x, y) => y[1].get("goals") + y[1].get("assists") - x[1].get("goals") - x[1].get("assists") || y[1].rating - x[1].rating).map(q => q[0]);
    men.forEach(p => { add("man", `nman-${p.id}`, `أرقام لاعب مع الزلفي، ${nameOf(p)}`, () => NUMS.nman(p, 280)); add("man", `nline-${p.id}`, `سطر عن لاعب مع الزلفي، ${nameOf(p)}`, () => NUMS.nline(p)); });
    numMemo = { a, d: dayNo(0), c: CLUBS, p: out }; return out;
  }
  function numTweets(plus) { // كل يوم: 3 عن الفريق و3 عن لاعبين، وقبل المباراة أرقام المواجهة
    const P = numPool(), d = dayNo(plus), r = around(plus), near = r.next - r.d >= 0 && r.next - r.d < 4, turn = (l, n) => Array.from({ length: Math.min(n, l.length) }, (_, i) => l[(d * n + i) % l.length]), t = turn(P.team, 3), m = turn(P.man, 3), x = near && r.next === dayOf(new Date((APP_DATA.nextMatch || {}).targetIso).getTime()) ? P.next : [], out = [];
    for (let i = 0; i < 3; i++) [x, t, m].forEach(l => l[i] && out.push(l[i])); return out;
  }

  // ---------- القوالب بترتيب حساب الطواحين: قبل المباراة، ثم بعدها، ثم بين المباريات
  const NTHM = ["", "", "ثاني", "ثالث", "رابع", "خامس", "سادس", "سابع", "ثامن", "تاسع", "عاشر"];
  const score_ = x => x.home ? `الزلفي ${x.gf}-${x.ga} ${x.opp}` : `${x.opp} ${x.ga}-${x.gf} الزلفي`, xTag = x => `${glue(x.home ? ZULFI : x.opp, x.home ? x.opp : ZULFI)} | #طواحين_نجد`, versus1 = x => `${x.res === "w" ? "فوز" : x.res === "d" ? "تعادل" : "خسارة"} ${x.home ? "على أرضه" : "خارج أرضه"}`;
  function matchStats(h) { // الأرقام بترتيب العنوان: صاحب الأرض ثم الضيف
    const x = appearances().matches[0], ht = h && halfScore(x, h), l = [["الاستحواذ", "الاستحواذ", "%"], ["إجمالي التسديدات", "التسديدات"], ["التسديدات على المرمى", "على المرمى"], ["فرص محققة", "الفرص المحققة"], ["التمريرات الصحيحة", "التمريرات الصحيحة"], ["الركنيات", "الركنيات"], ["الأخطاء", "الأخطاء"], ["تصديات الحارس", "التصديات"]].map(([k, n, u = ""]) => { const v = cell(x, k, h); return v && `• ${n}: ${x.home ? v[0] : v[1]}${u} | ${x.home ? v[1] : v[0]}${u}`; }).filter(Boolean);
    return l.length > 3 && (!h || ht) ? `📊 | ${h ? score_({ ...x, gf: ht[0], ga: ht[1] }) : score_(x)}\nإحصائيات ${h ? "الشوط الأول" : "اللقاء"}\n\n${l.join("\n")}\n\n${xTag(x)}` : "";
  }
  function roundText(short) { // «نادي الزلفي بعد نهاية الجولة»، والمختصرة لتغريدات اليوم (280 حرف)
    const l = cres(ZULFI), z = tableRow(ZULFI), r = rec(l), lg = seasonOf_(SEASON).filter(x => !x.cup), lead = (k, say) => { const t = squadTop(lg, a => a.get(k)), q = t.filter(e => e[1] === t[0][1]).slice(0, 3); return t.length ? `${q.map(e => e[0]).join("، ")} (${say(t[0][1])})` : ""; }, g = lead("goals", nmG), a = lead("assists", nA); if (!z || !l.length) return "";
    return `📊 نادي #الزلفي بعد نهاية الجولة ${z.p} من #دوري_الأولى\n\n• المركز: ${ord(z.pos)} 🏆\n• النقاط: ${z.pts} 🎯\n\n• المباريات: ${r.n} 🏟️\n• فوز: ${r.w} ✅\n• تعادل: ${r.d} 🤝\n• خسارة: ${r.l} ❌\n\n• سجّل: ${r.gf} ⚽️\n• استقبل: ${r.ga} 🥅\n• شباك نظيفة: ${sheets(l)} 🧤${short ? "" : `${g || a ? "\n" : ""}${g ? `\n• هداف الفريق: ${g} 🔝` : ""}${a ? `\n• الأكثر صناعة: ${a} 🅰️` : ""}\n\n• آخر 5 مباريات: 📈\n${l.slice(0, 5).reverse().map(x => ({ w: "فوز", d: "تعادل", l: "خسارة" })[x.res]).join(" | ")}`}${END}`;
  }
  const TW = [
    NUM_TAB,
    ["قبل المباراة", [
      ["coaches", "أرقام المدربين", () => { const a = coachOf(ZULFI), b = coachOf(rival()), f = (c, k) => `${c}، ${k.name}:\n▪️ المباريات: ${k.n}\n▪️ الفوز: ${k.w}\n▪️ التعادل: ${k.d}\n▪️ الخسارة: ${k.l}\n▪️ النقاط في المباراة: ${k.ppg}`; return a && b && b.n ? `👥 | أرقام مدربي الفريقين هذا الموسم\n\n${f(ZULFI, a)}\n\n${f(rival(), b)}${END}` : ""; }],
      ["face", "أرقام الفريقين", () => { const o = rival(), a = tableRow(ZULFI), b = tableRow(o), s = k => c => ((CLUBS[c] || { stats: {} }).stats[k] || ["-"])[0]; return `📊 | الزلفي × ${o}\nأرقام الفريقين في #دوري_الأولى\n\n• المركز: ${a.pos} | ${b.pos}\n• النقاط: ${a.pts} | ${b.pts}\n• الانتصارات: ${a.w} | ${b.w}\n• التعادلات: ${a.d} | ${b.d}\n• الخسائر: ${a.l} | ${b.l}\n• الأهداف: ${a.gf} | ${b.gf}\n• استقبل: ${a.ga} | ${b.ga}\n• شباك نظيفة: ${sheets(cres(ZULFI))} | ${sheets(cres(o))}${END}`; }],
      ["last5", "آخر 5 مباريات للفريقين", () => { const o = rival(); return `${RIGHT}📊 آخر 5 مباريات للزلفي و${o} في #دوري_الأولى\n\n${block(cres(ZULFI).slice(0, 5), "#الزلفي")}\n\n${block(cres(o).slice(0, 5), RIGHT + tag(o))}${END}`; }],
      ["zhome", "الزلفي في ملعب المباراة", () => { const i = nextInfo(); return twVenue(ZULFI, i.home); }],
      ["ovenue", "الخصم في ملعب المباراة", () => { const i = nextInfo(); return twVenue(i.o, !i.home); }],
      ["zcoach", "مدرب الزلفي", () => twCoach(ZULFI)],
      ["ocoach", "مدرب الخصم", () => twCoach(rival())],
      ["h2h", "تاريخ المواجهات", () => { const o = rival(), l = leagueH2h(o); return l.length ? h2hBody(l, o) + END : `📊 | الزلفي × ${o}\n\nأول مواجهة بين الفريقين في دوري الأولى منذ موسم ${PREV2}.${END}`; }, "المواجهات المسجلة عندنا من موسم 2024/25. لو عندك مباريات أقدم أضفها."],
      ["scorers2", "هدافو الفريقين", () => { const o = rival(); return `⚽ | هدافو الفريقين هذا الموسم في دوري الأولى\n\nالزلفي:\n${topList(ZULFI, "goals", nmG, 3)}\n\n${o}:\n${topList(o, "goals", nmG, 3)}${END}`; }],
      ["sheets2", "شباك الفريقين النظيفة", () => { const o = rival(), a = cres(ZULFI), b = cres(o); return a.length && b.length ? `📊 | الشباك النظيفة خلال هذا الموسم:\n\n🟠 الزلفي: ${sheets(a)} كلين شيت 🧤\n⚪️ ${o}: ${sheets(b)} كلين شيت 🧤${END}` : ""; }],
      ["danger", "أخطر لاعبي الخصم", () => { const o = rival(), P = (CLUBS[o] || { players: {} }).players, f = (k, t, d = 0) => (P[k] || []).length ? `${t}: ${P[k][0][0]} (${Number(P[k][0][1]).toFixed(d)})` : ""; return `⚠️ أخطر لاعبي ${tag(o)} هذا الموسم\n\n${[f("goals", "⚽️ الهداف"), f("goal_assist", "🎯 الأكثر صناعة"), f("total_att_assist", "🔑 صناعة الفرص"), f("rating", "⭐️ الأعلى تقييمًا", 2)].filter(Boolean).join("\n")}${END}`; }],
      ["weak", "قوة الخصم وضعفه", () => { const o = rival(), g = deepScout().filter(f => ["good", "bad"].includes(f[0])).map(f => f[1].split(": ").slice(1).join(": ").split("، المركز").join(" المركز").split("، ").map(x => `▪️ ${x.replace(" المركز", "، المركز")}`).join("\n")); return g.length ? `🔎 ${tag(o)} بالأرقام\n\nأقوى أرقامه:\n${g[0]}${g[1] ? `\n\nأضعفها:\n${g[1]}` : ""}${END}` : ""; }],
      ["former", "لاعبينا اللي واجهوا الخصم", () => { const o = rival(), l = squad().filter(p => (appearances().byId[p.id] || []).some(r => r.played && r.x.opp === o)); return l.length ? `🟠 | لاعبون سبق أن واجهوا ${tag(o)} بقميص الزلفي\n\n${l.map(p => `▪️ ${nameOf(p)}`).join("\n")}${END}` : ""; }, "محسوبة من مباريات موسمي 2025/26 و2026/27، لأن تشكيلات 2024/25 ما هي متوفرة."],
      ["exclub", "لاعبونا السابقون في الخصم", () => { const o = rival(), l = squad().map(p => [p, (p.career || []).filter(c => c.club === o)]).filter(q => q[1].length); return l.length ? `🔁 لاعبون في الزلفي سبق لهم تمثيل ${tag(o)}\n\n${l.map(([p, c]) => `▪️ ${nameOf(p)} (${c.map(x => x.period).join("، ")})`).join("\n")}${END}` : ""; }],
      ["zex", "لاعبون بالخصم مثلوا الزلفي", () => { const o = rival(), l = exZulfi(o); return l.length ? `🔁 لاعبون في ${tag(o)} سبق لهم تمثيل #الزلفي\n\n${l.map(p => `▪️ ${p.n} (${spell(past_(p))})`).join("\n")}${END}` : ""; }, "من سجل انتقالات اللاعبين في المصدر، ويشمل من لعب في الدوري هذا الموسم."],
      ["tableall", "جدول الترتيب كامل", () => { const L = APP_DATA.standings || [], z = tableRow(ZULFI); return `${RIGHT}📊 ترتيب دوري الأولى\n\n${L.slice(0, 6).map(r => `${r.pos}- ${r.club} (${r.pts})`).join("\n")}${Number(z.pos) > 6 ? `\n${z.pos}- ${ZULFI} (${z.pts})` : ""}${END}`; }, "الصورة جدول الدوري كامل وعلامة الزلفي فقط."],
      ["table", "الترتيب قبل اللقاء", () => { const i = nextInfo(), L = APP_DATA.standings || [], a = L.filter(r => [ZULFI, i.o].includes(r.club)); return `${RIGHT}📊 ترتيب دوري الأولى قبل لقاء ${i.home ? `الزلفي x ${i.o}` : `${i.o} x الزلفي`}\n\n${a.map(r => `▪️ ${r.club}: المركز ${ord(r.pos)}، ${r.pts} نقطة من ${N.match(Number(r.p))}`).join("\n")}${END}`; }, "الصورة اللي تحت فيها جدول الترتيب كامل."],
      ["when", "موعد المباراة", () => { const i = nextInfo(); return i.real ? `🗓️ المباراة القادمة\n\n${tag(i.n.home)} × ${tag(i.n.away)}\n🏆 ${String(i.n.stadium || "").replace(/\s*—\s*/g, "، ")}\n⏰ ${String(i.n.dateText || "").replace(/\s*\|\s*/g, "\n📍 ")}${END}`.replace("📍 الساعة", "🕘 الساعة") : (f => f ? `🗓️ موعد المباراة\n\n${tag(f.home)} × ${tag(f.away)}\n⏰ ${f.date}${END}` : "")((APP_DATA.fixtures || []).find(f => (f.home === ZULFI && f.away === i.o) || (f.away === ZULFI && f.home === i.o))); }],
      ["gains", "مكاسب الفوز", () => `${RIGHT}🟠 المكاسب التي سوف يحصل عليها الزلفي في حال فاز على ${rival()}:\n\n${gains().map(g => `${RIGHT}• ${g}`).join("\n")}${END}`, "المقارنة بالتاريخ محسوبة من موسم 2024/25 لأن المواسم الأقدم ما هي متوفرة في المصادر."],
      ["ask", "دعوة للتوقعات", () => { const i = nextInfo(); return `شاركنا توقعك لمواجهة ${i.home ? `الزلفي ضد ${i.o}` : `${i.o} ضد الزلفي`}${isCup() ? "" : " ضمن منافسات دوري الأولى"}، وكن جزءًا من تفاعل الجماهير قبل انطلاق اللقاء.\n\nننتظر توقعاتكم عبر موقعكم الإلكتروني. 🧡\n\nnajdzulfi.com${END}`; }]]],
    ["بعد المباراة", [
      ["result", "نتيجة آخر مباراة", () => { const x = appearances().matches[0], g = zGoals([x]).filter(e => e.note !== "own"), best = x.team.filter(r => r.played && r.s.rating_title).sort((a, b) => b.s.rating_title - a.s.rating_title)[0]; return `📊 | ${score_(x)}\n${versus1(x)}${g.length ? `\n\n⚽️ أهداف الزلفي:\n${g.map(e => `▪️ ${e.name}: الدقيقة ${e.min}`).join("\n")}` : ""}${best ? `\n\n⭐️ الأعلى تقييمًا: ${best.name} (${Number(best.s.rating_title).toFixed(1)})` : ""}\n\n${xTag(x)}`; }],
      ["mstats", "إحصائيات اللقاء", () => matchStats()],
      ["mhalf", "إحصائيات الشوط الأول", () => matchStats(FIRST)],
      ["season", "بعد نهاية الجولة", () => roundText()]]],
    ["بين المباريات", [
      ["form5", "آخر 5 مباريات", () => { const l = cres(ZULFI).slice(0, 5), r = rec(l); return l.length < 5 ? "" : `📈 | #الزلفي في آخر 5 مباريات من دوري الأولى\n\n${l.map(q => `${q.res === "w" ? "✅" : q.res === "d" ? "🤝" : "❌"} ${shot(q)}`).join("\n")}\n\n${versus(r)}، ${r.gf ? `وسجل ${N.goal(r.gf)}` : "ولم يسجل"}، ${r.ga ? `فيما استقبلت شباكه ${N.goal(r.ga)}` : "دون أن تهتز شباكه"}.${END}`; }],
      ["runs", "السلاسل الحالية", () => { const l = cres(ZULFI), a = [["بلا خسارة", x => x.res !== "l"], ["بالفوز", x => x.res === "w"], ["بشباك نظيفة", x => !x.ga], ["سجل فيها", x => x.gf]].map(([t, f]) => [t, streak(l, f)]).filter(q => q[1] > 1); return a.length ? `🔥 | سلاسل #الزلفي الحالية في #دوري_الأولى\n\n${a.map(q => `▪️ ${q[1] === 2 ? "مباراتان متتاليتان" : `${nM(q[1])} متتالية`} ${q[0]}`).join("\n")}${END}` : ""; }],
      ["ranks", "الزلفي بين فرق الدوري", () => { const S0 = APP_DATA.standings || [], z = tableRow(ZULFI), at = (f, up) => 1 + S0.filter(q => up ? Number(q[f]) > Number(z[f]) : Number(q[f]) < Number(z[f])).length, most = (n, w) => n === 1 ? w : NTHM[n] ? `${NTHM[n]} ${w}` : ""; const a = at("gf", 1), d = at("ga"), g = at("gd", 1), cs = sheets(cres(ZULFI)), gf = Number(z.gf), ga = Number(z.ga); return `📊 | الزلفي في #دوري_الأولى:\n\n${li([most(a, "أقوى هجوم") ? `${most(a, "أقوى هجوم")} برصيد ${N.goalG(gf)}.` : `المركز ${ord(a)} هجومًا برصيد ${N.goalG(gf)}.`, most(d, "أقوى خط دفاع") ? `${most(d, "أقوى خط دفاع")} باستقبال ${N.goalG(ga)}${d < 4 ? " فقط" : ""}.` : `المركز ${ord(d)} دفاعًا باستقبال ${N.goalG(ga)}.`, most(g, "أفضل فارق أهداف") ? `${most(g, "أفضل فارق أهداف")} (${RIGHT}${z.gd}).` : "", `${nM(cs)} بشباك نظيفة.`].filter(Boolean))}${END}`; }],
      ["scorers", "هدافو الزلفي", () => `⚽ | هدافو #الزلفي هذا الموسم\n\n${squadTop(seasonOf_(SEASON), a => a.get("goals")).slice(0, 5).map((q, i) => `${i + 1}- ${q[0]}: ${nmG(q[1])}`).join("\n")}${END}`],
      ["assists", "صناع اللعب", () => `🎯 | الأكثر صناعة في #الزلفي هذا الموسم\n\n${squadTop(seasonOf_(SEASON), a => a.get("assists")).slice(0, 5).map((q, i) => `${i + 1}- ${q[0]}: ${nA(q[1])}`).join("\n")}${END}`],
      ["rated", "الأعلى تقييمًا", () => `⭐️ | الأعلى تقييمًا في #الزلفي هذا الموسم\n(5 مباريات فأكثر)\n\n${squadTop(seasonOf_(SEASON), a => a.rating, 5).slice(0, 5).map((q, i) => `${i + 1}- ${q[0]}: ${q[1].toFixed(2)}`).join("\n")}${END}`],
      ["keeper", "أرقام الحارس", () => { const g = LEAGUE.players.filter(p => p.g === "GK" && p.s.saves != null), z = g.filter(p => p.c === ZULFI).sort((a, b) => b.min - a.min)[0]; if (!z) return ""; const at = k => 1 + g.filter(p => (p.s[k] || 0) > (z.s[k] || 0)).length; return `🧤 ${z.n} في #دوري_الأولى\n\n▪️ ${nM(z.m)}\n▪️ ${nM(z.s.clean_sheet || 0)} بشباك نظيفة (المركز ${ord(at("clean_sheet"))} في الدوري)\n▪️ ${z.s._save_percentage}% نسبة تصديات (المركز ${ord(at("_save_percentage"))})\n▪️ ${z.s.goals_conceded} هدف عليه في المباراة${END}`; }],
      ["months", "حصيلة الشهر", () => { const L = seasonOf_(SEASON), d = L[0] && new Date(L[0].t), l = L.filter(x => { const q = new Date(x.t); return q.getMonth() === d.getMonth() && q.getFullYear() === d.getFullYear(); }), r = rec(l); return l.length ? `📊 | الزلفي خلال شهر ${String(l[0].m.date).split(" ")[1]}:\n\nالمباريات: ${r.n}\nالفوز: ${r.w}\nالتعادل: ${r.d}\nالخسارة: ${r.l}\nالأهداف المسجلة: ${r.gf}\nالأهداف المستقبلة: ${r.ga}\nالشباك النظيفة: ${sheets(l)} 🧤${END}` : ""; }],
      ["compare3", "حصاد نفس الجولات", () => { const cur = seasonOf_(SEASON).filter(x => !x.cup).length, l = [PREV2, PREV, SEASON].map(s => [s.replace(/^20/, ""), chrono(seasonOf_(s).filter(x => !x.cup)).slice(0, cur)]).filter(q => q[1].length === cur).map(q => { const r = rec(q[1]); return [q[0], r.w * 3 + r.d]; }), top = Math.max(...l.map(q => q[1])); return l.length > 1 ? `📊 | حصاد الزلفي في أول ${count(cur, "جولة", "جولتين", "جولات", "جولة")} من كل موسم في دوري الأولى:\n\n${l.map(q => `${q[0]} — ${nmP(q[1])}${q[1] === top ? " 🔝" : ""}`).join("\n")}${END}` : ""; }]]],
    ["لاعب", [
      ["pcard", "بطاقة لاعب", () => twCard(player()), "الأرقام تتغير حسب مركز اللاعب: حارس، مدافع، وسط، مهاجم.", 1],
      ["pvs", "سجل لاعب ضد الخصم", () => { const p = player(), o = rival(), a = sum(((appearances().all || {})[p.id] || []).filter(r => r.played && r.x.opp === o)); return a.n ? `👤 | ${nameOf(p)} أمام ${tag(o)}\n\n▪️ ${nM(a.n)}\n${cardLines(p, a, 5)}${a.rating ? `\n▪️ متوسط التقييم: ${a.rating.toFixed(2)}` : ""}${END}` : ""; }, "تشمل مبارياته مع أنديته السابقة في آخر 3 مواسم.", 1]]],
    ["أرقام نادرة وحصاد العام", RARE]
  ];
  // شكل العنوان الموحد «رمز | عنوان»، ووسم المباراة لتغريدات ما قبل المباراة، ووسم المباراة وحده للأرض والمدرب
  const PLAIN_HEAD = ["last5", "gains", "season"], NEXT_KEYS = ["when", "coaches", "face", "h2h", "scorers2", "sheets2", "danger", "weak", "table", "gains", "former", "exclub", "zex", "ask"], TAG_ONLY = ["zhome", "ovenue", "zcoach", "ocoach"];
  const headed = t => t && t.replace(/^(\u200f?)(\p{Extended_Pictographic}\ufe0f?) (?!\| )/u, "$1$2 | ");
  const ended = t => { if (!t || !t.endsWith(END)) return t; const b = t.slice(0, -END.length), full = `${b}\n\n${matchEnd(b)}`, mid = nextTag() && `${b}\n\n${nextTag()} | #طواحين_نجد`; return tweetLen(full) <= 280 || tweetLen(t) > 280 ? full : mid && tweetLen(mid) <= 280 ? mid : t; };
  // القوائم الطويلة نقصرها من آخرها حتى تكفي 280 حرف، والوسوم تبقى
  const TRIM = ["yking", "gains", "ylucky", "yleague", "yodd"], short = t => { if (tweetLen(t) <= 280) return t; const i = t.lastIndexOf("\n\n#"), tail = t.slice(i), l = t.slice(0, i).split("\n"); while (l.length > 4 && tweetLen(l.join("\n") + tail) > 280) l.pop(); return l.join("\n") + tail; };
  const h2hShort = () => { const o = rival(), l = leagueH2h(o); if (!l.length) return ""; const b = h2hBody(l, o).split("\n\n").slice(0, 2).join("\n\n"); return ended(`${b}\n\n▪️ آخر مواجهة، ${h2hLines(l.slice(0, 1)).slice(3)}${END}`); };
  TW.forEach(g => g[1].forEach(q => { const f = q[2]; q[2] = () => { let t = f(); if (!t) return ""; if (!PLAIN_HEAD.includes(q[0])) t = headed(t); return NEXT_KEYS.includes(q[0]) ? ended(t) : TAG_ONLY.includes(q[0]) ? `${t}\n\n${nextTag() || "#طواحين_نجد"}` : t; }; }));
  // ---------- «ما قبل المواجهة»: أفكار جاهزة عن الزلفي وخصمه القادم، ونص حلقة «ما قبل الـ90»
  const PRE = [["المواجهة", ["when", "face", "h2h", "last5", "coaches", "table", "scorers2", "sheets2", "ask"]], ["الزلفي", ["gains", "zhome", "zcoach", "form5", "scorers", "runs", "former"]], ["الخصم", ["ovenue", "ocoach", "danger", "weak", "oform", "zex", "exclub"]], ["مقالات وحلقة", ["pre", "scout", "script"]]];
  const asArt = (o, art, deep) => borrow({ art, deep: deep || S().deep, text: null, off: {}, club: o }, () => articleText());
  const PRE_OWN = [
    ["oform", "نتائج الخصم الأخيرة", () => { const o = rival(), l = cres(o).slice(0, 5), r = rec(l); return l.length ? `📈 | آخر ${nM(l.length)} ${to(o)} في دوري الأولى\n\n${l.map(q => `${q.res === "w" ? "✅" : q.res === "d" ? "🤝" : "❌"} ${q.home ? "على أرضه" : "خارج أرضه"}: ${q.gf}-${q.ga} أمام ${q.opp}`).join("\n")}\n\n▪️ سجل: ${nG(r.gf)}\n▪️ استقبل: ${nG(r.ga)}\n\n${matchEnd("")}` : ""; }],
    ["pre", "مقال ما قبل المواجهة", () => asArt(rival(), "preview"), "مقال طويل يصلح لحساب موثق أو لصورة.", 0, 0, 1],
    ["scout", "تحليل الخصم", () => asArt(rival(), "deep", "scout"), "مقال طويل عن نقاط قوة الخصم وضعفه.", 0, 0, 1],
    ["script", "نص حلقة ما قبل الـ90", () => script(), "نص يقرأه المعلق في المقطع، مرتب بنفس فقرات الحلقة. مدته بالقراءة العادية قرابة دقيقة ونصف.", 0, 0, 1]];
  function script() {
    const i = nextInfo(), o = i.o, z = tableRow(ZULFI), t = tableRow(o), rd = (/الجولة\s*(\d+)/.exec(i.n.stadium || "") || [])[1], when = String(i.n.dateText || "").split("|")[0].trim(), a = cres(ZULFI), b = cres(o); if (!z || !t || !a.length || !b.length) return "";
    const say = (l, w) => { const r = rec(l); return `${w} في آخر ${nM(l.length)}: ${recWords(r)}، وسجل ${r.gf} واستقبل ${r.ga}`; }, side = (l, h) => rec(l.filter(x => x.home === h)), zv = side(a, i.home), ov = side(b, !i.home), h = leagueH2h(o), line = c => { const l = (((CLUBS[c] || { players: {} }).players.goals) || []), e = l.filter(x => x[1] === (l[0] || [])[1]).slice(0, 2); return !e.length ? "" : e.length > 1 ? `${e[0][0]} و${e[1][0]} هدافا ${c} (${nmG(Number(e[0][1]))} لكل لاعب)` : `${e[0][0]} هداف ${c} (${nmG(Number(e[0][1]))})`; };
    const scout = deepScout(), g = scout.find(f => f[0] === "good"), w = scout.find(f => f[0] === "bad"), cut = (f, h) => { const l = f ? f[1].split(": ").slice(1).join(": ").split(/\), |\)، |\n/).map(x => x.replace(/^▪️ /, "").replace(/ \(.*$/, "").replace(/ في المباراة$/, "").replace(/^فرص محققة ضائعة/, "قلة الفرص المحققة الضائعة").replace(/\.$/, "")).filter(Boolean).slice(0, 3) : []; return l.length ? `${h} ${join(l)}.` : ""; };
    return `🎬 | ما قبل الـ90: ${i.home ? ZULFI : o} × ${i.home ? o : ZULFI}\n\n` + [
      ["الافتتاحية", `${i.home ? `الزلفي يستقبل ${o} على أرضه` : `الزلفي في ضيافة ${o}`}${rd && i.real ? ` في الجولة ${rd} من دوري الأولى` : ""}${when && i.real ? `، ${when}` : ""}. الزلفي ${ord(z.pos)} بـ${N.point(Number(z.pts))}، و${o} ${ord(t.pos)} بـ${N.point(Number(t.pts))}.`],
      ["وضع الزلفي", dot(say(a.slice(0, 5), "الزلفي")) + (zv.n ? ` و${i.home ? "على أرضه" : "خارج أرضه"} هذا الموسم ${recWords(zv)}.` : "")],
      ["وضع الخصم", dot(say(b.slice(0, 5), o)) + (ov.n ? ` و${i.home ? "خارج أرضه" : "على أرضه"} هذا الموسم ${recWords(ov)}.` : "")],
      ["نقاط القوة والضعف", [cut(g, `أفضل ما في أرقام ${o} مقارنة بأندية الدوري:`), cut(w, "وأضعف أرقامه:")].filter(Boolean).join(" ")],
      ["تاريخ المواجهات", h.length ? `التقى الفريقان ${N.recov(h.length)} في دوري الأولى ${h[h.length - 1].season === SEASON ? "هذا الموسم" : `منذ موسم ${h[h.length - 1].season}`}، ${recWords(rec(h), "الزلفي")}. آخرها انتهت ${endedWith(h[0])}.` : `هذه أول مواجهة بينهما في دوري الأولى ضمن آخر 3 مواسم.`],
      ["تحت المتابعة", [line(ZULFI), line(o)].filter(Boolean).join("، و").replace(/$/, ".").replace(/^\.$/, "")],
      ["الختام", "كم تتوقعون نتيجة المباراة؟ اكتبوها في التعليقات، والموعد بعد اللقاء مع ملخص الطواحين."]
    ].filter(x => x[1]).map(x => `${x[0]}:\n${x[1]}`).join("\n\n") + "\n\n#ماقبل_الـ90 #طواحين_نجد";
  }
  const preAll = () => TW.flatMap(g => g[1]).concat(PRE_OWN);
  function tweet() { const st = S(); if (state.dbTab === "prematch") { const l = preAll(); return l.find(t => t[0] === (st.pre || "face")) || l[0]; } const all = TW.flatMap(g => g[1]); return all.find(t => t[0] === st.tw) || all.find(t => t[0] === "face"); }
  function viewPre() {
    if (!rivals().length) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">تعذر فتح أرقام الأندية. حدّث الصفحة بعد شوي.</div>`;
    const st = S(), i = nextInfo(), t = tweet(), text = tweetText(), len = t[6] ? text.length : tweetLen(text), all = preAll();
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">
      <div>${lab(i.real ? `الخصم (المباراة القادمة، ${i.home ? "على أرضنا" : "خارج أرضنا"})` : "الخصم")}${sel("nzStudio.set('club', this.value)", rivals().map(c => opt(c, c, c === i.o)).join(""))}</div>
      ${PRE.map(([g, l]) => `<div>${lab(g === "الخصم" ? esc(i.o) : g)}<div class="flex flex-wrap gap-2">${l.map(k => all.find(q => q[0] === k)).filter(q => q && (q === t || q[2]())).map(q => chip(q === t, `nzStudio.set('pre','${q[0]}')`, q[1])).join("")}</div></div>`).join("")}
      ${text || st.twText != null ? `<div>${lab("النص، وتقدر تعدل عليه")}<textarea id="studioText" rows="${t[6] ? 18 : 13}" oninput="nzStudio.tweeted(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(text)}</textarea>
        <div class="flex items-center justify-between text-xs mt-1"><span id="studioLen" class="${!t[6] && len > 280 ? "text-[#F87171]" : "text-[#A9A9B2]"}">${len} ${t[6] ? "حرف" : "من 280"}</span>${st.twText != null ? `<button type="button" onclick="nzStudio.set('twText', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ النص</button><button type="button" onclick="nzStudio.post()" class="min-h-[46px] btn-nz-outline text-sm">فتحه في تويتر</button></div></div>` : `<p class="text-sm text-[#C9C9D1]">ما فيه بيانات لهذي الفكرة مع ${esc(i.o)}. اختر فكرة ثانية.</p>`}
      ${t[3] ? `<p class="text-xs text-[#A9A9B2] leading-relaxed">${t[3]}</p>` : ""}</div>${preview()}</div>`;
  }
  const tweetText = () => { if (S().twText != null) return S().twText; const t = tweet(); return t[6] ? t[2]() : airy(t[2]()); };
  const tweetLen = t => [...t.normalize("NFC")].reduce((n, ch) => n + (/[\u0000-\u10ff\u2000-\u200d\u2010-\u201f\u2032-\u2037]/.test(ch) ? 1 : ch === "\ufe0f" ? 0 : 2), 0);
  function viewTweets() {
    if (!rivals().length) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">تعذر فتح أرقام الأندية. حدّث الصفحة بعد شوي.</div>`;
    const st = S(); if (state.dbTweet) { [st.tw] = state.dbTweet; if (state.dbTweet[1]) st.player = state.dbTweet[1]; st.twText = null; state.dbTweet = null; }
    const t = tweet(), text = tweetText(), len = tweetLen(text), i = nextInfo();
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">
      <button type="button" onclick="state.dbTab='today'; render();" class="w-full min-h-[48px] btn-nz-solid text-sm">خطة اليوم: ${dayTweets(0).length} تغريدة</button>
      <div>${lab(i.real ? `الخصم (المباراة القادمة، ${i.home ? "على أرضنا" : "خارج أرضنا"})` : "الخصم")}${sel("nzStudio.set('club', this.value)", rivals().map(c => opt(c, c, c === i.o)).join(""))}</div>
      ${TW.map(([g, l]) => `<div>${lab(g)}<div class="flex flex-wrap gap-2">${l.map(q => chip(q === t, `nzStudio.set('tw','${q[0]}')`, q[1])).join("")}</div></div>`).join("")}
      ${t[5] ? `<div>${lab("الفترة")}<div class="flex flex-wrap gap-2">${spans().map(q => chip(q[0] === span()[0], `nzStudio.set('span','${q[0]}')`, q[1])).join("")}</div></div>` : ""}
      ${t[4] ? `<div>${lab("اللاعب")}${playerPicker()}</div>` : ""}
      ${text || st.twText != null ? `<div>${lab("التغريدة، وتقدر تعدل عليها")}<textarea id="studioText" rows="13" oninput="nzStudio.tweeted(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(text)}</textarea>
        <div class="flex items-center justify-between text-xs mt-1"><span id="studioLen" class="${len > 280 ? "text-[#F87171]" : "text-[#A9A9B2]"}">${len} من 280${len > 280 ? "، أطول من حد تويتر للحساب العادي" : ""}</span>${st.twText != null ? `<button type="button" onclick="nzStudio.set('twText', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ التغريدة</button><button type="button" onclick="nzStudio.post()" class="min-h-[46px] btn-nz-outline text-sm">فتحها في تويتر</button></div></div>` : `<p class="text-sm text-[#C9C9D1]">ما فيه بيانات لهذا القالب مع ${esc(i.o)}. اختر قالب ثاني.</p>`}
      ${t[3] ? `<p class="text-xs text-[#A9A9B2] leading-relaxed">${t[3]}</p>` : ""}</div>${preview()}</div>`;
  }
  // ---------- خطة اليوم: 30 تغريدة لليوم و3 أيام بعده. الاختيار يدور لحاله مع التاريخ، والأرقام تنحسب وقت فتح الصفحة
  const DAY = 864e5, DAY_MIX = [["stat", 5, "إحصائية"], ["art", 4, "مقال"], ["past", 5, "تاريخ"], ["man", 4, "لاعب"]], DAY_NAMES = ["اليوم", "بكرة", "بعد بكرة", "اليوم الرابع"];
  const dayNo = plus => Math.floor((Date.now() + 3 * 36e5) / DAY) + plus; // بتوقيت السعودية
  const borrow = (o, f) => { const st = S(), old = {}; Object.keys(o).forEach(k => { old[k] = st[k]; st[k] = o[k]; }); try { return f(); } finally { Object.assign(st, old); } };
  // ---------- صياغة تغريدات المقالات: «✍️ | العنوان»، ثم جملة افتتاحية، ثم نقاط «الوصف: الرقم.»
  const nmM = n => count(n, "مباراة واحدة", "مباراتان", "مباريات", "مباراة"), nmG = n => count(n, "هدف واحد", "هدفان", "أهداف", "هدفًا"), nmP = n => count(n, "نقطة واحدة", "نقطتان", "نقاط", "نقطة"), nmT = n => count(n, "مرة واحدة", "مرتان", "مرات", "مرة");
  const dot = s => /[.؟!:]$/.test(s) ? s : s + ".";
  function brief(title, intro, points, max = 280) {
    if (!title || !intro) return ""; let out = `✍️ | ${title}\n\n${dot(intro)}`, n = 0;
    for (const q of points.filter(Boolean)) { const next = `${out}${n ? "\n" : "\n\n"}▪️ ${dot(q)}`; if (tweetLen(next + END) > max) continue; out = next; if (++n === 5) break; }
    return n > 1 ? out + END : "";
  }
  // احتياط لأي مقال ما له صياغة خاصة: أول معلومة افتتاحية والباقي نقاط
  function briefOf(list) { if (!list || !list.length || list[0][0] === "none") return ""; const b = list.filter(f => !f[2] && !/\n/.test(f[1])).map(f => f[1]); return brief(b[0], b[1], b.slice(2)); }
  const wdlOf = r => [r.w && `فاز ${r.w}`, r.d && `تعادل ${r.d}`, r.l && `خسر ${r.l}`].filter(Boolean).join("، "), minsOf = n => N.minute(n).replace(/^\d{4,}/, m => big(m));
  const leaders = (l, max = 3) => { const t = l.filter(q => q[1] === l[0][1]); return t.length > max ? "" : `${t.map(q => q[0]).join(" و")} (${l[0][1]})`; }; // المتساوين في الصدارة كلهم
  const per = (t, k = "z") => oneDp(t[k] / t.n), ptsAll = r => r.w * 3 + r.d;
  const BRIEF = {
    team() {
      const L = seasonOf_(SEASON), r = rec(L), z = tableRow(ZULFI), cs = sheets(L), big = L.filter(x => x.res === "w").sort((p, q) => (q.gf - q.ga) - (p.gf - p.ga) || q.gf - p.gf)[0];
      return brief("الزلفي هذا الموسم بالأرقام", `خاض الزلفي ${N.match(r.n)} رسمية هذا الموسم، ${recWords(r)}`, [z && `المركز في الدوري: ${ord(z.pos)} برصيد ${N.point(Number(z.pts))}`, `الأهداف المسجلة: ${r.gf}`, `الأهداف المستقبلة: ${r.ga}`, cs && `الشباك النظيفة: ${nmM(cs)}`, big && `أكبر انتصار: ${big.gf}-${big.ga} على ${big.opp}`]);
    },
    attack() {
      const L = scoped(), r = rec(L), g = zGoals(L).filter(e => e.note !== "own"), sc = tally(g.map(e => e.name)), sh = tot(L, "إجمالي التسديدات"), on = tot(L, "التسديدات على المرمى"), bg = tot(L, "فرص محققة"), z = L.filter(x => !x.gf).length;
      return brief(`هجوم الزلفي ${scopeWords(L)}`, `سجل الزلفي ${N.goal(r.gf)} في ${N.match(r.n)}، بمعدل ${oneDp(r.gf / r.n)} في المباراة`, [sc.length && `أكثر من سجل: ${names(sc, 3)}`, sh && `التسديدات في المباراة: ${per(sh)}${on ? `، منها ${per(on)} على المرمى` : ""}`, sh && sh.n === r.n && `نسبة تحويل التسديدات إلى أهداف: ${pct(g.length, sh.z)}%`, z ? `مباريات لم يسجل فيها: ${z}` : "سجل في كل مبارياته", bg && `الفرص المحققة في المباراة: ${per(bg)}`]);
    },
    defence() {
      const L = scoped(), r = rec(L), cs = sheets(L), sh = tot(L, "إجمالي التسديدات"), on = tot(L, "التسديدات على المرمى"), T = [["التدخلات", "الافتكاكات"], ["الاعتراضات", "الاعتراضات"], ["التشتيتات", "التشتيتات"]].map(([n, k]) => [n, tot(L, k)]).filter(q => q[1]);
      return brief(`دفاع الزلفي ${scopeWords(L)}`, `استقبل الزلفي ${r.ga ? N.goal(r.ga) : "صفر أهداف"} في ${N.match(r.n)}، بمعدل ${oneDp(r.ga / r.n)} في المباراة`, [`الشباك النظيفة: ${cs ? `${nmM(cs)} (${pct(cs, r.n)}%)` : "ولا مباراة"}`, sh && `التسديدات عليه في المباراة: ${per(sh, "o")}${on ? `، منها ${per(on, "o")} على المرمى` : ""}`, ...T.map(([n, t]) => `${n} في المباراة: ${per(t)}`)]);
    },
    timing() {
      const L = scoped().filter(x => halfScore(x, FIRST)), B = ["1 إلى 15", "16 إلى 30", "31 إلى 45", "46 إلى 60", "61 إلى 75", "76 إلى النهاية"], bin = g => { const c = [0, 0, 0, 0, 0, 0]; g.forEach(e => { const m = parseInt(e.min, 10); c[m > 90 ? 5 : Math.min(5, Math.floor((m - 1) / 15))]++; }); const m = Math.max(...c), k = c.filter(v => v === m).length; return m > 1 && k === 1 ? `من الدقيقة ${B[c.indexOf(m)]} (${nmG(m)})` : ""; };
      const z = bin(zGoals(L)), o = bin(oGoals(L)), f = L.filter(x => opener(x)), mine = f.filter(x => opener(x).side === x.side), his = f.filter(x => opener(x).side !== x.side), w = mine.filter(x => x.res === "w").length, e = zGoals(L).filter(q => q.note !== "own").sort((a, b) => parseInt(a.min, 10) - parseInt(b.min, 10))[0]; if (!mine.length) return "";
      return brief(`متى يسجل الزلفي ومتى يستقبل ${scopeWords(scoped())}؟`, `افتتح الزلفي التسجيل ${N.recov(mine.length)} ${scopeWords(scoped())}، ${w === mine.length ? "وفاز فيها كلها" : w ? `وفاز في ${w} منها` : "ولم يفز في أي منها"}`, [z && `أكثر فترة سجل فيها: ${z}`, o && `أكثر فترة استقبل فيها: ${o}`, his.length && `الخصم سجل أولًا: ${nmM(his.length)}، تجنب الخسارة في ${his.filter(x => x.res !== "l").length} منها`, e && `أسرع هدف: ${e.name} في الدقيقة ${e.min} أمام ${e.x.opp}`]);
    },
    halves() {
      const L = scoped(), K = L.filter(x => halfScore(x, FIRST)), S_ = (h, k) => K.reduce((a, x) => a + halfScore(x, h)[k], 0), f = [S_(FIRST, 0), S_(FIRST, 1)], s = [S_(SECOND, 0), S_(SECOND, 1)], two = n => [tot(L, n, FIRST), tot(L, n, SECOND)], p = two("الاستحواذ"), sh = two("إجمالي التسديدات"), sg = n => n > 0 ? `+${n}` : String(n); if (!K.length) return "";
      return brief(`الزلفي بين الشوطين ${scopeWords(L)}`, `سجل الزلفي ${f[0] ? N.goal(f[0]) : "صفر أهداف"} في الشوط الأول و${s[0] ? N.goal(s[0]) : "صفر أهداف"} في الثاني`, [`الأهداف المستقبلة: ${f[1]} في الأول و${s[1]} في الثاني`, f[0] - f[1] !== s[0] - s[1] && `الأفضل بفارق الأهداف: الشوط ${f[0] - f[1] > s[0] - s[1] ? `الأول (${RIGHT}${sg(f[0] - f[1])})` : `الثاني (${RIGHT}${sg(s[0] - s[1])})`}`, p[0] && p[1] && `الاستحواذ: ${per(p[0])}% في الأول و${per(p[1])}% في الثاني`, sh[0] && sh[1] && `معدل التسديدات: ${per(sh[0])} في الأول و${per(sh[1])} في الثاني`]);
    },
    passing() {
      const L = scoped(), p = tot(L, "الاستحواذ"), a = tot(L, "التمريرات الصحيحة"), all = tot(L, "التمريرات"), hf = tot(L, "تمريرات في نصف ملعب الخصم"), v = L.map(x => [x, cell(x, "الاستحواذ")]).filter(q => q[1]).sort((x, y) => y[1][0] - x[1][0]), t = squadTop(L, q => q.get("accurate_passes")); if (!p || !a) return "";
      return brief("الاستحواذ والتمرير في الزلفي", `بلغ متوسط استحواذ الزلفي ${per(p)}% ${scopeWords(L)}`, [`التمريرات الصحيحة في المباراة: ${per(a)}، مقابل ${per(a, "o")} للخصوم`, all && all.z && `دقة التمرير: ${pct(a.z, all.z)}%`, v.length > 1 && `أعلى استحواذ: ${v[0][1][0]}% أمام ${v[0][0].opp}`, t.length && `الأكثر تمريرًا: ${t[0][0]} (${t[0][1]} تمريرة صحيحة)`, hf && `التمريرات في نصف ملعب الخصم: ${per(hf)} في المباراة`]);
    },
    venue() {
      const L = scoped(), h = L.filter(x => x.home), a = L.filter(x => !x.home), H = rec(h), A = rec(a), two = n => [tot(h, n), tot(a, n)], p = two("الاستحواذ"), s = two("إجمالي التسديدات"); if (!h.length || !a.length) return "";
      return brief(`الزلفي على أرضه وخارجها ${scopeWords(L)}`, `على أرضه ${recWords(H, "الزلفي")}، وخارجها ${recWords(A)}`, [`الأهداف على أرضه: سجل ${H.gf} واستقبل ${H.ga}`, `الأهداف خارج أرضه: سجل ${A.gf} واستقبل ${A.ga}`, `الشباك النظيفة: ${sheets(h)} على أرضه و${sheets(a)} خارجها`, p[0] && p[1] && `الاستحواذ: ${per(p[0])}% على أرضه و${per(p[1])}% خارجها`, s[0] && s[1] && `معدل التسديدات: ${per(s[0])} على أرضه و${per(s[1])} خارجها`]);
    },
    subs() {
      const L = scoped(), ev = L.flatMap(x => evs(x).filter(e => e.type === "sub" && e.side === x.side).map(e => ({ ...e, x }))), wit = new Set(ev.map(e => e.x.m.id)).size, rows = L.flatMap(x => x.team.filter(r => !r.start && r.played)); if (!ev.length) return "";
      const add = f => { const o = {}; rows.forEach(r => { if (r.s[f]) o[r.name] = (o[r.name] || 0) + r.s[f]; }); return Object.entries(o).sort((p, q) => q[1] - p[1]); }, G = add("goals"), A = add("assists"), T = l => l.reduce((s, q) => s + q[1], 0), first = L.map(x => ev.filter(e => e.x === x).map(e => parseInt(e.min, 10)).sort((p, q) => p - q)[0]).filter(Boolean), most = tally(ev.map(e => e.name)), ld = most.length && leaders(most, 2);
      return brief(`بدلاء الزلفي ${scopeWords(L)}`, `أجرى الزلفي ${count(ev.length, "تبديلًا واحدًا", "تبديلين", "تبديلات", "تبديلًا")} في ${N.match(wit)}، بمعدل ${oneDp(ev.length / wit)} في المباراة`, [`متوسط أول تبديل: الدقيقة ${Math.round(first.reduce((s, m) => s + m, 0) / first.length)}`, `أهداف البدلاء: ${G.length ? names(G, 3) : "لا يوجد"}`, A.length && `صناعة البدلاء: ${names(A, 3)}`, ld && `الأكثر دخولًا بديلًا: ${ld}`]);
    },
    cards() {
      const L = scoped(), y = tot(L, "بطاقات صفراء"), r = tot(L, "بطاقات حمراء"), f = tot(L, "الأخطاء"), Y = tally(L.flatMap(x => evs(x).filter(e => e.type === "yellow" && e.side === x.side).map(e => e.name))), w = squadTop(L, a => a.get("was_fouled")), ld = Y.length && leaders(Y, 3); if (!y) return "";
      return brief(`بطاقات الزلفي وأخطاؤه ${scopeWords(L)}`, `حصل الزلفي على ${count(y.z, "بطاقة صفراء واحدة", "بطاقتين صفراوين", "بطاقات صفراء", "بطاقة صفراء")} ${scopeWords(L)}، مقابل ${y.o} للخصوم`, [r && `البطاقات الحمراء: ${r.z} للزلفي و${r.o} للخصوم`, f && `الأخطاء في المباراة: ${per(f)} للزلفي و${per(f, "o")} للخصوم`, ld && `الأكثر إنذارًا: ${ld}`, w.length && `الأكثر حصولًا على الأخطاء: ${leaders(w)}`]);
    },
    stars() {
      const L = scoped(), min = L.length >= 10 ? 5 : L.length >= 5 ? 3 : 1, R = squadTop(L, a => a.rating, min), one = (n, f) => { const t = squadTop(L, a => a.get(f)), l = t.length && leaders(t); return l && `${n}: ${l}`; }; if (!R.length) return "";
      return brief(`الأفضل في الزلفي ${scopeWords(L)}`, `${R[0][0]} الأعلى تقييمًا في الزلفي ${scopeWords(L)} بمتوسط ${R[0][1].toFixed(2)}`, [one("الأكثر تسجيلًا", "goals"), one("الأكثر صناعة للأهداف", "assists"), one("الأكثر صناعة للفرص", "chances_created"), one("الأكثر استعادة للكرة", "recoveries"), one("الأكثر تدخلات", "tackles")]);
    },
    years() {
      const cur = seasonOf_(SEASON).filter(x => !x.cup), n = cur.length, prev = chrono(seasonOf_(PREV).filter(x => !x.cup)).slice(0, n), a = rec(cur), b = rec(prev); if (!n || prev.length !== n) return "";
      const d = ptsAll(a) - ptsAll(b), v = (t, k) => `${t}: ${a[k]} مقابل ${b[k]}`;
      return brief("الزلفي بين موسمين", `بعد ${N.match(n)} في الدوري، رصيد الزلفي ${N.point(ptsAll(a))} مقابل ${ptsAll(b)} في الموسم الماضي${d ? `، ${d > 0 ? "بزيادة" : "بنقص"} ${N.point(Math.abs(d))}` : ""}`, [v("الانتصارات", "w"), v("الخسائر", "l"), v("الأهداف المسجلة", "gf"), v("الأهداف المستقبلة", "ga"), `الشباك النظيفة: ${sheets(cur)} مقابل ${sheets(prev)}`]);
    },
    band(f, title) { const F = Object.fromEntries(f().map(q => [q[0], q[1]])); if (!F.title || !F.list) return ""; const l = F.list.split("\n").slice(1).map(q => q.replace(/^\d+- /, "").replace(/ \((.*)\)$/, ": $1").replace("مباراتين", "مباراتان")); return brief(title, F.title, [...l.slice(0, 3), F.best && F.best.replace("الخط الأكثر استخدامًا ", "الأكثر استخدامًا: ")]); },
    mind() {
      const L = seasonOf_(SEASON).filter(x => goalsOf(x).length === x.gf + x.ga), up = L.filter(x => running(x).some(d => d > 0)), dn = L.filter(x => running(x).some(d => d < 0)), a = rec(up), b = rec(dn), one = rec(L.filter(x => Math.abs(x.gf - x.ga) === 1)), af = rec(chrono(L).filter((x, i, l) => i && l[i - 1].res === "l")); if (!a.n) return "";
      return brief("شخصية الزلفي حين يتقدم وحين يتأخر", `تقدم الزلفي في النتيجة في ${N.match(a.n)} هذا الموسم، و${a.w === a.n ? "فاز فيها كلها" : `فاز في ${a.w} منها`}`, [`نقاط فقدها بعد التقدم: ${a.d * 2 + a.l * 3}`, b.n && `نقاط كسبها بعد التأخر: ${ptsAll(b)} من ${nmM(b.n).replace("مباراتان", "مباراتين")}`, one.n && `مباريات حُسمت بفارق هدف: فاز في ${one.w} من ${one.n}`, af.n && `المباراة التالية بعد كل خسارة: فاز في ${af.w} من ${af.n}`]);
    },
    curve() {
      const F = Object.fromEntries(deepCurve().map(q => [q[0], q[1]])); if (!F.half) return "";
      return brief(F.title, F.half, [...F.parts.split("\n").slice(1).map(q => q.replace(/: (\d+) من (\d+) .*$/, (m, p, t) => `: ${p} من ${t} نقطة`)), F.best && F.best.replace("أفضل فتراته ", "أفضل فتراته: ")]);
    },
    late() {
      const L = seasonOf_(SEASON).filter(x => goalsOf(x).length === x.gf + x.ga), late = e => m1(e) >= 76, z = zGoals(L), o = oGoals(L), zl = z.filter(late).length, ol = o.filter(late).length; if (!L.length) return "";
      const ch = L.map(x => [x, ptsOf(x.gf - x.ga) - ptsOf(scoreAt(x, 75))]), won = ch.filter(q => q[1] > 0), lost = ch.filter(q => q[1] < 0), W = won.reduce((s, q) => s + q[1], 0), D = -lost.reduce((s, q) => s + q[1], 0), op = l => ` (أمام ${l.map(q => q[0].opp).join(" و")})`, lead = L.filter(x => scoreAt(x, 75) > 0);
      return brief(deepLate()[0][1], `بعد الدقيقة 75 سجل الزلفي ${zl ? N.goal(zl) : "صفر أهداف"} هذا الموسم، واستقبل ${ol ? N.goal(ol) : "صفر أهداف"}`, [`نقاط كسبها بأهداف متأخرة: ${W}${W ? op(won) : ""}`, `نقاط فقدها بأهداف متأخرة: ${D}${D ? op(lost) : ""}`, lead.length && `متقدم عند الدقيقة 75: فاز في ${lead.filter(x => x.res === "w").length} من ${lead.length}`, ol && `نسبة أهداف الخصوم في هذه الدقائق: ${pct(ol, o.length)}%`]);
    },
    trio() {
      const L = seasonOf_(SEASON).filter(x => !x.cup), g = zGoals(L), sc = tally(g.filter(e => e.note !== "own").map(e => e.name)).slice(0, 3); if (sc.length < 3) return "";
      const n = sc.reduce((s, q) => s + q[1], 0), nm = sc.map(q => q[0]), F = deepTrio().find(q => q[0] === "rank"), at = F && (/المركز (\S+(?: عشر)?) بين/.exec(F[1]) || [])[1], xi = rec(L.filter(x => nm.every(k => { const r = rowOf(x, k); return r && r.start; })));
      return brief(`${nm.map(lastName).join(" و")}.. ثلاثي الطواحين`, `سجل الثلاثي ${N.goal(n)} من أصل ${g.length} للزلفي في الدوري (${pct(n, g.length)}%)`, [...sc.map(q => `${q[0]}: ${nmG(q[1])}`), xi.n && `بدأوا معًا: ${nmM(xi.n)} (${wdlOf(xi)})`, F && `الترتيب بين ثلاثيات الدوري: ${at || "الأول"}`]);
    },
    duo() {
      const L = seasonOf_(SEASON), all = zGoals(L).filter(e => e.note !== "own"), g = all.filter(e => e.assist), p = tally(g.map(e => `${e.assist} إلى ${e.name}`)); if (!g.length) return "";
      return brief("من يفهم من في الزلفي؟", `${g.length} من أهداف الزلفي الـ${all.length} هذا الموسم جاءت بتمريرة حاسمة (${pct(g.length, all.length)}%)، وهذه أكثر الشراكات`, p.slice(0, 4).map(q => `${q[0]}: ${nmG(q[1])}`));
    },
    wall() {
      const L = seasonOf_(SEASON), o = chrono(L), cs = sheets(L), l10 = L.slice(0, 10), c10 = sheets(l10), run = streak(L, x => x.ga > 0), cr = streak(L, x => !x.ga), best = longestRun(o, x => !x.ga).length, worst = longestRun(o, x => x.ga > 0).length, ga = h => rec(L.filter(x => x.home === h)).ga; if (!cs) return "";
      const seq = n => n > 2 ? `${nmM(n)} متتالية` : n === 2 ? "مباراتان متتاليتان" : nmM(n);
      return brief(deepWall()[0][1], `حافظ الزلفي على نظافة شباكه في ${N.match(cs)} من أصل ${L.length} هذا الموسم، ${c10 ? `منها ${some(c10)} خلال آخر ${l10.length} مواجهات` : `ولا واحدة منها خلال آخر ${l10.length} مواجهات`}`, [cr > 1 && `السلسلة الحالية بشباك نظيفة: ${seq(cr)}`, `أطول سلسلة بشباك نظيفة: ${seq(best)}`, `أطول سلسلة استقبل خلالها في كل مباراة: ${worst > 2 ? seq(worst) : nmM(worst)}`, `الأهداف المستقبلة: ${ga(true)} على أرضه و${ga(false)} خارجها`]);
    },
    match(x) {
      const F = Object.fromEntries(artMatch(x).map(q => [q[0], q[1]])), c = n => cell(x, n), p = c("الاستحواذ"), s = c("إجمالي التسديدات"), ht = halfScore(x, FIRST);
      return brief(F.title, F.where.replace(/^على أرض الطواحين/, "أقيمت المباراة على أرض الطواحين").replace(/^خارج الأرض/, "أقيمت المباراة خارج الأرض"), [F.scorers && F.scorers.replace("سجل للزلفي", "أهداف الزلفي").replace(/الدقيقة /g, ""), F.assists, F.top && F.top.replace(/^(.*) الأعلى تقييمًا في الزلفي بـ([\d.]+).*$/, "الأعلى تقييمًا: $1 ($2)"), s && `التسديدات: ${s[0]} مقابل ${s[1]}`, p && `الاستحواذ: ${p[0]}%`, ht && `نتيجة الشوط الأول: ${ht[0]}-${ht[1]}`]);
    },
    preview() {
      const n = APP_DATA.nextMatch || {}, home = n.home === ZULFI, opp = home ? n.away : n.home, z = tableRow(ZULFI), o = tableRow(opp); if (!opp || !z || !o) return "";
      const rd = (/الجولة\s*(\d+)/.exec(n.stadium || "") || [])[1], h = rec(appearances().matches.filter(x => x.opp === opp)), f = rec(seasonOf_(SEASON).slice(0, 5)), q = rec(cres(opp).slice(0, 5)), pl = r => `${ord(r.pos)} (${N.point(Number(r.pts))})`;
      return brief(`${n.home} × ${n.away} قبل المواجهة`, `${home ? "يستضيف الزلفي" : "يحل الزلفي ضيفًا على"} ${opp}${rd ? ` في الجولة ${rd}` : ""}، ${String(n.dateText || "").split("|")[0].trim()}`, [`مركز الزلفي: ${pl(z)}`, `مركز ${opp}: ${pl(o)}`, `آخر 5 مباريات للزلفي: ${wdlOf(f)}`, q.n && `آخر 5 مباريات ${to(opp)}: ${wdlOf(q)}`, h.n && `المواجهات منذ موسم ${PREV2}: ${wdlOf(h)}`]);
    },
    scout() {
      const c = rival(), t = tableRow(c), R = cres(c), r = rec(R), v = rec(R.filter(x => x.home === ((APP_DATA.nextMatch || {}).home === c))), P = ((CLUBS[c] || { players: {} }).players.goals || [])[0], own = (APP_DATA.nextMatch || {}).home === c; if (!t || !r.n) return "";
      return brief(`${c} بالأرقام.. ماذا ينتظر الزلفي؟`, `يحتل ${c} المركز ${ord(t.pos)} برصيد ${N.point(Number(t.pts))} من ${N.match(r.n)}`, [`نتائجه: ${wdlOf(r)}`, `أهدافه: سجل ${r.gf} واستقبل ${r.ga}`, v.n && `${own ? "على أرضه" : "خارج أرضه"}: ${wdlOf(v)}`, P && `هدافه: ${P[0]} (${P[1]})`, `شباكه النظيفة: ${sheets(R)}`]);
    },
    player(p, period) {
      const rows = rowsFor(p, period), a = sum(rows), g = a.get("goals"), s = a.get("assists"), ro = role(p), sv = a.get("saves"), c = a.get("goals_conceded"), w = a.get("duel_won"), d = w + a.get("duel_lost"), pc = a.t.accurate_passes, L5 = period === "last5"; if (!a.n) return "";
      const st = a.starts === a.n ? "كلها أساسيًا" : a.starts ? `منها ${some(a.starts)} أساسيًا` : "كلها بديلًا", Z = k => a.get(k), li_ = (n, v) => v && `${n}: ${v}`, rate = a.rating && `متوسط التقييم: ${a.rating.toFixed(2)}`, duel = d > 4 && `الالتحامات الناجحة: ${w} من ${d} (${pct(w, d)}%)`, pass = pc && `دقة التمرير: ${pct(a.v.accurate_passes, pc)}%`, shots = Z("total_shots") && `التسديدات: ${Z("total_shots")}${Z("ShotsOnTarget") ? `، منها ${some(Z("ShotsOnTarget"))} على المرمى` : ""}`;
      const by_ = ro === "gk" ? [`الشباك النظيفة: ${a.clean || 0}`, `الأهداف المستقبلة: ${c}`, sv && `التصديات: ${sv} (${pct(sv, sv + c)}%)`, rate] : ro === "def" ? [li_("الأهداف", g), li_("التمريرات الحاسمة", s), li_("التشتيتات", Z("clearances")), li_("استعادة الكرة", Z("recoveries")), duel, rate, pass] : ro === "mid" ? [li_("الأهداف", g), li_("التمريرات الحاسمة", s), li_("صناعة الفرص", Z("chances_created")), li_("استعادة الكرة", Z("recoveries")), pass, rate, duel] : [li_("الأهداف", g), li_("التمريرات الحاسمة", s), shots, li_("صناعة الفرص", Z("chances_created")), rate, duel];
      return brief(`${nameOf(p)} بالأرقام`, `${L5 ? `لعب ${nameOf(p)} آخر ${N.match(a.n)} له` : `شارك ${nameOf(p)} في ${N.match(a.n)} هذا الموسم`}، ${st}، بمجموع ${minsOf(Z("minutes_played"))}`, by_);
    }
  };
  BRIEF.lines = () => BRIEF.band(artLines, "الخطوط الدفاعية في الزلفي"); BRIEF.midlines = () => BRIEF.band(artMidLines, "خطوط الوسط في الزلفي"); BRIEF.attlines = () => BRIEF.band(artAttLines, "الخطوط الهجومية في الزلفي");
  // تغريدات إضافية عن الوضع الحالي
  const NOWX = {
    race: ["سباق المراكز", () => { const S0 = APP_DATA.standings || [], z = tableRow(ZULFI), i = S0.indexOf(z), from = Math.max(0, Math.min(i - 2, S0.length - 5)), l = S0.slice(from, from + 5); if (i < 0 || l.length < 5) return ""; const near = S0.filter(r => r !== z && Math.abs(Number(r.pts) - Number(z.pts)) <= 3).length;
      return brief(`سباق المراكز حول الزلفي`, `الزلفي في المركز ${ord(z.pos)} بعد ${N.match(Number(z.p))}، ${near ? `و${count(near, "فريق واحد يبعد", "فريقان يبعدان", "فرق تبعد", "فريقًا يبعد")} عنه 3 نقاط أو أقل` : "وأقرب فريق يبعد عنه أكثر من 3 نقاط"}`, l.map(r => `${r.club} (${ord(r.pos)}): ${nmP(Number(r.pts))}`)); }],
    shift: ["آخر 5 مباريات مقابل ما قبلها", () => { const L = seasonOf_(SEASON), a = L.slice(0, 5), b = L.slice(5); if (b.length < 5) return ""; const A = rec(a), B = rec(b), two = n => [tot(a, n), tot(b, n)], s = two("إجمالي التسديدات"), p = two("الاستحواذ");
      return brief("ماذا تغيّر في الزلفي؟", `في آخر 5 مباريات جمع الزلفي ${ppg(a)} نقطة في المباراة، مقابل ${ppg(b)} في ${N.match(B.n)} قبلها`, [`الأهداف في المباراة: ${oneDp(A.gf / A.n)} مقابل ${oneDp(B.gf / B.n)}`, `الاستقبال في المباراة: ${oneDp(A.ga / A.n)} مقابل ${oneDp(B.ga / B.n)}`, s[0] && s[1] && `التسديدات في المباراة: ${per(s[0])} مقابل ${per(s[1])}`, p[0] && p[1] && `الاستحواذ: ${per(p[0])}% مقابل ${per(p[1])}%`]); }],
    road: ["المباريات القادمة", () => { const d0 = dayNo(0), f = (APP_DATA.fixtures || []).filter(q => [q.home, q.away].includes(ZULFI) && dayOf(parseArDateMs(q.date)) >= d0).slice(0, 4); if (f.length < 3) return ""; const h = f.filter(q => q.home === ZULFI).length;
      return brief("طريق الزلفي القادم", `أمام الزلفي ${N.match(f.length)} قادمة، ${h ? `منها ${nmM(h)} على أرضه` : "كلها خارج أرضه"}`, f.map(q => { const o = q.home === ZULFI ? q.away : q.home, t = tableRow(o); return `${o} ${q.home === ZULFI ? "(أرضه)" : "(خارج)"}، ${String(q.date).replace(/ \d{4}$/, "")}${t ? `، المركز ${t.pos}` : ""}`; })); }],
    level: ["أمام فرق المقدمة والمؤخرة", () => { const L = seasonOf_(SEASON).filter(x => !x.cup), g = (a, b) => L.filter(x => { const t = tableRow(x.opp); return t && Number(t.pos) >= a && Number(t.pos) <= b; }), K = [["المراكز 1-6", g(1, 6)], ["المراكز 7-12", g(7, 12)], ["المراكز 13-18", g(13, 18)]].filter(q => q[1].length); if (K.length < 3) return "";
      const best = K.slice().sort((a, b) => ppg(b[1]) - ppg(a[1]))[0]; return brief("الزلفي حسب قوة الخصم", `أفضل معدل نقاط للزلفي هذا الموسم أمام أصحاب ${best[0]}`, K.map(q => `${q[0]}: ${wdlOf(rec(q[1]))} (${ppg(q[1])} نقطة)`)); }],
    left: ["ماذا بقي من الموسم", () => { const d0 = dayNo(0), z = tableRow(ZULFI), f = (APP_DATA.fixtures || []).filter(q => [q.home, q.away].includes(ZULFI) && dayOf(parseArDateMs(q.date)) >= d0), h = f.filter(q => q.home === ZULFI).length, p = Number(z.pts), n = Number(z.p); if (f.length < 4) return "";
      return brief("ماذا بقي للزلفي في الدوري؟", `بقيت للزلفي ${nmM(f.length)} في الدوري، و${N.point(f.length * 3)} ممكنة`, [`على أرضه: ${nmM(h)}`, `خارج أرضه: ${nmM(f.length - h)}`, `رصيده الحالي: ${nmP(p)}، بمعدل ${(p / n).toFixed(2)} في المباراة`, `لو استمر على نفس المعدل ينهي الموسم بنحو ${N.point(Math.round(p + p / n * f.length))}`]); }],
    busy: ["الأكثر لعبًا", () => { const L = seasonOf_(SEASON), t = squadTop(L, a => a.get("minutes_played")).slice(0, 4), all = byName(L).filter(q => q[1].n === L.length).length; if (t.length < 4) return "";
      return brief("الأكثر حضورًا مع الزلفي", `${t[0][0]} الأكثر لعبًا مع الزلفي هذا الموسم بـ${minsOf(t[0][1])}${all ? `، و${count(all, "لاعب واحد شارك", "لاعبان شاركا", "لاعبين شاركوا", "لاعبًا شاركوا")} في كل المباريات` : ""}`, t.slice(1).map(q => `${q[0]}: ${minsOf(q[1])}`)); }],
    share: ["توزيع الأهداف", () => { const L = seasonOf_(SEASON), g = zGoals(L).filter(e => e.note !== "own"), t = tally(g.map(e => e.name)), pos = { att: 0, mid: 0, def: 0 }; g.forEach(e => { const p = squad().find(q => nameOf(q) === e.name), r = p && role(p); if (r in pos) pos[r]++; }); const known = pos.att + pos.mid + pos.def; if (t.length < 3) return "";
      return brief("من أين تأتي أهداف الزلفي؟", `${count(t.length, "لاعب واحد سجل", "لاعبان سجلا", "لاعبين سجلوا", "لاعبًا سجلوا")} للزلفي هذا الموسم`, [...(known === g.length ? [["المهاجمون", "att"], ["لاعبو الوسط", "mid"], ["المدافعون", "def"]].map(([n, k]) => pos[k] && `${n}: ${nmG(pos[k])}`) : []), `الأكثر تسجيلًا: ${leaders(t)}`]); }]
  };
  function dayPool() {
    const st = S(), A = appearances(), next = (APP_DATA.nextMatch || {}), nx = next.home === ZULFI ? next.away : next.home, club = rivals().includes(nx) ? nx : st.club, out = { stat: [], art: [], past: [], man: [] };
    const add = (g, key, label, f) => { let x = ""; try { x = PLAIN_HEAD.includes(key) ? f() : headed(f()); } catch (e) { x = ""; } if (x && tweetLen(x) <= 280) out[g].push({ key, label, text: x, kind: g }); };
    borrow({ club, twText: null }, () => {
      const T = Object.fromEntries(TW.flatMap(g => g[1]).map(q => [q[0], q])), L = A.matches, men = squad().filter(p => (A.byId[p.id] || []).some(r => r.played && r.x.season === SEASON) && minutesOf(sum(A.byId[p.id].filter(r => r.played && r.x.season === SEASON))) >= 200);
      ["last5", "danger", "runs", "h2h", "scorers", "weak", "assists", "coaches", "rated", "face", "keeper", "zhome", "compare3", "ovenue", "months", "zcoach", "ocoach"].forEach(k => add("stat", k, T[k][1], T[k][2])); add("stat", "season", T.season[1], () => roundText(1));
      spans().forEach(s => RARE.forEach(q => add("stat", `${q[0]}-${s[0]}`, `${q[1]}، ${s[1]}`, () => borrow({ span: s[0] }, q[2]))));
      [["team", artTeam], ["evo", null, deepEvo], ["preview", artPreview], ["mind", deepMind], ["timing", artTiming], ["curve", deepCurve], ["attack", artAttack], ["trio", deepTrio], ["defence", artDefence], ["late", deepLate], ["passing", artPassing], ["wall", deepWall], ["halves", artHalves], ["duo", deepDuo], ["subs", artSubs], ["venue", artVenue], ["years", artYears], ["lines", artLines], ["midlines", artMidLines], ["attlines", artAttLines], ["cards", artCards], ["stars", artStars], ["scout", deepScout], ["match", () => artMatch(L[0])]]
        .forEach(([k, f]) => f && add("art", k, ((ARTS.concat(DEEP)).find(q => q[0] === k) || ["", "مقال"])[1], () => borrow({ scope: "season" }, () => k === "match" ? BRIEF.match(L[0]) : BRIEF[k] ? BRIEF[k]() : briefOf(f()))));
      men.forEach(p => { add("art", `evo-${p.id}`, `تطور ${nameOf(p)}`, () => briefOf(deepEvo(p))); add("art", `pl-${p.id}`, `مقال عن ${nameOf(p)}`, () => BRIEF.player(p, "season")); });
      // التاريخ: من نص صفحة النادي، ومن نتائج المواسم الماضية ومسيرة اللاعبين
      const cfg = APP_DATA.siteConfig || {}, clean = x => String(x || "").replace(/\s*🧡\s*/g, " ").trim().replace(/\.$/, ""), HEAD = "📜 من تاريخ النادي\n\n";
      [clean(cfg.clubFounding1).replace(/^(.*?نادي مرخ.*?)، قبل أن يتم/, "$1|تأسس النادي باسم نادي مرخ، قبل أن يتم"), clean(cfg.clubFounding2).replace(/، وتضم /, "|تضم منشأة نادي الزلفي ")].join("|").split("|").forEach((s, i) => add("past", `club${i}`, "النادي", () => {
        let out = ""; for (const part of s.split("، ")) { const n = out ? `${out}، ${part}` : part; if (tweetLen(HEAD + n + " 🧡" + END) > 280) break; out = n; } return out.length > 30 ? `${HEAD}${out} 🧡${END}` : ""; }));
      [PREV, PREV2].forEach(s => {
        const l = seasonOf_(s).filter(x => !x.cup), r = rec(l), z = ((APP_DATA.standingsBySeason || {})[s] || []).find(q => q.club === ZULFI), res = x => `${x.home ? `الزلفي ${x.gf} - ${x.ga} ${x.opp}` : `${x.opp} ${x.ga} - ${x.gf} الزلفي`}، ${x.m.date}`; if (!l.length) return;
        add("past", `sum-${s}`, `موسم ${s}`, () => `📜 #الزلفي في موسم ${s} من #دوري_الأولى\n\n${li([z && `المركز ${ord(z.pos)} برصيد ${z.pts} نقطة`, nM(r.n), `${nW(r.w)}، ${nD(r.d)}، ${nL(r.l)}`, `سجل ${nG(r.gf)} واستقبل ${nG(r.ga)}`, `${nM(sheets(l))} بشباك نظيفة`].filter(Boolean))}${END}`);
        add("past", `wins-${s}`, `أكبر انتصارات ${s}`, () => `📜 أكبر انتصارات #الزلفي في دوري موسم ${s}\n\n${li(l.filter(x => x.res === "w").sort((a, b) => b.gf - b.ga - a.gf + a.ga || b.gf - a.gf).slice(0, 3).map(res))}${END}`);
        add("past", `goals-${s}`, `أغزر مباريات ${s}`, () => `📜 أكثر مباريات #الزلفي أهدافًا في دوري موسم ${s}\n\n${li(l.slice().sort((a, b) => b.gf + b.ga - a.gf - a.ga).slice(0, 3).map(res))}${END}`);
        add("past", `home-${s}`, `أرض الطواحين ${s}`, () => { const h = rec(l.filter(x => x.home)), a = rec(l.filter(x => !x.home)); return `📜 #الزلفي في دوري موسم ${s}\n\n🏟️ على أرضه: ${recWords(h, "")}\n🚌 خارجها: ${recWords(a, "")}${END}`; });
      });
      add("past", "sc-prev", "هدافو الموسم الماضي", () => { const l = scorersOf(seasonOf_(PREV)).slice(0, 5); return l.length ? `📜 هدافو #الزلفي في موسم ${PREV}\n\n${li(l.map(q => `${q[0]}: ${q[1]}`))}${END}` : ""; });
      const ex = exZulfi(); for (let i = 0; i < ex.length; i += 4) add("past", `ex${i}`, "مثلوا الزلفي", () => `📜 لاعبون في #دوري_الأولى سبق لهم تمثيل #الزلفي\n\n${li(ex.slice(i, i + 4).map(p => `${p.n} (${p.c} حاليًا): ${spell(past_(p))}`))}${END}`);
      rivals().forEach(c => add("past", `h-${c}`, `المواجهات مع ${c}`, () => { const l = leagueH2h(c), r = rec(l); return l.length > 1 ? `📜 #الزلفي × ${tag(c)} في الدوري منذ موسم ${PREV2}\n\n${li([nM(r.n), `فوز: ${r.w} | تعادل: ${r.d} | خسارة: ${r.l}`, `الأهداف: ${r.gf} للزلفي و${r.ga} عليه`, `آخرها: ${res0(l[0])}`])}${END}` : ""; }));
      squad().filter(p => p.group !== "الجهاز الفني").forEach(p => {
        add("man", `card-${p.id}`, `بطاقة ${nameOf(p)}`, () => men.includes(p) ? twCard(p) : "");
        add("man", `road-${p.id}`, `مسيرة ${nameOf(p)}`, () => { const c = (p.career || []).slice(0, 6); return c.length > 1 ? `🛤️ مسيرة ${nameOf(p)} قبل #الزلفي\n\n${li(c.filter((q, i) => i || q.club !== ZULFI).map(q => `${q.club} (${q.period})`))}${END}` : ""; });
        add("man", `cups-${p.id}`, `ألقاب ${nameOf(p)}`, () => { const c = (p.trophies || []).slice(0, 5); return c.length ? `🏆 من ألقاب ${nameOf(p)} لاعب #الزلفي\n\n${li(c.map(q => `${q.title}، ${q.season}`))}${END}` : ""; });
      });
    });
    return out;
  }
  const res0 = x => `${x.home ? `الزلفي ${x.gf} - ${x.ga} ${x.opp}` : `${x.opp} ${x.ga} - ${x.gf} الزلفي`}`;
  // نوزع الأنواع بالتناوب، حتى لا يجي اليوم كله من نفس النوع
  const scatter = l => { const by = {}, out = []; l.forEach(q => { const k = q.key.split("-")[0]; (by[k] = by[k] || []).push(q); }); const b = Object.values(by); while (b.some(x => x.length)) b.forEach(x => x.length && out.push(x.shift())); return out; };
  function onThisDay(plus) {
    const d = new Date((dayNo(plus)) * DAY), x = appearances().matches.find(q => { const t = new Date(q.t + 3 * 36e5); return t.getUTCDate() === d.getUTCDate() && t.getUTCMonth() === d.getUTCMonth() && t.getUTCFullYear() < d.getUTCFullYear(); });
    return x && { key: "same", kind: "past", label: "في مثل هذا اليوم", text: `📜 في مثل هذا اليوم، ${x.m.date}\n\n${res0(x)}\n${x.cup ? "كأس الملك" : `دوري الأولى، موسم ${x.season}`}${END}` };
  }
  // الوضع الحالي: آخر مباراة ووضعنا بالجدول، والمباراة القادمة، ومقالات الموسم، ولاعبو آخر 5 مباريات
  const NOW_MIX = [["now", 6, "وضع الفريق"], ["next", 4, "المباراة القادمة"], ["art", 5, "مقال"], ["man", 3, "لاعب"]];
  const dayOf = t => Math.floor((t + 3 * 36e5) / DAY);
  function around(plus) { // كم يوم من آخر مباراة وكم باقي على اللي بعدها
    const d = dayNo(plus), past = appearances().matches.map(x => dayOf(x.t)), next = (APP_DATA.fixtures || []).filter(f => [f.home, f.away].includes(ZULFI)).map(f => dayOf(parseArDateMs(f.date))).filter(x => x > 0);
    const all = [...past, ...next], before = Math.max(...all.filter(x => x < d)), after = Math.min(...all.filter(x => x >= d)); return { d, since: d - before, to: after - d, next: Math.min(...next.filter(x => x >= dayNo(0))) };
  }
  // فترة التوقف في يناير: 12 يوم أو أكثر بين مباراتين، ما عدا أول 3 أيام بعد المباراة وآخر 3 قبل اللي بعدها
  function isBreak(plus) { const a = around(plus); return new Date(a.d * DAY).getUTCMonth() === 0 && a.since + a.to >= 12 && a.since > 3 && a.to > 3; }
  const dayMode = plus => S().dayMode || (isBreak(plus) ? "mix" : "now");
  function nowPool() {
    const st = S(), A = appearances(), L = A.matches, cur = seasonOf_(SEASON), lg = cur.filter(x => !x.cup), L5 = cur.slice(0, 5), x = L[0], n0 = APP_DATA.nextMatch || {}, nx = n0.home === ZULFI ? n0.away : n0.home, club = rivals().includes(nx) ? nx : st.club, out = { now: [], next: [], art: [], man: [] };
    const add = (g, key, label, f) => { let s = ""; try { s = PLAIN_HEAD.includes(key) ? f() : headed(f()); } catch (e) { s = ""; } if (s && tweetLen(s) <= 280) out[g].push({ key, label, text: s, kind: g }); };
    borrow({ club, twText: null, span: "season" }, () => {
      const T = Object.fromEntries(TW.flatMap(g => g[1]).map(q => [q[0], q])), t = (g, k) => add(g, k, T[k][1], k === "h2h" ? h2hShort : TRIM.includes(k) ? () => short(T[k][2]()) : T[k][2]), vs = x && (x.home ? `الزلفي ${x.gf} - ${x.ga} ${x.opp}` : `${x.opp} ${x.ga} - ${x.gf} الزلفي`), num = l => l.map((q, i) => `${i + 1}. ${q[0]}: ${q[1]}`).join("\n");
      // أهم ما في الوضع الحالي أول
      // بعد المباراة: النتيجة والإحصائيات والتقييم، ثم ملخص الجولة، وبعدها السلاسل والأرقام
      t("now", "result"); t("now", "mstats");
      add("now", "best1", "الأفضل في آخر مباراة", () => { const l = x.team.filter(r => r.played && r.s.rating_title).sort((a, b) => b.s.rating_title - a.s.rating_title).slice(0, 3); return l.length ? `⭐️ أعلى تقييم في #الزلفي بآخر مباراة\n${vs}\n\n${num(l.map(r => [r.name, Number(r.s.rating_title).toFixed(1)]))}${END}` : ""; });
      add("now", "match", "ملخص آخر مباراة", () => BRIEF.match(x)); t("now", "mhalf");
      add("now", "season", T.season[1], () => roundText(1)); t("now", "form5"); t("now", "runs");
      add("now", "place", "وضعنا في الجدول", () => { const S0 = APP_DATA.standings || [], z = tableRow(ZULFI), i = S0.indexOf(z), up = S0[i - 1], dn = S0[i + 1], a = S0[0], p = r => Number(r.pts), gap = (r, k) => p(r) === k ? "نفس النقاط" : N.point(Math.abs(p(r) - k)); return `📊 وضع #الزلفي في #دوري_الأولى\n\n${li([`المركز ${ord(z.pos)} برصيد ${N.point(p(z))} من ${N.match(Number(z.p))}`, i > 0 && a !== up && `الفارق عن المتصدر ${a.club}: ${gap(a, p(z))}`, up && `الفارق عن ${up.club} قبله: ${gap(up, p(z))}`, dn && `الفارق عن ${dn.club} بعده: ${gap(dn, p(z))}`].filter(Boolean))}${END}`; });
      t("now", "ranks"); t("now", "yking"); t("now", "ybench"); t("now", "compare3"); t("now", "months");
      add("now", "race", NOWX.race[0], NOWX.race[1]); add("now", "shift", NOWX.shift[0], NOWX.shift[1]); add("now", "road", NOWX.road[0], NOWX.road[1]);
      add("now", "rate5", "الأعلى تقييمًا آخر 5 مباريات", () => { const l = squadTop(L5, a => a.rating, 3).slice(0, 5); return l.length ? `⭐️ الأعلى تقييمًا في #الزلفي بآخر 5 مباريات (3 مشاركات فأكثر)\n\n${num(l.map(q => [q[0], q[1].toFixed(2)]))}${END}` : ""; });
      add("now", "level", NOWX.level[0], NOWX.level[1]); add("now", "left", NOWX.left[0], NOWX.left[1]); t("now", "scorers");
      add("now", "goal5", "المساهمات آخر 5 مباريات", () => { const l = byName(L5).map(([n, a]) => [n, a.get("goals"), a.get("assists")]).filter(q => q[1] + q[2]).sort((a, b) => b[1] + b[2] - a[1] - a[2] || b[1] - a[1]).slice(0, 5); return l.length ? `🔥 الأكثر مساهمة بأهداف #الزلفي في آخر 5 مباريات\n\n${li(l.map(q => `${q[0]}: ${[q[1] && N.goalG(q[1]), q[2] && N.assist(q[2])].filter(Boolean).join(" و")}`))}${END}` : ""; });
      add("now", "busy", NOWX.busy[0], NOWX.busy[1]); add("now", "share", NOWX.share[0], NOWX.share[1]);
      ["assists", "rated", "keeper"].forEach(k => t("now", k));
      RARE.forEach(q => !["harvest", "yking", "ybench"].includes(q[0]) && add("now", q[0], `${q[1]}، الموسم الحالي`, () => short(q[2]())));
      if (nx === club) { // كل أربعة ليوم: يوم المباراة أول، ثم اليوم اللي قبله، وهكذا
        ["when", "table", "gains", "h2h", "scorers2", "danger", "sheets2", "zhome", "ovenue", "zcoach", "ocoach", "coaches", "face", "last5", "weak"].forEach(k => t("next", k)); add("next", "preview", "قبل المباراة", () => BRIEF.preview()); ["exclub", "former", "zex"].forEach(k => t("next", k)); add("next", "scout", "تحليل الخصم القادم", () => BRIEF.scout());
      }
      const name = k => (ARTS.concat(DEEP).find(q => q[0] === k) || ["", "مقال"])[1], whole = [["team", artTeam], ["attack", artAttack], ["mind", deepMind], ["attlines", artAttLines], ["defence", artDefence], ["curve", deepCurve], ["timing", artTiming], ["midlines", artMidLines], ["trio", deepTrio], ["passing", artPassing], ["lines", artLines], ["wall", deepWall], ["halves", artHalves], ["years", artYears], ["late", deepLate], ["venue", artVenue], ["subs", artSubs], ["stars", artStars], ["duo", deepDuo], ["cards", artCards]];
      whole.forEach(([k, f]) => add("art", k, name(k), () => borrow({ scope: "season" }, () => BRIEF[k]())));
      whole.filter(q => !NO_SCOPE.includes(q[0]) && ARTS.some(a => a[0] === q[0])).forEach(([k, f]) => add("art", k + "-5", `${name(k)}، آخر 5 مباريات`, () => borrow({ scope: "last5" }, () => BRIEF[k]())));
      const men = squad().map(p => [p, sum((A.byId[p.id] || []).filter(r => r.played && L5.includes(r.x)))]).filter(q => q[1].n >= 2 && minutesOf(q[1]) >= 90).sort((a, b) => (b[1].rating || 0) - (a[1].rating || 0)).map(q => q[0]);
      men.forEach(p => add("man", `now-${p.id}`, `${nameOf(p)} في آخر 5 مباريات`, () => BRIEF.player(p, "last5"))); men.forEach(p => add("man", `card-${p.id}`, `بطاقة ${nameOf(p)}`, () => twCard(p)));
    });
    return out;
  }
  // ---------- أرقام قياسية وتاريخ: كل مباريات الزلفي في دوري الأولى محفوظة عندنا من أول موسم له (2024/25)، فالأرقام القياسية فيه كاملة.
  // أسماء المسجلين ودقائق الأهداف متوفرة من موسم 2025/26 فقط، ونذكر ذلك في النص نفسه
  const seasonAge = 23, u23From = () => `${2000 + Number(SEASON.slice(5)) - seasonAge}-01-01`; // تحت 23 في موسم 2026/27: مواليد 2004 وبعد
  const bornOf = p => { const b = (PEOPLE[p.i] || {}).b || "", y = Number(SEASON.slice(0, 4)) - Number(b.slice(0, 4)); return y >= 14 && y <= 46 ? b : ""; }, // تاريخ ميلاد غير منطقي في المصدر نتجاهله
     isKsa = p => (PEOPLE[p.i] || {}).n === "KSA";
  const ageAt = (b, t) => { const d = new Date(t), q = new Date(b); let y = d.getUTCFullYear() - q.getUTCFullYear(); if (d.getUTCMonth() < q.getUTCMonth() || (d.getUTCMonth() === q.getUTCMonth() && d.getUTCDate() < q.getUTCDate())) y--; return y; };
  const minNo = e => Number((/^\d+/.exec(String(e.min)) || [0])[0]), minTx = e => `الدقيقة ${String(e.min).replace("’", "")}`;
  function longest(list, ok) { // أطول سلسلة متتالية، من الأقدم للأحدث، والسلسلة الحالية
    let cur = [], best = []; list.forEach(x => { if (ok(x)) { cur = cur.concat(x); if (cur.length > best.length) best = cur; } else cur = []; }); return { best, cur };
  }
  function recPool() {
    const out = [], A = appearances(), LG = A.matches.filter(x => !x.cup).slice().sort((a, b) => a.t - b.t), lg = LG.filter(x => x.season === SEASON), D1 = "#دوري_الأولى", since = `منذ موسم ${PREV}`, S0 = APP_DATA.standings || [], z = tableRow(ZULFI), seasons = [PREV2, PREV, SEASON];
    const add = (key, label, f, chart) => { let s = "", g = null; try { s = f(); g = s && chart ? chart() : null; } catch (e) { s = ""; } if (s && tweetLen(s) <= 280) out.push({ key, label, text: s, kind: "rec", chart: g }); };
    const say = (head, ...rest) => `📊 | ${dot(head)}${rest.filter(Boolean).map(q => `\n\n${q}`).join("")}${END}`, line = x => `${res0(x)}، ${x.m.date}`, span = l => `من ${l[0].m.date} إلى ${l[l.length - 1].m.date}`;
    const run = (key, label, list, ok, words) => add(key, label, () => { const { best, cur } = longest(list, ok); if (best.length < 3) return ""; return say(`${words} في تاريخ #الزلفي بدوري الأولى: ${nmM(best.length)}`, span(best), cur.length === best.length ? "والسلسلة مستمرة حتى الآن 🔥" : cur.length > 1 ? `السلسلة الحالية: ${nmM(cur.length)}` : ""); });
    // تحت 23 والأعمار: من أعمار كل لاعبي الدوري ودقائقهم
    const clubs = leagueClubs(), known = LEAGUE.players.filter(p => bornOf(p)).reduce((a, p) => a + p.min, 0), all = LEAGUE.players.reduce((a, p) => a + p.min, 0), full = all && known / all > .95, rounds = z ? Number(z.p) : 0;
    const table = f => clubs.map(c => [c, f(LEAGUE.players.filter(p => p.c === c))]).sort((a, b) => b[1] - a[1]), rankOf = l => l.findIndex(q => q[0] === ZULFI) + 1, young = p => isKsa(p) && bornOf(p) >= u23From();
    if (full && clubs.length > 9) {
      const u = table(l => l.filter(young).reduce((a, p) => a + p.min, 0)), sumU = u.reduce((a, q) => a + q[1], 0), mine = u.find(q => q[0] === ZULFI), r = rankOf(u), pc = Math.round(sumU / all * 100), T1 = "دقائق السعوديين تحت 23 في دوري الأولى", foot1 = `الإجمالي ${big(sumU)} دقيقة، أي ${pc}% من دقائق الدوري`;
      const bars = (title, sub, l, note, fmt) => () => ({ title, sub, rows: l.map(q => [q[0], q[1], fmt ? fmt(q[1]) : big(q[1])]), note });
      add("u23", "تحت 23 في الدوري", () => say(`دقائق السعوديين تحت 23 في ${D1} حتى الآن: ${big(sumU)} دقيقة، أي ${pc}% من دقائق الدوري`, r === 1 ? `#الزلفي الأعلى بـ${big(mine[1])} دقيقة، و${u[u.length - 1][0]} الأقل بـ${big(u[u.length - 1][1])}` : `${u[0][0]} الأعلى بـ${big(u[0][1])} دقيقة، والزلفي في المركز ${ord(r)} بـ${big(mine[1])}`, "ومن موسم 2027/28 يشترط وجود لاعبين اثنين تحت 23 داخل الملعب طوال المباراة"), bars(T1, `مواليد ${u23From().slice(0, 4)} وما بعد، الموسم الحالي`, u, foot1));
      const boys = LEAGUE.players.filter(p => p.c === ZULFI && young(p) && p.min).sort((a, b) => b.min - a.min);
      add("u23z", "شباب الزلفي تحت 23", () => boys.length < 3 ? "" : brief("جيل الزلفي تحت 23 عامًا", `${count(boys.length, "لاعب سعودي واحد", "لاعبان سعوديان", "لاعبين سعوديين", "لاعبًا سعوديًا")} تحت 23 شاركوا مع الزلفي في الدوري هذا الموسم`, boys.map(p => `${p.n}: ${minsOf(p.min)}`)), bars("شباب الزلفي تحت 23 عامًا", "دقائق اللعب في دوري الأولى، الموسم الحالي", boys.map(p => [p.n, p.min]), `المجموع ${big(boys.reduce((a, p) => a + p.min, 0))} دقيقة`));
      const now = Date.now(), age = clubs.map(c => { const l = LEAGUE.players.filter(p => p.c === c && bornOf(p)), m = l.reduce((a, p) => a + p.min, 0); return [c, l.reduce((a, p) => a + (now - Date.parse(bornOf(p))) / 31557600000 * p.min, 0) / m]; }).sort((a, b) => a[1] - b[1]), ar = rankOf(age), av = age.find(q => q[0] === ZULFI);
      add("age", "معدل أعمار الفرق", () => say(`معدل أعمار #الزلفي هذا الموسم ${av[1].toFixed(1)} سنة، ${ar === 1 ? "الأصغر" : `في المركز ${ord(ar)} من الأصغر إلى الأكبر`} في ${D1}`, `الأصغر: ${age[0][0]} (${age[0][1].toFixed(1)})\nالأكبر: ${age[age.length - 1][0]} (${age[age.length - 1][1].toFixed(1)})`, "المعدل محسوب حسب دقائق اللعب"), bars("معدل أعمار فرق دوري الأولى", "حسب دقائق اللعب، من الأصغر إلى الأكبر", age, "", v => v.toFixed(1)));
      const loc = clubs.map(c => { const l = LEAGUE.players.filter(p => p.c === c), m = l.reduce((a, p) => a + p.min, 0); return [c, l.filter(isKsa).reduce((a, p) => a + p.min, 0) / m * 100]; }).sort((a, b) => b[1] - a[1]), lr = rankOf(loc), lv = loc.find(q => q[0] === ZULFI);
      add("local", "حصة اللاعب السعودي", () => say(`${Math.round(lv[1])}% من دقائق #الزلفي في ${D1} هذا الموسم لعبها لاعبون سعوديون`, `المركز ${ord(lr)} بين ${clubs.length} فريقًا`, `الأعلى: ${loc[0][0]} (${Math.round(loc[0][1])}%)\nالأقل: ${loc[loc.length - 1][0]} (${Math.round(loc[loc.length - 1][1])}%)`), bars("حصة اللاعب السعودي من الدقائق", "دوري الأولى، الموسم الحالي", loc, "", v => `${Math.round(v)}%`));
    }
    // الموسم الحالي مقابل المواسم السابقة بعد نفس العدد من المباريات
    const same = s => LG.filter(x => x.season === s).slice(0, lg.length), pts = l => { const r = rec(l); return r.w * 3 + r.d; }, three = (key, label, f, head, title, low) => add(key, label, () => {
      const v = seasons.map(s => f(same(s))), top = low ? Math.min(...v) : Math.max(...v); if (lg.length < 5 || v[2] !== top || v[0] === top || v[1] === top) return ""; return say(`${head} بعد ${N.match(lg.length)}: ${v[2]}`, li([`موسم ${PREV}: ${v[1]}`, `موسم ${PREV2}: ${v[0]}`]));
    }, () => ({ title, sub: `بعد ${N.match(lg.length)} في الدوري`, rows: seasons.map(s => [s, f(same(s)), String(f(same(s)))]).reverse(), hot: SEASON }));
    three("start", "أفضل رصيد نقاط", pts, `#الزلفي يحقق أعلى رصيد نقاط له في ${D1}`, "نقاط الزلفي في كل موسم");
    three("fewest", "أقل أهداف عليه", l => rec(l).ga, `أقل عدد أهداف استقبله #الزلفي في ${D1}`, "الأهداف التي استقبلها الزلفي", 1);
    three("most", "أكثر أهداف له", l => rec(l).gf, `أكثر عدد أهداف سجله #الزلفي في ${D1}`, "أهداف الزلفي في كل موسم");
    three("wins", "أكثر انتصارات", l => rec(l).w, `أكثر عدد انتصارات للزلفي في ${D1}`, "انتصارات الزلفي في كل موسم");
    add("sheets", "رقم الشباك النظيفة", () => { const v = seasons.map(s => sheets(LG.filter(x => x.season === s))); return v[2] < Math.max(v[0], v[1]) ? "" : say(`${nmM(v[2])} بشباك نظيفة للزلفي هذا الموسم، ${v[2] > Math.max(v[0], v[1]) ? "أكثر من أي موسم كامل سابق" : "وهو أعلى رقم له في موسم كامل"} في ${D1}`, li([`${SEASON}: ${v[2]} في ${N.match(lg.length)}`, `${PREV}: ${v[1]} في الموسم كامل`, `${PREV2}: ${v[0]} في الموسم كامل`])); });
    // السلاسل
    run("unb", "أطول سلسلة بلا خسارة", LG, x => x.res !== "l", "أطول سلسلة بلا خسارة"); run("winrun", "أطول سلسلة انتصارات", LG, x => x.res === "w", "أطول سلسلة انتصارات متتالية");
    run("csrun", "أطول سلسلة شباك نظيفة", LG, x => !x.ga, "أطول سلسلة بشباك نظيفة"); run("gfrun", "أطول سلسلة تسجيل", LG, x => x.gf > 0, "أطول سلسلة تسجيل متتالية");
    run("homerun", "أطول سلسلة على أرضه", LG.filter(x => x.home), x => x.res !== "l", "أطول سلسلة بلا خسارة على أرضه"); run("awayrun", "أطول سلسلة خارج أرضه", LG.filter(x => !x.home), x => x.res !== "l", "أطول سلسلة بلا خسارة خارج أرضه");
    // نتائج قياسية
    const top = (l, f) => { const m = Math.max(...l.map(f)); return l.filter(x => f(x) === m).sort((a, b) => b.t - a.t); };
    add("bigwin", "أكبر فوز", () => { const l = top(LG.filter(x => x.res === "w"), x => x.gf - x.ga); return say(`أكبر فوز في تاريخ #الزلفي بدوري الأولى بفارق ${N.goalG(l[0].gf - l[0].ga)}`, li(l.slice(0, 3).map(line))); });
    add("bigaway", "أكبر فوز خارج أرضه", () => { const l = top(LG.filter(x => x.res === "w" && !x.home), x => x.gf - x.ga); return say(`أكبر فوز للزلفي خارج أرضه في تاريخه بدوري الأولى بفارق ${N.goalG(l[0].gf - l[0].ga)}`, li(l.slice(0, 3).map(line))); });
    add("rich", "أغزر مباراة", () => { const l = top(LG, x => x.gf + x.ga); return say(`أكثر مباراة أهدافًا في تاريخ #الزلفي بدوري الأولى شهدت ${N.goal(l[0].gf + l[0].ga)}`, li(l.slice(0, 3).map(line))); });
    add("month", "أفضل شهر", () => { const by = {}; LG.forEach(x => { const k = x.m.date.replace(/^\d+ /, ""); (by[k] = by[k] || []).push(x); }); const l = Object.entries(by).filter(q => q[1].length > 2).sort((a, b) => pts(b[1]) / b[1].length - pts(a[1]) / a[1].length || b[1].length - a[1].length); return say(`أفضل شهر في تاريخ #الزلفي بدوري الأولى: ${l[0][0]}`, li(l.slice(0, 3).map(q => `${q[0]}: ${nmP(pts(q[1]))} من ${q[1].length * 3}`))); });
    // محطات
    const mile = (n, step) => Math.ceil((n + 1) / step) * step, R = rec(LG);
    add("total", "حصيلة الزلفي في الدوري", () => say(`حصيلة #الزلفي منذ صعوده إلى ${D1} لأول مرة في 2024`, li([nM(R.n), `${nW(R.w)}، ${nD(R.d)}، ${nL(R.l)}`, `سجل ${nG(R.gf)} واستقبل ${nG(R.ga)}`, `${nmM(sheets(LG))} بشباك نظيفة`])));
    add("mile", "رقم قريب", () => { const l = [["مباراة", R.n], ["هدف", R.gf], ["فوز", R.w]].map(([w, n]) => [w, n, mile(n, w === "فوز" ? 10 : 50)]).map(q => [...q, q[2] - q[1]]).filter(q => q[3] <= (q[0] === "فوز" ? 3 : 10)); return l.length ? say(`أرقام يقترب منها #الزلفي في تاريخه بدوري الأولى`, li(l.map(q => `${q[0] === "مباراة" ? "المباراة" : q[0] === "هدف" ? "الهدف" : "الفوز"} رقم ${q[2]}، باقي ${q[3]}`))) : ""; });
    const first = LG[0], fw = LG.find(x => x.res === "w"), faw = LG.find(x => x.res === "w" && !x.home), fcs = LG.find(x => !x.ga);
    add("firsts", "أول مرة في الدوري", () => say(`البدايات الأولى للزلفي في ${D1}`, li([`أول مباراة: ${line(first)}`, `أول فوز: ${line(fw)}`, faw !== fw && `أول فوز خارج أرضه: ${line(faw)}`].filter(Boolean))));
    // الخصم القادم: آخر مرة
    const n0 = APP_DATA.nextMatch || {}, home = n0.home === ZULFI, nx = home ? n0.away : n0.home, H = LG.filter(x => x.opp === nx), at = H.filter(x => x.home === home), where = home ? "على ملعب الزلفي" : `على ملعب ${nx}`;
    if (H.length) {
      add("nxwin", "آخر فوز على الخصم القادم", () => { const w = H.filter(x => x.res === "w").pop(); return w ? say(`آخر فوز للزلفي على ${tag(nx)} في الدوري يعود إلى ${w.m.date}، وانتهت ${res0(w)}`, H.length - 1 - H.indexOf(w) ? `التقيا بعدها ${N.recov(H.length - 1 - H.indexOf(w))} دون فوز للزلفي` : "") : say(`#الزلفي يبحث عن أول فوز على ${tag(nx)} في تاريخ مواجهات الدوري`, `${nM(H.length)} سابقة: ${recWords(rec(H))}`); });
      add("nxat", "آخر مباراة بنفس الملعب", () => at.length ? say(`آخر مواجهة بين #الزلفي و${nx} ${where} في الدوري كانت بتاريخ ${at[at.length - 1].m.date}`, `وانتهت: ${res0(at[at.length - 1])}`, H.length > 1 ? `مواجهات الدوري: ${recWords(rec(H), "الزلفي")}` : "") : "");
    }
    const byOpp = [...new Set(LG.map(x => x.opp))].map(o => [o, LG.filter(x => x.opp === o)]);
    add("best", "فرق لم يخسر منها", () => { const l = byOpp.filter(q => q[1].length > 2 && q[1].every(x => x.res !== "l")).sort((a, b) => b[1].length - a[1].length || rec(b[1]).w - rec(a[1]).w).slice(0, 4); return l.length > 1 ? say(`فرق لم يخسر منها #الزلفي أبدًا في ${D1}`, li(l.map(q => `${q[0]}: ${wdlOf(rec(q[1]))}`)), "3 مواجهات أو أكثر") : ""; });
    add("bogey", "فرق لم يهزمها", () => { const l = byOpp.filter(q => q[1].length > 2 && q[1].every(x => x.res !== "w")).sort((a, b) => b[1].length - a[1].length).slice(0, 4); return l.length ? say(`${l.length > 1 ? "فرق ما زال" : `${l[0][0]}، فريق ما زال`} #الزلفي يبحث عن أول فوز ${l.length > 1 ? "عليها" : "عليه"} في ${D1}`, li(l.map(q => `${q[0]}: ${wdlOf(rec(q[1]))}`)), "3 مواجهات أو أكثر") : ""; });
    // لاعبون، من موسم 2025/26
    const M = LG.filter(x => x.season !== PREV2), g = zGoals(M).filter(e => e.note !== "own"), rows = M.flatMap(x => x.team.filter(r => r.played)), five = (key, label, head, l, f) => add(key, label, () => l().length < 3 ? "" : say(`${head} ${since}`, li(l().slice(0, 5).map(f || (q => `${q[0]}: ${q[1]}`)))));
    five("scall", "هدافو الزلفي", `هدافو #الزلفي في ${D1}`, () => tally(g.map(e => e.name)));
    five("apps", "الأكثر مشاركة", `الأكثر مشاركة مع #الزلفي في ${D1}`, () => tally(rows.map(r => r.name)), q => `${q[0]}: ${nM(q[1])}`);
    add("fast", "أسرع هدف", () => { const l = g.filter(e => minNo(e) > 0).sort((a, b) => minNo(a) - minNo(b)); return say(`أسرع أهداف #الزلفي في ${D1} ${since}`, li(l.slice(0, 3).map(e => `${e.name}، ${minTx(e)} أمام ${e.x.opp}`))); });
    add("late90", "أهداف قاتلة", () => { const l = g.filter(e => minNo(e) >= 90).reverse(); return l.length > 1 ? say(`${nmG(l.length)} سجلها #الزلفي بعد الدقيقة 90 في ${D1} ${since}`, `آخرها:\n${li(l.slice(0, 3).map(e => `${e.name}، ${minTx(e)} أمام ${e.x.opp}`))}`) : ""; });
    add("multi", "أكثر من هدف في مباراة", () => { const o = {}; g.forEach(e => { const k = e.name + "|" + e.x.m.id; (o[k] = o[k] || []).push(e); }); const l = Object.values(o).filter(q => q.length > 1).sort((a, b) => b.length - a.length || b[0].x.t - a[0].x.t); return l.length ? say(`لاعبون سجلوا أكثر من هدف في مباراة واحدة مع #الزلفي في ${D1} ${since}`, li(l.slice(0, 4).map(q => `${q[0].name}: ${nmG(q.length)} أمام ${q[0].x.opp}`))) : ""; });
    add("toprate", "أعلى تقييم في مباراة", () => { const l = rows.filter(r => r.s.rating_title).sort((a, b) => b.s.rating_title - a.s.rating_title); return say(`أعلى تقييم للاعب من #الزلفي في مباراة واحدة بدوري الأولى ${since}`, li(l.slice(0, 3).map(r => `${r.name}: ${Number(r.s.rating_title).toFixed(1)} أمام ${r.x.opp}`))); });
    const bd = n => { const p = squad().find(q => nameOf(q) === n); return p && p.dateOfBirth; };
    add("yscore", "أصغر المسجلين", () => { const o = {}; g.filter(e => bd(e.name)).forEach(e => { const v = [e.name, (e.x.t - Date.parse(bd(e.name))), ageAt(bd(e.name), e.x.t), e]; if (!o[e.name] || v[1] < o[e.name][1]) o[e.name] = v; }); const l = Object.values(o).sort((a, b) => a[1] - b[1]).slice(0, 3); return l.length < 3 ? "" : say(`أصغر المسجلين مع #الزلفي في ${D1} من لاعبي الفريق الحالي`, li(l.map(q => `${q[0]}: ${q[2]} سنة، أمام ${q[3].x.opp}`))); });
    // محطات النادي قبل دوري الأولى: «الجزيرة» و«كووورة» وموسوعة ويكيبيديا، وما اتفقت عليه المصادر فقط
    const old = (key, label, head, ...rest) => add(key, label, () => `📜 | ${dot(head)}${rest.map(q => `\n\n${q}`).join("")}${END}`);
    old("up24", "ليلة الصعود", "17 أبريل 2024، الليلة التي صعد فيها #الزلفي إلى #دوري_الأولى لأول مرة في تاريخه", "تجاوز الدرعية في ملحق الصعود بمجموع 3-0 🧡");
    old("ups", "طريق الصعود", "طريق #الزلفي من دوري المناطق إلى #دوري_الأولى", li(["1996: أول صعود إلى الدرجة الثانية", "2014: الصعود الثاني، بعد 18 سنة", "2020: الصعود الثالث إلى الدرجة الثانية", "2024: الصعود إلى دوري الأولى لأول مرة"]));
    add("path", "ترتيب الزلفي كل موسم", () => { const l = [PREV2, PREV].map(s => [s, ((APP_DATA.standingsBySeason || {})[s] || []).find(q => q.club === ZULFI)]); return say(`مراكز #الزلفي في كل مواسمه بدوري الأولى`, li([...l.map(q => `${q[0]}: المركز ${ord(q[1].pos)} (${q[1].pts} نقطة)`), `${SEASON}: المركز ${ord(z.pos)} حتى الآن (${z.pts} نقطة بعد ${N.match(rounds)})`])); });
    return out;
  }
  async function drawBars(c, W, H, size, top, bottom, X, g) { // أعمدة أفقية: الزلفي برتقالي والبقية رمادي، والرقم بجانب كل عمود
    const wide = size === "wide", rows = g.rows, logos = g.logos || g.faces || await Promise.all(rows.map(r => { const t = tableRow(r[0]); return t && img(t.logo); })), anyLogo = logos.some(Boolean);
    c.textAlign = "right"; fit(c, g.title, wide ? 42 : 50, 900, wide ? W - 280 : W - 128, 24); c.fillStyle = c.K.ink; c.fillText(g.title, X, top); font(c, 24, 700); c.fillStyle = c.K.soft; c.fillText(g.sub, X, top + 46);
    const y0 = top + 82, end = bottom - (g.note ? 62 : 0), h = Math.min(rows.length < 6 ? 150 : g.faces ? 108 : 84, (end - y0) / rows.length), px = Math.min(34, Math.max(17, h * .5)), max = Math.max(...rows.map(r => r[1])) || 1, fs = g.faces ? Math.min(100, h * .84) : px * 1.35, off = anyLogo ? (g.faces ? fs + 16 : px * 1.7) : 0;
    font(c, px, 800); const nameW = Math.min(W * .34, Math.max(...rows.map(r => c.measureText(r[0]).width))), numW = Math.max(...rows.map(r => c.measureText(r[2]).width)), base_ = X - off - nameW - 22, len = base_ - 64 - numW - 16;
    const y1 = y0 + Math.max(0, (end - y0 - h * rows.length) / 2) * (rows.length < 6 ? .4 : 0);
    rows.forEach((r, i) => {
      const m = y1 + i * h + h / 2, hot = g.hot ? r[0] === g.hot : r[0] === ZULFI || !anyLogo, bh = Math.min(44, h * .62), w = Math.max(6, len * r[1] / max), l = logos[i], s = fs;
      if (l && g.faces) { c.save(); c.imageSmoothingQuality = "high"; c.beginPath(); c.arc(X - s / 2, m, s / 2, 0, 7); c.fillStyle = "#D9CBB8"; c.fill(); c.clip(); if (faceOf(l)) cover(c, l, X - s, m - s / 2, s, s, 0); else { const d = s * (l.height > l.width * 1.1 ? 1.9 : 1.25); c.drawImage(l, X - s / 2 - d / 2, m - s / 2 - d * .04, d, d * l.height / l.width); } c.restore(); } else if (l) { const q = Math.min(s / l.width, s / l.height); c.drawImage(l, X - s / 2 - l.width * q / 2, m - l.height * q / 2, l.width * q, l.height * q); }
      c.textAlign = "right"; c.fillStyle = hot ? c.K.ink : c.K.soft; fit(c, r[0], Math.round(px), hot ? 900 : 700, nameW, 14); c.fillText(r[0], X - off, m + px * .36);
      c.fillStyle = hot ? c.K.bar : c.K.dim; c.beginPath(); c.roundRect(base_ - w, m - bh / 2, w, bh, [6, 0, 0, 6]); c.fill();
      font(c, px, hot ? 900 : 700); c.fillStyle = hot ? c.K.ink : c.K.soft; c.textAlign = "right"; c.direction = "ltr"; c.fillText(r[2], base_ - w - 14, m + px * .36); c.direction = "rtl";
    });
    if (g.note) { c.textAlign = "right"; c.fillStyle = c.K.hot; fit(c, g.note, 30, 900, W - 128, 18); c.fillText(g.note, X, bottom - 14); }
    c.textAlign = "right"; foot(c, W, H, size);
  }
  let dayMemo = null, nowMemo = null, recMemo = null;
  function recs() { const a = appearances(); if (!recMemo || recMemo.a !== a || recMemo.d !== dayNo(0) || recMemo.l !== LEAGUE) recMemo = { a, d: dayNo(0), l: LEAGUE, p: recPool() }; return recMemo.p; }
  const REC_DAY = 4, recsFor = plus => { const p = recs(), n = Math.min(REC_DAY, p.length), k = dayNo(plus) * REC_DAY, cd = (a, b) => b ? cd(b, a % b) : a; let s = 11; while (cd(s, p.length) > 1) s++; return Array.from({ length: n }, (_, i) => p[((k + i) * s) % p.length]); }; // قفزة لا قاسم لها مع العدد، فتمر كلها قبل ما تتكرر
  // ---------- «ما تناسبنا»: التغريدة ما ترجع في أي يوم، ومكانها ينزل بديل بنفس الوقت. محفوظة في الخادم للحسابين
  // fam: نفس الفكرة مع لاعب أو خصم ثاني. إذا استبعدت ثلاث منها بسبب «الفكرة» أو «الأسلوب» توقف الفكرة كلها
  let NO = {}, noFam = {}; const WHY = [["idea", "الفكرة"], ["style", "الأسلوب"], ["wrong", "معلومة غلط"], ["old", "مكررة أو قديمة"]], NO_FAM = 3;
  const famOf = (q, kind) => `${kind || q.kind}:${String(q.label || "").replace(/(?:^| )(?:عن|أمام|ضد|مع|لـ?) .*$/, "").replace(/[\d/]+/g, "#").trim()}`;
  function setNo(d) { NO = d && typeof d === "object" ? d : {}; noFam = {}; Object.values(NO).forEach(q => { if (["idea", "style"].includes(q.why) && !["live", "fan", "month"].includes(q.kind)) { const f = famOf(q); noFam[f] = (noFam[f] || 0) + 1; } }); planMemo = {}; }
  const allowed = q => !NO[q.key] && !(noFam[famOf(q)] >= NO_FAM);
  const weave = (l, r) => { const o = l.slice(); r.forEach((q, i) => o.splice(Math.min(o.length, 2 + i * 5), 0, q)); return o; }; // نوزعها بين التغريدات
  function nowTweets(plus) {
    const a = appearances(); if (!nowMemo || nowMemo.a !== a || nowMemo.d !== dayNo(0)) nowMemo = { a, d: dayNo(0), p: nowPool() };
    const r = around(plus), P = nowMemo.p, seen = new Set(), out = [], take = (k, n, from) => { const l = P[k].filter(e => r.since <= 3 || !["result", "match", "best1", "mstats", "mhalf"].includes(e.key)), q = []; // تغريدات آخر مباراة لثلاثة أيام بعدها فقط
      for (let i = 0; i < l.length && q.length < n; i++) { const e = l[(from + i) % l.length]; if (!seen.has(e.text)) { seen.add(e.text); q.push(e); } } return q.sort((x, y) => l.indexOf(x) - l.indexOf(y)); };
    const left = r.next - r.d, near = left >= 0, played = appearances().matches.length; // يوم ما بعد المباراة القادمة خصمه يتغير، فنعوضه بالوضع والمقالات
    const by = [take("now", near ? 6 : 8, (r.since - 1) * 6), near ? take("next", 4, left * 4) : [], take("art", near ? 5 : 7, played * 7 + r.since * 5), take("man", 3, (r.since - 1) * 3)];
    for (let i = 0; i < 8; i++) by.forEach(l => l[i] && out.push(l[i])); return out.slice(0, 18);
  }
  // ---------- خطة اليوم: 30 تغريدة كل يوم بأوقاتها، من 8 الصباح إلى 10:30 الليل. يوم المباراة منها 10 مع أحداث المباراة نفسها
  const DAY_GOAL = 30, KIND_NAMES = { ...Object.fromEntries([...DAY_MIX, ...NOW_MIX].map(m => [m[0], m[2]])), rec: "أرقام قياسية وتاريخ", num: "أرقام وتفاصيل", fan: "تغريدات عامة", month: "مواعيد", live: "مع المباراة" };
  const clock = m => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "ص" : "م"}`;
  const LIVE = [[-75, "التشكيلة", "مع صورة التشكيلة أول ما تعلن", g => `تشكيلة "طواحين نجد" لمواجهة اليوم. 🏟️\n\n${g.tag}\n#دوري_الأولى | #طواحين_نجد`], [-70, "دكة البدلاء", "اكتب الأسماء وبينها شرطة", () => "🚨 دكة البدلاء\n\n"], [22, "الاستحواذ أول 15 دقيقة", "عبّ النسبة من التغطية", g => `📊 | الاستحواذ أول 15 دقيقة\n\n▪️ الزلفي %\n▪️ ${g.opp} %`], [48, "نهاية الشوط الأول", "عدّل النتيجة", g => `⏱️ | نهاية الشوط الأول\n\n${g.home ? `#الزلفي 0:0 ${g.opp}` : `${g.opp} 0:0 #الزلفي`}`], [58, "أرقام الشوط الأول", "مع صورة إحصائيات الشوط", g => `📊 | إحصائيات الشوط الأول\n\n${g.tag}`], [112, "نهاية المباراة", "عدّل النتيجة", g => `⏱️ | نهاية المباراة\n\n${g.home ? `#الزلفي 0:0 ${g.opp}` : `${g.opp} 0:0 #الزلفي`}\n\n${g.tag} | #دوري_الأولى`], [125, "إحصائيات المباراة", "مع صورة المقارنة بين الفريقين", g => `📊 | إحصائيات المباراة\n\n${g.tag}`], [140, "تقييم اللاعبين", "مع صورة التقييم", g => `⭐️ | تقييم اللاعبين أمام ${g.opp}:\n\n${g.tag}`]];
  function dayGame(d) { // مباراة الزلفي في هذا اليوم، منتهية أو قادمة، ووقتها بالدقائق
    const f = (APP_DATA.fixtures || []).concat(appearances().matches.map(x => x.m)).find(q => [q.home, q.away].includes(ZULFI) && dayOf(parseArDateMs(q.date)) === d); if (!f) return null;
    const m = /(\d{1,2}):(\d{2})\s*([مص])/.exec(f.time || ""); return { f, opp: f.home === ZULFI ? f.away : f.home, home: f.home === ZULFI, at: m ? (Number(m[1]) % 12 + (m[3] === "م" ? 12 : 0)) * 60 + Number(m[2]) : 0 };
  }
  // التغريدات العامة بصيغ الحساب نفسها: سطر قصير مع صورة، بدون أسئلة ولا تحديات
  function fanPool(plus) {
    const d = dayNo(plus), out = [], add = (key, label, text) => text && tweetLen(text) <= 280 && out.push({ key: "fan-" + key, label, text, kind: "fan" });
    const next = (APP_DATA.fixtures || []).filter(f => [f.home, f.away].includes(ZULFI)).map(f => ({ f, t: dayOf(parseArDateMs(f.date)) })).filter(q => q.t >= d).sort((a, b) => a.t - b.t)[0], left = next ? next.t - d : -1, last = appearances().matches.find(x => dayOf(x.t) < d), ago = last ? d - dayOf(last.t) : 99;
    if (next) {
      const home = next.f.home === ZULFI, opp = home ? next.f.away : next.f.home, t = glue(next.f.home, next.f.away), cup = /كأس/.test(next.f.stadium || next.f.round || ""), ends = cup ? t : `${t} | #دوري_الأولى`;
      if (!left) { add("morning", "صباح يوم المباراة، مع صورة القميص", `صـباح الطـواحين ☀️🧡\n\n${ends}`); add("today", "مع صورة للفريقين", "🚨 الزلفي يلعب اليوم 🚨"); }
      if (left > 0 && left < 4) add("site", "مع صورة صفحة التوقعات", `شاركنا توقعك لمواجهة ${home ? `الزلفي ضد ${opp}` : `${opp} ضد الزلفي`}${cup ? "" : " ضمن منافسات دوري الأولى"}، وكن جزءًا من تفاعل الجماهير قبل انطلاق اللقاء.\n\nننتظر توقعاتكم عبر موقعكم الإلكتروني. 🧡\n\nnajdzulfi.com`);
    }
    if (ago === 1 && last.home && last.res === "w") add("crowd", "مع صور الجمهور", `جمهور الطواحين حين يحضر، تهب الرياح 🧡\n\n${glue(ZULFI, last.opp)}`);
    if (new Date(d * DAY).getUTCDay() === 5) add("friday", "تغريدة الجمعة، مع صورتها", "﴿إِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ يَا أَيُّهَا الَّذِينَ آمَنُوا صَلُّوا عَلَيْهِ وَسَلِّمُوا تَسْلِيمًا﴾\n\nاللهم صلِّ وسلّم على نبينا محمد ﷺ");
    return out;
  }
  function monthTweet(plus) {
    const [y, m] = new Date(dayNo(plus) * DAY).toISOString().split("-").map(Number), f = (APP_DATA.fixtures || []).filter(q => [q.home, q.away].includes(ZULFI)).map(q => ({ q, t: new Date(dayOf(parseArDateMs(q.date)) * DAY) })).filter(q => q.t.getUTCFullYear() === y && q.t.getUTCMonth() + 1 === m); if (!f.length) return null;
    const text = `🗓️ | مواجهات #الزلفي في شهر ${f[0].q.date.split(" ")[1]}\n\n${f.map(({ q }) => `▪️ ${q.date.split(" ")[0]} ${q.date.split(" ")[1]}: ${q.home === ZULFI ? `الزلفي × ${q.away}` : `${q.home} × الزلفي`}${/\d{1,2}:\d{2}\s*[مص]/.test(q.time || "") ? `، ${/\d{1,2}:\d{2}\s*[مص]/.exec(q.time)[0].replace(/^0/, "")}` : ""}`).join("\n")}${END}`;
    return tweetLen(text) <= 280 ? { key: "month", kind: "month", label: "صورتها في صفحة مباريات الشهر", text } : null;
  }
  let planMemo = {}; const tidy = q => ["fan", "live", "month", "num"].includes(q.kind) ? q : { ...q, text: airy(q.text) };
  function plan(plus) {
    const d = dayNo(plus), mode = dayMode(plus), a = appearances(), k = `${d}|${mode}`; if (planMemo.a !== a || planMemo.l !== LEAGUE) planMemo = { a, l: LEAGUE }; if (planMemo[k]) return planMemo[k];
    const g = dayGame(d), live = g && g.at ? LIVE.map(([m, label, tip, f], i) => ({ key: "live" + i, kind: "live", label, tip, at: g.at + m, text: f({ ...g, tag: glue(g.f.home, g.f.away) }) })) : [], need = DAY_GOAL - live.length, fan = fanPool(plus);
    const nums = numTweets(plus), skip = new Set(nums.flatMap(q => NUM_SAME[q.key] || [])), base = weave(mode === "now" ? nowTweets(plus) : mixTweets(plus), recsFor(plus)), mt = (d % 5 === 0 || new Date(d * DAY).getUTCDate() < 3) && monthTweet(plus), seen = new Set(), body = [], push = q => { if (q && !skip.has(q.key) && !seen.has(q.text) && body.length < need - fan.length) { seen.add(q.text); body.push(q); } };
    if (mt) push(mt); base.slice(0, Math.max(0, need - fan.length - body.length - nums.length)).forEach(push); nums.forEach((q, i) => { if (body.length < need - fan.length && !seen.has(q.text)) { seen.add(q.text); body.splice(Math.min(body.length, 1 + i * 3), 0, q); } }); const more = [mixTweets(plus), recsFor(plus + 37), nowTweets(plus), recs()]; for (const l of more) l.forEach(push); // نكمل العدد من بقية الأنواع
    if (Object.keys(NO).length) { // البديل ياخذ مكان المستبعدة وبقية اليوم ما يتحرك
      if (!dayMemo || dayMemo.a !== a) mixTweets(plus); const P0 = numPool(), spare = P0.team.concat(P0.man, more.flat(), Object.values(dayMemo.p).flat(), Object.values(nowMemo ? nowMemo.p : {}).flat()).filter(q => allowed(q) && !seen.has(q.text)), next = () => { while (spare.length) { const q = spare.shift(); if (!seen.has(q.text)) { seen.add(q.text); return q; } } return null; };
      for (let i = body.length - 1; i >= 0; i--) if (!allowed(body[i])) { const q = next(); if (q) body[i] = q; else body.splice(i, 1); }
      for (let i = fan.length - 1; i >= 0; i--) if (!allowed(fan[i])) fan.splice(i, 1);
    }
    if (live.length) { const w = q => q.kind === "next" || ["nduel", "nhist", "nvisits"].includes(q.key) ? 0 : q.kind === "month" ? 1 : 2; body.sort((p, q) => w(p) - w(q)); } // كلام ما قبل المباراة يخلص قبلها
    const all = body.slice(); all.splice(0, 0, ...fan);
    const busy = m => live.length && m > g.at - 90 && m < g.at + 180, free = []; for (let m = 480; m <= 1350; m += 30) if (!busy(m)) free.push(m);
    const step = (free.length - 1) / Math.max(1, all.length - 1); all.forEach((q, i) => { const j = i * step, lo = free[Math.floor(j)], hi = free[Math.ceil(j)]; all[i] = { ...q, at: hi - lo > 30 ? (j % 1 < .5 ? lo : hi) : Math.round((lo + (hi - lo) * (j % 1)) / 5) * 5 }; });
    return planMemo[k] = all.map(tidy).concat(live.filter(allowed)).sort((p, q) => p.at - q.at);
  }
  const doneSet = plus => { try { return new Set((JSON.parse(localStorage.getItem("nz_day_done") || "{}"))[dayNo(plus)] || []); } catch (e) { return new Set(); } };
  const dayTweets = plus => dayMode(plus) === "rec" ? recs().filter(allowed).map(tidy) : plan(plus);
  function mixTweets(plus) {
    const a = appearances(); if (!dayMemo || dayMemo.a !== a) { const p = dayPool(); dayMemo = { a, p: Object.fromEntries(Object.entries(p).map(([k, l]) => [k, scatter(l)])) }; }
    const day = dayNo(plus), by = DAY_MIX.map(([k, n]) => { const l = dayMemo.p[k]; return Array.from({ length: Math.min(n, l.length) }, (_, i) => l[(day * n + i) % l.length]); }), same = onThisDay(plus), out = [];
    if (same) { by[2].pop(); by[2].unshift(same); }
    for (let i = 0; i < 5; i++) by.forEach(l => l[i] && out.push(l[i])); return out;
  }
  const dayText = (q, i) => { const e = S().dayEdit || {}; const k = `${dayNo(S().day || 0)}:${q.key}`; return e[k] != null ? e[k] : q.text; };
  function noList() {
    const L = Object.entries(NO).sort((p, q) => q[1].t - p[1].t); if (!L.length) return "";
    const stopped = Object.entries(noFam).filter(f => f[1] >= NO_FAM).map(f => f[0].split(":").slice(1).join(":")), why = k => (WHY.find(w => w[0] === k) || [])[1];
    return `<details class="ittihad-card p-4" ${S().noOpen ? "open" : ""} ontoggle="nzStudio.noOpen(this.open)"><summary class="text-sm font-black text-white cursor-pointer min-h-[44px] flex items-center">التغريدات المستبعدة: ${L.length}</summary>${stopped.length ? `<p class="text-xs text-[#D1D5DB] leading-relaxed mb-3">أفكار وقفت كلها لأنك استبعدت منها ${NO_FAM} أو أكثر: ${esc(stopped.join("، "))}. رجّع وحدة منها وترجع الفكرة.</p>` : ""}<div class="space-y-2">${L.slice(0, 60).map(([k, q]) => `<div class="rounded-xl border border-[#34343D] p-3 flex items-center gap-3"><p class="text-xs text-[#D1D5DB] leading-relaxed flex-1 min-w-0"><b class="text-white">${esc(q.text.split("\n")[0])}</b>${why(q.why) ? `<br>السبب: ${why(q.why)}` : ""}</p><button type="button" data-k="${esc(k)}" onclick="nzStudio.tweetBack(this.dataset.k)" class="min-h-[44px] px-3 btn-nz-outline text-xs shrink-0">رجّعها</button></div>`).join("")}</div></details>`;
  }
  async function saveNo(body) {
    const r = await siteApi("tweet-no", { method: "POST", body }).catch(() => ({}));
    if (!r.ok) { showToast(r.status === 401 ? "انتهت الجلسة، ادخل من جديد" : "ما انحفظ، جرّب مرة ثانية", "bad"); return false; }
    setNo(r.data.no); return true;
  }
  function viewToday() {
    const st = S(), plus = st.day || 0, isRec = dayMode(plus) === "rec", l = dayTweets(plus), done = isRec ? new Set() : doneSet(plus), n0 = l.filter(q => done.has(q.key)).length, g = !isRec && dayGame(dayNo(plus)), date = p => new Date(dayNo(p) * DAY).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }); st.dayPick = Math.min(st.dayPick || 0, l.length - 1);
    const PART = [[0, "الصباح"], [720, "الظهر والعصر"], [1020, "المغرب"], [1200, "الليل"]], partOf = m => PART.filter(p => m >= p[0]).pop()[1], mix = [...l.reduce((o, q) => o.set(q.kind, (o.get(q.kind) || 0) + 1), new Map())].map(([k, c]) => `${KIND_NAMES[k]} ${c}`).join("، ");
    const card = (q, i) => {
      const head = !isRec && (!i || partOf(l[i - 1].at) !== partOf(q.at)) ? `<h3 class="text-base font-black text-white pt-2">${partOf(q.at)}</h3>` : "", ok = done.has(q.key), top = `<div class="flex items-center gap-2 text-xs">${isRec ? "" : `<b class="text-white shrink-0">${clock(q.at)}</b>`}<span class="font-black text-[#FF8A45] shrink-0">${isRec ? `${i + 1}. ` : ""}${KIND_NAMES[q.kind]}</span><span class="text-[#A9A9B2] min-w-0 flex-1 truncate">${esc(q.label)}</span>`, mark = isRec ? "" : `<button type="button" aria-pressed="${ok}" onclick="nzStudio.dayDone(${i})" class="w-full min-h-[44px] rounded-xl text-xs font-bold border ${ok ? "border-[#1E8A4E] text-[#6EE7A0]" : "border-[#34343D] text-[#D1D5DB]"}">${ok ? "نزلت، اضغط للتراجع" : "تم نشرها"}</button>`;
      if (ok) return `${head}<div class="ittihad-card p-4 space-y-3 min-w-0 opacity-70">${top}</div>${mark}</div>`;
      const text = dayText(q, i), n = tweetLen(text); return `${head}<div class="ittihad-card p-4 space-y-3 min-w-0">${top}<span id="dayLen${i}" class="text-[#A9A9B2] shrink-0">${n} من 280</span></div>
        ${q.tip ? `<p class="text-xs text-[#D1D5DB]">${q.tip}</p>` : ""}<textarea id="dayText${i}" aria-label="نص التغريدة ${i + 1}" rows="${Math.min(12, text.split("\n").length + Math.floor(text.length / 60) + 1)}" oninput="nzStudio.dayTyped(${i}, this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(text)}</textarea>
        <div class="grid grid-cols-3 gap-2"><button type="button" onclick="nzStudio.copy('dayText${i}')" class="min-h-[44px] btn-nz-solid text-xs">نسخ</button><button type="button" onclick="nzStudio.post('dayText${i}')" class="min-h-[44px] btn-nz-outline text-xs">في تويتر</button><button type="button" onclick="${q.kind === "live" ? "openDbTab('cover','match')" : q.kind === "month" ? "openDbTab('month','match')" : `nzStudio.dayImage(${i})`}" class="min-h-[44px] btn-nz-outline text-xs">${q.kind === "live" ? "تغطية المباراة" : q.chart ? "صورة رسم بياني" : "صورة"}</button></div>${mark}${st.noAsk === q.key ? `<div class="rounded-xl border border-[#34343D] p-3 space-y-2"><p class="text-xs font-bold text-white">وش اللي ما ناسبك فيها؟</p><div class="grid grid-cols-2 gap-2">${WHY.map(([k, t]) => `<button type="button" onclick="nzStudio.tweetNo(${i}, '${k}')" class="min-h-[44px] rounded-xl border border-[#34343D] bg-[#212127] text-xs font-bold text-white">${t}</button>`).join("")}</div><button type="button" onclick="nzStudio.noAsk(-1)" class="w-full min-h-[40px] text-xs font-bold text-[#A9A9B2]">تراجع</button></div>` : `<button type="button" onclick="nzStudio.noAsk(${i})" class="w-full min-h-[44px] rounded-xl text-xs font-bold text-[#FCA5A5] border border-[#5B2A2E]">ما تناسبنا</button>`}</div>`;
    };
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="space-y-3 min-w-0">
      <div class="ittihad-card p-4 sm:p-5 space-y-3"><div class="flex flex-wrap gap-2">${DAY_NAMES.map((n, i) => chip(plus === i, `nzStudio.day(${i})`, n)).join("")}</div>
        <p class="text-sm font-bold text-white">${isRec ? "" : "خطة "}${date(plus)}، ${l.length} تغريدة${g ? `، يوم مباراة ${esc(g.opp)}` : ""}</p>
        ${isRec ? "" : `<div><div class="h-2 rounded-full bg-[#34343D] overflow-hidden"><div class="h-full bg-[#1E8A4E]" style="width:${Math.round(n0 / l.length * 100)}%"></div></div><p class="text-xs font-bold text-white mt-2">نزل ${n0} من ${l.length}</p><p class="text-xs text-[#A9A9B2] mt-1 leading-relaxed">${mix}</p></div>`}
        <div class="flex flex-wrap gap-2">${chip(dayMode(plus) === "now", "nzStudio.dayKind('now')", "وضع الفريق الحالي")}${chip(dayMode(plus) === "mix", "nzStudio.dayKind('mix')", "منوعات فترة التوقف")}${chip(isRec, "nzStudio.dayKind('rec')", "أرقام قياسية وتاريخ")}</div>
        <p class="text-xs text-[#A9A9B2] leading-relaxed">${isRec ? "كل الأرقام القياسية والتاريخية المتوفرة، وتتحدث لحالها بعد كل مباراة. أرقام الدوري من أول موسم للزلفي فيه، وأرقام اللاعبين من موسم 2025/26." : "30 تغريدة لكل يوم بأوقات مقترحة، وتتغير لحالها مع التاريخ وبعد كل مباراة. لو عندك خبر عاجل نزله مكان أي تغريدة."}</p></div>
      ${l.map(card).join("")}${noList()}</div>
      <div id="dayPreview" class="lg:sticky lg:top-24 space-y-2 min-w-0"><p id="dayPicked" class="text-xs font-bold text-[#A9A9B2]">صورة التغريدة ${st.dayPick + 1}</p>${preview()}</div></div>`;
  }
  const imageText = () => { if (state.dbTab !== "today") return tweetText(); const l = dayTweets(S().day || 0), i = S().dayPick || 0; return l[i] ? dayText(l[i], i) : ""; };
  // جدول الدوري كامل: من صانع التغريدات، ومن تغطية المباراة للخصم القادم
  const isTable = () => isTw() ? ["table", "tableall"].includes(tweet()[0]) : state.dbTab === "cover" && nzCover.table();
  async function drawTweet(cv) {
    const st = S(), size = st.size, wide = size === "wide", story = size === "story", { c, W, H } = await base(cv, size, st.photo, H0(size)); if (st.photo) { c.fillStyle = "rgba(11,11,14,.8)"; c.fillRect(0, 0, W, H); }
    const X = W - 64, top = story ? 340 : wide ? 60 : 210, bottom = H - (story ? 240 : 104);
    if (isTable()) {
      const L = APP_DATA.standings || [], logos = await Promise.all(L.map(r => img(r.logo))), y0 = top + (wide ? 96 : 50), h = Math.min(84, (bottom - y0 - 44) / L.length), o = state.dbTab === "cover" ? nzCover.table() : tweet()[0] === "tableall" ? ZULFI : rival(), solo = o === ZULFI, title = solo ? "ترتيب دوري الأولى" : `ترتيب دوري الأولى قبل لقاء ${o}`, cx = wide ? [70, 180, 290, 390, 490, 590, 690, 800] : [92, 196, 292, 374, 456, 538, 620, 708];
      font(c, wide ? 38 : 46, 900); c.fillStyle = c.K.ink; fit(c, title, wide ? 38 : 46, 900, W - 128, 20); c.fillText(title, X, top); font(c, 22, 700); c.fillStyle = c.K.soft; c.textAlign = "center"; ["نقاط", "فارق", "عليه", "له", "خ", "ت", "ف", "لعب"].forEach((t, i) => c.fillText(t, cx[i], y0 + 14));
      L.forEach((r, i) => { const y = y0 + 32 + i * h, m = y + h / 2, hot = r.club === ZULFI, k = Math.min(1, h / 56); const mark = hot || r.club === o; if (mark) { rr(c, 40, y + 2, W - 80, h - 4, 14); c.fillStyle = hot && !solo ? ORANGE : GREEN; c.fill(); if (!solo) { const a = Math.min(17, h * .42); c.beginPath(); c.moveTo(W - 35, m); c.lineTo(W - 7, m - a); c.lineTo(W - 7, m + a); c.closePath(); c.fill(); } } c.fillStyle = hot && !solo ? INK : mark ? "#fff" : c.K.ink; c.textAlign = "center"; font(c, 28 * k, 900); c.fillText(String(r.pos), X - 6, m + 10 * k); const g = logos[i], s = h * .72; if (g) { const q = Math.min(s / g.width, s / g.height); c.drawImage(g, X - 70 - g.width * q / 2, m - g.height * q / 2, g.width * q, g.height * q); } c.textAlign = "right"; fit(c, r.club, Math.round(28 * k), 800, X - 110 - cx[7] - 34, 14); c.fillText(r.club, X - 110, m + 10 * k); c.textAlign = "center"; c.direction = "ltr"; [r.pts, r.gd, r.ga, r.gf, r.l, r.d, r.w, r.p].forEach((v, j) => { font(c, 26 * k, j ? 600 : 900); c.fillText(String(v), cx[j], m + 9 * k); }); c.direction = "rtl"; });
      c.textAlign = "right"; foot(c, W, H, size); return;
    }
    const pick = state.dbTab === "today" && dayTweets(st.day || 0)[st.dayPick || 0]; if (pick && pick.chart) return drawBars(c, W, H, size, top, bottom, X, pick.chart);
    const parts = plainText(lookText()).replace(/▪️/g, "•").replace(/^(\S+) \| /, "$1 ").split("\n"); let px = 60, L, y = top; const lh = 1.62, tot_ = () => { L = []; parts.forEach((p, i) => { font(c, i ? px : px * 1.12, i ? 700 : 900); if (!p.trim()) L.push(["", 0]); else wrap(c, spot(c, p, 1.5), W - 140).forEach(q => L.push([q, i === 0])); }); return L.reduce((s, q) => s + px * (q[0] ? lh : .55), 0); };
    while (tot_() > bottom - y && px > 18) px--; y += Math.max(0, (bottom - y - tot_()) / 2 - 20);
    L.forEach(([t, head]) => { if (!t) { y += px * .55; return; } font(c, head ? px * 1.12 : px, head ? 900 : 700); c.fillStyle = head ? c.K.hot : c.K.ink; t = dirFix(t); c.fillText(t, X, y + px); portraits(c, t, X, y + px, head ? px * 1.12 : px); y += px * lh; }); foot(c, W, H, size);
  }

  // ---------- الواجهة
  const chip = (on, act, label) => `<button type="button" onclick="${act}" ${on ? 'aria-pressed="true"' : ""} class="min-h-[40px] px-3.5 rounded-xl text-xs font-bold border ${on ? "bg-[#E85F12] border-[#E85F12] text-black" : "bg-[#212127] border-[#34343D] text-[#D1D5DB] hover:border-[#E85F12]"}">${label}</button>`;
  const lab = t => `<div class="text-xs font-bold text-[#A9A9B2] mb-2">${t}</div>`;
  const sel = (act, opts) => `<select onchange="${act}" class="w-full min-h-[44px] bg-[#0B0B0B] border border-[#34343D] rounded-xl px-3 text-sm font-bold text-white">${opts}</select>`;
  const opt = (v, t, on) => `<option value="${esc(v)}" ${on ? "selected" : ""}>${esc(t)}</option>`;
  function playerPicker() {
    const st = S(), by = appearances().byId, groups = ["حراسة المرمى", "خط الدفاع", "خط الوسط", "خط الهجوم"];
    return sel("nzStudio.set('player', this.value)", groups.map(g => `<optgroup label="${g}">${squad().filter(p => p.group === g).map(p => { const n = state.dbTab === "articles" ? (by[p.id] || []).filter(r => r.played).length : seasonsOf(p).length; return opt(p.id, `${nameOf(p)}${n ? "" : " (بدون مباريات)"}`, st.player === p.id); }).join("")}</optgroup>`).join("") + (!["articles", "tweets", "today"].includes(state.dbTab) && GUESTS.length ? `<optgroup label="من خارج الفريق">${GUESTS.map(p => opt(p.id, nameOf(p), st.player === p.id)).join("")}</optgroup>` : ""));
  }
  function matchOpts(list, cur) { return list.map(x => opt(x.m.id, `${x.home ? (x.club || ZULFI) + " × " + x.opp : x.opp + " × " + (x.club || ZULFI)}، ${x.m.date}`, x.m.id === cur)).join(""); }
  function preview() {
    const st = S(), upload = `<label class="min-h-[40px] px-3.5 rounded-xl text-xs font-bold border ${st.photo ? "border-[#E85F12] bg-[#E85F12] text-black" : "border-[#34343D] bg-[#212127] text-[#D1D5DB]"} flex items-center cursor-pointer">${st.photo ? "تغيير صورة الخلفية" : "صورة خلفية من جهازك"}<input type="file" accept="image/*" class="hidden" onchange="nzStudio.photo(this)" /></label>${st.photo ? chip(false, "nzStudio.set('photo','')", "حذف الصورة") : ""}`;
    return `<div class="ittihad-card p-4 sm:p-5 space-y-4">
      <div>${lab("شكل الصورة")}<div class="flex flex-wrap gap-2">${(ART() ? [["art", ART()], ...LOOKS] : LOOKS).map(([k, t]) => chip(look() === k, `nzStudio.look('${k}')`, t)).join("")}</div></div>
      ${look() === "photo" && !isTable() ? `<div>${lab("النموذج")}<div class="flex flex-wrap gap-2">${TPLS.map(([k, t]) => chip(tplOf() === k, `nzStudio.set('tpl','${k}')`, t)).join("")}</div></div>
      <div>${lab("الخلفية")}<div class="flex flex-wrap gap-2">${BGS.map(([k, t]) => chip(!st.photo && bgOf() === k, `nzStudio.bg('${k}')`, t)).join("")}${upload}</div></div>${tplOf() === "rows" ? `
      <div>${lab("ألوانك")}<div class="grid grid-cols-2 sm:grid-cols-4 gap-2">${INKS.map(([k, t, d]) => `<label class="min-h-[48px] px-3 rounded-xl text-xs font-bold border border-[#34343D] bg-[#212127] text-[#D1D5DB] flex items-center justify-between gap-2 cursor-pointer">${t}<input type="color" value="${esc(inks()[k] || d)}" oninput="nzStudio.ink('${k}',this.value)" onchange="nzStudio.ink('${k}',this.value,1)" style="width:34px;height:30px;min-height:0;padding:0;border:0;background:none;flex:none" /></label>`).join("")}</div>${Object.keys(inks()).length ? `<div class="mt-2">${chip(false, "nzStudio.ink()", "رجّع الألوان الأصلية")}</div>` : ""}</div>` : ""}
      <div>${lab("اسم الفقرة على الصورة")}<div class="flex flex-wrap gap-2">${SEGS.map(k => chip((st.seg || "") === k, `nzStudio.set('seg','${k}')`, k === "none" ? "بدون" : k || "تلقائي")).join("")}</div></div>` : look() === "glass" && state.dbTab !== "pstats" ? "" : `<div>${lab("شارة أسفل الصورة")}<div class="flex flex-wrap gap-2">${[["", "بدون"], ["round", "رقم الجولة"], ["season", "الموسم"]].map(([k, t]) => chip(tagMode() === k, `nzStudio.set('tag','${k}')`, t)).join("")}</div></div>`}
      <div class="flex flex-wrap gap-2">${Object.entries(SIZES).map(([k, v]) => chip(st.size === k, `nzStudio.set('size','${k}')`, v[2])).join("")}
        ${look() === "photo" && !isTable() ? "" : upload}</div>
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
      <div>${lab("الفترة")}<div class="flex flex-wrap gap-2">${(p.matches ? [["match", "مباراة واحدة"], ["last5", "آخر 5 مباريات"], ["season", "موسم " + p.season], ["all", "آخر 3 مواسم"], ["career", "مسيرته كاملة"]] : [["match", "مباراة واحدة"], ["last5", "آخر 5 مباريات"], ["y26", "عام 2026"], ["season", "موسم " + SEASON], ["prev", "موسم " + PREV], ["prev2", "موسم " + PREV2], ["all", "آخر 3 مواسم"], ["sum", "مجموع الـ3 مواسم"]]).map(([k, t]) => chip(st.period === k || (p.matches && k === "season" && st.period === "prev"), `nzStudio.set('period','${k}')`, t)).join("")}</div></div>
      ${st.period === "match" && mine.length ? `<div>${lab("المباراة")}${sel("nzStudio.set('match', this.value)", matchOpts(mine.map(r => r.x), (rows[0] || {}).x ? rows[0].x.m.id : ""))}</div>` : ""}
      <div class="${threeSeasons(p) || career(p) ? "hidden" : ""}">${lab(`الأرقام في الصورة (${keys.length} من ${MAX_KEYS})`)}<div class="flex flex-wrap gap-2">${METRICS.filter(m => a.n && (gk || !GK_ONLY.includes(m[0])) && (a.covered || SUMMARY_KEYS.includes(m[0]))).map(m => { const v = m[2](a); return v === "" ? "" : chip(keys.includes(m[0]), `nzStudio.key('${m[0]}')`, `${m[1]} <span dir="ltr">${v}</span>`); }).join("")}</div>
        ${st.keys ? `<button type="button" onclick="nzStudio.set('keys', null)" class="mt-3 text-xs font-bold text-[#FF8A45] underline">رجّع اختيار الموقع</button>` : ""}</div>
      ${a.n && !threeSeasons(p) && !career(p) ? `<details class="rounded-xl border border-[#34343D] px-3" ${st.open.edit ? "open" : ""} ontoggle="nzStudio.open('edit', this.open)"><summary class="py-3 text-sm font-bold cursor-pointer">تعديل الكلام والأرقام في الصورة</summary><div class="space-y-2 pb-3">${[["name", "الاسم", nameOf(p)], ["sub", "السطر تحت الاسم", periodTitle(st.period, rows)]].concat(st.period === "match" ? [] : [["bar", "الشريط الأخضر", ""]]).map(([f, t, v]) => `<label class="block text-xs text-[#A9A9B2]">${t}<input value="${esc(edited("_", f, v))}" ${f === "bar" ? `placeholder="اتركه فاضي ويبقى مثل ما هو"` : ""} oninput="nzStudio.edit('_','${f}', ${f === "bar" ? "this.value || null" : "this.value"})" class="mt-1 w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl px-3 min-h-[44px] text-sm text-white" /></label>`).join("")}${keys.map(k => `<div class="flex gap-2"><input aria-label="اسم الخانة" value="${esc(edited(k, "k", BY_KEY[k][1]))}" oninput="nzStudio.edit('${k}','k', this.value)" class="flex-1 min-w-0 bg-[#0B0B0B] border border-[#34343D] rounded-xl px-3 min-h-[44px] text-sm text-white" /><input aria-label="الرقم" dir="ltr" value="${esc(edited(k, "v", BY_KEY[k][2](a)))}" oninput="nzStudio.edit('${k}','v', this.value)" class="w-24 text-center bg-[#0B0B0B] border border-[#34343D] rounded-xl px-2 min-h-[44px] text-sm font-black text-white" /></div>`).join("")}<button type="button" onclick="nzStudio.set('edit', {})" class="text-xs font-bold text-[#FF8A45] underline min-h-[40px]">رجّع الأرقام الأصلية</button></div></details>` : ""}
      <div>${lab("النص")}<textarea id="studioText" rows="9" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(statsText())}</textarea>
        <button type="button" onclick="nzStudio.copy()" class="mt-2 w-full min-h-[44px] btn-nz-outline text-sm">نسخ النص</button></div>
      ${seasonNotes(p, st.period, a).map(t => `<p class="text-xs text-[#A9A9B2] leading-relaxed">${t}</p>`).join("")}</div>${preview()}</div>`;
  }
  const tick = ([k, x, extra, name]) => `<label class="flex items-start gap-3 py-2 cursor-pointer text-[13px] leading-relaxed text-[#D1D5DB]"><input type="checkbox" class="mt-1 w-4 h-4 accent-[#E85F12] shrink-0" ${picked([k, x, extra]) ? "checked" : ""} onchange="nzStudio.fact('${k}', this.checked)" /><span>${esc(name || x.split("\n")[0].replace(/^\S+ \| /, ""))}</span></label>`;
  function viewArticles() {
    const st = S(), f = facts(), L = appearances().matches, t = articleText();
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5">
      <div>${lab("نوع المقال")}<div class="flex flex-wrap gap-2">${ARTS.map(([k, n]) => chip(st.art === k, `nzStudio.set('art','${k}')`, n)).join("")}</div></div>
      ${st.art === "deep" ? `<div>${lab("موضوع التحليل")}<div class="flex flex-wrap gap-2">${DEEP.map(([k, n]) => chip((st.deep || "evo") === k, `nzStudio.set('deep','${k}')`, n)).join("")}</div></div>${(DEEP.find(d => d[0] === (st.deep || "evo")) || [])[2] ? `<div>${lab("اللاعب")}${playerPicker()}</div>` : ""}${st.deep === "scout" ? `<div>${lab("النادي")}${sel("nzStudio.set('club', this.value)", rivals().map(c => opt(c, c, c === rival())).join(""))}</div>` : ""}` : ""}
      ${st.art === "player" ? `<div>${lab("اللاعب")}${playerPicker()}</div><div>${lab("الفترة")}<div class="flex flex-wrap gap-2">${[["match", "آخر مباراة له"], ["last5", "آخر 5 مباريات"], ["y26", "عام 2026"], ["season", "هذا الموسم"], ["prev", "الموسم الماضي"], ["all", "الموسمين"]].map(([k, n]) => chip(st.artPeriod === k, `nzStudio.set('artPeriod','${k}')`, n)).join("")}</div></div>` : ""}
      ${st.art !== "free" && NO_SCOPE.includes(st.art) ? "" : `<div>${lab("الفترة")}<div class="flex flex-wrap gap-2">${SCOPES.filter(q => st.art !== "venue" || q[0] !== "match").map(([k, n]) => chip(st.scope === k, `nzStudio.set('scope','${k}')`, n)).join("")}</div></div>`}
      ${st.art === "match" || st.art === "free" || (!NO_SCOPE.includes(st.art) && st.scope === "match") ? `<div>${lab("المباراة")}${sel("nzStudio.set('artMatch', this.value)", matchOpts(L, st.artMatch || (L[0] && L[0].m.id)))}</div>` : ""}
      <div>${lab(`المعلومات اللي تبيها في المقال (${f.filter(picked).length} من ${f.length})`)}${st.art === "free" ? tick(f[0]) + freeGroups().map(g => `<details class="border-t border-[#34343D]" ${st.open[g[0]] ? "open" : ""} ontoggle="nzStudio.open('${g[0]}', this.open)"><summary class="py-3 text-sm font-bold cursor-pointer">${g[1]} (${g[2].filter(picked).length} من ${g[2].length})</summary>${g[2].map(tick).join("")}</details>`).join("") : `<div class="space-y-1">${f.map(tick).join("")}</div>`}
        <p id="studioTip" hidden class="text-xs text-[#FF8A45] mt-2">المعلومات كثيرة وصار الخط في الصورة صغير. خفف منها أو استخدم مقاس الستوري.</p></div>
      <div>${lab("المقال، وتقدر تعدل عليه")}<textarea id="studioText" rows="14" oninput="nzStudio.typed(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(t)}</textarea>
        <div class="flex items-center justify-between text-xs text-[#A9A9B2] mt-1"><span id="studioLen">${t.length} حرف</span>${st.text != null ? `<button type="button" onclick="nzStudio.set('text', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        <div class="grid ${st.art === "player" ? "grid-cols-2" : ""} gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ المقال</button>${st.art === "player" ? `<button type="button" onclick="nzStudio.set('seed', ${st.seed + 1})" class="min-h-[46px] btn-nz-outline text-sm">صياغة ثانية</button>` : ""}</div></div></div>${preview()}</div>`;
  }

  let typing = 0;
  // تقييم الطواحين (nz) مكان تقييم المصدر في مباريات هذا الموسم، حتى يتفق مع صفحة التشكيلة
  function ownRatings() {
    allMatches().forEach(({ m }) => { const pm = PM[pmOf(m)], lu = trueLineups(m) || {}; if (pm) ["home", "away"].forEach(d => (lu[d] || []).concat(lu[d + "Subs"] || []).forEach(l => { const r = l.nz && pm[d[0] + l.num]; if (r && r.s && r.s.rating_title) r.s.rating_title = Number(l.nz); })); });
  }
  // الأدوات المشتركة للصفحات اللي بملفات مستقلة
  const kit = () => ({ chip, lab, sel, opt, esc, preview, S, N, SEASON, METRICS, ROLE_KEYS, GK_ONLY, sum, role, squad, nameOf, sameName, appearances, evs, statLine, tweetLen, PM,
    count, ord, lastName, nG, nM, nW, nD, rec, zGoals, squadTop, nextInfo, coachOf, leagueRank, facePhoto, faceByName, faceOf, AR, pairOf, pairRows, league: () => LEAGUE, people: () => PEOPLE, SIZES, img, cover, inside, crestOf, club, rr, font, fit, wrap, base, foot, drawBars, glass, redraw: draw });
  let optaJs = null;
  const loadOpta = () => window.nzOpta ? Promise.resolve() : optaJs || (optaJs = new Promise((ok, no) => { const q = document.createElement("script"); q.src = "/assets/js/opta.js?v=4"; q.onload = ok; q.onerror = () => { optaJs = null; no(); }; document.head.appendChild(q); }));
  window.nzStudio = {
    glass,
    view(tab) {
      if (!ready) {
        if (!loading) {
          const ids = [...new Set(allMatches().map(x => pmOf(x.m)).filter(Boolean))].filter(id => !PM[id]);
          const scouts = SCOUT_IDS.map(id => fetch(`/assets/ext/scout-${id}.json`).then(r => r.ok ? r.json() : null).then(g => { if (g) GUESTS.push(g); }).catch(() => {}));
          const clubs = fetch(`/assets/ext/clubs.json?v=${APP_DATA._updatedAt || ""}`).then(r => r.ok ? r.json() : null).then(d => { if (d) CLUBS = d.clubs; }).catch(() => {});
          const past = fetch(`/assets/ext/career.json?v=${APP_DATA._updatedAt || ""}`).then(r => r.ok ? r.json() : null).then(d => { if (d) CAREER = d; }).catch(() => {});
          const faces = fetch(`/assets/ext/faces.json?v=${APP_DATA._updatedAt || ""}`).then(r => r.ok ? r.json() : null).then(d => { if (d) FACES = d; }).catch(() => {});
          const league = fetch(`/assets/ext/league.json?v=${APP_DATA._updatedAt || ""}`).then(r => r.ok ? r.json() : null).then(d => { if (d) LEAGUE = d; }).catch(() => {});
          const gone = fetch(`/assets/ext/past.json?v=${APP_DATA._updatedAt || ""}`).then(r => r.ok ? r.json() : null).then(d => { if (d) PAST = d; }).catch(() => {});
          const people = fetch(`/assets/ext/people.json?v=${APP_DATA._updatedAt || ""}`).then(r => r.ok ? r.json() : null).then(d => { if (d) PEOPLE = d; }).catch(() => {});
          const no = siteApi("tweet-no").then(r => { if (r.ok) setNo(r.data.no); }).catch(() => {});
          loading = Promise.all(scouts.concat(no, clubs, past, faces, league, people, gone, ids.map(id => fetch(`/assets/ext/pm-${id}.json`).then(r => r.ok ? r.json() : null).then(d => { if (d) PM[id] = d; }).catch(() => {})))).then(() => { ownRatings(); ready = true; loading = null; CACHE = null; render(); });
        }
        return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">نجهز أرقام المباريات...</div>`;
      }
      if (!squad().length) return `<div class="ittihad-card p-8 text-center text-sm">ما فيه لاعبين مسجلين.</div>`;
      setTimeout(draw, 0);
      return PLUG() ? PLUG().view(kit()) : tab === "cover" ? nzCover.view(kit()) : tab === "absence" ? nzAbsence.view(kit()) : tab === "preds" ? nzPreds.view({ chip, lab, sel, opt, esc, preview, S, N }) : tab === "articles" ? viewArticles() : tab === "clubs" ? viewClubs() : tab === "compare" ? viewPair() : tab === "today" ? viewToday() : tab === "tweets" ? viewTweets() : tab === "prematch" ? viewPre() : viewStats();
    },
    set(k, v) {
      const st = S(); st[k] = v;
      if (k === "player" && (st.period === "career" || (player() && player().matches && ["prev2", "sum"].includes(st.period)))) st.period = "all";
      if (["player", "period"].includes(k)) st.keys = null;
      if (k === "ca") st.pa = ""; if (k === "cb") st.pb = "";
      if (["tw", "pre", "club", "player", "span"].includes(k)) st.twText = null;
      if (k === "tag") try { localStorage.setItem("nz_img_tag", v); } catch (e) {}
      if (["player", "period", "match"].includes(k)) st.edit = {};
      if (["player", "art", "artPeriod", "artMatch", "seed", "scope", "deep", "club"].includes(k)) { st.text = null; if (k !== "seed") st.off = {}; }
      render();
    },
    bg(k) { const st = S(); st.bgs = { ...st.bgs, [tplOf()]: k }; st.photo = ""; render(); },
    // لون من ألوان نموذج الصفوف. بلا مفتاح يرجع الألوان الأصلية
    ink(k, v, done) {
      const st = S(); if (!k) st.inks = {}; else { inks()[k] = v; if (k === "bg") { st.photo = ""; if (bgOf() !== "dark") st.bgs = { ...st.bgs, rows: "green" }; } }
      try { localStorage.setItem("nz_rows_inks", JSON.stringify(st.inks)); } catch (e) {} if (!k || done) render(); else draw();
    },
    edit(k, f, v) { const st = S(), e = st.edit = st.edit || {}; (e[k] = e[k] || {})[f] = v; const t = document.getElementById("studioText"); if (t) t.value = statsText(); clearTimeout(typing); typing = setTimeout(draw, 400); },
    look(k) { const st = S(); st.looks = { ...(st.looks || {}), [state.dbTab]: k }; render(); },
    key(k) {
      const st = S(), p = player(), cur = chosenKeys(p, totals(p, st.period, rowsFor(p, st.period, st.match))).slice();
      if (cur.includes(k)) cur.splice(cur.indexOf(k), 1); else if (cur.length >= MAX_KEYS) { showToast("الصورة تكفي 12 رقم، شيل واحد أول"); return; } else cur.push(k);
      st.keys = cur; render();
    },
    fact(k, on) { const st = S(); st.off[k] = !on; st.text = null; render(); },
    open(k, on) { S().open[k] = on; },
    cmpKey(k, on) { S().cmpOn[k] = on; render(); },
    typed(v) { S().text = v; const l = document.getElementById("studioLen"); if (l) l.textContent = v.length + " حرف"; clearTimeout(typing); typing = setTimeout(draw, 400); },
    tweeted(v) { S().twText = v; const l = document.getElementById("studioLen"), n = tweetLen(v); if (l) l.textContent = tweet()[6] ? v.length + " حرف" : n + " من 280"; clearTimeout(typing); typing = setTimeout(draw, 400); },
    day(i) { const st = S(); st.day = i; st.dayPick = 0; render(); },
    dayDone(i) { const plus = S().day || 0, d = dayNo(plus), s = doneSet(plus), k = dayTweets(plus)[i].key; s.has(k) ? s.delete(k) : s.add(k); try { const o = JSON.parse(localStorage.getItem("nz_day_done") || "{}"), keep = {}; Object.keys(o).forEach(q => { if (Number(q) >= dayNo(-2)) keep[q] = o[q]; }); keep[d] = [...s]; localStorage.setItem("nz_day_done", JSON.stringify(keep)); } catch (e) {} render(); },
    noAsk(i) { const q = i >= 0 && dayTweets(S().day || 0)[i]; S().noAsk = q ? q.key : ""; render(); },
    noOpen(on) { S().noOpen = on; },
    async tweetNo(i, why) { const q = dayTweets(S().day || 0)[i]; if (!q) return; if (await saveNo({ key: q.key, kind: q.kind, label: q.label, text: q.text, why })) { S().noAsk = ""; showToast("انشالت، وما ترجع لك"); } render(); },
    async tweetBack(key) { if (await saveNo({ key, undo: true })) showToast("رجعت"); render(); },
    dayKind(k) { const st = S(); st.dayMode = k; st.dayPick = 0; render(); },
    dayTyped(i, v) { const st = S(), q = dayTweets(st.day || 0)[i]; (st.dayEdit = st.dayEdit || {})[`${dayNo(st.day || 0)}:${q.key}`] = v; const l = document.getElementById("dayLen" + i); if (l) { l.textContent = tweetLen(v) + " من 280"; l.style.color = tweetLen(v) > 280 ? "#F87171" : ""; } if (st.dayPick === i) { clearTimeout(typing); typing = setTimeout(draw, 400); } },
    dayImage(i) { S().dayPick = i; const l = document.getElementById("dayPicked"); if (l) l.textContent = `صورة التغريدة ${i + 1}`; draw(); const b = document.getElementById("dayPreview"); if (b) b.scrollIntoView({ block: "start", behavior: "smooth" }); },
    post(id) { const el = document.getElementById(id || "studioText"); if (el) window.open("https://x.com/intent/post?text=" + encodeURIComponent(el.value.replace(/\u200c/g, "")), "_blank", "noopener"); },
    photo(input, key) {
      const f = input.files && input.files[0]; if (!f) return;
      const r = new FileReader(); r.onload = () => { S()[key || "photo"] = r.result; render(); }; r.readAsDataURL(f);
    },
    async copy(id) {
      const el = document.getElementById(id || "studioText"); if (!el) return;
      try { await navigator.clipboard.writeText(el.value.replace(/\u200c/g, "")); } catch (e) { el.select(); try { document.execCommand("copy"); } catch (x) {} }
      showToast("انتسخ النص");
    },
    async download() {
      await draw();
      const cv = document.getElementById("studioCanvas"), st = S(); if (!cv) return;
      const name = `najdzulfi-${state.dbTab === "articles" ? st.art : state.dbTab === "compare" ? `players-${st.pa}-${st.pb}` : PLUG() ? `${state.dbTab}-${PLUG().name()}` : state.dbTab === "absence" ? `absences-${nzAbsence.name()}` : state.dbTab === "cover" ? `match-${nzCover.name()}` : state.dbTab === "preds" ? `predictions-${st.pr || "lead"}` : state.dbTab === "today" ? `today-${(st.dayPick || 0) + 1}` : isTw() ? `${state.dbTab === "prematch" ? "prematch" : "tweet"}-${tweet()[0]}` : state.dbTab === "clubs" ? "zulfi-vs-" + ((tableRow(st.club) || {}).clubEn || "club").replace(/\s+/g, "-").toLowerCase() : st.player}-${st.size}.png`;
      try {
        cv.toBlob(b => {
          if (!b) { showToast("تعذر تجهيز الصورة"); return; }
          const a = document.createElement("a"); a.href = URL.createObjectURL(b);
          a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); showToast("نزلت الصورة");
        }, "image/png");
      } catch (e) { showToast("تعذر تجهيز الصورة"); }
    },
    _test: { NUMS, numPool, airy, squad, nameOf, plan, fanPool, dayGame, dayNo, parse, look, lookText, plainText, recPool, recs, nowPool, isBreak, around, dayTweets, dayPool, twCard, exZulfi, faceByName, RARE, spans, DEEP, TW, tweetLen, gains, pairText, pairRows, leagueRank, league: () => LEAGUE, seasonsOf, totals, playedBy, seasonNotes, chosenKeys, metrics: METRICS, ARTS, SCOPES, CMP, rivals, cmpData, cmpText, factsOf, articleText, halfScore, clubs: () => CLUBS, appearances, rowsFor, sum, squad, facts, artPlayer, artMatch, S, nameOf, statsText, draw }
  };
})();
