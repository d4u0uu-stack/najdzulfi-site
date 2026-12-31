// «عام 2026»: مباريات الزلفي الرسمية من يناير إلى ديسمبر 2026 فقط (الدوري والكأس). يُحمَّل في الصفحة الخاصة فقط
// الدور الثاني من موسم 2025/26 مع الدور الأول من موسم 2026/27، وكل الأرقام محسوبة من مباريات الموقع
(function () {
  const Z = "الزلفي", Y = "2026", TAG = "#طواحين_نجد", SUB = `كل المباريات الرسمية في عام ${Y}`;
  let U = null, memo = null, last = null;
  const put = (h, ...b) => [h, ...b.filter(Boolean), TAG].join("\n\n"), bul = l => l.filter(Boolean).map(q => `▪️ ${q}`).join("\n"), sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
  // ---------- المباريات: الأقدم أول
  const all = () => { const a = U.appearances(); if (!memo || memo.a !== a) memo = { a, l: a.matches.filter(x => String(x.m.date).includes(Y)).sort((p, q) => p.t - q.t) }; return memo.l; };
  const lg = l => l.filter(x => !x.cup), P = l => sum(lg(l), x => x.res === "w" ? 3 : x.res === "d" ? 1 : 0), month = x => String(x.m.date).split(" ")[1];
  const HALF = [["قبل الصيف", x => x.season !== U.SEASON], ["بعد الصيف", x => x.season === U.SEASON]], part = i => all().filter(HALF[i][1]);
  const clean = l => l.filter(x => !x.ga).length, blank = l => l.filter(x => !x.gf).length, score = x => `${x.gf}-${x.ga}`, vs = x => `${x.opp} ${score(x)}`;
  const wdl = r => [r.w && U.count(r.w, "فوز واحد", "فوزان", "انتصارات", "انتصارًا"), r.d && U.count(r.d, "تعادل واحد", "تعادلان", "تعادلات", "تعادلًا"), r.l && U.count(r.l, "خسارة واحدة", "خسارتان", "خسائر", "خسارة")].filter(Boolean).join(" و");
  const pts = n => U.count(n, "نقطة واحدة", "نقطتان", "نقاط", "نقطة"), f1 = n => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "");
  const cells = (label, v, o) => ({ label, cells: v.map(t => typeof t === "object" ? t : { t: String(t) }), ...o });
  const table = (title, heads, rows, o) => ({ k: "table", title, sub: SUB, heads, rows, ...o });
  const goals = side => all().flatMap(x => U.evs(x).filter(e => e.type === "goal" && (e.side === x.side) === (side > 0)).map(e => ({ ...e, m: parseInt(e.min, 10), x })));
  const avg = (name, opp) => { const v = all().map(x => { const r = (x.m.matchStats || []).find(q => q.name === name); if (!r) return NaN; const t = String(r[opp ? (x.home ? "away" : "home") : x.side]), p = /\((\d+)%\)/.exec(t); return parseFloat(p ? p[1] : t); }).filter(q => !isNaN(q)); return v.length ? sum(v, q => q) / v.length : 0; };
  // دقة التمرير من مجموع تمريرات السنة، مثل المقالات
  const passing = opp => { const t = n => sum(all(), x => { const r = (x.m.matchStats || []).find(q => q.name === n); return r ? parseFloat(r[opp ? (x.home ? "away" : "home") : x.side]) || 0 : 0; }); return t("التمريرات الصحيحة") / (t("التمريرات") || 1) * 100; };
  const BINS = [["1 إلى 15", 1, 15], ["16 إلى 30", 16, 30], ["31 إلى 45", 31, 45], ["46 إلى 60", 46, 60], ["61 إلى 75", 61, 75], ["76 إلى النهاية", 76, 130]];
  const streak = ok => { let b = [], n = []; all().forEach(x => { n = ok(x) ? [...n, x] : []; if (n.length > b.length) b = n; }); return b; };
  // ---------- اللاعبون: من تشكيلات المباريات، ويدخل فيها من غادر الفريق
  const top = (f, n, min) => { const l = U.squadTop(all(), f, min), cut = l[n - 1] ? l[n - 1][1] : 0; return l.filter((q, i) => i < n || (q[1] === cut && i < n + 2)); };
  const photo = n => { const p = U.squad().find(q => U.nameOf(q) === n); return p ? U.facePhoto(p) || p.photo || "" : ""; };
  const bars = (title, l, say, note) => ({ k: "bars", title, sub: SUB, note, rows: l.map(q => [q[0], q[1], say(q[1])]), photos: l.map(q => photo(q[0])), hot: l.length > 1 && l[0][1] > l[1][1] ? l[0][0] : "" });
  const GA = a => a.get("goals") + a.get("assists"), asst = n => U.count(n, "تمريرة حاسمة", "تمريرتان حاسمتان", "تمريرات حاسمة", "تمريرة حاسمة");
  const rank = (title, icon, f, say, o) => () => { const l = top(f, 8, (o || {}).min); return { text: put(`${icon} | ${title}`, bul(l.map(q => `${q[0]}: ${say(q[1])}`)), (o || {}).foot), art: bars(title.replace(/لـال/g, "لل"), l, (o || {}).short || String, (o || {}).foot) }; };

  const GROUPS = ["حصاد السنة", "اللاعبون", "تفاصيل", "مقال وتفاعل"];
  const TOPICS = [
    ["board", 0, "حصاد السنة", "السنة كاملة، وجنبها نصفها الأول (موسم 2025/26) ونصفها الثاني (موسم 2026/27).", () => {
      const L = [all(), part(0), part(1)], r = L.map(U.rec), q = r[0];
      return { text: put(`📊 | حصاد ${Z} في عام ${Y}`, bul([`لعب ${U.N.match(q.n)}: ${wdl(q)}`, `سجل ${U.N.goal(q.gf)} واستقبل ${q.ga}`, `شباك نظيفة في ${U.N.match(clean(L[0]))}`, `جمع ${U.N.point(P(L[0]))} من ${U.N.match(lg(L[0]).length)} في #دوري_الأولى`])),
        art: table(`حصاد الزلفي في عام ${Y}`, [`عام ${Y}`, HALF[0][0], HALF[1][0]], [["المباريات", l => l.n], ["الفوز", l => l.w], ["التعادل", l => l.d], ["الخسارة", l => l.l], ["الأهداف له", l => l.gf], ["الأهداف عليه", l => l.ga]].map(([t, f]) => cells(t, r.map(f))).concat(cells("شباك نظيفة", L.map(clean)), cells("نقاط الدوري", L.map(P))), { sub: "الدوري وكأس الملك. قبل الصيف: يناير إلى مايو، وبعده: أغسطس إلى ديسمبر" }) };
    }],
    ["months", 0, "شهر بشهر", "نتائج الزلفي في كل شهر لعب فيه. النقاط من الدوري فقط.", () => {
      const M = [...new Set(all().map(month))].map(m => { const l = all().filter(x => month(x) === m); return { m, l, r: U.rec(l), p: P(l), ppg: lg(l).length ? P(l) / lg(l).length : 0 }; }), hi = Math.max(...M.map(q => q.ppg)), best = M.filter(q => q.ppg === hi);
      return { text: put(`🗓️ | ${Z} شهرًا بشهر في ${Y}`, bul(M.map(q => `${q.m}: ${wdl(q.r)} (${pts(q.p)})`)), `أفضل شهر بمعدل النقاط: ${best.map(q => q.m).join(" و")}، ${f1(hi)} نقطة في المباراة`), art: table(`${Z} شهرًا بشهر`, ["لعب", "فوز", "تعادل", "خسارة", "الأهداف", "نقاط"], M.map(q => cells(q.m, [q.r.n, q.r.w, q.r.d, q.r.l, `${q.r.gf}-${q.r.ga}`, q.p], { hot: best.includes(q) })), { foot: "البرتقالي: أفضل شهر بمعدل النقاط. النقاط من الدوري فقط" }) };
    }],
    ["venue", 0, "على أرضه وخارجها", "الفرق بين مباريات الزلفي على ملعبه وبرا.", () => {
      const L = [all().filter(x => x.home), all().filter(x => !x.home)], r = L.map(U.rec);
      return { text: put(`🏟️ | ${Z} على أرضه وخارجها في ${Y}`, ["على أرضه", "خارج أرضه"].map((t, i) => `${t}: ${wdl(r[i])}\nله ${r[i].gf} وعليه ${r[i].ga}، ${pts(P(L[i]))} في الدوري`).join("\n\n")), art: table("على أرضه وخارجها", ["على أرضه", "خارج أرضه"], [["المباريات", q => q.n], ["الفوز", q => q.w], ["التعادل", q => q.d], ["الخسارة", q => q.l], ["الأهداف له", q => q.gf], ["الأهداف عليه", q => q.ga]].map(([t, f]) => cells(t, r.map(f))).concat(cells("شباك نظيفة", L.map(clean)), cells("نقاط الدوري", L.map(P))), { plain: true }) };
    }],
    ["best", 0, "أكبر الانتصارات", "أكبر انتصارات السنة بفارق الأهداف، ثم بعدد الأهداف.", () => {
      const l = all().filter(x => x.res === "w").sort((a, b) => (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || b.t - a.t).slice(0, 6);
      return { text: put(`🔥 | أكبر انتصارات ${Z} في ${Y}`, bul(l.map(x => `${vs(x)} (${x.m.date.replace(" " + Y, "")})`))), art: table("أكبر الانتصارات", ["النتيجة", "التاريخ", "الملعب"], l.map(x => cells(x.opp, [{ t: score(x), res: "w" }, x.m.date.replace(" " + Y, ""), x.home ? "أرضنا" : "خارجها"], { logo: x.m[x.home ? "awayLogo" : "homeLogo"] })), { plain: true }) };
    }],
    ["runs", 0, "السلاسل", "أطول سلاسل السنة بالترتيب الزمني للمباريات.", () => {
      const R = [["بلا خسارة", x => x.res !== "l"], ["انتصارات متتالية", x => x.res === "w"], ["تسجيل متتالٍ", x => x.gf], ["شباك نظيفة متتالية", x => !x.ga], ["بلا فوز", x => x.res !== "w"]].map(([t, f]) => [t, streak(f)]).filter(q => q[1].length > 1), d = x => x.m.date.replace(" " + Y, "");
      return { text: put(`⛓️ | أطول سلاسل ${Z} في ${Y}`, bul(R.map(([t, l]) => `${t}: ${U.count(l.length, "مباراة", "مباراتان", "مباريات", "مباراة")}، من ${d(l[0])} إلى ${d(l[l.length - 1])}`))), art: table("أطول السلاسل", ["مباريات", "من", "إلى"], R.map(([t, l]) => cells(t, [l.length, d(l[0]), d(l[l.length - 1])]))) };
    }],
    ["scorers", 1, "الهدافون", "أكثر من سجل للزلفي خلال السنة، ومعهم من غادر الفريق.", rank(`هدافو ${Z} في عام ${Y}`, "⚽️", a => a.get("goals"), n => U.nG(n))],
    ["assists", 1, "صناع الأهداف", "أكثر من صنع أهداف الزلفي خلال السنة.", rank(`أكثر من صنع لـ${Z} في عام ${Y}`, "🎯", a => a.get("assists"), asst)],
    ["contrib", 1, "المساهمات بالأهداف", "الأهداف والصناعة مع بعض.", rank(`الأكثر مساهمة بأهداف ${Z} في ${Y}`, "🔥", GA, n => U.count(n, "مساهمة", "مساهمتان", "مساهمات", "مساهمة"))],
    ["rated", 1, "الأعلى تقييمًا", "متوسط التقييم خلال السنة، لمن لعب 10 مباريات فأكثر.", rank(`الأعلى تقييمًا في ${Z} خلال ${Y}`, "⭐️", a => Math.round(a.rating * 100) / 100, n => n.toFixed(2), { min: 10, short: n => n.toFixed(2), foot: "لمن لعب 10 مباريات فأكثر" })],
    ["minutes", 1, "الأكثر مشاركة", "مجموع دقائق اللعب خلال السنة.", rank(`الأكثر مشاركة مع ${Z} في عام ${Y}`, "⏱️", a => a.get("minutes_played"), n => U.count(n, "دقيقة", "دقيقتان", "دقائق", "دقيقة"))],
    ["timing", 2, "توقيت الأهداف", "متى يسجل الزلفي ومتى يستقبل، كل ربع ساعة.", () => {
      const v = [1, -1].map(k => { const g = goals(k); return BINS.map(([, a, b]) => g.filter(e => e.m >= a && e.m <= b).length); }), hi = i => BINS[v[i].indexOf(Math.max(...v[i]))][0];
      return { text: put(`⏰ | توقيت أهداف ${Z} في ${Y}`, bul(BINS.map((b, i) => `الدقيقة ${b[0]}: سجل ${v[0][i]} واستقبل ${v[1][i]}`)), `أكثر فترة سجل فيها: ${hi(0)}، وأكثر فترة استقبل فيها: ${hi(1)}`), art: table("متى يسجل ومتى يستقبل؟", ["سجل", "استقبل"], BINS.map((b, i) => cells("الدقيقة " + b[0], [v[0][i], v[1][i]])), { plain: true }) };
    }],
    ["team", 2, "متوسط المباراة", "أرقام الزلفي في المباراة الواحدة مقابل خصومه.", () => {
      const K = [["الاستحواذ", "الاستحواذ", "%"], ["التسديدات", "إجمالي التسديدات", ""], ["على المرمى", "التسديدات على المرمى", ""], ["لمسات منطقة الخصم", "لمسات داخل منطقة الخصم", ""], ["دقة التمرير", "التمريرات الصحيحة", "%"], ["الركنيات", "الركنيات", ""], ["بطاقات صفراء", "بطاقات صفراء", ""]].map(([t, n, u]) => [t, [0, 1].map(i => f1(t === "دقة التمرير" ? passing(i) : avg(n, i)) + u)]);
      return { text: put(`📈 | متوسط ${Z} في المباراة خلال ${Y}`, bul(K.map(([t, v]) => `${t}: ${v[0]} مقابل ${v[1]} للخصوم`))), art: table("متوسط المباراة الواحدة", [Z, "الخصوم"], K.map(([t, v]) => cells(t, v))) };
    }],
    ["sum", 3, "مقال: سنة الطواحين", "مقال قصير يلخص السنة من أرقامها.", () => {
      const L = all(), r = U.rec(L), h = [0, 1].map(i => U.rec(part(i))), s = top(a => a.get("goals"), 1), a = top(q => q.get("assists"), 1), big = TOPICS[3][4]().art.rows[0], un = streak(x => x.res !== "l"), v = [part(0), part(1)].map(l => P(l) / lg(l).length), n = l => l.map(q => q[0]).join(" و");
      return { text: put(`✍️ | سنة ${Z}: ${Y} بالأرقام`, `لعب ${Z} ${U.N.match(r.n)} رسمية في عام ${Y}، وخرج منها بـ${wdl(r)}. سجل ${U.N.goal(r.gf)} واستقبل ${r.ga}.`, `من يناير إلى مايو: ${wdl(h[0])}، بمعدل ${f1(v[0])} نقطة في المباراة بالدوري. ومن أغسطس إلى ديسمبر: ${wdl(h[1])}، بمعدل ${f1(v[1])}.`, `الهداف: ${n(s)} (${U.nG(s[0][1])}${s.length > 1 ? " لكل لاعب" : ""}). والأكثر صناعة: ${n(a)} (${asst(a[0][1])}${a.length > 1 ? " لكل لاعب" : ""}).`, `أكبر فوز كان على ${big.label} ${big.cells[0].t}، وأطول سلسلة بلا خسارة امتدت ${U.N.match(un.length)}.`, `وخرج بشباك نظيفة في ${U.N.match(clean(L))}، ولم يسجل في ${U.N.match(blank(L))}.`), art: TOPICS[0][4]().art };
    }],
    ["vote", 3, "تصويت: نجم السنة", "تغريدة تفاعل بأكثر أربعة مساهمة بالأهداف.", () => {
      const l = U.squadTop(all(), GA).slice(0, 4), one = (n, f) => (U.squadTop(all(), f).find(q => q[0] === n) || [0, 0])[1], g = l.map(q => one(q[0], a => a.get("goals"))), s = l.map(q => one(q[0], a => a.get("assists"))), n = l.map(q => one(q[0], a => a.n));
      return { text: put(`🏆 | من هو نجم ${Z} في عام ${Y}؟`, l.map((q, i) => `${i + 1}. ${q[0]}: ${[g[i] && U.nG(g[i]), s[i] && asst(s[i])].filter(Boolean).join(" و")}`).join("\n"), "اكتب اختيارك 👇"), art: table(`من هو نجم ${Z} في ${Y}؟`, ["أهداف", "صناعة", "مباريات"], l.map((q, i) => cells(q[0], [g[i], s[i], n[i]], { photo: photo(q[0]) })), { plain: true, sub: "أكثر أربعة مساهمة بالأهداف" }) };
    }]
  ];

  // ---------- الواجهة
  const cur = () => TOPICS.find(t => t[0] === U.S().yr) || TOPICS[0];
  const build = () => { const l = all(), k = cur()[0]; if (!last || last.k !== k || last.l !== l) last = { k, l, v: cur()[4]() }; return last.v; };
  const text = () => { if (!U) return ""; const st = U.S(); return st.yrText != null ? st.yrText : build().text.replace(/لـال/g, "لل"); };
  function set(k, v) { const st = U.S(); st.yrText = null; st[k] = v; render(); }
  function typed(v) { U.S().yrText = v; const l = document.getElementById("yrLen"); if (l) l.textContent = U.tweetLen(v) + " من 280"; clearTimeout(typed.t); typed.t = setTimeout(nzStudio._test.draw, 400); }
  function view(u) {
    U = u; const { chip, lab, esc } = u, L = all(), r = u.rec(L), t = cur(), txt = text(), n = u.tweetLen(txt);
    if (!L.length) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">ما فيه مباريات مسجلة في عام ${Y}.</div>`;
    const box = (v, k, s) => `<div class="ittihad-card p-4 min-w-0"><div class="text-xs font-bold text-[#A9A9B2]">${k}</div><div class="text-2xl sm:text-3xl font-black text-white mt-1" dir="ltr">${v}</div><div class="text-xs text-[#A9A9B2] mt-1">${s}</div></div>`;
    return `<div class="space-y-5"><div><h2 class="text-xl font-black text-white">إحصائيات عام ${Y}</h2><p class="text-xs text-[#A9A9B2] mt-1 leading-relaxed">مباريات الزلفي الرسمية من يناير إلى ديسمبر ${Y} فقط، بدون الوديات. اختر موضوع من تحت، ويطلع لك نصه وصورته.</p></div>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">${box(r.n, "المباريات", `${r.w} فوز، ${r.d} تعادل، ${r.l} خسارة`)}${box(`${r.gf}-${r.ga}`, "الأهداف له وعليه", `الفارق <span dir="ltr">${r.gf - r.ga > 0 ? "+" : ""}${r.gf - r.ga}</span>`)}${box(P(L), "نقاط الدوري", `من ${u.N.match(lg(L).length)}`)}${box(clean(L), "شباك نظيفة", `ولم يسجل في ${blank(L)}`)}</div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">
      ${GROUPS.map((g, i) => `<div>${lab(g)}<div class="flex flex-wrap gap-2">${TOPICS.filter(q => q[1] === i).map(q => chip(q === t, `nzYear.set('yr','${q[0]}')`, q[2])).join("")}</div></div>`).join("")}
      <p class="text-xs text-[#A9A9B2] leading-relaxed">${t[3]}</p>
      <div>${lab("النص، وتقدر تعدل عليه")}<textarea id="studioText" rows="${Math.min(20, Math.max(9, txt.split("\n").length + 2))}" oninput="nzYear.typed(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(txt)}</textarea>
        <div class="flex items-center justify-between text-xs text-[#A9A9B2] mt-1"><span id="yrLen">${n} من 280</span>${st().yrText != null ? `<button type="button" onclick="nzYear.set('yrText', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        ${n > 280 ? `<p class="text-xs text-[#A9A9B2] mt-1">أطول من 280، يناسب الحساب الموثق.</p>` : ""}
        <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ النص</button><button type="button" onclick="nzStudio.post()" class="min-h-[46px] btn-nz-outline text-sm">فتحها في تويتر</button></div></div></div>${u.preview()}</div></div>`;
  }
  const st = () => U.S();

  // ---------- الرسم، بنفس ألوان صور الإحصائيات
  async function draw(cv) {
    const a = build().art, size = st().size, wide = size === "wide", story = size === "story", { c, W, H } = await U.base(cv, size, "", U.SIZES[size][1]), X = W - 64, top = story ? 340 : wide ? 90 : 240, bottom = H - (story ? 240 : 112);
    if (a.k === "bars") { const f = await Promise.all(a.photos.map(p => p && U.img(p))); return U.drawBars(c, W, H, size, top, bottom, X, { ...a, faces: f.some(Boolean) ? f : null }); }
    const say = (t, x, y, px, w, room, col, al) => { c.textAlign = al || "center"; U.fit(c, t, Math.round(px), w, room, 11); c.fillStyle = col; c.fillText(t, x, y); };
    say(a.title, X, top - (wide ? 0 : 20), wide ? 42 : 52, 900, W - 270, c.K.ink, "right"); say(a.sub, X, top + (wide ? 38 : 26), 25, 700, W - 270, c.K.soft, "right");
    const n = a.rows.length, k = a.heads.length, pics = await Promise.all(a.rows.map(r => (r.logo || r.photo) && U.img(r.logo || r.photo))), y0 = top + (wide ? 70 : 74), hh = wide ? 54 : 66, h = Math.min(n < 5 ? 180 : wide ? 120 : 132, (bottom - (a.foot ? 46 : 0) - y0 - hh - 10) / n), nameW = wide ? 420 : k > 3 ? 190 : 330, x0 = X - nameW, cw = (x0 - 64) / k, y1 = y0 + hh + 10;
    a.heads.forEach((t, i) => { const on = !i && !a.plain && k < 4; U.rr(c, x0 - (i + 1) * cw + 4, y0, cw - 8, hh, 14); c.fillStyle = on ? "#F28C28" : "rgba(23,19,15,.88)"; c.fill(); say(t, x0 - i * cw - cw / 2, y0 + hh / 2 + 10, k > 3 ? 26 : 30, 900, cw - 24, on ? "#17130F" : "#fff"); });
    a.rows.forEach((r, i) => {
      const y = y1 + i * h, m = y + h / 2, px = Math.min(33, Math.max(17, h * .42)); let lx = X - 4;
      U.rr(c, 40, y + 2, W - 80, h - 5, 14); c.fillStyle = r.hot ? "rgba(242,140,40,.34)" : i % 2 ? "rgba(255,255,255,.34)" : "rgba(255,255,255,.62)"; c.fill();
      if (pics[i] && r.photo) { const s = Math.min(110, h * .78); c.save(); c.beginPath(); c.arc(X - s / 2, m, s / 2, 0, 7); c.fillStyle = "#D9CBB8"; c.fill(); c.clip(); U.cover(c, pics[i], X - s, m - s / 2, s, s, .05); c.restore(); lx = X - s - 16; }
      else if (pics[i]) { U.inside(c, pics[i], X - h * .36, m, h * .68); lx = X - h * .78; }
      say(r.label, lx, m + px * .36, px, 800, nameW - (X - lx) - 14, c.K.ink, "right");
      r.cells.forEach((q, j) => {
        const mid = x0 - j * cw - cw / 2, num = /^[\d+\-./%:\s]+$/.test(q.t), big = Math.min(num ? (n < 5 ? 60 : 40) : 30, h * .5);
        if (q.res) { const w = Math.min(cw - 26, 190); U.rr(c, mid - w / 2, m - h * .37, w, h * .74, 12); c.fillStyle = "#1E8A4E"; c.fill(); }
        c.direction = num ? "ltr" : "rtl"; say(q.t, mid, m + big * .36, big, 900, cw - 26, q.res ? "#fff" : c.K.ink); c.direction = "rtl";
      });
    });
    if (a.foot) say(a.foot, X, Math.min(bottom - 12, y1 + n * h + 36), 23, 800, W - 128, c.K.soft, "right");
    c.direction = "rtl"; c.textAlign = "right"; U.foot(c, W, H, size);
  }
  window.nzYear = { view, text, set, typed, draw, art: () => Boolean(U && build().art), who: () => null, name: () => cur()[0], _test: { TOPICS, all, build } };
})();
