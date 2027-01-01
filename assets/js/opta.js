// «على طريقة أوبتا»: احتمالات ومحاكاة وأرقام نادرة للدوري كامل. يُحمَّل في الصفحة الخاصة فقط
// كل الأرقام محسوبة عندنا من نتائج الدوري ودقائق أهدافه (assets/ext/goals.json) ومباريات الزلفي، وليست من شركة أوبتا
(function () {
  const Z = "الزلفي", SIMS = 10000;
  let U = null, G = null, asked = false, failed = false, memo = {};
  const load = () => { asked = true; failed = false; fetch(`/assets/ext/goals.json?v=${APP_DATA._updatedAt || ""}`).then(r => r.ok ? r.json() : Promise.reject()).then(d => { G = Object.values(d.games).map(([day, rd, h, a, gh, ga, hh, ha, goals, reds]) => ({ day, rd, h, a, gh, ga, hh, ha, goals: goals || [], full: Boolean(goals), reds })); memo = {}; }).catch(() => { failed = true; }).finally(() => render()); };
  const once = (k, f) => memo[k] || (memo[k] = f());
  const clubs = () => (APP_DATA.standings || []).map(r => r.club), row = c => (APP_DATA.standings || []).find(r => r.club === c) || {};
  const of = c => G.filter(g => g.h === c || g.a === c).map(g => { const home = g.h === c; return { ...g, home, opp: home ? g.a : g.h, gf: home ? g.gh : g.ga, ag: home ? g.ga : g.gh, hf: home ? g.hh : g.ha, hag: home ? g.ha : g.hh, ev: g.goals.map(e => [e[0], e[2] === (home ? 1 : 0) ? 1 : -1]) }; }).sort((a, b) => a.day < b.day ? 1 : -1);
  const p1 = n => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "") + "%", pc = n => n > 0 && n < .1 ? "أقل من 0.1%" : n > 99.9 ? "أكثر من 99.9%" : p1(n), sum = (l, f) => l.reduce((s, x) => s + f(x), 0), day = d => { const [y, m, q] = d.split("-").map(Number); return `${q} ${["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"][m - 1]} ${y}`; };
  const round = () => Math.max(...G.map(g => g.rd)), pts = (f, a) => f > a ? 3 : f === a ? 1 : 0, TAG = "#دوري_الأولى | #طواحين_نجد";
  const lines = l => l.map(q => `▪️ ${q}`).join("\n"), put = (h, ...b) => [`${h}`, ...b.filter(Boolean), TAG].join("\n\n");

  // ---------- المحاكاة: قوة كل فريق من أهدافه له وعليه، مع ميزة الأرض
  function power() {
    return once("power", () => {
      const n = G.length, mh = sum(G, g => g.gh) / n, ma = sum(G, g => g.ga) / n, avg = (mh + ma) / 2, K = 6, P = {};
      clubs().forEach(c => { const l = of(c); P[c] = { at: (sum(l, x => x.gf) + K * avg) / (l.length + K) / avg, df: (sum(l, x => x.ag) + K * avg) / (l.length + K) / avg }; });
      return { mh, ma, P };
    });
  }
  const rates = (h, a) => { const { mh, ma, P } = power(); return [mh * P[h].at * P[a].df, ma * P[a].at * P[h].df]; };
  const pois = (l, k) => { let p = Math.exp(-l); for (let i = 1; i <= k; i++) p *= l / i; return p; };
  function odds(h, a) { const [x, y] = rates(h, a), s = []; let w = 0, d = 0, l = 0; for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const p = pois(x, i) * pois(y, j); s.push([i, j, p * 100]); if (i > j) w += p; else if (i === j) d += p; else l += p; } const t = w + d + l; return { w: w / t * 100, d: d / t * 100, l: l / t * 100, s: s.sort((p, q) => q[2] - p[2]) }; }
  const left = () => once("left", () => { const done = new Set(G.map(g => g.h + "|" + g.a)), C = clubs(), out = []; C.forEach(h => C.forEach(a => { if (h !== a && !done.has(h + "|" + a)) out.push([h, a]); })); return out; });
  function simulate() {
    return once("sim", () => {
      let s = 20260 + G.length; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const C = clubs(), ix = Object.fromEntries(C.map((c, i) => [c, i])), n = C.length, F = left().map(([h, a]) => { const [x, y] = rates(h, a); return [ix[h], ix[a], Math.exp(-x), Math.exp(-y)]; });
      const base = C.map(c => Number(row(c).pts)), gd = C.map(c => Number(row(c).gd)), gf = C.map(c => Number(row(c).gf)), up = Array(n).fill(0), po = Array(n).fill(0), dn = Array(n).fill(0), top = Array(n).fill(0), tot = Array(n).fill(0), pos = C.map(() => Array(n).fill(0));
      const draw = L => { let k = 0, p = rnd(); while (p > L) { k++; p *= rnd(); } return k; };
      for (let t = 0; t < SIMS; t++) {
        const p = base.slice(), d = gd.slice(), f = gf.slice();
        for (const [h, a, x, y] of F) { const i = draw(x), j = draw(y); f[h] += i; f[a] += j; d[h] += i - j; d[a] += j - i; if (i > j) p[h] += 3; else if (i < j) p[a] += 3; else { p[h]++; p[a]++; } }
        const o = C.map((_, i) => i).sort((i, j) => p[j] - p[i] || d[j] - d[i] || f[j] - f[i]);
        o.forEach((i, k) => { tot[i] += p[i]; pos[i][k]++; if (!k) top[i]++; if (k < 2) up[i]++; else if (k < 6) po[i]++; else if (k >= n - 3) dn[i]++; });
      }
      return C.map((c, i) => ({ c, up: up[i] / SIMS * 100, po: po[i] / SIMS * 100, dn: dn[i] / SIMS * 100, top: top[i] / SIMS * 100, pts: Math.round(tot[i] / SIMS), pos: pos[i].map(q => q / SIMS * 100), like: pos[i].indexOf(Math.max(...pos[i])) + 1 })).sort((a, b) => b.pts - a.pts || b.up - a.up);
    });
  }

  // ---------- وقت كل فريق متقدم ومتعادل ومتأخر (90 دقيقة، والوقت بدل الضائع ما ينحسب)
  function states(c) {
    const o = { w: 0, d: 0, l: 0 }; of(c).filter(x => x.full).forEach(x => { let t = 0, v = 0; [...x.ev, [90, 0]].forEach(([m, k]) => { const q = Math.min(90, m); o[v > 0 ? "w" : v < 0 ? "l" : "d"] += q - t; t = q; v += k; }); });
    const n = o.w + o.d + o.l || 1; return { c, w: o.w / n * 100, d: o.d / n * 100, l: o.l / n * 100 };
  }
  const track = x => { let v = 0; return x.ev.map(e => v += e[1]); };
  const first = x => x.ev.length ? x.ev[0][1] : 0;

  // ---------- غربال الأرقام: نمر على عشرات الأرقام ونطلع اللي الزلفي فيها من أول 5 أو آخر 3
  function finds() {
    return once("finds", () => {
      const M = [], add = (key, best, worst, dir, f, fmt) => M.push({ key, best, worst, dir, f, fmt: fmt || String });
      const V = [["", () => true], [" على أرضه", x => x.home], [" خارج أرضه", x => !x.home]], H = [["", x => [x.gf, x.ag]], [" في الشوط الأول", x => [x.hf, x.hag]], [" في الشوط الثاني", x => [x.gf - x.hf, x.ag - x.hag]]];
      V.forEach(([v, ok], i) => H.forEach(([h, g], j) => {
        add(`f${i}${j}`, `أكثر فرق دوري الأولى تسجيلًا${v}${h}`, `أقل فرق دوري الأولى تسجيلًا${v}${h}`, 1, l => sum(l.filter(ok), x => g(x)[0]));
        add(`a${i}${j}`, `أقل فرق دوري الأولى استقبالًا للأهداف${v}${h}`, `أكثر فرق دوري الأولى استقبالًا للأهداف${v}${h}`, -1, l => sum(l.filter(ok), x => g(x)[1]));
        add(`c${i}${j}`, `أكثر فرق دوري الأولى خروجًا بشباك نظيفة${v}${h}`, `أقل فرق دوري الأولى خروجًا بشباك نظيفة${v}${h}`, 1, l => l.filter(x => ok(x) && !g(x)[1]).length);
        if (i || j) add(`p${i}${j}`, j ? `أكثر فرق دوري الأولى نقاطًا${v} لو احتسبت نتيجة ${h.replace(" في ", "")} فقط` : `أكثر فرق دوري الأولى نقاطًا${v}`, j ? `أقل فرق دوري الأولى نقاطًا${v} لو احتسبت نتيجة ${h.replace(" في ", "")} فقط` : `أقل فرق دوري الأولى نقاطًا${v}`, 1, l => sum(l.filter(ok), x => pts(...g(x))));
      }));
      [[1, 15, "أول ربع ساعة"], [31, 45, "آخر ربع ساعة من الشوط الأول"], [46, 60, "أول ربع ساعة من الشوط الثاني"], [76, 90, "آخر ربع ساعة"]].forEach(([a, b, w]) => {
        const n = (l, s) => sum(l, x => x.ev.filter(e => e[1] === s && e[0] >= a && e[0] <= b).length);
        add("wf" + a, `أكثر فرق دوري الأولى تسجيلًا في ${w}`, `أقل فرق دوري الأولى تسجيلًا في ${w}`, 1, l => n(l, 1)); add("wa" + a, `أقل فرق دوري الأولى استقبالًا للأهداف في ${w}`, `أكثر فرق دوري الأولى استقبالًا للأهداف في ${w}`, -1, l => n(l, -1));
      });
      add("open", "أكثر فرق دوري الأولى تسجيلًا للهدف الأول", "أقل فرق دوري الأولى تسجيلًا للهدف الأول", 1, l => l.filter(x => first(x) > 0).length);
      add("back", "أكثر فرق دوري الأولى كسبًا للنقاط بعد التأخر", "أقل فرق دوري الأولى كسبًا للنقاط بعد التأخر", 1, l => sum(l.filter(x => track(x).some(v => v < 0)), x => pts(x.gf, x.ag)));
      add("drop", "أقل فرق دوري الأولى إهدارًا للنقاط بعد التقدم", "أكثر فرق دوري الأولى إهدارًا للنقاط بعد التقدم", -1, l => sum(l.filter(x => track(x).some(v => v > 0)), x => 3 - pts(x.gf, x.ag)));
      add("two", "أقل فرق دوري الأولى خسارة بفارق هدفين أو أكثر", "أكثر فرق دوري الأولى خسارة بفارق هدفين أو أكثر", -1, l => l.filter(x => x.ag - x.gf > 1).length);
      const per = (key, w, f) => add(key, `أعلى فرق دوري الأولى ${w}`, `أقل فرق دوري الأولى ${w}`, 1, f, p1);
      per("sw", "في نسبة الوقت متقدمًا بالنتيجة", l => l.length ? states(l[0].home ? l[0].h : l[0].a).w : 0);
      const C = clubs(), L = Object.fromEntries(C.map(c => [c, of(c)]));
      return M.map(m => {
        const all = C.map(c => [c, m.f(L[c])]), z = all.find(q => q[0] === Z)[1], better = all.filter(q => (q[1] - z) * m.dir > 1e-9).length, worse = all.filter(q => (q[1] - z) * m.dir < -1e-9).length, same = all.length - better - worse;
        const good = better < 5, bad = !good && worse < 3; if ((!good && !bad) || same > 3) return null;
        const at = good ? better + 1 : worse + 1, sort = all.sort((a, b) => (good ? 1 : -1) * m.dir * (b[1] - a[1]) || (a[0] === Z ? -1 : b[0] === Z ? 1 : 0));
        return { key: m.key, good, at, same, title: good ? m.best : m.worst, z, fmt: m.fmt, rows: sort };
      }).filter(Boolean).sort((a, b) => a.at - b.at || a.same - b.same || b.good - a.good);
    });
  }
  const PLACE = ["", "", "ثاني ", "ثالث ", "رابع ", "خامس "];
  const NOUN = k => /^c/.test(k) ? "مباراة" : /^p|back|drop/.test(k) ? "نقطة" : /open|two/.test(k) ? "مباراة" : k === "sw" ? "" : "هدف";
  const say = (k, n) => k === "sw" ? p1(n) : NOUN(k) === "مباراة" ? U.count(n, "مباراة واحدة", "مباراتان", "مباريات", "مباراة") : NOUN(k) === "نقطة" ? U.count(n, "نقطة واحدة", "نقطتان", "نقاط", "نقطة") : U.count(n, "هدف واحد", "هدفان", "أهداف", "هدفًا");
  const headOf = f => `${Z} ${f.at === 1 ? "" : PLACE[f.at]}${f.at === 1 ? f.title : f.title.replace("فرق دوري الأولى", "فريق في دوري الأولى")}${f.same > 1 ? " بالتساوي" : ""}`;

  // ---------- أرقام لاعبي الزلفي
  const mine = () => U.appearances().matches, league = () => mine().filter(x => !x.cup && x.season === U.SEASON), withCoach = () => { const n = (APP_DATA.coach || {}).name; return mine().filter(x => (trueLineups(x.m) || {})[x.side + "Coach"] === n); };
  const zg = l => U.zGoals(l).filter(e => e.note !== "own"), P = n => U.squad().find(p => U.nameOf(p) === n);
  function contributions(l) { const o = {}; zg(l).forEach(e => { (o[e.name] = o[e.name] || { g: 0, a: 0 }).g++; if (e.assist) (o[e.assist] = o[e.assist] || { g: 0, a: 0 }).a++; }); return Object.entries(o).map(([n, q]) => ({ n, ...q, t: q.g + q.a })).sort((a, b) => b.t - a.t || b.g - a.g); }
  const birth = p => p && p.dateOfBirth && /^\d{4}-\d\d-\d\d/.test(p.dateOfBirth) ? Date.parse(p.dateOfBirth.slice(0, 10)) : NaN;
  const ages = () => once("ages", () => { const pe = U.people(); return mine().map(x => { const s = x.team.filter(r => r.start), ids = ((trueLineups(x.m) || {})[x.side] || []), b = s.map((r, i) => { const q = birth(r.p); return isNaN(q) ? Date.parse(((pe[(ids[i] || {}).id] || {}).b || "").slice(0, 10)) : q; }); return s.length === 11 && b.every(q => !isNaN(q)) ? { x, d: sum(b, q => (x.t - q) / 864e5) / 11 } : null; }).filter(Boolean); });
  const ageW = d => { const y = Math.floor(d / 365.25), r = Math.floor(d - y * 365.25); return `${y} سنة و${r} يومًا`; };
  // النقاط اللي جابها كل لاعب: نشيل أهدافه من النتيجة ونشوف كم نقطة تروح
  function worth(l) { const o = {}; l.forEach(x => { const by = {}; zg([x]).forEach(e => by[e.name] = (by[e.name] || 0) + 1); Object.entries(by).forEach(([n, k]) => { const v = pts(x.gf, x.ga) - pts(x.gf - k, x.ga); if (v) (o[n] = o[n] || { v: 0, xs: [] }).v += v, o[n].xs.push(x); }); }); return Object.entries(o).map(([n, q]) => ({ n, ...q })).sort((a, b) => b.v - a.v); }
  function miles() { // أرقام قريبة: مباريات وأهداف ومساهمات بقميص الزلفي من المسجل عندنا
    const all = mine(), con = Object.fromEntries(contributions(all).map(q => [q.n, q])), out = [], next = (n, l) => l.find(q => q > n);
    U.squad().forEach(p => {
      const name = U.nameOf(p), n = (U.appearances().byId[p.id] || []).filter(r => r.played).length, c = con[name] || { g: 0, a: 0, t: 0 };
      [["n", n, [10, 25, 50, 75, 100], 2, "المباراة", "مباراة"], ["g", c.g, [5, 10, 15, 20, 25, 30], 1, "الهدف", "هدف"], ["t", c.t, [5, 10, 15, 20, 25, 30, 40], 1, "المساهمة", "مساهمة"]].forEach(([k, v, L, gap, w, u]) => { const t = next(v, L); if (v && t && t - v <= gap) out.push({ name, k, v, t, w, u }); });
    }); return out.sort((a, b) => b.t - a.t);
  }
  const LEADS = [["goals", "الأهداف"], ["goal_assist", "التمريرات الحاسمة"], ["rating", "التقييم"], ["clean_sheet", "الشباك النظيفة"], ["_save_percentage", "نسبة التصدي"], ["saves", "التصديات لكل مباراة"], ["total_att_assist", "صناعة الفرص"], ["big_chance_created", "صناعة الفرص المحققة"], ["ontarget_scoring_att", "التسديد على المرمى لكل 90 دقيقة"], ["touches_in_opp_box", "اللمسات داخل منطقة الخصم لكل 90 دقيقة"], ["won_contest", "المراوغات الناجحة لكل 90 دقيقة"], ["accurate_pass", "التمريرات الصحيحة لكل 90 دقيقة"], ["accurate_long_balls", "الكرات الطويلة الناجحة لكل 90 دقيقة"], ["total_tackle", "التدخلات لكل 90 دقيقة"], ["interception", "الاعتراضات لكل 90 دقيقة"], ["effective_clearance", "التشتيت لكل 90 دقيقة"], ["ball_recovery", "استعادة الكرة لكل 90 دقيقة"], ["poss_won_att_3rd", "استعادة الكرة في ثلث الخصم لكل 90 دقيقة"]];
  const leads = () => once("leads", () => LEADS.map(([k, w]) => { const l = U.league().players.filter(p => p.min >= 600 && p.s[k] != null).sort((a, b) => b.s[k] - a.s[k]), z = l.find(p => p.c === Z), at = z && 1 + l.filter(p => p.s[k] > z.s[k]).length; return at && at <= 5 ? { k, w, z, at, l: l.slice(0, 5) } : null; }).filter(Boolean).sort((a, b) => a.at - b.at));
  const sorted = (l, f) => { const m = l.map(q => [q[0], q[1]]).sort((a, b) => f * (b[1] - a[1])); return m; };
  const bars = (title, sub, rows, o) => ({ k: "bars", title, sub, rows, ...o });
  const rival = () => U.nextInfo().o, vs = i => i.home ? `${Z} × ${i.o}` : `${i.o} × ${Z}`, nextTags = () => { const i = U.nextInfo(), n = i.home ? [Z, i.o] : [i.o, Z]; return "#" + n.map(c => c.replace(/\s+/g, "_")).join("_") + " | #دوري_الأولى\n#طواحين_نجد"; };
  const recOf = l => ({ n: l.length, w: l.filter(x => x.gf > x.ag).length, d: l.filter(x => x.gf === x.ag).length, l: l.filter(x => x.gf < x.ag).length, gf: sum(l, x => x.gf), ga: sum(l, x => x.ag) });
  const wdl = r => [r.w && U.count(r.w, "فوز واحد", "فوزان", "انتصارات", "انتصارًا"), r.d && U.count(r.d, "تعادل واحد", "تعادلان", "تعادلات", "تعادلًا"), r.l && U.count(r.l, "خسارة واحدة", "خسارتان", "خسائر", "خسارة")].filter(Boolean).join(" و");

  // [المفتاح، القسم، الاسم، الشرح، البناء] والبناء يرجع { text, art }
  const TOPICS = [
    ["super", 0, "كيف ينتهي الدوري؟", "نلعب المباريات الباقية 10 آلاف مرة بناءً على أهداف كل فريق له وعليه وميزة الأرض. احتمالات وليست توقعًا مؤكدًا.", () => {
      const S = simulate(), z = S.find(q => q.c === Z), up = S.slice().sort((a, b) => b.up - a.up).slice(0, 3), dn = S.slice().sort((a, b) => b.dn - a.dn).slice(0, 3);
      return { text: put(`📊 | كيف ينتهي #دوري_الأولى؟\nمحاكاة بقية الموسم 10,000 مرة`, `${Z}: ${pc(z.up)} للصعود المباشر و${pc(z.po)} للملحق، بمتوسط ${U.N.point(z.pts)}`, `الأقرب للصعود المباشر:\n${lines(up.map(q => `${q.c}: ${pc(q.up)}`))}`, `الأقرب للهبوط:\n${lines(dn.map(q => `${q.c}: ${pc(q.dn)}`))}`),
        art: { k: "cols", title: "كيف ينتهي دوري الأولى؟", sub: `محاكاة بقية الموسم 10,000 مرة، بعد الجولة ${round()}`, heads: ["صعود مباشر", "ملحق الصعود", "هبوط"], last: "النقاط", rows: S.map(q => [q.c, [q.up, q.po, q.dn], q.pts]), max: 100 } };
    }],
    ["path", 0, "وين ينهي الزلفي؟", "احتمال كل مركز في نهاية الموسم من نفس المحاكاة.", () => {
      const z = simulate().find(q => q.c === Z), l = z.pos.map((v, i) => [i + 1, v]).filter(q => q[1] >= 1), top6 = z.up + z.po;
      return { text: put(`🔮 | أين ينهي ${Z} الموسم؟`, `محاكاة ما تبقى من #دوري_الأولى 10,000 مرة تعطي المركز ${U.ord(z.like)} النسبة الأعلى: ${pc(z.pos[z.like - 1])}`, lines([`صعود مباشر: ${pc(z.up)}`, `ملحق الصعود: ${pc(z.po)}`, `ضمن أول 6: ${pc(top6)}`, `متوسط النقاط: ${z.pts}`])),
        art: bars("أين ينهي الزلفي الموسم؟", `احتمال كل مركز، محاكاة 10,000 مرة بعد الجولة ${round()}`, l.map(([p, v]) => [`المركز ${U.ord(p)}`, v, p1(v)]), { hot: `المركز ${U.ord(z.like)}` }) };
    }],
    ["odds", 0, "احتمالات المباراة القادمة", "من قوة الهجوم والدفاع للفريقين وميزة الأرض.", () => {
      const i = U.nextInfo(), o = odds(i.home ? Z : i.o, i.home ? i.o : Z), w = i.home ? o.w : o.l, l = i.home ? o.l : o.w, s = o.s.slice(0, 3).map(q => i.home ? `${Z} ${q[0]}-${q[1]} ${i.o}` : `${i.o} ${q[0]}-${q[1]} ${Z}`);
      return { text: [`📊 | احتمالات لقاء ${vs(i)}`, lines([`فوز ${Z}: ${p1(w)}`, `التعادل: ${p1(o.d)}`, `فوز ${i.o}: ${p1(l)}`]), `النتائج الأقرب:\n${lines(s.map((q, j) => `${q} (${p1(o.s[j][2])})`))}`, nextTags()].join("\n\n"),
        art: { k: "nums", title: `احتمالات ${vs(i)}`, sub: i.n.stadium && i.real ? i.n.stadium.replace(/ — /, "، ") : "دوري الأولى", nums: [[p1(w), `فوز ${Z}`], [p1(o.d), "التعادل"], [p1(l), `فوز ${i.o}`]], crests: i.home ? [Z, i.o] : [i.o, Z] } };
    }],
    ["state", 0, "حالات المباراة", "كم من وقت المباريات كان كل فريق متقدمًا أو متعادلًا أو متأخرًا. نحسب 90 دقيقة بدون الوقت بدل الضائع.", () => {
      const S = clubs().map(states).sort((a, b) => b.w - a.w), z = S.find(q => q.c === Z), less = 1 + S.filter(q => q.l < z.l).length, at = 1 + S.filter(q => q.w > z.w).length;
      return { text: put(`📊 | نسبة الدقائق التي قضتها أندية #دوري_الأولى في كل حالة من حالات المباراة`, `${Z}:`, `${p1(z.l)} من الدقائق كان متأخرًا بالنتيجة\n${p1(z.d)} كان متعادلًا\n${p1(z.w)} كان متقدمًا`, less <= 5 ? `${less === 1 ? "أقل" : PLACE[less] + "أقل"} فريق في الدوري وقتًا وهو متأخر` : at <= 5 ? `${at === 1 ? "أكثر" : PLACE[at] + "أكثر"} فريق في الدوري وقتًا وهو متقدم` : ""),
        art: { k: "cols", title: "كم قضى كل فريق في كل حالة؟", sub: `نسبة الدقائق، دوري الأولى ${U.SEASON}`, heads: ["متقدم", "متعادل", "متأخر"], rows: S.map(q => [q.c, [q.w, q.d, q.l]]), max: 0 } };
    }],
    ["rare", 0, "غربال الأرقام", "نمر على أكثر من 40 رقمًا لكل أندية الدوري، ونطلع لك اللي الزلفي فيها من الأوائل أو من الأواخر.", () => {
      const l = finds(), f = l.find(q => q.key === U.S().opFind) || l[0]; if (!f) return { text: "ما فيه أرقام بارزة حاليًا.", art: null };
      const cut = f.rows.slice(0, 7);
      return { text: put(`📊 | ${headOf(f)} هذا الموسم (${f.fmt(f.z)})`, `${f.title}:\n${cut.map(q => `▪️ ${q[0]} (${f.fmt(q[1])})`).join("\n")}`), art: bars(headOf(f), `دوري الأولى ${U.SEASON}، بعد الجولة ${round()}`, f.rows.slice(0, 10).map(q => [q[0], q[1], f.fmt(q[1])])) };
    }],
    ["first", 0, "قيمة الهدف الأول", "نتائج الزلفي لما يسجل أول، ولما يستقبل أول.", () => {
      const l = of(Z).filter(x => x.full), a = recOf(l.filter(x => first(x) > 0)), b = recOf(l.filter(x => first(x) < 0)), ppg = r => r.n ? (r.w * 3 + r.d) / r.n : 0;
      return { text: put(`⚽️ | قيمة الهدف الأول في مباريات ${Z}`, a.n && `إذا سجل أولًا (${U.nM(a.n)}):\n▪️ ${wdl(a)}\n▪️ ${ppg(a).toFixed(2)} نقطة في المباراة`, b.n && `إذا استقبل أولًا (${U.nM(b.n)}):\n▪️ ${wdl(b)}\n▪️ ${ppg(b).toFixed(2)} نقطة في المباراة`),
        art: { k: "nums", title: "قيمة الهدف الأول", sub: `${Z} في دوري الأولى ${U.SEASON}`, nums: [[String(a.n), "مباريات سجل فيها أولًا"], [p1(a.n ? a.w / a.n * 100 : 0), "نسبة فوزه بعدها"], [p1(b.n ? b.w / b.n * 100 : 0), "نسبة فوزه إذا استقبل أولًا"]] } };
    }],
    ["half", 0, "جدول الأشواط", "ترتيب الدوري لو حسبنا نتيجة الشوط الأول فقط، أو الثاني فقط.", () => {
      const two = U.S().opHalf === "2", w = two ? "الشوط الثاني" : "الشوط الأول", T = clubs().map(c => { const l = of(c).map(x => two ? [x.gf - x.hf, x.ag - x.hag] : [x.hf, x.hag]); return [c, sum(l, q => pts(...q)), sum(l, q => q[0] - q[1])]; }).sort((a, b) => b[1] - a[1] || b[2] - a[2]), at = T.findIndex(q => q[0] === Z) + 1, now = Number(row(Z).pos);
      return { text: put(`📊 | ترتيب #دوري_الأولى لو احتسبت نتائج ${w} فقط`, T.slice(0, 6).map((q, i) => `${i + 1}- ${q[0]} (${q[1]})`).join("\n"), `${Z} في المركز ${U.ord(at)} بـ${U.N.point(T[at - 1][1])}${at === now ? "، نفس مركزه الفعلي" : `، ومركزه الفعلي ${U.ord(now)}`}`), art: bars(`لو كانت المباراة ${w} فقط`, `النقاط من نتائج ${w}، دوري الأولى ${U.SEASON}`, T.map(q => [q[0], q[1], String(q[1])])) };
    }],
    ["form6", 0, "جدول آخر 6 جولات", "أكثر الفرق نقاطًا في آخر 6 مباريات لكل فريق.", () => {
      const T = clubs().map(c => { const l = of(c).slice(0, 6), r = recOf(l); return [c, r.w * 3 + r.d, r.gf - r.ga, r]; }).sort((a, b) => b[1] - a[1] || b[2] - a[2]), at = T.findIndex(q => q[0] === Z) + 1;
      return { text: put(`📈 | أكثر فرق #دوري_الأولى جمعًا للنقاط في آخر 6 مباريات`, T.slice(0, 5).map((q, i) => `${i + 1}- ${q[0]} (${q[1]})`).join("\n"), `${Z} في المركز ${U.ord(at)}: ${wdl(T[at - 1][3])}`), art: bars("جدول آخر 6 مباريات", `النقاط في آخر 6 مباريات لكل فريق، بعد الجولة ${round()}`, T.map(q => [q[0], q[1], String(q[1])])) };
    }],
    ["road", 0, "صعوبة المباريات الباقية", "متوسط نقاط خصوم كل فريق في مبارياته الباقية.", () => {
      const T = clubs().map(c => { const l = left().filter(q => q.includes(c)).map(q => q[0] === c ? q[1] : q[0]); return [c, l.length ? sum(l, o => Number(row(o).pts) / Number(row(o).p || 1)) / l.length : 0, l.length]; }).sort((a, b) => b[1] - a[1]), at = T.findIndex(q => q[0] === Z) + 1, h = left().filter(q => q[0] === Z).length, a = left().filter(q => q[1] === Z).length;
      return { text: put(`🛣️ | من ينتظره الطريق الأصعب في #دوري_الأولى؟`, `متوسط نقاط الخصوم المتبقين في المباراة:\n${T.slice(0, 5).map((q, i) => `${i + 1}- ${q[0]} (${q[1].toFixed(2)})`).join("\n")}`, `${Z} في المركز ${U.ord(at)} بمتوسط ${T[at - 1][1].toFixed(2)}، وتبقى له ${U.nM(h + a)}: ${h} على أرضه و${a} خارجها`), art: bars("الطريق الأصعب إلى نهاية الموسم", "متوسط نقاط الخصوم المتبقين في المباراة الواحدة", T.map(q => [q[0], q[1], q[1].toFixed(2)])) };
    }],
    ["contrib", 1, "الأكثر مساهمة مع المدرب", "الأهداف والصناعة في كل المباريات المسجلة مع المدرب الحالي.", () => {
      const l = withCoach(), T = contributions(l).slice(0, 5), k = (APP_DATA.coach || {}).name;
      return { text: put(`📊 | أكثر اللاعبين مساهمة لـ${Z} منذ وصول ${k}:`, T.map(q => `${q.t} — ${q.n} (${[q.g && U.nG(q.g), q.a && U.count(q.a, "تمريرة حاسمة", "تمريرتان حاسمتان", "تمريرات حاسمة", "تمريرة حاسمة")].filter(Boolean).join(" و")})`).join("\n")), art: bars("الأكثر مساهمة بالأهداف", `منذ وصول ${k}، ${U.nM(l.length)}`, T.map(q => [q.n, q.t, String(q.t)]), { hot: T[0] && T[0].n, faces: 1 }) };
    }],
    ["worth", 1, "نقاط بأقدام اللاعبين", "نشيل أهداف اللاعب من كل مباراة ونشوف كم نقطة كانت بتروح.", () => {
      const T = worth(league()).slice(0, 5), t = T[0]; if (!t) return { text: "ما فيه أهداف كافية.", art: null };
      return { text: put(`💎 | من جلب النقاط لـ${Z}؟`, `لو حذفنا أهداف كل لاعب في #دوري_الأولى هذا الموسم، سيفقد الفريق:\n${T.map(q => `▪️ ${q.n}: ${U.N.point(q.v)}`).join("\n")}`, `أهداف ${t.n} غيرت نتيجة ${U.count(t.xs.length, "مباراة واحدة", "مباراتين", "مباريات", "مباراة")}: ${t.xs.slice(0, 4).map(x => x.opp).join("، ")}`), art: bars("من جلب النقاط للزلفي؟", `النقاط التي تضيع لو حذفنا أهدافه، دوري الأولى ${U.SEASON}`, T.map(q => [q.n, q.v, String(q.v)]), { hot: t.n, faces: 1 }) };
    }],
    ["leads", 1, "نجومنا بين لاعبي الدوري", "الأرقام اللي عندنا فيها لاعب من أول 5 في الدوري، لمن لعب 600 دقيقة أو أكثر.", () => {
      const l = leads(), f = l.find(q => q.k === U.S().opLead) || l[0]; if (!f) return { text: "ما فيه لاعب من أول 5 حاليًا.", art: null }; const v = p => String(p.s[f.k]) + (f.k === "_save_percentage" ? "%" : "");
      return { text: put(`📊 | ${f.at === 1 ? `لا يوجد لاعب في #دوري_الأولى يتفوق على ${f.z.n} في ${f.w}` : `${f.z.n} في المركز ${U.ord(f.at)} بين لاعبي #دوري_الأولى في ${f.w}`} (${v(f.z)})`, f.l.map((p, i) => `${i + 1}- ${p.n}، ${p.c} (${v(p)})`).join("\n"), "لمن لعب 600 دقيقة فأكثر"), art: { k: "nums", who: f.z.n, title: f.z.n, sub: f.at === 1 ? `الأول في دوري الأولى في ${f.w}` : `${U.ord(f.at)} لاعبي دوري الأولى في ${f.w}`, nums: [[v(f.z), f.w.replace(/ لكل .*/, "")], [String(f.z.m), "المباريات"], [String(f.z.min), "الدقائق"]] } };
    }],
    ["year", 1, "الأول في العام", "أكثر لاعبي الزلفي في كل رقم خلال عام كامل، بكل المسابقات.", () => {
      const ys = [...new Set(mine().filter(x => x.hasStats).map(x => new Date(x.t).getFullYear()))].slice(0, 2), y = ys.includes(Number(U.S().opYear)) ? Number(U.S().opYear) : ys[0], l = mine().filter(x => new Date(x.t).getFullYear() === y), K = [["recoveries", "استعادة الكرة"], ["chances_created", "صناعة الفرص"], ["accurate_passes", "التمريرات الصحيحة"], ["duel_won", "الالتحامات الناجحة"], ["interceptions", "الاعتراضات"], ["dribbles_succeeded", "المراوغات الناجحة"], ["minutes_played", "دقائق اللعب"]];
      const T = K.map(([k, w]) => { const t = U.squadTop(l, a => a.get(k))[0]; return t && [w, t[0], t[1]]; }).filter(Boolean);
      return { text: put(`📊 | لا أحد في ${Z} تفوق عليهم في ${y}:`, T.map(q => `▪️ ${q[0]}: ${q[1]} (${Number(q[2]).toLocaleString("en-US")})`).join("\n"), `من ${U.nM(l.filter(x => x.hasStats).length)} مسجلة أرقامها`), art: null };
    }],
    ["miles", 1, "أرقام على الأبواب", "لاعبين باقي لهم خطوة على رقم مميز. من المباريات المسجلة عندنا (من موسم 2025/26).", () => {
      const l = miles(), i = U.nextInfo(), q = l[Number(U.S().opMile) || 0] || l[0]; if (!q) return { text: "ما فيه لاعب قريب من رقم مميز حاليًا.", art: null };
      const n = q.t - q.v, need = q.k === "n" ? `في حال ${n === 1 ? "مشاركته" : "مشاركته في المباراتين المقبلتين"}` : q.k === "g" ? "في حال تسجيله هدفًا" : "في حال تسجيله أو صناعته هدفًا";
      return { text: [`📌 | ${need}${n === 1 ? ` أمام ${i.o}` : ""}، سيصل ${q.name} إلى ${q.w} رقم ${q.t} بقميص ${Z}`, `رصيده الحالي: ${q.v} ${q.k === "n" ? "مباراة" : q.k === "g" ? "هدفًا" : "مساهمة"} منذ موسم 2025/26`.replace(/ (\d) (هدفًا|مباراة|مساهمة)/, (m, d, u) => ` ${d} ${{ "هدفًا": "أهداف", "مباراة": "مباريات", "مساهمة": "مساهمات" }[u]}`), nextTags()].join("\n\n"),
        art: { k: "nums", who: q.name, title: q.name, sub: `يقترب من ${q.w} رقم ${q.t} مع ${Z}`, nums: [[String(q.v), "رصيده الحالي"], [String(q.t), "الرقم القادم"]] } };
    }],
    ["age", 1, "أعمار التشكيلة", "متوسط أعمار الأساسيين يوم المباراة.", () => {
      const l = ages(); if (!l.length) return { text: "تواريخ الميلاد ناقصة لهذه التشكيلات.", art: null }; const f = l[0], s = l.slice().sort((a, b) => a.d - b.d), at = s.indexOf(f) + 1, old = s[s.length - 1], w = q => `${q.x.opp}، ${q.x.m.date}`;
      return { text: put(`📊 | معدل أعمار تشكيلة ${Z} أمام ${f.x.opp}: ${ageW(f.d)}`, lines([`الأصغر: ${ageW(s[0].d)} (${w(s[0])})`, `الأكبر: ${ageW(old.d)} (${w(old)})`]), at === l.length ? `أكبر تشكيلة من بين ${U.nM(l.length)}` : at <= 5 && `${at === 1 ? "أصغر" : PLACE[at] + "أصغر"} تشكيلة من بين ${U.nM(l.length)}`), art: { k: "nums", title: "أعمار تشكيلة الزلفي", sub: `من ${U.nM(l.length)} تواريخ لاعبيها مكتملة`, nums: [[(f.d / 365.25).toFixed(1), `أمام ${f.x.opp}`], [(s[0].d / 365.25).toFixed(1), "أصغر تشكيلة"], [(old.d / 365.25).toFixed(1), "أكبر تشكيلة"]] } };
    }],
    ["coaches", 0, "أعلى المدربين نسبة فوز", "المدربين الحاليين في الدوري مع أنديتهم، لمن درب 10 مباريات أو أكثر.", () => {
      const T = clubs().map(c => [c, U.coachOf(c)]).filter(q => q[1] && q[1].n >= 10).map(([c, k]) => ({ c, k, v: k.w / k.n * 100 })).sort((a, b) => b.v - a.v), at = T.findIndex(q => q.c === Z) + 1;
      return { text: put(`👔 | أعلى نسبة انتصارات لمدربي #دوري_الأولى الذين دربوا أنديتهم 10 مباريات على الأقل:`, T.slice(0, 5).map((q, i) => `${i + 1}- ${q.k.name}، ${q.c} (${Math.round(q.v)}%) — ${q.k.w} من ${q.k.n}`).join("\n"), at > 5 && `${T[at - 1].k.name} في المركز ${U.ord(at)} (${Math.round(T[at - 1].v)}%)`), art: bars("أعلى المدربين نسبة فوز", "مع أنديتهم الحالية في الدوري، 10 مباريات على الأقل", T.slice(0, 12).map(q => [q.k.name, q.v, Math.round(q.v) + "%"]), { hot: at && T[at - 1].k.name, crests: T.slice(0, 12).map(q => q.c) }) };
    }],
    ["h2h", 2, "مواجهات الزلفي وخصمه", "على صورة، مثل تصميم «مواجهات الهلال والأهلي». أضف صورة من جهازك من خانة الصورة.", () => {
      const o = U.S().opOpp || rival(), v = U.S().opVenue || "all", l = mine().filter(x => x.opp === o && (v === "all" || x.home === (v === "home"))), r = U.rec(l), w = v === "home" ? "على ملعب نادي الزلفي" : v === "away" ? `على أرض ${o}` : "في كل المسابقات"; if (!l.length) return { text: `ما فيه مواجهات مسجلة أمام ${o} ${v === "all" ? "" : w}.`, art: null };
      const head = r.n > 2 && !r.l ? `${Z} لا يعرف الخسارة أمام ${o}${v === "all" ? "" : " " + w}` : r.n > 2 && !r.w ? `${Z} يبحث عن فوزه الأول أمام ${o}${v === "all" ? "" : " " + w}` : `مواجهات ${Z} و${o}${v === "all" ? "" : " " + w}`;
      return { text: put(`⚔️ | ${head}`, lines([`المواجهات: ${r.n}`, `فوز ${Z}: ${r.w}`, `التعادلات: ${r.d}`, `فوز ${o}: ${r.l}`, `الأهداف: ${Z} ${r.gf} - ${r.ga} ${o}`]), `منذ موسم ${l[l.length - 1].season}`), art: { k: "nums", title: `مواجهات ${Z} و${o}`, sub: w, nums: [[String(r.n), "المواجهات"], [String(r.w), `فوز ${Z}`], [String(r.d), "التعادلات"], [String(r.l), `فوز ${o}`]], crests: [Z, o] } };
    }],
    ["streak", 2, "سلسلة مستمرة", "أبرز السلاسل اللي ما انكسرت، بصورة وعبارة.", () => {
      const l = streaks(), q = l[Number(U.S().opStreak) || 0] || l[0]; if (!q) return { text: "ما فيه سلسلة بارزة حاليًا.", art: null };
      return { text: put(`🔥 | ${q.t}`, `آخرها: ${q.xs.slice(0, 5).map(x => `${x.opp} ${x.gf}-${x.ga}`).join("، ")}`), art: { k: "hero", title: q.big, sub: q.sub, who: "" } };
    }],
    ["eoy", 2, "آخر مباراة في كل عام", "سجل الزلفي في ختام كل سنة ميلادية من المباريات المسجلة.", () => {
      const by = {}; mine().forEach(x => { const y = new Date(x.t).getFullYear(); if (!by[y] || by[y].t < x.t) by[y] = x; }); const now = new Date(), ys = Object.keys(by).filter(y => Number(y) < now.getFullYear() || (now.getMonth() === 11 && now.getDate() > 25)).sort().reverse(), l = ys.map(y => by[y]), r = U.rec(l);
      return { text: put(`📅 | ختام العام: آخر مباريات ${Z} في كل سنة`, l.map((x, i) => `▪️ ${ys[i]}: ${x.home ? `${Z} × ${x.opp} (${x.gf}-${x.ga})` : `${x.opp} × ${Z} (${x.ga}-${x.gf})`}`).join("\n"), `الحصيلة: ${wdl(r)}`), art: null };
    }],
    ["report", 3, "تقرير لاعب", "أرقام لاعب وتطوره بين الموسمين وترتيبه في الفريق والدوري.", () => {
      const p = U.squad().find(q => q.id === U.S().player), name = U.nameOf(p), rows = U.appearances().byId[p.id] || [], at = s => U.sum(rows.filter(r => r.x.season === s)), a = at(U.SEASON), b = at("2025/26"), all = U.sum(rows), gk = U.role(p) === "gk", out = [], n = k => Number(a.get(k)).toLocaleString("en-US");
      if (!a.n) return { text: `ما فيه مباريات مسجلة لـ${name} هذا الموسم.`, art: null };
      const rate = (s, k) => s.t[k] >= 20 ? s.v[k] / s.t[k] * 100 : null, move = (k, w) => { const x = rate(a, k), y = rate(b, k); if (x == null) return; out.push(y == null || b.n < 5 ? `نسبة ${w} ${p1(x)} هذا الموسم` : Math.abs(x - y) < .5 ? `حافظ على نسبة ${w} عند ${p1(x)}` : `${x > y ? "ارتفعت" : "انخفضت"} نسبة ${w} من ${p1(y)} في الموسم الماضي إلى ${p1(x)} في الموسم الحالي`); };
      const topOf = (k, w) => { const l = U.squadTop(league(), q => q.get(k)), i = l.findIndex(q => q[0] === name); if (i < 0 || i > 2 || !l[i][1]) return; out.push(i ? `لا يتفوق عليه في الفريق في ${w} سوى ${l.slice(0, i).map(q => q[0]).join(" و")}، بعدما وصل إلى ${Number(l[i][1]).toLocaleString("en-US")}` : `الأول في الفريق في ${w} هذا الموسم (${Number(l[i][1]).toLocaleString("en-US")})`); };
      const lead = all.t.accurate_passes ? `وصل ${name} إلى ${Number(all.t.accurate_passes).toLocaleString("en-US")} تمريرة بقميص ${Z}، أكمل منها ${Number(all.v.accurate_passes).toLocaleString("en-US")} بنجاح` : `لعب ${name} ${U.N.match(all.n)} بقميص ${Z}`;
      move("accurate_passes", "تمريراته الصحيحة"); if (!gk) { move("ground_duels_won", "نجاحه في الالتحامات الأرضية"); move("aerials_won", "نجاحه في الالتحامات الهوائية"); topOf("recoveries", "استعادة الكرة"); topOf("chances_created", "صناعة الفرص"); topOf("duel_won", "الالتحامات الناجحة"); topOf("interceptions", "الاعتراضات"); topOf("clearances", "إبعاد الكرة"); topOf("touches_opp_box", "اللمسات داخل منطقة الخصم"); } else { out.push(`قدم ${U.N.save(a.get("saves"))} وخرج بشباك نظيفة ${a.clean ? "في " + U.N.match(a.clean) : "ولا مرة"}`.replace("وخرج بشباك نظيفة ولا مرة", "دون شباك نظيفة")); }
      const lp = U.league().players.find(q => q.i === String(p.fotmobId)), lr = lp ? U.leagueRank(lp).slice(0, 2) : []; if (lr.length) out.push(`بين لاعبي مركزه في #دوري_الأولى: ${lr.map(q => `${U.ord(q[1])} في ${q[0]}`).join("، و")}`);
      const g = a.get("goals"), s = a.get("assists"); if (g || s) out.push(`ساهم في ${U.N.goal(g + s)} هذا الموسم${g && s ? `: سجل ${g} وصنع ${s}` : ""}`);
      return { text: put("📊 | " + lead, ...out.slice(0, 7)), art: { k: "nums", who: name, title: name, sub: `أرقامه هذا الموسم في كل المسابقات`, nums: gk ? [[String(a.n), "المباريات"], [n("saves"), "التصديات"], [String(a.clean), "شباك نظيفة"]] : [[String(a.n), "المباريات"], [String(g + s), "المساهمات بالأهداف"], rate(a, "accurate_passes") != null ? [p1(rate(a, "accurate_passes")), "دقة التمرير"] : [n("recoveries"), "استعادة الكرة"]] } };
    }],
    ["preview", 3, "تقديم المباراة", "مقال قصير قبل اللقاء: وضع الفريقين والتاريخ والأرقام.", () => {
      const i = U.nextInfo(), o = i.o, z = row(Z), r = row(o), a = of(Z), b = of(o), un = a.findIndex(x => x.gf < x.ag), H = mine().filter(x => x.opp === o), h = U.rec(H), bf = b.slice(0, 8), away = b.filter(x => x.home === !i.home).slice(0, 8), sc = away.filter(x => x.gf).length, wo = b.findIndex(x => x.gf > x.ag), fb = recOf(b.slice(0, 5)), k = (APP_DATA.coach || {}).name, od = odds(i.home ? Z : o, i.home ? o : Z), danger = U.league().players.filter(p => p.c === o).sort((x, y) => (y.s.goals || 0) - (x.s.goals || 0))[0];
      const zone = Number(r.pos) > clubs().length - 3 ? "الموجود في منطقة الهبوط" : Number(r.pos) <= 2 ? "أحد فريقي الصعود المباشر حاليًا" : Number(r.pos) <= 6 ? "الموجود في مراكز ملحق الصعود" : `صاحب المركز ${U.ord(r.pos)}`;
      const w3 = `${Z} يستعد لمواجهة ${o} في الجولة ${(/الجولة\s*(\d+)/.exec(i.n.stadium || "") || [])[1] || ""} من #دوري_الأولى ${i.home ? "على ملعبه" : "خارج أرضه"}، ${a[0].gf > a[0].ag ? `ويسعى لمواصلة الانتصارات بعد الفوز على ${a[0].opp}` : a[0].gf < a[0].ag ? `ويبحث عن العودة بعد الخسارة أمام ${a[0].opp}` : `بعد التعادل أمام ${a[0].opp}`}`.replace("الجولة  من", "منافسات").replace(/في منافسات/, "ضمن منافسات");
      return { text: [`📝 | ${vs(i)}: قبل المواجهة`, w3, `فريق المدرب ${k} في المركز ${U.ord(z.pos)} بـ${U.N.point(Number(z.pts))}${un > 2 ? `، ولم يخسر في آخر ${un} مباريات` : ""}، وسجل ${U.N.goal(Number(z.gf))} واستقبل ${U.N.goal(Number(z.ga))}`, `${o}، ${zone}، ${wo > 2 ? `لم يحقق الفوز في آخر ${U.count(wo, "", "", "مباريات", "مباراة")}` : `حصيلته في آخر 5 مباريات ${wdl(fb)}`}. ${H.length ? `وفي ${U.count(h.n, "مواجهة واحدة مسجلة", "مواجهتين مسجلتين", "مواجهات مسجلة", "مواجهة مسجلة")} بين الفريقين: ${wdl(h)} للزلفي` : "وهذه أول مواجهة مسجلة بين الفريقين"}`,
        away.length > 3 && `${o} سجل في ${sc} من آخر ${away.length} مباريات لعبها ${i.home ? "خارج ملعبه" : "على ملعبه"}${danger && danger.s.goals ? `، وهدافه ${danger.n} برصيد ${U.N.goal(danger.s.goals)}` : ""}`, `المحاكاة تعطي ${Z} ${p1(i.home ? od.w : od.l)} للفوز، مقابل ${p1(od.d)} للتعادل و${p1(i.home ? od.l : od.w)} لـ${o}`, nextTags()].filter(Boolean).join("\n\n"), art: { k: "nums", title: vs(i), sub: `قبل المواجهة`, nums: [[String(z.pos), `مركز ${Z}`], [String(r.pos), `مركز ${o}`], [String(h.n), "المواجهات السابقة"]], crests: i.home ? [Z, o] : [o, Z] } };
    }],
    ["visit", 3, "عودة إلى ملعب الخصم", "آخر زيارة والتاريخ بين الفريقين، مثل مقال «العودة إلى لا روزاليدا».", () => {
      const o = U.S().opOpp || rival(), l = mine().filter(x => x.opp === o), i = U.nextInfo(), home = i.o === o ? i.home : false, v = l.filter(x => x.home === home), r = U.rec(l), x = v[0], b = of(o), wo = b.findIndex(q => q.gf > q.ag); if (!l.length) return { text: `ما فيه مواجهات مسجلة أمام ${o}.`, art: null };
      const who = x ? zg([x]).map(e => e.name) : [], sc = who.length ? `، وسجل ${[...new Set(who)].join(" و")}` : "";
      return { text: [`📝 | ${home ? `${o} يعود إلى ملعب نادي الزلفي` : `${Z} يعود إلى ملعب ${o}`}`, x ? `آخر مرة ${home ? `زار فيها ${o} الزلفي` : `لعب فيها ${Z} هناك`} كانت في ${x.m.date} وانتهت ${x.res === "w" ? `بفوز ${Z} ${x.gf}-${x.ga}` : x.res === "l" ? `بفوز ${o} ${x.ga}-${x.gf}` : `بالتعادل ${x.gf}-${x.ga}`}${sc}` : `لا توجد مباراة مسجلة للفريقين ${home ? `على ملعب ${Z}` : "هناك"}`, `التقى الفريقان في ${U.count(r.n, "مواجهة واحدة مسجلة", "مواجهتين مسجلتين", "مواجهات مسجلة", "مواجهة مسجلة")}: ${wdl(r)} للزلفي، والأهداف ${r.gf} له و${r.ga} عليه`, `${o} في المركز ${U.ord(row(o).pos)}${wo > 2 ? ` ولم يفز في آخر ${wo} مباريات` : wo < 0 ? " ولم يحقق أي فوز هذا الموسم" : ""}، و${Z} في المركز ${U.ord(row(Z).pos)}`, i.o === o ? nextTags() : TAG].join("\n\n"), art: { k: "nums", title: home ? `${o} في ملعبنا` : `العودة إلى ملعب ${o}`, sub: x ? `آخر مرة: ${x.m.date}` : "", nums: [[String(r.w), `فوز ${Z}`], [String(r.d), "التعادلات"], [String(r.l), `فوز ${o}`]], crests: [Z, o] } };
    }],
    ["wall", 3, "كل الخطوط الدفاعية", "قائمة مرقمة بكل خط دفاع بدأ به الفريق هذا الموسم.", () => {
      const seen = new Map(); league().slice().reverse().forEach(x => { const n = Number(String((trueLineups(x.m) || {})[x.side + "Formation"] || "").split("-")[0]); if (!(n >= 3 && n <= 5)) return; const s = x.team.filter(r => r.start).slice(1, n + 1); if (s.length !== n) return; const k = s.map(r => U.lastName(r.name)).join(" – "), q = seen.get(k) || { n: 0, ga: 0 }; q.n++; q.ga += x.ga; seen.set(k, q); });
      const l = [...seen], t = sum(l, q => q[1].n), k = (APP_DATA.coach || {}).name; if (!t) return { text: "ما فيه تشكيلات مسجلة.", art: null };
      return { text: put(`🧱 | خاض ${Z} ${U.N.match(t)} في #دوري_الأولى، استخدم فيها ${k} ${U.count(l.length, "خطًا دفاعيًا واحدًا", "خطين دفاعيين مختلفين", "خطوط دفاعية مختلفة", "خطًا دفاعيًا مختلفًا")}`, `الخطوط بترتيب ظهورها:\n${l.map((q, i) => `${i + 1}- ${q[0]}${q[1].n > 1 ? ` (${q[1].n})` : ""}`).join("\n")}`, `الرقم بين القوسين عدد المباريات`), art: null };
    }]
  ];
  function streaks() {
    const all = mine(), lg = all.filter(x => !x.cup), out = [], run = (l, ok) => { let n = 0; for (const x of l) { if (!ok(x)) break; n++; } return n; }, M = n => U.count(n, "مباراة", "مباراتين", "مباريات", "مباراة");
    [["", lg, "دوري الأولى"], ["على أرضه", lg.filter(x => x.home), "على ملعبه في دوري الأولى"], ["خارج أرضه", lg.filter(x => !x.home), "خارج أرضه في دوري الأولى"]].forEach(([w, l, s]) => {
      [[x => x.res !== "l", 3, "دون أي خسارة"], [x => x.res === "w", 2, "انتصارات متتالية"], [x => x.gf > 0, 5, "يسجل بلا توقف"], [x => !x.ga, 2, "شباك نظيفة"], [x => x.ga < 2, 6, "لم يستقبل أكثر من هدف"]].forEach(([ok, min, t], i) => { const n = run(l, ok); if (n < min) return; const xs = l.slice(0, n); out.push({ n, xs, t: `${Z} ${["بلا خسارة", "يفوز", "يسجل", "يحافظ على شباكه نظيفة", "لم يستقبل أكثر من هدف واحد"][i]} في آخر ${M(n)} ${s === "دوري الأولى" ? "في #دوري_الأولى" : s.replace("دوري الأولى", "#دوري_الأولى")}`, big: `${n} ${M(n).replace(/^\d+ /, "")}`.replace(/^2 .*/, "مباراتان"), sub: `${t} ${s === "دوري الأولى" ? "في " + s : s}`, lab: `${t}${w ? " " + w : ""} (${n})` }); });
    }); return out.sort((a, b) => b.n - a.n);
  }

  const GROUPS = ["الدوري والاحتمالات", "اللاعبون", "مواجهات وسلاسل", "مقالات"], cur = () => TOPICS.find(t => t[0] === U.S().op) || TOPICS[0];
  let last = null; const build = () => { const st = U.S(), k = [cur()[0], st.opFind, st.opHalf, st.opLead, st.opYear, st.opMile, st.opOpp, st.opVenue, st.opStreak, st.player].join("|"); if (!last || last.k !== k || last.g !== G || last.d !== APP_DATA.results) last = { k, g: G, d: APP_DATA.results, v: cur()[4]() }; return last.v; };
  const text = () => { if (!G || !U) return ""; const st = U.S(); return st.opText != null ? st.opText : build().text.replace(/لـال/g, "لل").replace(/([A-Za-z]+)(?=[^A-Za-z\n]*\d)/g, "$1\u200f"); };
  function set(k, v) { const st = U.S(); st.opText = null; st[k] = v; render(); }
  function typed(v) { U.S().opText = v; const l = document.getElementById("opLen"); if (l) l.textContent = U.tweetLen(v) + " من 280"; clearTimeout(typed.t); typed.t = setTimeout(nzStudio._test.draw, 400); }
  function view(u) {
    U = u; const { chip, lab, sel, opt, esc } = u, st = u.S(); if (!asked) load();
    if (failed) return `<div class="ittihad-card p-8 text-center text-sm space-y-3"><p>ما قدرنا نفتح دقائق أهداف الدوري.</p><button type="button" onclick="nzOpta.reload()" class="btn-nz-solid px-5 min-h-[44px]">حاول مرة ثانية</button></div>`;
    if (!G) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">نجهز أرقام الدوري...</div>`;
    const t = cur(), k = t[0], txt = text(), pick = { rare: () => [["opFind", "الرقم"], finds().map(f => [f.key, `${f.good ? "" : "سلبي: "}${headOf(f)} (${f.fmt(f.z)})`])], leads: () => [["opLead", "الرقم"], leads().map(f => [f.k, `${f.z.n}: ${u.ord(f.at)} في ${f.w}`])], half: () => [["opHalf", "الشوط"], [["1", "الشوط الأول"], ["2", "الشوط الثاني"]]], miles: () => [["opMile", "اللاعب"], miles().map((q, i) => [String(i), `${q.name}: ${q.w} رقم ${q.t}`])], streak: () => [["opStreak", "السلسلة"], streaks().map((q, i) => [String(i), q.lab])], year: () => [["opYear", "العام"], [...new Set(mine().filter(x => x.hasStats).map(x => new Date(x.t).getFullYear()))].slice(0, 2).map(y => [String(y), String(y)])], report: () => [["player", "اللاعب"], u.squad().filter(p => (u.appearances().byId[p.id] || []).some(r => r.played && r.x.season === u.SEASON)).map(p => [p.id, u.nameOf(p)])] }[k], q = pick && pick();
    const opps = () => { const l = [...new Set(mine().map(x => x.opp))]; return sel("nzOpta.set('opOpp', this.value)", l.map(o => opt(o, o, o === (st.opOpp || rival()))).join("")); };
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">
      ${GROUPS.map((g, i) => `<div>${lab(g)}<div class="flex flex-wrap gap-2">${TOPICS.filter(q => q[1] === i).map(q => chip(q === t, `nzOpta.set('op','${q[0]}')`, q[2])).join("")}</div></div>`).join("")}
      <p class="text-xs text-[#A9A9B2] leading-relaxed">${t[3]}</p>
      ${q && q[1].length ? `<div>${lab(q[0][1])}${sel(`nzOpta.set('${q[0][0]}', this.value)`, q[1].map(([v, l], i) => opt(v, l, st[q[0][0]] == null ? !i : String(st[q[0][0]]) === v)).join(""))}</div>` : ""}
      ${["h2h", "visit"].includes(k) ? `<div>${lab("الخصم")}${opps()}</div>` : ""}${k === "h2h" ? `<div class="flex flex-wrap gap-2">${[["all", "كل المواجهات"], ["home", "على أرضنا"], ["away", "على أرضهم"]].map(([v, l]) => chip((st.opVenue || "all") === v, `nzOpta.set('opVenue','${v}')`, l)).join("")}</div>` : ""}
      <div>${lab(t[1] === 3 ? "المقال، وتقدر تعدل عليه" : "التغريدة، وتقدر تعدل عليها")}<textarea id="studioText" rows="${Math.min(20, Math.max(10, txt.split("\n").length + 2))}" oninput="nzOpta.typed(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(txt)}</textarea>
        <div class="flex items-center justify-between text-xs text-[#A9A9B2] mt-1"><span id="opLen">${u.tweetLen(txt)} من 280</span>${st.opText != null ? `<button type="button" onclick="nzOpta.set('opText', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        ${u.tweetLen(txt) > 280 ? `<p class="text-xs text-[#A9A9B2] mt-1">أطول من 280، يناسب الحساب الموثق.</p>` : ""}
        <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ النص</button><button type="button" onclick="nzStudio.post()" class="min-h-[46px] btn-nz-outline text-sm">فتحها في تويتر</button></div></div></div>${u.preview()}</div>`;
  }

  // ---------- الرسم
  async function draw(cv) {
    const a = build().art, st = U.S(), size = st.size; if (!a) return;
    if (a.k === "nums" || a.k === "hero") return poster(cv, a, size);
    const wide = size === "wide", story = size === "story", { c, W, H } = await U.base(cv, size, "", U.SIZES[size][1]), X = W - 64, top = story ? 340 : wide ? 90 : 240, bottom = H - (story ? 240 : 104);
    if (a.k === "bars") return U.drawBars(c, W, H, size, top, bottom, X, { ...a, faces: a.faces && await Promise.all(a.rows.map(r => U.img((P(r[0]) || {}).photo || U.faceByName(r[0], Z)))), logos: a.crests && await Promise.all(a.crests.map(U.crestOf)) });
    // أعمدة لكل نادٍ: 3 حالات جنب بعض مثل رسم أوبتا
    const logos = await Promise.all(a.rows.map(r => U.crestOf(r[0]))), n = a.rows.length, y0 = top + (wide ? 100 : 122), h = Math.min(74, (bottom - y0) / n), px = Math.min(28, h * .5), nameW = wide ? 190 : 196, ptsW = a.last ? 78 : 0, x0 = X - nameW - ptsW, gap = 26, cw = (x0 - 64 - gap * 2) / 3, max = a.max || Math.max(...a.rows.flatMap(r => r[1]));
    c.textAlign = "right"; U.fit(c, a.title, wide ? 42 : 52, 900, W - 260, 24); c.fillStyle = c.K.ink; c.fillText(a.title, X, top - (wide ? 0 : 20)); U.fit(c, a.sub, 25, 700, W - 260, 16); c.fillStyle = c.K.soft; c.fillText(a.sub, X, top + (wide ? 38 : 26));
    U.font(c, 25, 900); a.heads.forEach((t, i) => { c.textAlign = "right"; c.fillStyle = c.K.ink; U.fit(c, t, 25, 900, cw, 14); c.fillText(t, x0 - i * (cw + gap), y0 - 16); }); if (a.last) { c.textAlign = "center"; U.font(c, 22, 800); c.fillText(a.last, X - nameW - ptsW / 2 + 10, y0 - 16); }
    a.rows.forEach((r, i) => {
      const y = y0 + i * h, m = y + h / 2, hot = r[0] === Z; if (hot) { U.rr(c, 40, y + 1, W - 80, h - 2, 14); c.fillStyle = "rgba(255,255,255,.75)"; c.fill(); }
      U.inside(c, logos[i], X - 16, m, h * .72); c.textAlign = "right"; U.fit(c, r[0], Math.round(px), hot ? 900 : 700, nameW - 52, 12); c.fillStyle = c.K.ink; c.fillText(r[0], X - 44, m + px * .36);
      if (a.last) { c.textAlign = "center"; U.font(c, px, 900); c.fillText(String(r[2]), X - nameW - ptsW / 2 + 10, m + px * .36); }
      r[1].forEach((v, j) => { const x = x0 - j * (cw + gap), room = cw - px * 2.9, w = Math.max(3, room * v / max), k = Math.min(1, v / max); c.globalAlpha = hot ? 1 : .35 + .5 * k; c.fillStyle = hot ? "#F28C28" : ["#1E8A4E", "#8F8371", "#A85432"][j]; c.beginPath(); c.roundRect(x - w, m - h * .28, w, h * .56, [5, 0, 0, 5]); c.fill(); c.globalAlpha = 1; c.direction = "ltr"; c.textAlign = "right"; U.font(c, px * .86, hot ? 900 : 700); c.fillStyle = c.K.ink; c.fillText(v > 0 && v < .5 ? "<1%" : Math.round(v) + "%", x - w - 8, m + px * .32); c.direction = "rtl"; });
    });
    c.textAlign = "right"; U.foot(c, W, H, size);
  }
  const glow = (c, x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, c.canvas.width, c.canvas.height); };
  // صورة تذوب أطرافها في الخلفية
  function melt(pic, w, h, edges, top) { const q = document.createElement("canvas"); q.width = w; q.height = h; const g = q.getContext("2d"), k = Math.max(w / pic.width, h / pic.height); g.imageSmoothingQuality = "high"; g.drawImage(pic, (w - pic.width * k) / 2, (h - pic.height * k) * (top || 0), pic.width * k, pic.height * k); g.globalCompositeOperation = "destination-out"; edges.forEach(([x0, y0, x1, y1]) => { const l = g.createLinearGradient(x0 * w, y0 * h, x1 * w, y1 * h); l.addColorStop(0, "#000"); l.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = l; g.fillRect(0, 0, w, h); }); return q; }
  async function mark(c, W, H, story, right) {
    const y = H - (story ? 200 : 64), logo = await U.img(APP_DATA.siteConfig && APP_DATA.siteConfig.customLogo); U.inside(c, logo, 64 + 56, y - 34, 124); await U.club(c, 64 + 176, y - 36, 108, "#fff"); c.fillStyle = "rgba(255,255,255,.55)"; c.fillRect(64 + 240, y - 84, 2, 96); c.direction = "ltr"; c.textAlign = "left"; U.font(c, 27, 800); c.fillStyle = "#fff"; c.fillText("@najdzulfi", 64 + 262, y - 24); c.direction = "rtl"; c.textAlign = "right"; if (right) { U.font(c, 27, 700); right.split("\n").forEach((t, i, l) => c.fillText(t, W - 64, y - (l.length - 1 - i) * 40)); }
  }
  // صورة كاملة وعبارة يمين وأرقام كبيرة تحتها
  async function poster(cv, a, size) {
    const st = U.S(), wide = size === "wide", story = size === "story", [W, H] = U.SIZES[size], c = cv.getContext("2d"); cv.width = W; cv.height = H; c.direction = "rtl"; c.textBaseline = "alphabetic"; c.fillStyle = "#0B0B0E"; c.fillRect(0, 0, W, H);
    const own = st.photo && await U.img(st.photo), who = a.who && P(a.who), face = !own && who && await U.img(who.photo);
    if (own) U.cover(c, own, 0, 0, W, H, .2); else if (face) { glow(c, W * .3, H * .5, H * .62, "rgba(232,95,18,.34)"); const w = wide ? H * .8 : W, h = wide ? H : Math.min(H, W * 1.25), s = melt(face, w, h, wide ? [[1, 0, .72, 0]] : [[1, 0, .7, 0], [0, 1, 0, .82], [0, 0, 0, .14]]); c.drawImage(s, wide ? 0 : -W * .2, story ? H - h - 120 : wide ? 0 : 190); }
    else { const bg = await U.img("./assets/zulfi_stadium_pitch.jpg"); if (bg) U.cover(c, bg, 0, 0, W, H, .5); }
    let g = c.createLinearGradient(W, 0, W * (wide ? .3 : .1), 0); g.addColorStop(0, "rgba(8,8,11,.88)"); g.addColorStop(1, "rgba(8,8,11,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); g = c.createLinearGradient(0, 0, 0, H); [[0, .62], [.35, .12], [.65, .12], [1, .8]].forEach(([p, o]) => g.addColorStop(p, `rgba(8,8,11,${o})`)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const X = W - 64; let y = story ? 250 : wide ? 60 : 84; c.textAlign = "right"; c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 14;
    if (a.crests) { const cs = await Promise.all(a.crests.map(U.crestOf)), s = wide ? 78 : 96; cs.forEach((q, i) => U.inside(c, q, X - s / 2 - i * (s + 34), y + s / 2, s)); c.fillStyle = "rgba(255,255,255,.5)"; c.fillRect(X - s - 18, y + 8, 2, s - 16); y += s + 26; }
    let tp = a.k === "hero" ? (wide ? 104 : 128) : wide ? 68 : 82; U.font(c, tp, 900); let tl; while ((tl = U.wrap(c, a.title, W * (wide ? .6 : .86))).length > 2 && tp > 40) { tp -= 4; U.font(c, tp, 900); } c.fillStyle = "#fff"; tl.forEach(t => { c.fillText(t, X, y + tp * .95); y += tp * 1.22; });
    if (a.sub) { U.font(c, wide ? 32 : 40, 600); y += 12; c.fillStyle = "#EDEDF1"; U.wrap(c, a.sub, W * (wide ? .52 : .78)).forEach(t => { c.fillText(t, X, y + 44); y += wide ? 46 : 56; }); }
    const foot = H - (story ? 340 : 190), L = a.nums || []; if (L.length) { const y1 = y + (wide ? 34 : 60), step = Math.min(wide ? 170 : 250, (foot - y1 + (wide ? 90 : 0)) / L.length), big = Math.min(wide ? 92 : 136, step * .58); L.forEach(([v, t], i) => { const yy = y1 + i * step; c.direction = "ltr"; U.fit(c, v, Math.round(big), 900, W * .5, 40); c.fillStyle = i ? "#fff" : "#FF7A2E"; c.fillText(v, X, yy + big * .84); c.direction = "rtl"; U.fit(c, t, Math.round(Math.min(36, big * .32)), 600, W * .55, 18); c.fillStyle = "#EDEDF1"; c.fillText(t, X, yy + big * .84 + Math.min(48, big * .42)); }); }
    c.shadowBlur = 0; c.shadowColor = "transparent"; await mark(c, W, H, story, wide ? "" : `دوري الأولى\n${U.SEASON}`);
  }
  // وجه لوجه: صورتان كبيرتان وجدول أرقام، لتبويب «مقارنة لاعبين»
  async function duel(cv, u) {
    U = u; const st = u.S(), size = st.size, wide = size === "wide", story = size === "story", [W, H] = u.SIZES[size], c = cv.getContext("2d"), P2 = u.pairOf(), rows = u.pairRows().rows.slice(0, wide ? 7 : 8); cv.width = W; cv.height = H; c.direction = "rtl"; c.textBaseline = "alphabetic"; c.fillStyle = "#0A0A0C"; c.fillRect(0, 0, W, H);
    glow(c, 0, H * .12, H * .42, "rgba(232,95,18,.55)"); glow(c, W, H, H * .4, "rgba(232,95,18,.38)");
    const src = P2.map((p, i) => st[i ? "duB" : "duA"] || u.facePhoto(p)), pics = await Promise.all(src.map(u.img)), cr = await Promise.all(P2.map(p => u.crestOf(p.c))), px0 = 0, area = wide ? W * .56 : W, pw = area * (wide ? .56 : .6), py = wide ? H * .1 : story ? 520 : 300, ph = wide ? H * .9 : Math.min(H * .56, pw * 1.25);
    [1, 0].forEach(i => { const x = i ? px0 : px0 + area - pw; if (!pics[i]) { u.inside(c, cr[i], x + pw / 2, py + ph * .4, pw * .5); return; } if (pics[i].width < 300) { const d = pw * .74, cx = x + pw / 2, cy = py + (wide ? ph * .46 : pw * .56); glow(c, cx, cy, pw * .7, "rgba(255,255,255,.14)"); c.save(); c.beginPath(); c.arc(cx, cy, d / 2, 0, 7); c.fillStyle = "#1B1B20"; c.fill(); c.clip(); u.cover(c, pics[i], cx - d / 2, cy - d / 2, d, d, .3); c.restore(); c.beginPath(); c.arc(cx, cy, d / 2, 0, 7); c.lineWidth = 6; c.strokeStyle = "rgba(255,255,255,.85)"; c.stroke(); return; }
      const s = melt(pics[i], pw, ph, [[0, 0, .16, 0], [1, 0, .84, 0], [0, 1, 0, .72], [0, 0, 0, .1]], 0); c.globalCompositeOperation = "lighten"; c.drawImage(s, x, py); c.globalCompositeOperation = "source-over"; });
    const X = W - 64; let y = story ? 230 : wide ? 62 : 70; c.textAlign = "right"; u.font(c, wide ? 66 : 84, 900); c.fillStyle = "#fff"; c.shadowColor = "rgba(0,0,0,.6)"; c.shadowBlur = 16; c.fillText("مقارنة بين", X, y + 66); y += 66; const names = `${P2[0].n} و${P2[1].n}`; u.fit(c, names, wide ? 34 : 42, 700, wide ? W * .46 : W - 128, 20); c.fillText(names, X, y + 62); u.font(c, wide ? 28 : 34, 700); c.fillStyle = "#FF7A2E"; c.fillText(`دوري الأولى ${u.SEASON}`, X, y + 112); c.shadowBlur = 0;
    const tw = wide ? W * .44 : W - 128, tx = X - tw, bottom = H - (story ? 340 : 170), y1 = wide ? y + 150 : Math.max(py + ph * .72, bottom - rows.length * 74), h = Math.min(74, (bottom - y1) / Math.max(1, rows.length)), k = Math.min(1, h / 62);
    rows.forEach((r, i) => { const yy = y1 + i * h, m = yy + (h - 6) / 2, on = !i; c.fillStyle = on ? "#fff" : "rgba(14,14,18,.86)"; c.fillRect(tx, yy, tw, h - 6); u.inside(c, cr[0], tx + tw - 38, m, h * .62); u.inside(c, cr[1], tx + 38, m, h * .62); c.textAlign = "center"; c.direction = "rtl"; u.fit(c, r[1], Math.round(28 * k), 700, tw * .48, 13); c.fillStyle = on ? "#111" : "#E6E6EA"; c.fillText(r[1], tx + tw / 2, m + 10 * k); [[r[2], tx + tw - 126, r[4] > 0], [r[3], tx + 126, r[4] < 0]].forEach(([v, x, up]) => { c.direction = "ltr"; u.fit(c, v, Math.round(36 * k), 900, 104, 14); c.fillStyle = on ? "#111" : up ? "#FF7A2E" : "#fff"; c.fillText(v, x, m + 13 * k); }); });
    c.direction = "rtl"; await mark(c, W, H, story, "");
  }
  window.nzOpta = { view, text, set, typed, draw, duel, reload: load, art: () => Boolean(G && U && build().art), who: () => (G && build().art && P(build().art.who)) || null, name: () => cur()[0], _test: { TOPICS, GROUPS, games: () => G, power, odds, simulate, states, finds, left, of, leads, miles, streaks, ages, build, worth } };
})();
