/* استوديو طواحين نجد: إحصائيات اللاعبين والمقالات. يُحمَّل من صفحة ‎#/db فقط.
   كل رقم هنا محسوب من ملفات المباريات (assets/ext/pm-…) ونتائج data.json، ولا يوجد نص بلا رقم وراءه. */
(function () {
  const ZULFI = "الزلفي", SEASON = "2026/27", PREV = "2025/26";
  const PM = {};
  // لاعبون من خارج الفريق (تحت المتابعة): يظهرون في إحصائيات اللاعبين هنا فقط، ولا يدخلون في أرقام الزلفي
  const SCOUT_IDS = ["862029"], GUESTS = [];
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
    return (pl, season) => map[norm(pl.name)] || (season === SEASON && /[a-z]/i.test(pl.name) ? num[pl.num] : null) || null;
  }
  // كل ظهور للاعب: المباراة + أرقامه فيها
  let CACHE = null;
  function appearances() {
    if (CACHE && CACHE.src === APP_DATA.results && CACHE.ps === APP_DATA.players) return CACHE;
    const find = resolver(), byId = {}, matches = official(allMatches());
    matches.forEach(x => {
      const lu = x.m.matchLineups || {}, stats = PM[pmOf(x.m)] || {};
      x.hasStats = Object.keys(stats).length > 0;
      x.team = [];
      [...(lu[x.side] || []).map(p => [p, true]), ...(lu[x.side + "Subs"] || []).map(p => [p, false])].forEach(([pl, start]) => {
        const st = stats[(x.home ? "h" : "a") + pl.num], p = find(pl, x.season);
        const row = { x, start, name: p ? nameOf(p) : pl.name, p, s: st && st.s, played: Boolean(st && st.s && st.s.minutes_played) };
        x.team.push(row);
        if (p) (byId[p.id] = byId[p.id] || []).push(row);
      });
    });
    GUESTS.forEach(g => {
      byId[g.id] = g.matches.map(m => ({ start: m.start, p: g, name: nameOf(g), s: m.s, played: true, x: { m: { id: m.id, date: m.date }, season: g.season, side: m.home ? "home" : "away", home: m.home, opp: m.opp, club: g.club,
        gf: m.gf, ga: m.ga, res: m.gf > m.ga ? "w" : m.gf < m.ga ? "l" : "d", t: parseArDateMs(m.date), round: "", hasStats: true, team: [] } }));
    });
    return CACHE = { src: APP_DATA.results, ps: APP_DATA.players, matches, byId };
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
  const GK_ONLY = ["saves", "savepct", "inbox", "conceded", "claims"];

  // ---------- الاختيارات
  function S() {
    if (!state.studio) state.studio = { period: "last5", match: "", size: "post", keys: null, photo: "", art: "player", off: {}, seed: 0, artMatch: "", artPeriod: "season", text: null };
    const st = state.studio, ap = appearances();
    if (!pool().some(p => p.id === st.player)) {
      const last = ap.matches.find(x => x.hasStats), best = last && last.team.filter(r => r.played && r.p).sort((a, b) => b.s.rating_title - a.s.rating_title)[0];
      st.player = best ? best.p.id : (squad()[0] || {}).id;
    }
    return st;
  }
  const player = () => pool().find(p => p.id === S().player);
  function rowsFor(p, period, matchId) {
    const rows = (appearances().byId[p.id] || []).filter(r => r.played);
    if (period === "match") { const r = rows.find(r => r.x.m.id === matchId) || rows[0]; return r ? [r] : []; }
    if (period === "last5") return rows.slice(0, 5);
    if (p.matches && (period === "season" || period === "prev")) return rows;
    if (period === "season") return rows.filter(r => r.x.season === SEASON);
    if (period === "prev") return rows.filter(r => r.x.season === PREV);
    return rows;
  }
  function periodTitle(period, rows) {
    const x = rows[0] && rows[0].x;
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
    const st = S(), has = k => { const v = BY_KEY[k][2](a); return v !== "" && !/^0(\/0)?$/.test(v); };
    if (st.keys) return st.keys;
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
    const out = [], a = [], L = appearances().matches, i = L.indexOf(x), st = x.m.matchStats || [], ev = x.m.matchEvents || [];
    const get = n => { const r = st.find(q => q.name === n); return r ? [x.home ? r.home : r.away, x.home ? r.away : r.home] : null; };
    out.push(["title", x.res === "w" ? `الزلفي يفوز على ${x.opp} ${x.gf}-${x.ga}` : x.res === "l" ? `الزلفي يخسر من ${x.opp} ${x.ga}-${x.gf}` : `الزلفي يتعادل مع ${x.opp} ${x.gf}-${x.ga}`]);
    out.push(["where", `${x.home ? "على أرض الطواحين" : "خارج الأرض"}${x.round ? ` في الجولة ${x.round} من دوري الأولى` : x.cup ? " في كأس الملك" : ""}، ${x.m.date}`]);
    const sc = {}; ev.filter(e => e.type === "goal" && e.side === x.side && e.note !== "own").forEach(e => (sc[e.name] = sc[e.name] || []).push(e.min + (e.note === "pen" ? " من ركلة جزاء" : "")));
    if (Object.keys(sc).length) out.push(["scorers", "سجل للزلفي: " + Object.entries(sc).map(([n, m]) => `${n} (الدقيقة ${m.join(" و")})`).join("، ")]);
    const as = [...new Set(ev.filter(e => e.type === "goal" && e.side === x.side && e.assist).map(e => e.assist))];
    if (as.length) out.push(["assists", "صناعة الأهداف: " + as.join("، ")]);
    const pos = get("الاستحواذ"), sh = get("إجمالي التسديدات"), on = get("التسديدات على المرمى");
    if (pos && sh) out.push(["stats", `استحوذ الزلفي على الكرة بنسبة ${pos[0]}، وسدد ${N.recov(Number(sh[0]))}${on && Number(on[0]) ? `، منها ${some(Number(on[0]))} على المرمى` : ""}، مقابل ${N.recov(Number(sh[1]))} ${to(x.opp)}`]);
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
  const ARTS = [["player", "مقال عن لاعب"], ["match", "ملخص مباراة"], ["preview", "قبل المباراة"], ["team", "أرقام الفريق"], ["lines", "الخطوط الدفاعية"]];
  function facts() {
    const st = S();
    if (st.art === "player") return artPlayer(player(), st.artPeriod);
    if (st.art === "match") { const L = appearances().matches; return artMatch(L.find(x => x.m.id === st.artMatch) || L[0]); }
    return st.art === "preview" ? artPreview() : st.art === "team" ? artTeam() : artLines();
  }
  function articleText() {
    const st = S();
    if (st.text != null) return st.text;
    return facts().filter(f => !st.off[f[0]]).map(f => f[1]).join("\n\n") + "\n\n#الزلفي #طواحين_نجد";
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
  const threeSeasons = p => Boolean(p.seasons) && S().period === "all";
  const career = p => S().period === "career" && p.career;
  const seasonTotals = p => { const t = k => p.seasons.reduce((a, r) => a + r[k], 0); return [N.match(t("n")), N.goalG(t("goals")), N.assist(t("assists"))]; };
  function drawSeasons(c, p, W, y, bottom, wide) {
    const bh = 76, gap = 18, n = p.seasons.length, h = Math.min(230, (bottom - y - bh - 24 - gap * (n - 1)) / n), line = seasonTotals(p).join(" · ");
    rr(c, 64, y, W - 128, bh, 24); c.fillStyle = "#E85F12"; c.fill(); fit(c, line, 32, 800, W - 190, 20); c.fillStyle = "#0B0B0E"; c.textAlign = "center"; c.fillText(line, W / 2, y + 50); y += bh + 24;
    p.seasons.forEach(r => {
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
    const st = S(), p = player(), rows = rowsFor(p, st.period, st.match), a = sum(rows), size = st.size, wide = size === "wide";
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
    } else if (rows.length) {
      const line = career(p) ? "مع كل أنديته" : `${N.match(a.n)}${a.rating ? ` · متوسط التقييم ${a.rating.toFixed(2)}` : ""}`; const bh = 76; rr(c, 64, y, W - 128, bh, 24); c.fillStyle = "#E85F12"; c.fill(); font(c, 32, 800); c.fillStyle = "#0B0B0E"; c.textAlign = "center"; c.fillText(line, W / 2, y + 50); c.textAlign = "right"; y += bh + 24;
    }
    const keys = career(p) || chosenKeys(p, a).map(k => [BY_KEY[k][1], BY_KEY[k][2](a)]).filter(k => k[1] !== ""), cols = wide ? Math.min(5, Math.max(3, Math.ceil(keys.length / 2))) : keys.length <= 4 ? 2 : 3, rn = Math.ceil(keys.length / cols), gap = 18;
    const bottom = H - (size === "story" ? 240 : 108), bw = (W - 128 - gap * (cols - 1)) / cols, bhh = Math.min(size === "story" ? 220 : 210, (bottom - y - gap * (rn - 1)) / Math.max(1, rn));
    keys.forEach((k, i) => {
      const cx = X - (i % cols) * (bw + gap) - bw, cy = y + Math.floor(i / cols) * (bhh + gap);
      rr(c, cx, cy, bw, bhh, 28); c.fillStyle = "rgba(33,33,39,.94)"; c.fill(); c.strokeStyle = "#34343D"; c.lineWidth = 2; c.stroke();
      const v = k[1]; c.textAlign = "center"; c.direction = "ltr"; fit(c, v, Math.min(72, bhh * .42), 900, bw - 30, 26); c.fillStyle = i < 2 ? "#FF7A2E" : "#fff"; c.fillText(v, cx + bw / 2, cy + bhh * .54);
      c.direction = "rtl"; fit(c, k[0], 28, 700, bw - 26, 18); c.fillStyle = "#C9C9D1"; c.fillText(k[0], cx + bw / 2, cy + bhh * .82); c.textAlign = "right";
    });
    if (!rows.length) { font(c, 38, 700); c.fillStyle = "#C9C9D1"; c.textAlign = "center"; c.fillText("ما فيه أرقام مسجلة في هذه الفترة", W / 2, y + 120); }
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
    lines.forEach(l => { c.fillStyle = "#E85F12"; rr(c, X - 6, y + 4, 6, l.length * px * 1.6 - 8, 3); c.fill(); font(c, px, 600); c.fillStyle = "#EDEDF1"; l.forEach(t => { c.fillText(t, X - 30, y + px * 1.12); y += px * 1.6; }); y += gap(); });
    foot(c, W, H, size);
  }
  let drawNo = 0;
  async function draw() {
    const cv = document.getElementById("studioCanvas"); if (!cv || !ready) return;
    const no = ++drawNo, off = document.createElement("canvas");
    try { await Promise.all([600, 700, 800, 900].map(w => document.fonts.load(`${w} 40px Cairo`, "طواحين نجد 123"))); } catch (e) {}
    await (state.dbTab === "articles" ? drawArticle(off) : drawStats(off));
    if (no !== drawNo || !cv.isConnected) return;
    cv.width = off.width; cv.height = off.height; cv.getContext("2d").drawImage(off, 0, 0);
  }

  function statsText() {
    const st = S(), p = player(), rows = rowsFor(p, st.period, st.match), a = sum(rows);
    if (career(p)) return `${nameOf(p)} | مسيرته كاملة\n\n` + p.career.map(r => `• ${r[0]}: ${r[1]}`).join("\n") + "\n\n#الزلفي #طواحين_نجد";
    if (threeSeasons(p)) return `${nameOf(p)} | آخر 3 مواسم\n\n` + p.seasons.map(r => `• ${r.season} مع ${r.club} (${r.comp}): ${[N.match(r.n), r.goals && N.goalG(r.goals), r.assists && N.assist(r.assists)].filter(Boolean).join("، ")}${r.rating === "-" ? "" : `، التقييم ${r.rating}`}`).join("\n") + "\n\n#الزلفي #طواحين_نجد";
    return `${nameOf(p)} | ${periodTitle(st.period, rows)}\n\n` + chosenKeys(p, a).filter(k => BY_KEY[k][2](a) !== "").map(k => `• ${BY_KEY[k][1]}: ${BY_KEY[k][2](a)}`).join("\n") + (a.rating ? `\n• ${a.n > 1 ? "متوسط التقييم" : "التقييم"}: ${a.rating.toFixed(a.n > 1 ? 2 : 1)}` : "") + "\n\n#الزلفي #طواحين_نجد";
  }

  // ---------- الواجهة
  const chip = (on, act, label) => `<button type="button" onclick="${act}" ${on ? 'aria-pressed="true"' : ""} class="min-h-[40px] px-3.5 rounded-xl text-xs font-bold border ${on ? "bg-[#E85F12] border-[#E85F12] text-black" : "bg-[#212127] border-[#34343D] text-[#D1D5DB] hover:border-[#E85F12]"}">${label}</button>`;
  const lab = t => `<div class="text-xs font-bold text-[#A9A9B2] mb-2">${t}</div>`;
  const sel = (act, opts) => `<select onchange="${act}" class="w-full min-h-[44px] bg-[#0B0B0B] border border-[#34343D] rounded-xl px-3 text-sm font-bold text-white">${opts}</select>`;
  const opt = (v, t, on) => `<option value="${esc(v)}" ${on ? "selected" : ""}>${esc(t)}</option>`;
  function playerPicker() {
    const st = S(), by = appearances().byId, groups = ["حراسة المرمى", "خط الدفاع", "خط الوسط", "خط الهجوم"];
    return sel("nzStudio.set('player', this.value)", groups.map(g => `<optgroup label="${g}">${squad().filter(p => p.group === g).map(p => { const n = (by[p.id] || []).filter(r => r.played).length; return opt(p.id, `${nameOf(p)}${n ? "" : " (بدون مباريات)"}`, st.player === p.id); }).join("")}</optgroup>`).join("") + (state.dbTab !== "articles" && GUESTS.length ? `<optgroup label="من خارج الفريق">${GUESTS.map(p => opt(p.id, nameOf(p), st.player === p.id)).join("")}</optgroup>` : ""));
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
  function viewStats() {
    const st = S(), p = player(), mine = (appearances().byId[p.id] || []).filter(r => r.played), rows = rowsFor(p, st.period, st.match), a = sum(rows), keys = chosenKeys(p, a), gk = role(p) === "gk";
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5">
      <div>${lab("اللاعب")}${playerPicker()}</div>
      <div>${lab("الفترة")}<div class="flex flex-wrap gap-2">${(p.matches ? [["match", "مباراة واحدة"], ["last5", "آخر 5 مباريات"], ["season", "موسم " + p.season], ["all", "آخر 3 مواسم"], ["career", "مسيرته كاملة"]] : [["match", "مباراة واحدة"], ["last5", "آخر 5 مباريات"], ["season", "موسم " + SEASON], ["prev", "موسم " + PREV], ["all", "الموسمين مع الزلفي"]]).map(([k, t]) => chip(st.period === k || (p.matches && k === "season" && st.period === "prev"), `nzStudio.set('period','${k}')`, t)).join("")}</div></div>
      ${st.period === "match" && mine.length ? `<div>${lab("المباراة")}${sel("nzStudio.set('match', this.value)", matchOpts(mine.map(r => r.x), (rows[0] || {}).x ? rows[0].x.m.id : ""))}</div>` : ""}
      <div class="${threeSeasons(p) || career(p) ? "hidden" : ""}">${lab(`الأرقام في الصورة (${keys.length} من 9)`)}<div class="flex flex-wrap gap-2">${METRICS.filter(m => (gk || !GK_ONLY.includes(m[0])) && m[0] !== "rating").map(m => { const v = m[2](a); return v === "" ? "" : chip(keys.includes(m[0]), `nzStudio.key('${m[0]}')`, `${m[1]} <span dir="ltr">${v}</span>`); }).join("")}</div>
        ${st.keys ? `<button type="button" onclick="nzStudio.set('keys', null)" class="mt-3 text-xs font-bold text-[#FF8A45] underline">رجّع اختيار الموقع</button>` : ""}</div>
      <div>${lab("النص")}<textarea id="studioText" rows="9" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(statsText())}</textarea>
        <button type="button" onclick="nzStudio.copy()" class="mt-2 w-full min-h-[44px] btn-nz-outline text-sm">نسخ النص</button></div>
      ${st.period === "all" && !p.matches ? `<p class="text-xs text-[#A9A9B2]">الأرقام المفصلة عندنا تبدأ من موسم ${PREV}، وما تشمل أنديته السابقة.</p>` : ""}</div>${preview()}</div>`;
  }
  function viewArticles() {
    const st = S(), f = facts(), L = appearances().matches, t = articleText();
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5">
      <div>${lab("نوع المقال")}<div class="flex flex-wrap gap-2">${ARTS.map(([k, n]) => chip(st.art === k, `nzStudio.set('art','${k}')`, n)).join("")}</div></div>
      ${st.art === "player" ? `<div>${lab("اللاعب")}${playerPicker()}</div><div>${lab("الفترة")}<div class="flex flex-wrap gap-2">${[["match", "آخر مباراة له"], ["last5", "آخر 5 مباريات"], ["season", "هذا الموسم"], ["prev", "الموسم الماضي"], ["all", "الموسمين"]].map(([k, n]) => chip(st.artPeriod === k, `nzStudio.set('artPeriod','${k}')`, n)).join("")}</div></div>` : ""}
      ${st.art === "match" ? `<div>${lab("المباراة")}${sel("nzStudio.set('artMatch', this.value)", matchOpts(L, st.artMatch || (L[0] && L[0].m.id)))}</div>` : ""}
      <div>${lab("المعلومات اللي تبيها في المقال")}<div class="space-y-1">${f.map(([k, x]) => `<label class="flex items-start gap-3 py-2 cursor-pointer text-[13px] leading-relaxed text-[#D1D5DB]"><input type="checkbox" class="mt-1 w-4 h-4 accent-[#E85F12] shrink-0" ${st.off[k] ? "" : "checked"} onchange="nzStudio.fact('${k}')" /><span>${esc(x.split("\n")[0])}</span></label>`).join("")}</div></div>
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
          loading = Promise.all(scouts.concat(ids.map(id => fetch(`/assets/ext/pm-${id}.json`).then(r => r.ok ? r.json() : null).then(d => { if (d) PM[id] = d; }).catch(() => {})))).then(() => { ready = true; loading = null; CACHE = null; render(); });
        }
        return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">نجهز أرقام المباريات...</div>`;
      }
      if (!squad().length) return `<div class="ittihad-card p-8 text-center text-sm">ما فيه لاعبين مسجلين.</div>`;
      setTimeout(draw, 0);
      return tab === "articles" ? viewArticles() : viewStats();
    },
    set(k, v) {
      const st = S(); st[k] = v;
      if (k === "player" && st.period === "career") st.period = "all";
      if (["player", "period"].includes(k)) st.keys = null;
      if (["player", "art", "artPeriod", "artMatch", "seed"].includes(k)) { st.text = null; if (k !== "seed") st.off = {}; }
      render();
    },
    key(k) {
      const st = S(), p = player(), cur = chosenKeys(p, sum(rowsFor(p, st.period, st.match))).slice();
      if (cur.includes(k)) cur.splice(cur.indexOf(k), 1); else if (cur.length >= 9) { showToast("الصورة تكفي 9 أرقام، شيل واحد أول"); return; } else cur.push(k);
      st.keys = cur; render();
    },
    fact(k) { const st = S(); st.off[k] = !st.off[k]; st.text = null; render(); },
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
      const name = `najdzulfi-${state.dbTab === "articles" ? st.art : st.player}-${st.size}.png`;
      try {
        cv.toBlob(b => {
          if (!b) { showToast("تعذر تجهيز الصورة"); return; }
          const a = document.createElement("a"); a.href = URL.createObjectURL(b);
          a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); showToast("نزلت الصورة");
        }, "image/png");
      } catch (e) { showToast("تعذر تجهيز الصورة"); }
    },
    _test: { appearances, rowsFor, sum, squad, facts, artPlayer, artMatch, S, nameOf, statsText, draw }
  };
})();
