// تغطية المباراة: أرقام الفريقين واللاعبين وقت اللعب وبعده. يُحمَّل في الصفحة الخاصة فقط
// المصدر: لقطات الخادم (/api/live) وقت المباراة، ومباريات data.json بعد نهايتها
(function () {
  const ZULFI = "الزلفي";
  let U = null, LIVE = {}, asked = {}, timer = 0;
  // أسماء أرقام الفريقين كما في data.json
  const EN = { "Ball possession": "الاستحواذ", "Expected goals (xG)": "الأهداف المتوقعة (xG)", "Total shots": "إجمالي التسديدات", "Shots on target": "التسديدات على المرمى", "Shots off target": "تسديدات خارج المرمى", "Blocked shots": "تسديدات متصدة", "Big chances": "فرص محققة", "Big chances missed": "فرص محققة ضائعة",
    "Passes": "التمريرات", "Accurate passes": "التمريرات الصحيحة", "Touches in opposition box": "لمسات داخل منطقة الخصم", "Corners": "الركنيات", "Offsides": "التسلل", "Fouls committed": "الأخطاء", "Yellow cards": "بطاقات صفراء", "Red cards": "بطاقات حمراء", "Keeper saves": "تصديات الحارس", "Tackles": "الافتكاكات",
    "Interceptions": "الاعتراضات", "Clearances": "التشتيتات", "Accurate crosses": "عرضيات صحيحة", "Accurate long balls": "تمريرات طويلة صحيحة", "Aerial duels won": "صراعات هوائية ناجحة", "Blocks": "تصديات دفاعية (بلوك)", "Duels won": "صراعات ثنائية ناجحة", "Ground duels won": "صراعات أرضية ناجحة", "Hit woodwork": "تسديدات في القائم/العارضة",
    "Opposition half": "تمريرات في نصف ملعب الخصم", "Own half": "تمريرات في نصف الملعب", "Shots inside box": "تسديدات داخل المنطقة", "Shots outside box": "تسديدات خارج المنطقة", "Successful dribbles": "مراوغات ناجحة", "Throws": "رميات تماس" };
  // [الاسم في البيانات، الاسم في الصورة، يظهر من البداية]
  const TEAM = [["الاستحواذ", "الاستحواذ", 1], ["إجمالي التسديدات", "التسديدات", 1], ["التسديدات على المرمى", "تسديدات على المرمى", 1], ["فرص محققة", "فرص محققة", 1], ["لمسات داخل منطقة الخصم", "لمسات داخل المنطقة", 1], ["التمريرات الصحيحة", "التمريرات الصحيحة", 1], ["الركنيات", "الركنيات", 1], ["الافتكاكات", "التدخلات", 1], ["صراعات ثنائية ناجحة", "الالتحامات الناجحة", 1],
    ["الأهداف المتوقعة (xG)", "الأهداف المتوقعة"], ["فرص محققة ضائعة", "فرص محققة ضائعة"], ["تسديدات داخل المنطقة", "تسديدات داخل المنطقة"], ["تسديدات خارج المنطقة", "تسديدات خارج المنطقة"], ["تمريرات في نصف ملعب الخصم", "تمريرات في نصف ملعب الخصم"], ["تمريرات طويلة صحيحة", "الكرات الطويلة الناجحة"], ["عرضيات صحيحة", "العرضيات الناجحة"], ["مراوغات ناجحة", "المراوغات الناجحة"], ["صراعات هوائية ناجحة", "الالتحامات الهوائية"],
    ["الاعتراضات", "الاعتراضات"], ["التشتيتات", "التشتيت"], ["تصديات الحارس", "تصديات الحارس"], ["الأخطاء", "الأخطاء"], ["التسلل", "التسلل"], ["بطاقات صفراء", "بطاقات صفراء"], ["بطاقات حمراء", "بطاقات حمراء"]];
  const GROUPS = [["all", "الفريق كامل"], ["def", "خط الدفاع"], ["mid", "خط الوسط"], ["att", "خط الهجوم"], ["xi", "الأساسيين"], ["sub", "البدلاء"]];
  const GROUP_KEYS = { all: ["goals", "shots", "sot", "chances", "passpct", "duels", "tackles", "inter", "recov"], def: ["tackles", "inter", "clear", "blocks", "duels", "aerial", "recov", "passpct"], mid: ["goals", "assists", "chances", "passpct", "third", "duels", "tackles", "recov"], att: ["goals", "assists", "shots", "sot", "chances", "box", "drib", "duels"] };
  // المتوفر للاعب لما المصدر ما ينزّل إلا التقييم مع التشكيلة
  const LITE = ["rating", "minutes", "goals", "assists"], LITE_NOTE = "المصدر منزّل للاعبين في هذي المباراة التقييم فقط. الدقائق والأهداف والصناعة محسوبة من الأحداث.";
  const n0 = v => parseFloat(v) || 0, bare = v => String(v).replace(/ \(.*\)$/, ""), minOf = e => parseInt(e.min, 10) || 0;

  // ---------- جلب اللقطات
  const planOf = () => (LIVE[""] || {}).plan || {}, liveNow = () => { const s = (LIVE[""] || {}).state || {}, p = planOf(); return p.id && !p.ended && s.match === p.id && ["1H", "HT", "2H"].includes(s.phase); };
  const near = () => { const p = planOf(), d = Date.now() - p.ko; return p.id && !p.done && d > -10 * 6e4 && d < 3.5 * 36e5; };
  async function load(id) {
    asked[id] = Date.now();
    const res = await siteApi("live" + (id ? "?m=" + id : "")).catch(() => null), d = res && res.ok ? res.data : null;
    const old = LIVE[id]; LIVE[id] = d || old || { off: 1 };
    if (d && d.match) LIVE[d.match] = d;
    // لا نعيد الرسم والمستخدم يكتب
    const same = old && d && JSON.stringify(old.state) === JSON.stringify(d.state) && (old.marks || []).join() === (d.marks || []).join();
    if (state.dbTab === "cover" && !same && (document.activeElement || {}).id !== "studioText") render();
  }
  function keepFresh() {
    if (timer) return;
    timer = setInterval(() => { if (state.view !== "db" || state.dbTab !== "cover") { clearInterval(timer); timer = 0; return; } if (!document.hidden && (near() || liveNow())) load(""); }, 60000);
  }

  // ---------- المباريات
  function matches() {
    const l = U.appearances().matches.filter(x => x.hasStats || (x.m.matchStats || []).length), p = planOf(), t = LIVE[""] || {};
    if (p.id && (t.marks || []).length && !l.some(x => String(x.m.fotmobId) === p.id)) {
      const home = p.home === ZULFI, n = APP_DATA.nextMatch || {}, std = String(n.fotmobId) === p.id ? n.stadium || "" : "";
      l.unshift({ live: 1, m: { id: "live-" + p.id, fotmobId: p.id, home: p.home, away: p.away, date: (n.dateText || "").split(" | ")[0], stadium: std }, home, side: home ? "home" : "away", opp: home ? p.away : p.home, round: (/الجولة\s*(\d+)/.exec(std) || [])[1] || "", team: [] });
    }
    return l;
  }
  const curMatch = () => { const l = matches(); return l.find(x => x.m.id === U.S().cvMatch) || l[0]; };

  // ---------- الفترات: كل فترة فيها أرقام الفريقين واللاعبين والأحداث والنتيجة عند نهايتها
  const arStats = l => (l || []).map(r => ({ name: EN[r.name] || r.name, home: r.home, away: r.away }));
  const minus = (a, b) => a.filter(r => r.name !== "الاستحواذ").map(r => { const q = b.find(z => z.name === r.name) || { home: 0, away: 0 }, f = k => String(Math.max(0, Math.round((n0(r[k]) - n0(q[k])) * 100) / 100)); return { name: r.name, home: f("home"), away: f("away") }; });
  function minusPlayers(a, b) {
    const out = {};
    Object.entries(a).forEach(([k, r]) => {
      const q = (b[k] || { s: {} }).s, s = {};
      Object.entries(r.s).forEach(([i, v]) => { if (i === "rating_title") return; const o = q[i]; s[i] = Array.isArray(v) ? v.map((z, j) => Math.max(0, z - (Array.isArray(o) ? o[j] : 0))) : Math.max(0, v - (Number(o) || 0)); });
      if (s.minutes_played > 0) out[k] = { ...r, s };
    });
    return out;
  }
  const byId = id => id && U.squad().find(p => String(p.fotmobId || "") === String(id));
  const nameBy = (id, raw) => { const p = byId(id); return p ? U.nameOf(p) : U.sameName(raw || ""); };
  function frames(x) {
    const T = (LIVE[String(x.m.fotmobId || "")] || {}).snaps || {}, out = [], ph = U.PM[x.m.fotmobId] || {}, half = m => minOf(m) <= 45 ? 1 : 2;
    const evT = s => (s.events || []).map(e => ({ ...e, name: nameBy(e.id, e.name), assist: e.assist && nameBy(e.assistId, e.assist), out: e.out && nameBy(e.outId, e.out) }));
    const full = !x.live && (x.m.matchStats || []).length > 0, last = T.FT || T.now, EV = full ? U.evs(x) : last ? evT(last) : [], starters = s => ({ home: new Set(s.xi.home.map(p => p.num)), away: new Set(s.xi.away.map(p => p.num)) });
    const snap = (k, s, label, more) => out.push({ k, label, hs: s.hs, as: s.as, team: arStats(s.stats), P: s.players, lite: s.lite, xi: starters(s), ev: evT(s), snap: s, ...more });
    const running = T.now && T.now.phase !== "FT" && !full;
    if (running && T.now.phase !== "pre") snap("now", T.now, T.now.phase === "HT" ? "الآن: بين الشوطين" : `الآن: الدقيقة ${T.now.min}`, { words: T.now.phase === "HT" ? "الشوط الأول" : `حتى الدقيقة ${T.now.min}` });
    if (full) out.push({ k: "FT", label: "كامل المباراة", hs: Number(x.m.hs), as: Number(x.m.as), team: x.m.matchStats, P: ph, ev: EV });
    else if (T.FT) snap("FT", T.FT, "كامل المباراة");
    const goals = f => EV.filter(e => e.type === "goal" && f(e)), at1 = goals(e => half(e) === 1), H = x.m.matchHalves || {}, known = full && goals(() => true).length === Number(x.m.hs) + Number(x.m.as);
    const h1 = T.HT || null, s1 = h1 ? [h1.hs, h1.as] : known ? [at1.filter(e => e.side === "home").length, at1.filter(e => e.side === "away").length] : [];
    const team1 = H.first || arStats(h1 && (h1.first.length ? h1.first : h1.stats)), end = out.find(f => f.k === "FT") || (running && T.now.phase === "2H" ? out[0] : null);
    if (team1.length) out.push({ k: "H1", label: "الشوط الأول", hs: s1[0], as: s1[1], team: team1, P: h1 ? h1.players : null, lite: h1 && h1.lite, xi: h1 && starters(h1), ev: EV.filter(e => half(e) === 1), late: h1 && h1.late });
    const team2 = H.second || arStats(last && last.phase !== "HT" ? last.second : []);
    if (team2.length && end) out.push({ k: "H2", label: end.k === "now" ? "الشوط الثاني إلى الآن" : "الشوط الثاني", hs: end.hs, as: end.as, team: team2, P: h1 && Boolean(h1.lite) === Boolean(end.lite) ? minusPlayers(end.P || {}, h1.players) : null, lite: end.lite, xi: end.xi, ev: EV.filter(e => half(e) === 2), part: 1 });
    const seq = ["15", "30", "HT", "60", "75", "FT"].filter(k => T[k]);
    ["15", "30", "60", "75"].filter(k => T[k]).forEach(k => snap("u" + k, T[k], `حتى الدقيقة ${k}`));
    // كل ربع ساعة لحاله: الفرق بين لقطتين ورا بعض
    const from = { 15: 0, 30: 15, HT: 30, 60: 45, 75: 60, FT: 75 }, prev = { 30: "15", HT: "30", 60: "HT", 75: "60", FT: "75" };
    seq.forEach(k => { const b = T[prev[k]], s = T[k]; if (!b) return; const to = { HT: 45, FT: 90 }[k] || Number(k), lo = from[k]; out.push({ k: "q" + k, label: `من الدقيقة ${lo} إلى ${to}`, hs: s.hs, as: s.as, team: minus(arStats(s.stats), arStats(b.stats)), P: Boolean(s.lite) === Boolean(b.lite) ? minusPlayers(s.players, b.players) : null, lite: s.lite, xi: starters(s), ev: evT(s).filter(e => { const n = b.events.length; return s.events.length > n && !b.events.some(q => q.min === e.min && q.type === e.type && q.id === e.id); }), part: 1 }); });
    return out;
  }
  const curFrame = x => { const l = frames(x); return l.find(f => f.k === U.S().cvFrame) || l[0]; };

  // ---------- لاعبو الفترة: صف لكل لاعب لعب فيها
  function rowsOf(x, f, side) {
    if (!f.P) return [];
    const us = side === x.side, pre = side === "home" ? "h" : "a", lu = trueLineups(x.m) || {}, ga = side === "home" ? f.as : f.hs;
    return Object.entries(f.P).filter(([k, r]) => k[0] === pre && r.s && r.s.minutes_played).map(([k, r]) => {
      const num = k.slice(1), first = (lu[side] || []).find(q => String(q.num) === num), l = first || (lu[side + "Subs"] || []).find(q => String(q.num) === num), t = us && !x.live && x.team.find(q => q.s === (U.PM[x.m.fotmobId] || {})[k] && q.s);
      const p = us ? byId(r.id) || (t && t.p) || U.squad().find(q => l && U.nameOf(q) === U.sameName(l.name)) || null : null;
      return { k, num, p, name: p ? U.nameOf(p) : U.sameName(r.name || (l && l.name) || num), start: f.xi ? f.xi[side].has(num) : Boolean(first), gk: r.gk, s: r.s, played: true, x: { ga: ga == null ? 1 : ga } };
    }).sort((a, b) => b.start - a.start || (b.s.rating_title || 0) - (a.s.rating_title || 0));
  }
  const other = s => s === "home" ? "away" : "home", metric = k => U.METRICS.find(m => m[0] === k), rate = r => r.s.rating_title ? Number(r.s.rating_title).toFixed(1) : "";
  const roleOf = r => r.gk ? "gk" : r.p ? U.role(r.p) : "";
  const inGroup = (r, g) => g === "all" || (g === "xi" ? r.start : g === "sub" ? !r.start : roleOf(r) === g);
  const groupRows = (x, f) => rowsOf(x, f, x.side).filter(r => inGroup(r, U.S().cvGroup || "all"));
  function pickPlayer(x, f) { const a = rowsOf(x, f, x.side), l = a.concat(rowsOf(x, f, other(x.side))); return l.find(r => r.k === U.S().cvPlayer) || a.slice().sort((p, q) => (q.s.rating_title || 0) - (p.s.rating_title || 0))[0] || l[0]; }

  // ---------- العناوين
  const score = (x, f) => f.hs == null ? "" : `${x.m.home} ${f.hs}-${f.as} ${x.m.away}`;
  const when = f => f.words || f.label.replace(/^الآن: /, ""), sub = (x, f) => [when(f), score(x, f)].filter(Boolean).join("، ");
  const showable = (f, r) => !(r[1] === "" || (n0(r[1]) === 0 && !/^0?[1-9]/.test(r[1])));
  // أرقام مجموعة صفوف من قائمة مفاتيح. الصفر يظهر فقط لو طلبه المستخدم
  function numbers(rows, keys, f, chosen) {
    const a = U.sum(rows);
    if (f.lite) keys = LITE.filter(k => !chosen || keys.includes(k));
    return keys.map(k => metric(k)).filter(Boolean).map(m => [m[1].replace("متوسط التقييم", rows.length > 1 ? "متوسط التقييم" : "التقييم"), String(m[2](a)), m[0]]).filter(r => r[1] !== "" && (chosen || (r[1] !== "0" && !/^0\//.test(r[1]))));
  }
  const teamRows = f => { const on = U.S().cvOn || {}, l = TEAM.map(([k, t, d]) => { const r = f.team.find(q => q.name === k); return r && { k, t, on: on[k] === undefined ? Boolean(d) : on[k], home: bare(r.home), away: bare(r.away) }; }).filter(Boolean); return l; };

  // المباراة القادمة وترتيب الطرفين قبلها
  const nextM = () => { const n = APP_DATA.nextMatch || {}; return n.home ? { n, opp: n.home === ZULFI ? n.away : n.home, round: (/الجولة\s*(\d+)/.exec(n.stadium || "") || [])[1] || "" } : null; };
  const TOPICS = [
    ["duel", "الفريقين", (x, f) => ({ h: `📊 | أرقام ${x.m.home} × ${x.m.away}`, s: sub(x, f), rows: teamRows(f).filter(r => r.on).map(r => [r.t, `${r.home} | ${r.away}`]) })],
    ["halves", "الشوط الأول ضد الثاني", x => {
      const l = frames(x), a = l.find(f => f.k === "H1"), b = l.find(f => f.k === "H2"); if (!a || !b) return { h: `⏱️ | ${ZULFI} بين الشوطين`, rows: [], p: ["تطلع هذي المقارنة بعد ما يبدأ الشوط الثاني وتوصل أرقامه."] };
      const A = teamRows(a), B = teamRows(b); return { h: `⏱️ | ${ZULFI} بين الشوطين أمام ${x.opp}`, s: score(x, b), rows: A.filter(r => r.on && B.some(q => q.k === r.k)).map(r => [r.t, `${r[x.side]} | ${B.find(q => q.k === r.k)[x.side]}`]) };
    }],
    ["player", "لاعب", (x, f) => {
      const r = pickPlayer(x, f); if (!r) return { h: "👤 | أداء لاعب", s: sub(x, f), rows: [], p: [noPlayers(f)] };
      const st = U.S(), us = r.k[0] === (x.side === "home" ? "h" : "a"), ro = roleOf(r) || "mid", keys = st.cvKeys || ["rating", ...U.ROLE_KEYS[ro].filter(k => k !== "clean")];
      return { h: `👤 | أداء ${r.name} أمام ${us ? x.opp : ZULFI}`, s: sub(x, f), rows: numbers([r], keys, f, Boolean(st.cvKeys)) };
    }],
    ["group", "مجموعة", (x, f) => {
      const g = GROUPS.find(q => q[0] === (U.S().cvGroup || "all")), rows = groupRows(x, f); if (!rows.length) return { h: `👥 | أداء ${g[1]}`, s: sub(x, f), rows: [], p: [f.P && Object.keys(f.P).length ? "ما لعب أحد من هذي المجموعة في هذي الفترة." : noPlayers(f)] };
      const rated = rows.filter(rate).sort((a, b) => b.s.rating_title - a.s.rating_title), nums = numbers(rows, GROUP_KEYS[g[0]] || GROUP_KEYS.all, f).slice(0, 8);
      const who = { all: `لاعبي ${ZULFI}`, xi: `أساسيي ${ZULFI}`, sub: `بدلاء ${ZULFI}` }[g[0]] || `${g[1].replace("خط ال", "خط ")} ${ZULFI}`;
      return { h: `👥 | أداء ${who} أمام ${x.opp}`, s: sub(x, f), blocks: [["الأرقام مجموعة", nums], [rated.length ? "التقييمات" : "اللاعبين والدقائق", rated.length ? rated.slice(0, 8).map(r => [r.name, rate(r)]) : rows.slice(0, 8).map(r => [r.name, String(r.s.minutes_played)])]] };
    }],
    ["stars", "الأبرز", (x, f) => {
      const L = rowsOf(x, f, x.side); if (!L.length) return { h: `⭐ | الأبرز في ${ZULFI}`, s: sub(x, f), rows: [], p: [noPlayers(f)] };
      const g = (r, k) => { const v = r.s[k]; return Number(Array.isArray(v) ? v[0] : v) || 0; }, out = [];
      [["الأعلى تقييمًا", r => n0(rate(r))], ["الأكثر تمريرًا صحيحًا", r => g(r, "accurate_passes")], ["الأكثر صناعة للفرص", r => g(r, "chances_created")], ["الأكثر تسديدًا", r => g(r, "total_shots")], ["الأكثر لمسًا للكرة", r => g(r, "touches")], ["الأكثر فوزًا بالالتحامات", r => g(r, "duel_won")], ["الأكثر استعادة للكرة", r => g(r, "recoveries")], ["الأكثر تدخلًا واعتراضًا", r => g(r, "tackles") + g(r, "interceptions")], ["الأكثر تشتيتًا", r => g(r, "clearances")], ["تصديات الحارس", r => g(r, "saves")]].forEach(([t, fn]) => {
        const v = Math.max(...L.map(fn)), w = L.filter(r => fn(r) === v); if (v > 0 && w.length < 3) out.push([t, `${w.map(r => r.name).join(" و")} (${t === "الأعلى تقييمًا" ? v.toFixed(1) : v})`]);
      });
      return { h: `⭐ | أبرز لاعبي ${ZULFI} أمام ${x.opp}`, s: sub(x, f), rows: out };
    }],
    ["events", "الأحداث", (x, f) => {
      const W = { goal: "⚽️", yellow: "🟨", red: "🟥", sub: "🔄" }, team = e => e.side === "home" ? x.m.home : x.m.away, l = f.ev.filter(e => (U.S().cvSubs || e.type !== "sub"));
      return { h: `📝 | أحداث ${x.m.home} × ${x.m.away}`, s: sub(x, f), lines: l.map(e => `${W[e.type]} د${e.min} ${e.type === "sub" ? `دخول ${e.name} مكان ${e.out}` : e.name}${e.note === "own" ? " بالخطأ في مرماه" : e.note === "pen" ? " من ركلة جزاء" : ""}${e.assist ? `، صناعة ${e.assist}` : ""} (${team(e)})`), p: l.length ? [] : ["ما فيه أحداث مسجلة في هذي الفترة."] };
    }],
    ["story", "ملخص كتابي", (x, f) => {
      const y = { ...x, m: { ...x.m, matchStats: f.team } }, L = rowsOf(x, f, x.side).filter(rate).sort((a, b) => b.s.rating_title - a.s.rating_title)[0], z = f.ev.filter(e => e.type === "goal" && e.side === x.side && e.note !== "own"), T = ["pos", "shots", "big", "pass", "duel", "save"].map(k => U.statLine(k, [y])).filter(Boolean);
      const sc = z.length ? `سجل ${z.length > 1 ? "أهداف" : "هدف"} ${ZULFI} ${z.map(e => `${e.name} (د${e.min})`).join("، ")}` : "";
      return { h: `📝 | ${ZULFI} أمام ${x.opp}`, s: sub(x, f), p: [sc, ...T, L && `الأعلى تقييمًا في ${ZULFI} ${L.name} بتقييم ${rate(L)}`].filter(Boolean).map(t => t + ".") };
    }],
    ["table", "جدول الدوري قبل المباراة", () => {
      const q = nextM(), L = APP_DATA.standings || []; if (!q) return { h: "📊 | ترتيب دوري الأولى", rows: [], p: ["ما فيه مباراة قادمة مسجلة."] };
      return { h: `📊 | ترتيب دوري الأولى قبل لقاء ${q.n.home} × ${q.n.away}`, s: q.round ? `الجولة ${q.round}` : "", teams: [q.n.home, q.n.away], rows: L.filter(r => [ZULFI, q.opp].includes(r.club)).map(r => [r.club, `المركز ${r.pos} برصيد ${U.N.point(Number(r.pts))}`]) };
    }]
  ];
  const noPlayers = f => f.k === "H1" || f.k === "H2" ? "ما فيه أرقام للاعبين في هذا الشوط: يا إن المصدر ما نزّلها، أو إن المباراة ما انلقطت وقت اللعب." : "المصدر ما نزّل أرقام اللاعبين لهذي الفترة إلى الآن.";
  const topic = () => TOPICS.find(t => t[0] === U.S().cv) || TOPICS[0], blocksOf = d => d.blocks || [["", d.rows || []]];
  function build() {
    const x = curMatch(), f = x && curFrame(x); if (!f) return "";
    const d = topic()[2](x, f); if (d.p && d.p[0] === noPlayers(f)) return ""; // تنبيه لك، مو كلام ينشر
    const tags = "#" + (d.teams || [x.m.home, x.m.away]).map(c => c.replace(/\s+/g, "_")).join("_");
    return [d.h + (d.s ? "\n" + d.s : ""), ...(d.lines && d.lines.length ? [d.lines.join("\n")] : []), ...blocksOf(d).filter(b => b[1].length).map(([h, r]) => (h ? h + ":\n" : "") + r.map(q => `▪️ ${q[0]}: ${q[1]}`).join("\n")), ...(d.p || []), `${tags} | #طواحين_نجد`].join("\n\n").replace(/([A-Za-z]+)(?=[^A-Za-z\n]*\d)/g, "$1\u200f");
  }
  const text = () => { const st = U.S(); return st.cvText != null ? st.cvText : build(); };
  function set(k, v) { const st = U.S(); st.cvText = null; st[k] = v; if (["cvMatch", "cvFrame"].includes(k) && k === "cvMatch") { st.cvFrame = ""; st.cvPlayer = ""; } if (["cvMatch", "cvPlayer"].includes(k)) st.cvKeys = null; render(); }
  function stat(k) { const x = curMatch(), r = teamRows(curFrame(x)).find(q => q.k === k), st = U.S(); set("cvOn", { ...(st.cvOn || {}), [k]: !(r && r.on) }); }
  function key(k) {
    const x = curMatch(), f = curFrame(x), r = pickPlayer(x, f), st = U.S(), now = (st.cvKeys || numbers([r], ["rating", ...U.ROLE_KEYS[roleOf(r) || "mid"].filter(q => q !== "clean")], f).map(q => q[2])).slice();
    if (now.includes(k)) now.splice(now.indexOf(k), 1); else if (now.length >= 10) { showToast("الصورة تكفي 10 أرقام، شيل واحد أول"); return; } else now.push(k);
    set("cvKeys", now);
  }
  function typed(v) { U.S().cvText = v; const l = document.getElementById("cvLen"); if (l) l.textContent = U.tweetLen(v) + " من 280"; clearTimeout(typed.t); typed.t = setTimeout(nzStudio._test.draw, 400); }
  // للصورة: طرفا المواجهة، أو صورة اللاعب
  function duo() { const x = curMatch(), k = topic()[0]; return !x ? null : k === "duel" ? [x.m.home, x.m.away].map(n => ({ n, club: n, logo: n === x.m.home ? x.m.homeLogo : x.m.awayLogo })) : k === "halves" ? [{ n: "الشوط الأول" }, { n: "الشوط الثاني" }] : null; }
  function who() { const x = curMatch(), f = x && curFrame(x); if (!f || topic()[0] !== "player") return null; return (pickPlayer(x, f) || {}).p || null; }

  // ---------- الواجهة
  function strip() {
    const t = LIVE[""], p = planOf(), s = (t && t.state) || {}, box = (dot, a, b) => `<div class="ittihad-card p-4 mb-5 flex items-start gap-3"><span class="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0" style="background:${dot}"></span><div class="min-w-0"><p class="text-sm font-bold">${a}</p><p class="text-xs text-[#A9A9B2] leading-relaxed mt-1">${b}</p></div></div>`;
    if (!t) return box("#6B6B78", "نشيك على أرقام المباراة...", "لحظات.");
    if (t.off || !p.id) return box("#6B6B78", "ما فيه مباراة قادمة للالتقاط", "تقدر تشتغل على المباريات السابقة من تحت.");
    const n = `${U.esc(p.home)} × ${U.esc(p.away)}`, time = ms => new Date(ms).toLocaleTimeString("ar-SA-u-nu-latn", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Riyadh" }), bad = s.errorAt && !(s.ok > s.errorAt), names = { 15: "د15", 30: "د30", HT: "بين الشوطين", 60: "د60", 75: "د75", FT: "النهاية" }, got = Object.keys(names).sort((a, b) => ["15", "30", "HT", "60", "75", "FT"].indexOf(a) - ["15", "30", "HT", "60", "75", "FT"].indexOf(b)).filter(k => (t.marks || []).includes(k)).map(k => names[k]).join("، ");
    if (bad) return box("#F87171", `المصدر ما فتح لمباراة ${n}`, `آخر محاولة ${time(s.errorAt)}. الموقع يحاول لحاله، والأرقام تنزل بعد المباراة بالطريقة العادية.`);
    if (liveNow()) return box("#22C55E", `${n} الآن: ${s.phase === "HT" ? "بين الشوطين" : `الدقيقة ${s.min}`}، ${s.hs}-${s.as}`, `آخر تحديث ${time(s.ok)}${s.lite ? "، والمنزّل للاعبين التقييم فقط" : s.players ? "" : s.stats ? "، والمصدر ما نزّل أرقام اللاعبين إلى الآن" : "، والمصدر منزّل النتيجة والأحداث فقط إلى الآن"}.${got ? ` المحفوظ: ${got}.` : ""}`);
    if (p.ended || s.phase === "FT" && s.match === p.id) return box("#22C55E", `انتهت ${n}`, `المحفوظ: ${got || "النهاية"}.`);
    return box("#E85F12", `المباراة القادمة ${n}`, `يبدأ الالتقاط لحاله ${new Date(p.ko).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Riyadh" })} ${time(p.ko)}، ويحفظ الدقائق 15 و30 وبين الشوطين و60 و75 والنهاية.`);
  }
  function view(u) {
    U = u; const { chip, lab, sel, opt, esc } = u, st = u.S(); keepFresh();
    if (!asked[""] || (near() && Date.now() - asked[""] > 55000)) load("");
    const L = matches(), x = curMatch(); if (!x) return strip() + `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">ما فيه مباريات بأرقام مسجلة.</div>`;
    const id = String(x.m.fotmobId || ""); if (id && !asked[id] && LIVE[""] && LIVE[""].match !== id) load(id);
    const F = frames(x), f = curFrame(x), t = topic(), k = t[0], d = f ? t[2](x, f) : { h: "", rows: [] }, txt = text(), pr = k === "player" && f && pickPlayer(x, f), chosen = pr && (st.cvKeys || numbers([pr], ["rating", ...U.ROLE_KEYS[roleOf(pr) || "mid"].filter(q => q !== "clean")], f).map(q => q[2]));
    const row = q => { const v = q[1].split(" | "); return v.length === 2 ? `<div class="grid grid-cols-[60px_1fr_60px] items-center gap-2 p-2.5 rounded-xl bg-[#212127] border border-[#34343D] text-center"><b class="text-base text-[#FF7A2E]" dir="ltr">${esc(v[0])}</b><span class="text-[13px] font-bold">${esc(q[0])}</span><b class="text-base text-[#FF7A2E]" dir="ltr">${esc(v[1])}</b></div>` : `<div class="flex items-center justify-between gap-3 p-2.5 px-3 rounded-xl bg-[#212127] border border-[#34343D]"><span class="text-[13px] font-bold">${esc(q[0])}</span><b class="text-sm text-[#FF7A2E]">${esc(q[1])}</b></div>`; };
    const D = u.tweetLen(txt), ends = duo();
    return strip() + `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">
      ${k === "table" ? "" : `<div>${lab("المباراة")}${sel("nzCover.set('cvMatch', this.value)", L.map(q => opt(q.m.id, `${q.m.home} × ${q.m.away}، ${q.m.date}${q.live ? " (الحالية)" : ""}`, q === x)).join(""))}</div>`}
      ${k !== "halves" && k !== "table" && F.length ? `<div>${lab("الفترة")}<div class="flex flex-wrap gap-2">${F.map(q => chip(q === f || q.k === f.k, `nzCover.set('cvFrame','${q.k}')`, q.label)).join("")}</div></div>` : ""}
      <div>${lab("وش تبي تطلع؟")}<div class="flex flex-wrap gap-2">${TOPICS.map(q => chip(q === t, `nzCover.set('cv','${q[0]}')`, q[1])).join("")}</div></div>
      ${pr ? `<div>${lab("اللاعب")}${sel("nzCover.set('cvPlayer', this.value)", [x.side, other(x.side)].map(s => `<optgroup label="${esc(s === "home" ? x.m.home : x.m.away)}">${rowsOf(x, f, s).map(r => opt(r.k, `${r.name}${rate(r) ? ` (${rate(r)})` : ""}${r.start ? "" : "، بديل"}`, r.k === pr.k)).join("")}</optgroup>`).join(""))}</div>
        <div>${lab(`الأرقام في الصورة (${chosen.length} من 10)`)}<div class="flex flex-wrap gap-2">${u.METRICS.filter(m => !["n", "clean", "contrib"].includes(m[0]) && (!f.lite || LITE.includes(m[0])) && (pr.gk || !u.GK_ONLY.includes(m[0]))).map(m => { const v = m[2](u.sum([pr])); return v === "" ? "" : chip(chosen.includes(m[0]), `nzCover.key('${m[0]}')`, `${m[0] === "rating" ? "التقييم" : m[1]} <span dir="ltr">${v}</span>`); }).join("")}</div></div>` : ""}
      ${k === "group" ? `<div>${lab("المجموعة")}<div class="flex flex-wrap gap-2">${GROUPS.map(q => chip((st.cvGroup || "all") === q[0], `nzCover.set('cvGroup','${q[0]}')`, q[1])).join("")}</div></div>` : ""}
      ${k === "duel" || k === "halves" ? `<details ${st.cvOpen ? "open" : ""} ontoggle="nzStudio._test.S().cvOpen=this.open"><summary class="text-xs font-bold text-[#FF8A45] cursor-pointer py-2">اختر الأرقام اللي تظهر</summary><div class="flex flex-wrap gap-2 mt-2">${teamRows(f).map(r => chip(r.on, `nzCover.stat('${r.k}')`, r.t)).join("")}</div></details>` : ""}
      ${k === "events" ? `<div>${chip(Boolean(st.cvSubs), `nzCover.set('cvSubs', ${!st.cvSubs})`, "إظهار التبديلات")}</div>` : ""}
      <div><h3 class="text-base font-black mb-1">${esc(d.h.replace(/^\S+ \| /, ""))}</h3>${d.s ? `<p class="text-xs text-[#A9A9B2] mb-2">${esc(d.s)}</p>` : ""}${ends ? `<div class="flex justify-between text-xs font-bold text-[#D1D5DB] mt-3"><span>${esc(ends[0].n)}</span><span>${esc(ends[1].n)}</span></div>` : ""}
        ${(d.lines || []).map(q => `<p class="text-[13px] font-bold p-2.5 px-3 mt-2 rounded-xl bg-[#212127] border border-[#34343D] leading-relaxed">${esc(q)}</p>`).join("")}
        ${blocksOf(d).filter(b => b[1].length).map(([h, r]) => `${h ? `<p class="text-xs font-bold text-[#FF8A45] mt-4 mb-2">${esc(h)}</p>` : ""}<div class="space-y-2 mt-2">${r.map(row).join("")}</div>`).join("")}
        ${(d.p || []).map(q => `<p class="text-sm text-[#D1D5DB] leading-relaxed mt-3">${esc(q)}</p>`).join("")}
        ${f && f.lite && ["player", "group", "stars"].includes(k) ? `<p class="text-xs text-[#FF8A45] mt-3">${LITE_NOTE}</p>` : ""}
        ${f && f.late ? `<p class="text-xs text-[#FF8A45] mt-3">لقطة الشوط الأول انحفظت مع بداية الشوط الثاني، فممكن تزيد أرقامها شي بسيط.</p>` : ""}
        ${k === "player" && f && f.part ? `<p class="text-xs text-[#A9A9B2] leading-relaxed mt-3">أرقام هذي الفترة محسوبة من فرق لقطتين، والمصدر ما يعطي تقييم لجزء من المباراة.</p>` : ""}</div>
      <div>${lab("التغريدة، وتقدر تعدل عليها")}<textarea id="studioText" rows="12" oninput="nzCover.typed(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(txt)}</textarea>
        <div class="flex items-center justify-between text-xs text-[#A9A9B2] mt-1"><span id="cvLen">${D} من 280</span>${st.cvText != null ? `<button type="button" onclick="nzCover.set('cvText', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ التغريدة</button><button type="button" onclick="nzStudio.post()" class="min-h-[46px] btn-nz-outline text-sm">فتحها في تويتر</button></div></div></div>${u.preview()}</div>`;
  }
  const table = () => topic()[0] === "table" ? (nextM() || {}).opp || "" : "", round = () => (table() ? nextM() : curMatch() || {}).round || "";
  window.nzCover = { view, text, round, table, set, stat, key, typed, duo, who, name: () => { const x = curMatch(), f = x && curFrame(x); return `${topic()[0]}-${f ? f.k : ""}`; }, _test: { TOPICS, GROUPS, frames, matches, rowsOf, curMatch, live: d => { LIVE = d; asked = Object.fromEntries(Object.keys(d).map(k => [k, Date.now()])); } } };
})();
