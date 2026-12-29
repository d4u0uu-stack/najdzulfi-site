// تحليل دوري توقعات الطواحين: يُحمَّل في الصفحة الخاصة فقط
(function () {
  // [الجولة، الخصم، التاريخ، أهداف الزلفي، أهداف الخصم، إجابة السؤال الصحيحة، السؤال، توقعات المشاركين 1 إلى 16 «الزلفي-الخصم/إجابة السؤال»]
  const HIST = [
    [4, "هجر", "8 سبتمبر 2026", 0, 0, "", "", "2-0,2-0,3-0,3-0,2-0,3-0,3-1,1-0,2-0,1-0,2-0,2-1,1-1,2-0,2-1,3-1"],
    [5, "الطائي", "13 سبتمبر 2026", 0, 0, "", "", "1-1,1-1,2-2,1-0,1-1,1-2,1-2,2-1,3-2,0-0,1-2,1-1,1-1,2-0,0-1,1-0"],
    [6, "الرائد", "19 سبتمبر 2026", 4, 0, "", "", "3-2,2-1,2-1,3-1,1-1,2-1,3-1,1-1,2-1,0-0,2-1,1-0,1-1,2-1,2-1,1-1"],
    [7, "البكيرية", "13 أكتوبر 2026", 2, 0, "", "", "4-1,3-0,3-1,2-0,3-1,2-1,3-1,2-1,3-0,2-0,1-1,2-1,3-1,2-0,3-1,2-1"],
    [8, "العلا", "19 أكتوبر 2026", 1, 1, "", "", "1-0,1-2,2-1,1-0,1-1,1-2,2-2,1-1,1-2,0-0,2-0,3-2,2-1,2-1,2-1,1-0"],
    [9, "النجمة", "28 أكتوبر 2026", 0, 2, "", "", "4-3,2-0,2-0,1-0,1-1,2-1,2-1,1-0,2-1,1-1,3-2,3-1,1-1,2-1,2-0,3-1"],
    [10, "الجندل", "2 نوفمبر 2026", 3, 0, "3", "متى تتوقع تسجيل الهدف الأول في اللقاء؟", "2-0/2,2-1/2,3-1/1,3-0/1,1-0/3,1-0/3,1-0/3,2-0/2,2-0/2,2-0/2,2-0/2,2-0/2,1-1/2,1-1/4,2-1/2,2-1/1"],
    [11, "جدة", "6 نوفمبر 2026", 1, 1, "2", "من أول من سيسجل في اللقاء؟", "3-0/1,3-1/1,2-0/1,2-0/1,2-1/1,2-0/1,2-1/2,2-1/1,2-0/1,1-0/1,2-0/1,2-1/1,2-1/1,3-0/1,2-1/1,3-0/1"],
    [12, "الجبلين", "24 نوفمبر 2026", 1, 2, "2", "هل ينجح الزلفي في الخروج بشباك نظيفة؟", "2-1/2,1-2/2,2-1/2,2-0/1,1-1/2,2-1/2,2-1/2,0-2/2,1-1/2,0-1/2,1-0/1,2-0/1,1-1/2,2-2/2,2-1/2,2-1/2"],
    [13, "الأنوار", "30 نوفمبر 2026", 1, 0, "1", "الهدف الأول في اللقاء سيكون عن طريق؟", "3-1/1,2-0/2,2-0/1,2-0/1,1-1/1,1-1/1,2-0/2,1-1/2,2-0/2,0-0/0,1-2/1,1-1/2,2-1/2,1-2/1,1-1/2,0-2/1"],
    [14, "ضمك", "7 ديسمبر 2026", 2, 0, "1", "الهدف الأول في اللقاء سيكون عن طريق؟", "2-0/1,2-1/2,3-2/1,3-1/2,2-1/2,1-0/1,2-2/1,2-0/2,2-1/2,1-1/2,2-0/1,2-1/1,2-1/2,3-2/2,2-1/2,1-0/1"],
    [15, "الصقر", "14 ديسمبر 2026", 3, 0, "2", "من سيحصل على أول بطاقة صفراء؟", "3-0/2,3-0/2,3-0/2,2-0/2,2-0/2,3-0/2,3-1/2,3-1/2,3-0/2,2-0/2,2-0/2,1-0/2,2-0/2,2-1/2,2-0/2,3-0/1"],
    [16, "الأخدود", "22 ديسمبر 2026", 3, 2, "1", "كم هدف سيُسجل من الكرات الثابتة؟", "4-0/1,3-1/3,2-0/3,2-1/1,2-1/3,1-0/3,2-1/0,3-0/3,2-0/3,2-1/1,2-0/1,2-1/1,2-1/1,2-2/0,2-1/3,3-1/3"],
  ];
  // الجدول المنشور بعد كل جولة: رقم المشارك، دقيق، جزئي، سؤال الجولة، خاطئ، النقاط
  const TABLES = {
    4: "5,0,0,0,1,0 11,0,0,0,1,0 13,0,0,0,1,0 4,0,0,0,1,0 16,0,0,0,1,0 9,0,0,0,1,0 15,0,0,0,1,0 6,0,0,0,1,0 2,0,0,0,1,0 14,0,0,0,1,0 8,0,0,0,1,0 3,0,0,0,1,0 1,0,0,0,1,0 12,0,0,0,1,0 10,0,0,0,1,0 7,0,0,0,1,0",
    5: "10,1,0,0,1,2 2,0,1,0,1,1 5,0,1,0,1,1 13,0,1,0,1,1 1,0,1,0,1,1 3,0,1,0,1,1 12,0,1,0,1,1 16,0,0,0,2,0 7,0,0,0,2,0 11,0,0,0,2,0 8,0,0,0,2,0 15,0,0,0,2,0 4,0,0,0,2,0 9,0,0,0,2,0 14,0,0,0,2,0 6,0,0,0,2,0",
    6: "10,1,0,0,2,2 1,0,2,0,1,2 3,0,2,0,1,2 2,0,2,0,1,2 12,0,2,0,1,2 5,0,1,0,2,1 6,0,1,0,2,1 4,0,1,0,2,1 7,0,1,0,2,1 11,0,1,0,2,1 14,0,1,0,2,1 15,0,1,0,2,1 13,0,1,0,2,1 9,0,1,0,2,1 16,0,0,0,3,0 8,0,0,0,3,0",
    7: "10,2,0,0,2,4 1,0,3,0,1,3 3,0,3,0,1,3 2,0,3,0,1,3 12,0,3,0,1,3 4,1,1,0,2,3 14,1,1,0,2,3 6,0,2,0,2,2 5,0,2,0,2,2 7,0,2,0,2,2 9,0,2,0,2,2 15,0,2,0,2,2 13,0,2,0,2,2 11,0,1,0,3,1 16,0,1,0,3,1 8,0,1,0,3,1",
    8: "5,1,2,2,2,6 10,2,1,0,2,5 8,1,1,2,3,5 14,1,1,2,3,5 4,1,1,2,3,5 7,0,3,2,2,5 1,0,3,2,2,5 3,0,3,2,2,5 2,0,3,2,2,5 12,0,3,2,2,5 6,0,2,2,3,5 9,0,2,2,3,4 15,0,2,2,3,4 13,0,2,2,3,4 11,0,1,2,4,3 16,0,1,0,4,1",
    10: "5,1,3,3,3,8 7,0,4,3,3,7 4,1,2,2,4,6 10,2,2,0,3,6 8,1,2,2,4,6 1,0,4,2,3,6 14,1,1,2,5,6 3,0,4,2,3,6 2,0,4,2,3,6 12,0,4,2,3,6 6,0,3,3,4,6 9,0,3,2,4,5 15,0,3,2,4,5 13,0,3,2,5,5 11,0,2,2,5,4 16,0,2,0,5,2",
    11: "5,1,3,3,4,8 7,0,4,4,4,8 4,2,1,2,5,7 10,2,2,0,4,6 8,1,2,2,5,6 1,0,4,2,4,6 3,0,4,2,4,6 2,0,4,2,4,6 12,0,4,2,4,6 6,0,3,3,5,6 14,1,1,2,6,5 9,0,3,2,5,5 15,0,3,2,5,5 13,0,2,2,6,4 11,0,2,2,6,4 16,0,2,0,6,2",
    12: "5,1,3,4,5,9 2,1,4,3,4,9 7,0,4,5,5,9 10,2,3,1,4,8 8,1,3,3,5,8 4,2,1,2,6,7 1,0,4,3,5,7 3,0,4,3,5,7 6,0,3,4,6,7 12,0,4,2,5,6 14,1,1,3,7,6 9,0,3,3,6,6 15,0,3,3,6,6 13,0,2,3,7,5 11,0,2,2,7,4 16,0,2,1,7,3",
    13: "2,1,5,3,4,10 5,1,3,5,6,10 7,0,5,5,5,10 4,2,2,3,6,9 1,0,5,4,5,9 3,0,5,4,5,9 8,1,3,3,6,8 10,2,3,1,5,8 6,0,3,5,7,8 14,1,1,4,8,7 9,0,4,3,6,7 12,0,4,2,6,6 13,0,3,3,7,6 15,0,3,3,7,6 11,0,2,3,8,5 16,0,2,2,8,4",
    14: "1,1,5,5,5,12 2,1,6,3,4,11 5,1,4,5,6,11 7,0,5,6,6,11 3,0,6,5,5,11 4,2,3,3,6,10 8,2,3,3,6,10 6,0,4,6,7,10 10,2,3,1,6,8 11,1,2,4,8,8 14,1,2,4,8,8 9,0,5,3,6,8 12,0,5,3,6,8 13,0,4,3,7,7 15,0,4,3,7,7 16,0,3,3,8,6",
    15: "1,2,5,6,5,15 2,2,6,4,4,14 3,1,6,6,5,14 5,1,5,6,6,13 6,1,4,7,7,13 7,0,6,7,6,13 8,2,4,4,6,12 4,2,4,4,6,12 9,1,5,4,6,11 10,2,4,2,6,10 11,1,3,5,8,10 14,1,3,5,8,10 12,0,6,4,6,10 15,0,5,4,7,9 13,0,5,4,7,9 16,1,3,3,8,8",
    16: "1,2,6,7,5,17 2,2,7,4,4,15 3,1,7,6,5,15 4,2,5,5,6,14 5,1,6,6,6,14 6,1,5,7,7,14 7,0,7,7,6,14 8,2,5,4,6,13 9,1,6,4,6,12 10,2,5,3,6,12 11,1,4,6,8,12 12,0,7,5,6,12 13,0,6,5,7,11 14,1,3,5,9,10 15,0,6,4,7,10 16,1,4,3,8,9",
  };
  // ---------- الجولات: السابقة من الأعلى، والجديدة من لوحة التوقعات لحالها
  const sg = n => (n > 0) - (n < 0), num = x => /^\d+-\d+$/.test(x || "") ? x.split("-").map(Number) : null;
  let U = null; // أدوات الواجهة من صفحة الإحصائيات
  function players() {
    const l = predLeague().players, same = {}; l.forEach(p => { (same[p.name] = same[p.name] || []).push(p.id); });
    return l.map(p => ({ id: p.id, p, name: p.photo ? p.name + "\u200c".repeat(same[p.name].indexOf(p.id)) : same[p.name].length > 1 ? `${p.name} ${same[p.name].indexOf(p.id) + 1}` : p.name })); // المتشابهين تفرقهم الصورة، وفي النص حرف مخفي حتى تنرسم لكل واحد صورته
  }
  function outcome(r, id) {
    const g = num(r.picks[id]); if (!g || r.z == null) return "";
    if (g[0] === r.z && g[1] === r.o) return "exact";
    return sg(g[0] - g[1]) === sg(r.z - r.o) && r.n !== 4 ? "partial" : "wrong"; // الجولة 4 كانت قبل اعتماد نقطة التوقع الجزئي
  }
  function data() {
    const P = players(), rounds = HIST.map(([n, opp, date, z, o, a, q, s]) => {
      const picks = {}, ans = {}; s.split(",").forEach((x, i) => { const [g, k] = x.split("/"); picks["pp-" + (i + 1)] = g; if (k) ans["pp-" + (i + 1)] = k; });
      return { n, opp, date, t: parseArDateMs(date), z, o, a, q, picks, ans, old: 1 };
    });
    const own = predLeague().rounds.filter(x => seasonOf(x) === 2026).map(x => {
      const home = x.home === "الزلفي", res = predResult(x), m = [...(APP_DATA.fixtures || []), ...(APP_DATA.results || [])].find(q => samePair(q, x)), k = /الجولة (\d+)/.exec((m || {}).stadium || ""), picks = {};
      Object.entries(x.picks || {}).forEach(([id, v]) => { const g = num(v); if (g) picks[id] = home ? v : g[1] + "-" + g[0]; });
      return { n: k ? Number(k[1]) : 0, opp: home ? x.away : x.home, date: x.date, t: parseArDateMs(x.date), z: res ? Number(home ? res.hs : res.as) : null, o: res ? Number(home ? res.as : res.hs) : null, a: (x.q || {}).answer || "", q: (x.q || {}).text || "", picks, ans: x.answers || {}, x };
    }).filter(r => Object.keys(r.picks).length && !rounds.some(q => q.opp === r.opp && Math.abs(q.t - r.t) < 4 * 864e5)).sort((a, b) => a.t - b.t);
    own.forEach(r => { if (!r.n) r.n = (rounds[rounds.length - 1] || {}).n + 1; rounds.push(r); });
    const played = rounds.filter(r => r.z != null), next = rounds.find(r => r.z == null);
    // الجدول بعد كل جولة: المنشور في الحساب، وبعد الجولة 16 من حساب الموقع
    let last = null; const known = new Set(P.map(p => p.id));
    played.forEach(r => {
      if (TABLES[r.n] && r.old) last = TABLES[r.n].split(" ").map(s => { const v = s.split(",").map(Number); return { id: "pp-" + v[0], e: v[1], p: v[2], q: v[3], w: v[4], pts: v[5] }; });
      else {
        P.forEach(p => { if (!last.some(t => t.id === p.id)) last = [...last, { id: p.id, e: 0, p: 0, q: 0, w: 0, pts: 0 }]; });
        last = last.map(t => { const o = outcome(r, t.id), k = r.x && quizRight(r.x, t.id) ? 1 : 0; return { ...t, e: t.e + (o === "exact"), p: t.p + (o === "partial"), w: t.w + (o === "wrong"), q: t.q + k, pts: t.pts + (o === "exact" ? 2 : o === "partial" ? 1 : 0) + k }; }).sort((a, b) => b.pts - a.pts);
      }
      r.table = last.filter(t => known.has(t.id));
    });
    return { P, rounds, played, next, nm: Object.fromEntries(P.map(p => [p.id, p.name])) };
  }
  // ---------- عبارات
  const times = n => U.N.recov(n), rds = n => { const r = n % 100; return n === 1 ? "جولة واحدة" : n === 2 ? "جولتين" : `${n} ${r > 2 && r < 11 ? "جولات" : "جولة"}`; }, days = n => { const r = n % 100; return n === 1 ? "يوم واحد" : n === 2 ? "يومين" : `${n} ${r > 2 && r < 11 ? "أيام" : "يومًا"}`; }, ptsW = n => n ? U.N.point(n) : "بدون نقاط", goalsW = n => n ? U.N.goalG(n) : "بدون أهداف";
  const said = g => { const [a, b] = num(g); return a > b ? `فوز ${g}` : a < b ? `خسارة ${b}-${a}` : `تعادل ${g}`; }, vs = r => `الجولة ${r.n} أمام ${r.opp}`, list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(" و") + " و" + a[a.length - 1];
  const desc = (l, f) => l.sort((a, b) => f(b) - f(a)), top = (l, n, f) => l.filter((x, i) => i < n || f(x) === f(l[n - 1])).slice(0, n + 4);
  const groupsOf = r => { const g = {}; Object.entries(r.picks).forEach(([id, v]) => { (g[v] = g[v] || []).push(id); }); return desc(Object.entries(g), x => x[1].length); };
  function pairs(D) {
    const out = []; D.P.forEach((a, i) => D.P.slice(i + 1).forEach(b => { const both = D.rounds.filter(r => r.picks[a.id] && r.picks[b.id]), hit = both.filter(r => r.picks[a.id] === r.picks[b.id]); out.push({ a, b, hit, both, side: both.filter(r => { const x = num(r.picks[a.id]), y = num(r.picks[b.id]); return sg(x[0] - x[1]) === sg(y[0] - y[1]); }) }); }));
    return desc(out, x => x.hit.length * 100 + x.side.length);
  }
  function reigns(D) { // المتصدر بعد كل جولة. الجولة 4 كل المشاركين فيها بدون نقاط، فما لها متصدر
    const l = D.played.filter(r => r.table[0].pts > 0).map((r, i, a) => ({ r, id: r.table[0].id, days: Math.max(0, Math.floor(((a[i + 1] ? a[i + 1].t : Math.max(r.t, Date.now())) - r.t) / 864e5 + .05)) })), by = {};
    l.forEach((x, i) => { const b = by[x.id] = by[x.id] || { id: x.id, n: 0, days: 0, run: 0, cur: 0 }; b.n++; b.days += x.days; b.cur = i && l[i - 1].id === x.id ? b.cur + 1 : 1; b.run = Math.max(b.run, b.cur); });
    return { log: l, by: Object.values(by).sort((a, b) => b.n - a.n || b.days - a.days) };
  }
  function runs(D, id, ok) { let best = [], cur = []; D.played.forEach(r => { if (!r.picks[id]) return; cur = ok(outcome(r, id)) ? [...cur, r] : []; if (cur.length > best.length) best = cur; }); return { best, cur }; }
  const rankAt = (r, id) => r.table.findIndex(t => t.id === id) + 1, gained = (D, i, id) => { const f = q => ((q && q.table.find(t => t.id === id)) || { pts: 0 }).pts; return f(D.played[i]) - f(D.played[i - 1]); };
  const hits = (D, id) => D.played.filter(r => r.a && r.ans[id] === r.a), asked = (D, id) => D.played.filter(r => r.a && r.ans[id] && r.ans[id] !== "0");
  const nextOf = D => D.next || D.played[D.played.length - 1], stBy = k => U.S()[k];
  const pickP = (D, k, i) => (D.P.find(p => p.id === stBy(k)) || D.P[i] || D.P[0]).id, pickR = (D, l) => l.find(r => String(r.n) === String(stBy("prRound"))) || l[l.length - 1];

  // ---------- المواضيع: كل موضوع يرجع عنوان وأسطر [أصحاب السطر, الوصف, الرقم] وجمل
  const TOPICS = [
    ["الصدارة والترتيب", [
      ["lead", "الأطول في الصدارة", D => {
        const { by, log } = reigns(D), f = by[0], now = log[log.length - 1];
        return { h: "👑 | الأطول بقاءً في صدارة دوري التوقعات", rows: by.map(b => [[b.id], `${D.nm[b.id]}، ${days(b.days)}`, rds(b.n)]), p: [`${D.nm[f.id]} أكثر من صمد في الصدارة: ${rds(f.n)}${f.n < 2 ? "" : f.run === f.n ? " متتالية" : `، منها ${f.run} متتالية`}.`, `المتصدر الحالي: ${D.nm[now.id]} برصيد ${ptsW(now.r.table[0].pts)}.`] };
      }],
      ["leadlog", "المتصدر بعد كل جولة", D => ({ h: "🏆 | من تصدر دوري التوقعات بعد كل جولة؟", rows: reigns(D).log.map(x => [[x.id], vs(x.r), D.nm[x.id]]) })],
      ["table", "الجدول بعد أي جولة", D => {
        const r = pickR(D, D.played), i = D.played.indexOf(r), b = D.played[i - 1];
        return { h: `📊 | دوري التوقعات بعد الجولة ${r.n}`, rows: r.table.map((t, k) => { const m = b ? rankAt(b, t.id) - k - 1 : 0; return [[t.id], `${k + 1}- ${D.nm[t.id]}${m ? (m > 0 ? ` 🔼 ${m}` : ` 🔽 ${-m}`) : ""}`, String(t.pts)]; }) };
      }, "played"],
      ["top3", "الأكثر في أول 3 مراكز", D => {
        const L = D.played.filter(r => r.table[0].pts > 0), l = desc(D.P.map(p => ({ p, n: L.filter(r => rankAt(r, p.id) <= 3).length })).filter(x => x.n), x => x.n);
        return { h: "🥇 | الأكثر حضورًا في المراكز الثلاثة الأولى", rows: l.map(x => [[x.p.id], x.p.name, rds(x.n)]) };
      }],
      ["jump", "أكبر صعود وأكبر تراجع", D => {
        const l = []; /* أول الجولات الكل متساوي تقريبًا، فتغير المراكز فيها ما له معنى */ D.played.forEach((r, i) => { const b = D.played[i - 1]; if (b && b.table[0].pts > 3) r.table.forEach((t, k) => l.push({ id: t.id, r, m: rankAt(b, t.id) - k - 1, from: rankAt(b, t.id), to: k + 1 })); });
        const row = x => [[x.id], `${D.nm[x.id]} بعد ${vs(x.r)}`, `من ${x.from} إلى ${x.to}`], up = desc(l.slice(), x => x.m).slice(0, 4), dn = desc(l.slice(), x => -x.m).slice(0, 4);
        return { h: "📈 | أكبر صعود وأكبر تراجع في جولة واحدة", blocks: [["أكبر صعود", up.map(row)], ["أكبر تراجع", dn.map(row)]] };
      }],
      ["form", "الأفضل في آخر 5 جولات", D => {
        const n = D.played.length, k = Math.min(5, n), l = desc(D.P.map(p => ({ p, s: Array.from({ length: k }, (_, j) => gained(D, n - 1 - j, p.id)).reduce((a, b) => a + b, 0) })), x => x.s);
        return { h: `🔥 | الأكثر جمعًا للنقاط في آخر ${rds(k)}`, rows: l.slice(0, 8).map(x => [[x.p.id], x.p.name, ptsW(x.s)]), p: [`الأقل: ${list(l.filter(x => x.s === l[l.length - 1].s).map(x => x.p.name))} (${ptsW(l[l.length - 1].s)}).`] };
      }]
    ]],
    ["مقارنة بين شخصين", [
      ["vs", "شخص ضد شخص", D => {
        const a = pickP(D, "prA", 0), b = pickP(D, "prB", 1), both = D.rounds.filter(r => r.picks[a] && r.picks[b]), done = both.filter(r => r.z != null), L = D.played[D.played.length - 1], T = i => L.table.find(t => t.id === i) || { pts: 0 }, two = (k, f) => [[], k, `${f(a)} | ${f(b)}`];
        const ok = (r, i) => outcome(r, i) !== "wrong", side = (r, i) => { const g = num(r.picks[i]); return sg(g[0] - g[1]); }, n = f => done.filter(f).length, lead = i => D.played.filter(r => r.table[0].pts > 0 && r.table[0].id === i).length, same = both.filter(r => r.picks[a] === r.picks[b]), best = i => { let w = 0; D.played.forEach((r, k) => { if (r.picks[a] && r.picks[b] && gained(D, k, i) > gained(D, k, i === a ? b : a)) w++; }); return w; };
        const quiz = D.played.filter(r => r.a && +r.ans[a] && +r.ans[b]), nq = quiz.length;
        return { h: `⚔️ | ${D.nm[a]} × ${D.nm[b]}`, s: "مقارنة في دوري التوقعات", duo: [a, b], blocks: [
          ["المواجهة", [two("النقاط", i => T(i).pts), two("المركز الحالي", i => rankAt(L, i)), two("توقعات صحيحة", i => n(r => ok(r, i))), two("نتائج دقيقة", i => n(r => outcome(r, i) === "exact")), two("إجابات سؤال الجولة", i => hits(D, i).length), two("جولات جمع فيها نقاط أكثر", best), two("جولات في الصدارة", lead), two("أطول سلسلة صحيحة", i => runs(D, i, o => o !== "wrong").best.length)]],
          ["أوجه الشبه في توقعاتهم", [[[a, b], "توقعوا نفس النتيجة", `${same.length} من ${both.length}`], [[a, b], "اتفقوا على الفائز أو التعادل", `${both.filter(r => side(r, a) === side(r, b)).length} من ${both.length}`], [[a, b], "أصابوا مع بعض", `${n(r => ok(r, a) && ok(r, b))} من ${done.length}`], [[a, b], "أخطؤوا مع بعض", `${n(r => !ok(r, a) && !ok(r, b))} من ${done.length}`], [[a], `أصاب ${D.nm[a]} وحده`, `${n(r => ok(r, a) && !ok(r, b))} من ${done.length}`], [[b], `أصاب ${D.nm[b]} وحده`, `${n(r => !ok(r, a) && ok(r, b))} من ${done.length}`], ...(nq ? [[[a, b], "نفس الإجابة في سؤال الجولة", `${quiz.filter(r => r.ans[a] === r.ans[b]).length} من ${nq}`]] : [])]]
        ], p: [same.length ? `توقعوا نفس النتيجة أمام ${list(same.map(r => r.opp))}.` : "ما توقعوا نفس النتيجة في أي جولة."] };
      }, "", 2],
      ["pair", "جولات اتفقوا فيها", D => {
        const a = pickP(D, "prA", 0), b = pickP(D, "prB", 1), x = pairs(D).find(q => [q.a.id, q.b.id].includes(a) && [q.a.id, q.b.id].includes(b)); if (!x) return { h: "👥 | اختر شخصين مختلفين", rows: [] };
        return { h: `👥 | الجولات اللي اتفق فيها ${D.nm[a]} و${D.nm[b]}`, rows: x.hit.map(r => [[a, b], vs(r), said(r.picks[a])]), p: [x.hit.length ? `توقعوا نفس النتيجة في ${rds(x.hit.length)} من أصل ${x.both.length}.` : "ما اتفقوا على نفس النتيجة في أي جولة.", `اتفقوا على الفوز أو التعادل أو الخسارة في ${rds(x.side.length)}.`] };
      }, "", 2]
    ]],
    ["نفس التوقع", [
      ["twins", "الأكثر تطابقًا", D => { const l = pairs(D), n = D.rounds.length; return { h: "👥 | الأكثر اتفاقًا على نفس النتيجة", s: `من ${rds(n)}`, rows: top(l, 8, x => x.hit.length).map(x => [[x.a.id, x.b.id], `${x.a.name} و${x.b.name}`, rds(x.hit.length)]) }; }],
      ["mate", "شبيه كل مشارك", D => { const l = pairs(D); return { h: "🧲 | أقرب مشارك لتوقعات كل واحد", rows: D.P.map(p => { const m = l.filter(x => x.a === p || x.b === p), n = m[0].hit.length, w = m.filter(x => x.hit.length === n).map(x => x.a === p ? x.b : x.a); return [[p.id], `${p.name} مع ${w.length > 2 ? `${w[0].name} و${w.length - 1} غيره` : list(w.map(q => q.name))}`, rds(n)]; }) }; }],
      ["same", "من توقع نفس النتيجة في جولة", D => {
        const r = pickR(D, D.rounds), g = groupsOf(r), many = g.filter(x => x[1].length > 1), one = g.filter(x => x[1].length === 1);
        return { h: `🤝 | من توقع نفس النتيجة أمام ${r.opp}؟`, s: `الجولة ${r.n}${r.z != null ? `، انتهت ب${said(r.z + "-" + r.o).replace(/^خسارة/, "خسارة")}` : ""}`, rows: many.map(([v, l]) => [l, `${said(v)}: ${list(l.map(i => D.nm[i]))}`, ""]), p: one.length ? [`بدون شريك في التوقع: ${one.map(([v, l]) => `${D.nm[l[0]]} (${said(v)})`).join("، ")}.`] : [] };
      }, "all"],
      ["mass", "أكبر اتفاق في جولة", D => { const l = desc(D.rounds.flatMap(r => groupsOf(r).map(([v, i]) => ({ r, v, i }))), x => x.i.length); return { h: "📣 | أكثر نتيجة اتفقوا عليها في جولة واحدة", rows: top(l, 7, x => x.i.length).map(x => [[], `${said(x.v)} في ${vs(x.r)}`, `${x.i.length} مشاركين`.replace(/^(1[1-9]) مشاركين/, "$1 مشاركًا")]) }; }],
      ["alone", "الأكثر انفرادًا بتوقعه", D => { const l = desc(D.P.map(p => ({ p, n: D.rounds.filter(r => r.picks[p.id] && Object.values(r.picks).filter(v => v === r.picks[p.id]).length === 1).length })), x => x.n); return { h: "🧍 | الأكثر انفرادًا بتوقع ما شاركه فيه أحد", rows: l.filter(x => x.n).slice(0, 10).map(x => [[x.p.id], x.p.name, times(x.n)]) }; }],
      ["far", "الأقل تطابقًا", D => { const l = pairs(D).reverse(); return { h: "↔️ | الأبعد عن بعض في التوقعات", s: "عدد الجولات اللي اتفقوا فيها على الفائز فقط", rows: desc(l.slice(), x => -x.side.length).slice(0, 6).map(x => [[x.a.id, x.b.id], `${x.a.name} و${x.b.name}`, `${x.side.length} من ${x.both.length}`]) }; }]
    ]],
    ["دقة التوقعات", [
      ["acc", "الأكثر إصابة للنتيجة", D => { const l = D.P.map(p => { const o = D.played.filter(r => r.picks[p.id]).map(r => outcome(r, p.id)); return { p, n: o.length, k: o.filter(x => x !== "wrong").length }; }); return { h: "🎯 | الأكثر معرفة بنتيجة مباريات الزلفي", s: "فوز أو تعادل أو خسارة، بدون شرط عدد الأهداف", rows: desc(l, x => x.k / (x.n || 1)).map(x => [[x.p.id], x.p.name, `${x.k} من ${x.n}`]) }; }],
      ["exact", "كل التوقعات الدقيقة", D => { const l = D.played.flatMap(r => D.P.filter(p => outcome(r, p.id) === "exact").map(p => ({ r, p }))), g = D.played.map(r => [r, l.filter(x => x.r === r)]).filter(x => x[1].length); return { h: "💯 | من أصاب النتيجة بالضبط؟", rows: g.map(([r, x]) => [x.map(q => q.p.id), `${vs(r)} (${said(r.z + "-" + r.o)}): ${list(x.map(q => q.p.name))}`, ""]), p: [`${l.length} توقعًا دقيقًا من ${D.played.reduce((a, r) => a + Object.keys(r.picks).length, 0)} توقع.`] }; }],
      ["hot", "أطول سلسلة صحيحة", D => { const l = desc(D.P.map(p => ({ p, ...runs(D, p.id, o => o !== "wrong") })), x => x.best.length); return { h: "🔗 | أطول سلسلة توقعات صحيحة متتالية", rows: l.slice(0, 8).map(x => [[x.p.id], `${x.p.name}${x.cur.length === x.best.length ? " (مستمرة)" : ""}`, rds(x.best.length)]) }; }],
      ["cold", "أطول سلسلة خاطئة", D => { const l = desc(D.P.map(p => ({ p, ...runs(D, p.id, o => o === "wrong") })), x => x.best.length); return { h: "🥶 | أطول سلسلة توقعات خاطئة متتالية", rows: l.slice(0, 8).map(x => [[x.p.id], `${x.p.name}${x.cur.length === x.best.length ? " (مستمرة)" : ""}`, rds(x.best.length)]) }; }],
      ["quiz", "ملك سؤال الجولة", D => { const l = desc(D.P.map(p => ({ p, k: hits(D, p.id).length, n: asked(D, p.id).length })), x => x.k); return { h: "❓ | الأكثر إجابة صحيحة على سؤال الجولة", rows: l.map(x => [[x.p.id], x.p.name, `${x.k} من ${x.n}`]) }; }],
      ["haul", "أكثر نقاط في جولة", D => {
        const l = desc(D.played.filter(r => r.a || !r.old).flatMap(r => D.P.map(p => { const o = outcome(r, p.id); return { r, p, n: (o === "exact" ? 2 : o === "partial" ? 1 : 0) + (r.a && r.ans[p.id] === r.a ? 1 : 0) }; })), x => x.n), m = l[0].n, g = D.played.map(r => [r, l.filter(x => x.r === r && x.n === m)]).filter(x => x[1].length);
        return { h: `💰 | من جمع ${ptsW(m)} في جولة واحدة؟`, rows: g.map(([r, x]) => [x.map(q => q.p.id), `${vs(r)}: ${list(x.map(q => q.p.name))}`, ""]), p: ["توقع دقيق مع إجابة صحيحة على سؤال الجولة."] };
      }]
    ]],
    ["أسلوب التوقع", [
      ["fav", "أكثر النتائج توقعًا", D => { const t = {}; D.rounds.forEach(r => Object.values(r.picks).forEach(v => { t[v] = (t[v] || 0) + 1; })); const l = desc(Object.entries(t), x => x[1]), all = l.reduce((a, x) => a + x[1], 0); return { h: "📌 | النتائج الأكثر توقعًا في دوري التوقعات", rows: l.slice(0, 8).map(([v, n]) => [[], said(v), times(n)]), p: [`من ${all} توقع في ${rds(D.rounds.length)}.`] }; }],
      ["mine", "نتيجة كل مشارك المفضلة", D => ({ h: "❤️ | النتيجة المفضلة لكل مشارك", rows: D.P.map(p => { const t = {}; D.rounds.forEach(r => { const v = r.picks[p.id]; if (v) t[v] = (t[v] || 0) + 1; }); const l = desc(Object.entries(t), x => x[1])[0]; return [[p.id], `${p.name}: ${said(l[0])}`.replace(": ", "، "), times(l[1])]; }) })],
      ["opt", "المتفائل والمتشائم", D => {
        const l = D.P.map(p => { const g = D.rounds.map(r => num(r.picks[p.id])).filter(Boolean); return { p, n: g.length, w: g.filter(x => x[0] > x[1]).length, d: g.filter(x => x[0] === x[1]).length, l: g.filter(x => x[0] < x[1]).length }; }), W = desc(l.slice(), x => x.w), X = desc(l.slice(), x => x.d + x.l);
        return { h: "😄 | المتفائلون والمتحفظون في التوقعات", blocks: [["الأكثر توقعًا لفوز الزلفي", W.slice(0, 5).map(x => [[x.p.id], x.p.name, `${x.w} من ${x.n}`])], ["الأكثر توقعًا للتعادل أو الخسارة", X.slice(0, 5).map(x => [[x.p.id], x.p.name, `${x.d + x.l} من ${x.n}`])]] };
      }],
      ["goals", "الأكثر توقعًا لأهداف الزلفي", D => { const l = desc(D.P.map(p => ({ p, n: D.rounds.reduce((a, r) => a + (num(r.picks[p.id]) || [0])[0], 0) })), x => x.n), z = D.played.reduce((a, r) => a + r.z, 0); return { h: "⚽️ | مجموع الأهداف المتوقعة للزلفي عند كل مشارك", rows: l.map(x => [[x.p.id], x.p.name, goalsW(x.n)]), p: [`سجل الزلفي ${goalsW(z)} في ${rds(D.played.length)} لُعبت من هذه الجولات.`] }; }]
    ]],
    ["الجولات", [
      ["hard", "الأسهل والأصعب", D => { const l = D.played.map(r => { const o = D.P.filter(p => r.picks[p.id]).map(p => outcome(r, p.id)); return { r, k: o.filter(x => x !== "wrong").length, n: o.length }; }), row = x => [[], `${vs(x.r)}، ${said(x.r.z + "-" + x.r.o)}`, `${x.k} من ${x.n}`], s = desc(l.slice(), x => x.k); return { h: "🧩 | أسهل الجولات وأصعبها على المتوقعين", blocks: [["الأسهل، عدد من أصاب", s.slice(0, 4).map(row)], ["الأصعب، عدد من أصاب", s.slice(-4).reverse().map(row)]] }; }],
      ["crowd", "هل تصيب الأغلبية؟", D => { const l = D.played.map(r => { const c = [0, 0, 0]; Object.values(r.picks).forEach(v => { const g = num(v); c[1 - sg(g[0] - g[1])]++; }); const i = c.indexOf(Math.max(...c)); return { r, i, ok: 1 - i === sg(r.z - r.o), n: c[i], all: c[0] + c[1] + c[2] }; }), k = l.filter(x => x.ok).length; return { h: "🗳️ | هل تصيب أغلبية المتوقعين؟", rows: l.map(x => [[], `${vs(x.r)}، توقعوا ${["الفوز", "التعادل", "الخسارة"][x.i]}`, x.ok ? "أصابوا" : "أخطؤوا"]), p: [`أصابت الأغلبية في ${rds(k)} من أصل ${l.length}.`] }; }],
      ["next", "تحليل توقعات جولة", D => {
        const r = pickR(D, D.rounds), v = Object.entries(r.picks), g = v.map(x => num(x[1])), n = g.length, c = [g.filter(x => x[0] > x[1]).length, g.filter(x => x[0] === x[1]).length, g.filter(x => x[0] < x[1]).length], avg = i => (g.reduce((a, x) => a + x[i], 0) / n).toFixed(1), f = groupsOf(r)[0], hi = desc(v.slice(), x => num(x[1])[0] - num(x[1])[1])[0], big = v.filter(x => x[1] === hi[1]).map(x => D.nm[x[0]]);
        return { h: `🔎 | تحليل توقعات الجماهير لمواجهة ${r.opp}`, s: `الجولة ${r.n}، ${r.date}`, rows: [[[], "توقعوا فوز الزلفي", `${c[0]} من ${n}`], [[], "توقعوا التعادل", `${c[1]} من ${n}`], [[], `توقعوا فوز ${r.opp}`, `${c[2]} من ${n}`], [[], "معدل أهداف الزلفي المتوقع", avg(0)], [[], `معدل أهداف ${r.opp} المتوقع`, avg(1)], [f[1], `الأكثر توقعًا، ${said(f[0])}`, times(f[1].length)]], p: [`أعلى توقع للزلفي: ${said(hi[1])} من ${list(big)}.`] };
      }, "all"]
    ]],
    ["ملف مشارك", [
      ["me", "كل أرقام مشارك", D => {
        const id = pickP(D, "prA", 0), L = D.played.filter(r => r.picks[id]), now = L[L.length - 1] && L[L.length - 1].table.find(t => t.id === id); if (!now) return { h: `👤 | أرقام ${D.nm[id]} في دوري التوقعات`, rows: [], p: ["ما له توقعات في جولات انلعبت."] };
        const rk = L.filter(r => r.table[0].pts > 0).map(r => rankAt(r, id)), led = reigns(D).by.find(b => b.id === id), m = pairs(D).filter(x => x.a.id === id || x.b.id === id), tw = m.filter(x => x.hit.length === m[0].hit.length).map(x => x.a.id === id ? x.b.name : x.a.name), o = L.map(r => outcome(r, id));
        return { h: `👤 | أرقام ${D.nm[id]} في دوري التوقعات`, rows: [[[id], "المركز الحالي", String(rankAt(L[L.length - 1], id))], [[], "النقاط", String(now.pts)], [[], "أفضل مركز وصل له", String(Math.min(...rk))], [[], "أقل مركز وصل له", String(Math.max(...rk))], [[], "في الصدارة", led ? rds(led.n) : "ولا جولة"], [[], "أصاب الفائز أو التعادل", `${o.filter(x => x !== "wrong").length} من ${o.length}`], [[], "سؤال الجولة", `${hits(D, id).length} من ${asked(D, id).length}`], [[], "أطول سلسلة صحيحة", rds(runs(D, id, x => x !== "wrong").best.length).replace(/^0 جولة$/, "ولا جولة")]], p: [`الأقرب لتوقعاته: ${list(tw.slice(0, 3))} (${rds(m[0].hit.length)}).`] };
      }, "", 1],
      ["log", "توقعاته في كل جولة", D => { const id = pickP(D, "prA", 0), W = { exact: "✅ دقيق", partial: "🟠 جزئي", wrong: "❌ خاطئ", "": "لم تُلعب" }; return { h: `📝 | توقعات ${D.nm[id]} في كل الجولات`, rows: D.rounds.filter(r => r.picks[id]).map(r => [[id], `${vs(r)}، ${said(r.picks[id])}`, W[outcome(r, id)]]) }; }, "", 1],
      ["road", "مركزه بعد كل جولة", D => { const id = pickP(D, "prA", 0); return { h: `📉 | مسيرة ${D.nm[id]} في جدول التوقعات`, rows: D.played.filter(r => r.table[0].pts > 0 && rankAt(r, id)).map((r, i) => [[id], vs(r), `المركز ${rankAt(r, id)}`]) }; }, "", 1]
    ]]
  ];
  const ALL = () => TOPICS.flatMap(g => g[1]), cur = () => ALL().find(t => t[0] === stBy("pr")) || ALL()[0], blocksOf = x => (x.blocks || [["", x.rows]]).map(([h, l]) => [h, l.map(([i, k, v]) => [i, k, v.replace(/^(جول|مر)تين$/, "$1تان")])]);
  const line = q => `▪️ ${q[1]}${q[2] ? `${/: /.test(q[1]) ? "،" : ":"} ${q[2]}` : ""}`;
  function build() {
    const x = cur()[2](data());
    return [x.h + (x.s ? "\n" + x.s : ""), ...blocksOf(x).filter(b => b[1].length).map(([h, r]) => (h ? h + ":\n" : "") + r.map(line).join("\n")), ...(x.p || []).slice(0, 1), ...(x.p || []).slice(1), "#توقعات_الطواحين | #طواحين_نجد"].join("\n\n").replace(/([A-Za-z]+)(?=[^A-Za-z\n]*\d)/g, "$1\u200f"); // علامة اتجاه: رقم بعد اسم إنجليزي يبقى في مكانه
  }
  function text() { const st = U.S(); return st.prText != null ? st.prText : build(); }
  function set(k, v) { const st = U.S(); st.prText = null; st[k] = v; if (k === "prA" && st.prB === v || k === "prB" && st.prA === v) st[k === "prA" ? "prB" : "prA"] = (data().P.find(p => p.id !== v) || {}).id; render(); }
  function typed(v) { U.S().prText = v; const l = document.getElementById("prLen"); if (l) l.textContent = v.length + " حرف"; clearTimeout(typed.t); typed.t = setTimeout(nzStudio._test.draw, 400); }
  function view(u) {
    U = u; const { chip, lab, sel, opt, esc } = u, st = u.S(), D = data(), t = cur(), x = t[2](D), txt = text(), who = Object.fromEntries(D.P.map(p => [p.id, p.p]));
    if (!D.P.length) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">ما فيه مشاركين في دوري التوقعات.</div>`;
    const people = (k, i) => sel(`nzPreds.set('${k}', this.value)`, D.P.map(p => opt(p.id, D.P.filter(q => q.p.name === p.p.name).length > 1 ? `${p.name}، المركز ${rankAt(D.played[D.played.length - 1], p.id)}` : p.name, p.id === pickP(D, k, i))).join("")), rs = t[3] === "played" ? D.played : D.rounds;
    const row = ([ids, k, v]) => / \| /.test(v) ? `<div class="grid grid-cols-[52px_1fr_52px] items-center gap-2 p-2.5 rounded-xl bg-[#212127] border border-[#34343D] text-center"><b class="text-base text-[#FF7A2E]">${esc(v.split(" | ")[0])}</b><span class="text-[13px] font-bold leading-relaxed">${esc(k)}</span><b class="text-base text-[#FF7A2E]">${esc(v.split(" | ")[1])}</b></div>` : `<div class="flex items-center gap-3 p-2.5 rounded-xl bg-[#212127] border border-[#34343D]">${ids.length ? `<span class="flex shrink-0 ${ids.length > 1 ? "-space-x-2 space-x-reverse" : ""}">${ids.slice(0, 4).map(i => who[i] ? predAvatar(who[i], 32) : "").join("")}</span>` : ""}<span class="min-w-0 flex-1 text-[13px] font-bold leading-relaxed break-words">${esc(k)}</span>${v ? `<b class="shrink-0 text-sm text-[#FF7A2E]">${esc(v)}</b>` : ""}</div>`;
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">
      ${TOPICS.map(([g, l]) => `<div>${lab(g)}<div class="flex flex-wrap gap-2">${l.map(q => chip(q === t, `nzPreds.set('pr','${q[0]}')`, q[1])).join("")}</div></div>`).join("")}
      ${t[4] === 2 ? `<div class="grid grid-cols-2 gap-3"><div>${lab("الأول")}${people("prA", 0)}</div><div>${lab("الثاني")}${people("prB", 1)}</div></div>` : t[4] === 1 ? `<div>${lab("المشارك")}${people("prA", 0)}</div>` : ""}
      ${t[3] ? `<div>${lab("الجولة")}${sel("nzPreds.set('prRound', this.value)", rs.slice().reverse().map(r => opt(r.n, vs(r) + (r.z == null ? " (القادمة)" : ""), r === pickR(D, rs))).join(""))}</div>` : ""}
      <div><h3 class="text-base font-black mb-1">${esc(x.h.replace(/^\S+ \| /, ""))}</h3>${x.s ? `<p class="text-xs text-[#A9A9B2] mb-2">${esc(x.s)}</p>` : ""}${x.duo ? `<div class="flex items-center justify-between gap-3 mt-3">${x.duo.map(i => `<span class="flex flex-col items-center gap-1.5 min-w-[72px]">${predAvatar(who[i], 56)}<b class="text-sm">${esc(D.nm[i])}</b></span>`).join(`<span class="text-lg font-black text-[#FF7A2E]">×</span>`)}</div>` : ""}
        ${blocksOf(x).map(([h, r]) => `${h ? `<p class="text-xs font-bold text-[#FF8A45] mt-4 mb-2">${esc(h)}</p>` : ""}<div class="space-y-2 mt-2">${r.map(row).join("")}</div>`).join("")}
        ${(x.p || []).map(q => `<p class="text-sm text-[#D1D5DB] leading-relaxed mt-3">${esc(q)}</p>`).join("")}</div>
      <div>${lab("التغريدة، وتقدر تعدل عليها")}<textarea id="studioText" rows="12" oninput="nzPreds.typed(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(txt)}</textarea>
        <div class="flex items-center justify-between text-xs text-[#A9A9B2] mt-1"><span id="prLen">${txt.length} حرف</span>${st.prText != null ? `<button type="button" onclick="nzPreds.set('prText', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ التغريدة</button><button type="button" onclick="nzStudio.post()" class="min-h-[46px] btn-nz-outline text-sm">فتحها في تويتر</button></div></div>
      <p class="text-xs text-[#A9A9B2] leading-relaxed">التوقعات والجداول من الجولة 4 إلى 16 منقولة من صور حساب طواحين نجد، وأول توقعات كانت لمباراة هجر. الجولات الجديدة تنضاف لحالها من لوحة التوقعات. وإذا تساوت النقاط، فالمتصدر هو الأول في الجدول المنشور.</p></div>${u.preview()}</div>`;
  }
  // لصور الأرقام: صورة كل مشارك، وطرفا المقارنة، وصاحب الملف
  const people = () => data().P.map(p => ({ id: p.id, n: p.name, face: p.p.photo || "" }));
  function cast() { const D = data(), t = cur(), k = t[0], P = people(), of = i => P.find(p => p.id === i); return { P, duo: k === "vs" ? [of(pickP(D, "prA", 0)), of(pickP(D, "prB", 1))] : null, one: t[4] === 1 ? of(pickP(D, "prA", 0)) : null }; }
  window.nzPreds = { cast, view, text, set, typed, _test: { data, TOPICS, build, pairs, reigns, outcome, use: u => { U = u; } } };
})();
