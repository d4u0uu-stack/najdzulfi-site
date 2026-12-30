// الإصابات والغيابات: يُحمَّل في الصفحة الخاصة فقط
// الغايب = لاعب في قائمة الفريق وما ظهر في التشكيلة الأساسية ولا دكة البدلاء. السبب يكتبه المستخدم ويُحفظ في خادم الموقع، وليس في ملفات الموقع العامة
(function () {
  const ZULFI = "الزلفي";
  // [الرمز، المفرد، عنوان القائمة، رمز التغريدة]
  const KINDS = [["inj", "مصاب", "المصابون", "🚑"], ["sus", "موقوف", "الموقوفون", "🟥"], ["out", "مستبعد", "المستبعدون", "⛔️"], ["fit", "غير جاهز", "غير الجاهزين", "⏳"], ["own", "ظروف خاصة", "ظروف خاصة", "👤"], ["abs", "غائب", "الغائبون", "❌"]];
  const NOT_YET = "new", BACK = "in"; // لم ينضم بعد، وموجود (للمباراة القادمة فقط)
  let U = null, DB = null, SEED = {}, asked = 0, failed = false, LINE = null;

  async function load() {
    asked = Date.now();
    const r = await siteApi("absences").catch(() => null); failed = !(r && r.ok && r.data && r.data.list); SEED = await fetch("/assets/absences.json", { cache: "no-cache" }).then(q => q.ok ? q.json() : {}).catch(() => SEED);
    if (!failed || !DB) { DB = {}; [SEED, failed ? {} : r.data.list].forEach(l => Object.entries(l).forEach(([m, v]) => { DB[m] = { ...(DB[m] || {}), ...v }; })); }
    // قائمة مباراة اليوم إذا نزلت في المصدر قبل اللقاء
    const l = await siteApi("live").catch(() => null), s = l && l.ok && l.data.snaps && l.data.snaps.now; LINE = s && s.bench && s.xi.home.length ? { id: l.data.match, home: s.xi.home.concat(s.bench.home), away: s.xi.away.concat(s.bench.away) } : null;
    if (state.dbTab === "absence" && (document.activeElement || {}).id !== "studioText") render();
  }
  const keyOf = x => String(x.m.fotmobId || x.m.id), rec = (x, p) => ((DB || {})[keyOf(x)] || {})[p.id] || null;

  // ---------- المباريات
  function played() { return U.appearances().matches.filter(x => x.season === U.SEASON && x.team.length >= 11); }
  function nextOne() {
    const n = APP_DATA.nextMatch || {}; if (!n.home || played().some(x => String(x.m.fotmobId) === String(n.fotmobId))) return null;
    const home = n.home === ZULFI, side = home ? "home" : "away", t = LINE && LINE.id === String(n.fotmobId) && LINE[side].length > 11 ? LINE[side] : null;
    return { next: 1, ready: Boolean(t), m: { id: n.id, fotmobId: n.fotmobId, home: n.home, away: n.away, date: (n.dateText || "").split(" | ")[0], homeLogo: n.homeLogo, awayLogo: n.awayLogo }, home, side, opp: home ? n.away : n.home, t: Date.parse(n.targetIso), round: (/الجولة\s*(\d+)/.exec(n.stadium || "") || [])[1] || "", ids: t && new Set(t.map(q => { const p = U.squad().find(z => String(z.fotmobId || "") === q.id || U.nameOf(z) === U.sameName(q.name)); return p && p.id; })) };
  }
  const matches = () => [nextOne(), ...played()].filter(Boolean);
  const cur = () => { const l = matches(); return l.find(x => keyOf(x) === U.S().abMatch) || l[0]; };
  const inTeam = (x, p) => x.next ? x.ids.has(p.id) : x.team.some(r => r.p && r.p.id === p.id);

  // لاعب مكتوب بالاسم وليس في قائمة الفريق: رقمه يبدأ بـ x-
  const extra = (id, r) => ({ id, name: r.name, first: r.name, last: "", x: 1 }), extras = x => Object.entries((DB || {})[keyOf(x)] || {}).filter(([id, r]) => id.startsWith("x-") && r.name).map(([id, r]) => ({ p: extra(id, r), ...r }));
  const real = r => Boolean(r) && KINDS.some(k => k[0] === r.s);
  // غيابات مباراة: [{ p, s, note, back }]
  function absent(x) { return [...listed(x), ...extras(x)]; }
  function listed(x) {
    const sq = U.squad();
    if (x.next && !x.ready) { // قبل نزول التشكيلة: اللي سجلتهم، والمصابين من آخر مباراة إذا ما حان موعد رجعتهم
      const last = played()[0];
      return sq.map(p => { const r = rec(x, p), o = last && rec(last, p); if (r) return r.s === BACK || r.s === NOT_YET ? null : { p, ...r }; return o && ["inj", "own"].includes(o.s) && !inTeam(last, p) && !(o.back && Date.parse(o.back) <= x.t) ? { p, ...o, guess: 1 } : null; }).filter(Boolean);
    }
    return sq.filter(p => !inTeam(x, p) || real(rec(x, p))).map(p => ({ p, s: "abs", ...(rec(x, p) || {}) })).filter(r => r.s !== NOT_YET && r.s !== BACK);
  }
  const missed = (x, p) => p.x ? real(rec(x, p)) : real(rec(x, p)) || (!inTeam(x, p) && ![NOT_YET, BACK].includes((rec(x, p) || {}).s));
  // كم مباراة ورا بعض غابها إلى هذي المباراة، ومن أول القائمة نوقف عند أول مباراة حضرها
  function streak(x, p) { const l = played(), i = x.next ? 0 : l.indexOf(x), out = x.next && x.ready && missed(x, p) ? [x] : []; for (const y of l.slice(i)) { if (!missed(y, p)) break; out.push(y); } return out; }
  const kind = k => KINDS.find(q => q[0] === k) || KINDS[5], nM = n => U.N.match(n), shown = k => (U.S().abHide || {})[k] !== true;
  const dateAr = d => { const t = Date.parse(d + "T12:00:00Z"); return isNaN(t) ? "" : new Date(t).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", timeZone: "UTC" }); };
  const detail = (x, r) => r.note || (r.back ? `يعود ${dateAr(r.back)}` : (n => n > 1 ? nM(n) : n === 1 ? "أول غياب" : kind(r.s)[1])(streak(x, r.p).length));
  const title = x => `${x.round ? `الجولة ${x.round}، ` : ""}${x.m.date}`;

  function season() {
    const l = played();
    return U.squad().map(p => { const g = l.filter(y => missed(y, p)), by = {}; g.forEach(y => { const s = (rec(y, p) || {}).s || "abs"; by[s] = (by[s] || 0) + 1; }); return { p, n: g.length, by, seen: l.some(y => inTeam(y, p)), g }; }).filter(q => q.n).sort((a, b) => b.n - a.n);
  }
  const TOPICS = [
    ["match", "غيابات مباراة", x => {
      const a = absent(x), blocks = KINDS.filter(k => shown(k[0])).map(k => [k[2], k[3], a.filter(r => r.s === k[0]).map(r => [r.p, detail(x, r)])]).filter(b => b[2].length);
      return { h: `🚑 | غيابات ${ZULFI} أمام ${x.opp}`, s: title(x), blocks, p: blocks.length ? [] : [x.next && !x.ready ? "ما سجلت غيابات لهذي المباراة إلى الآن." : `قائمة ${ZULFI} مكتملة بدون غيابات.`] };
    }],
    ["season", "الأكثر غيابًا", () => {
      const l = season().filter(q => U.S().abAll || q.seen).slice(0, 10); return { h: `📋 | الأكثر غيابًا عن قائمة ${ZULFI}`, s: `من ${nM(played().length)} في موسم ${U.SEASON}`, blocks: [["", "▪️", l.map(q => [q.p, nM(q.n)])]], p: [] };
    }],
    ["player", "سجل لاعب", () => {
      const l = season(), q = l.find(z => z.p.id === U.S().abPlayer) || l.find(z => z.seen) || l[0]; if (!q) return { h: "👤 | سجل الغياب", s: "", blocks: [], p: ["ما فيه غيابات مسجلة."] };
      const rows = q.g.slice(0, 12).map(y => [null, kind((rec(y, q.p) || {}).s)[1], `أمام ${y.opp}${y.round ? ` (الجولة ${y.round})` : ""}`]);
      return { h: `👤 | غيابات ${U.nameOf(q.p)}`, s: `${nM(q.n)} من أصل ${played().length} في موسم ${U.SEASON}`, blocks: [["", "▪️", rows]], p: q.n > 12 ? [`وغاب قبلها عن ${nM(q.n - 12)}.`] : [] };
    }],
    ["cards", "البطاقات", () => {
      const by = {}; played().filter(x => x.round).forEach(x => U.evs(x).forEach(e => { if (e.side !== x.side || !["yellow", "red"].includes(e.type)) return; const b = by[e.name] = by[e.name] || { y: 0, r: 0 }; b[e.type === "red" ? "r" : "y"]++; }));
      const L = Object.entries(by), nY = n => n === 1 ? "بطاقة واحدة" : n === 2 ? "بطاقتان" : `${n} بطاقات`, P = n => U.squad().find(p => U.nameOf(p) === n) || { name: n }, f = k => L.filter(q => q[1][k]).sort((a, b) => b[1][k] - a[1][k]).map(q => [P(q[0]), nY(q[1][k])]);
      return { h: `🟨 | بطاقات لاعبي ${ZULFI} في الدوري`, s: `موسم ${U.SEASON}، إلى الجولة ${(played().find(x => x.round) || {}).round || ""}`, blocks: [["البطاقات الصفراء", "🟨", f("y").slice(0, 9)], ["البطاقات الحمراء", "🟥", f("r")]].filter(b => b[2].length), p: [] };
    }]
  ];
  const topic = () => TOPICS.find(t => t[0] === U.S().ab) || TOPICS[0], nm = p => p.name || U.nameOf(p), data = () => topic()[2](cur());
  function build() {
    const x = cur(), d = data(), tag = topic()[0] === "match" && x ? "#" + [x.m.home, x.m.away].map(c => c.replace(/\s+/g, "_")).join("_") + " | " : "";
    return [d.h + (d.s ? "\n" + d.s : ""), ...d.blocks.map(([h, e, r]) => (h ? h + ":\n" : "") + r.map(q => q[0] ? `▪️ ${nm(q[0])}: ${q[1]}` : `▪️ ${q[2]}: ${q[1]}`).join("\n")), ...d.p, tag + "#طواحين_نجد"].join("\n\n").replace(/([A-Za-z]+)(?=[^A-Za-z\n]*\d)/g, "$1\u200f");
  }
  const text = () => { const st = U.S(); return st.abText != null ? st.abText : build(); };
  function set(k, v) { const st = U.S(); st.abText = null; st[k] = v; render(); }
  function hide(k) { const st = U.S(); set("abHide", { ...(st.abHide || {}), [k]: shown(k) }); }
  function typed(v) { U.S().abText = v; const l = document.getElementById("abLen"); if (l) l.textContent = U.tweetLen(v) + " من 280"; clearTimeout(typed.t); typed.t = setTimeout(nzStudio._test.draw, 400); }
  const cast = () => { const d = data(); return { P: d.blocks.flatMap(b => b[2]).filter(q => q[0] && q[0].photo).map(q => ({ id: q[0].id, n: nm(q[0]), face: q[0].photo })), duo: null, one: null }; };
  const who = () => topic()[0] === "player" ? (season().find(z => z.p.id === U.S().abPlayer) || season().find(z => z.seen) || {}).p || null : null;

  // ---------- الحفظ
  async function save(list, quiet) {
    const old = DB; DB = JSON.parse(JSON.stringify(DB || {}));
    list.forEach(e => { const m = DB[e.m] = DB[e.m] || {}; if (e.s) m[e.p] = { s: e.s, ...(e.name ? { name: e.name } : {}), ...(e.note ? { note: e.note } : {}), ...(e.back ? { back: e.back } : {}) }; else delete m[e.p]; });
    U.S().abText = null; if (window.nzAbsencesPage) nzAbsencesPage.refresh();
    if (quiet) { const t = document.getElementById("studioText"); if (t) { t.value = build(); typed(t.value); U.S().abText = null; } } else render(); // الكتابة في الخانة ما تعيد رسم الصفحة
    const r = await siteApi("absences", { method: "POST", body: { list } }).catch(() => null);
    if (r && r.ok) { showToast("انحفظ"); return; }
    DB = old; render(); showToast(r && r.status === 401 ? "انتهى دخولك، اقفل الصفحة وادخل بالرمز مرة ثانية" : "ما انحفظ، حاول مرة ثانية");
  }
  const P = id => U.squad().find(p => p.id === id) || (r => r && r.p)(extras(cur()).find(r => r.p.id === id));
  // تغيير السبب: لهذي المباراة، أو لكل غيابه المتتالي
  function mark(id, s) {
    const x = cur(), p = P(id), o = rec(x, p) || {}, all = U.S().abRun && streak(x, p).length > 1 ? streak(x, p) : [x], list = [...new Set(all.concat(x))];
    save(list.map(y => ({ m: keyOf(y), p: id, name: p.x ? p.name : "", s: s === "abs" && !p.x && !inTeamSafe(y, p) && !y.next && !(SEED[keyOf(y)] || {})[id] ? "" : s, note: s === "abs" ? "" : o.note, back: s === "abs" ? "" : o.back })));
  }
  const inTeamSafe = (y, p) => !y.next && inTeam(y, p);
  // إضافة لاعب من الخانة: من القائمة أو بكتابة اسمه
  function add() {
    const g = i => (document.getElementById(i) || {}).value || "", x = cur(), name = g("abNewName").trim(), id = name ? "x-" + Date.now().toString(36) : g("abNewPlayer"), s = g("abNewKind") || "inj";
    if (!id) { showToast("اختر اللاعب أو اكتب اسمه"); return; }
    save([{ m: keyOf(x), p: id, name, s, note: g("abNewNote").trim(), back: g("abNewBack") }]);
  }
  // شيل اللاعب من غيابات هذي المباراة
  function drop(id) { save([{ m: keyOf(cur()), p: id, s: id.startsWith("x-") ? "" : BACK }]); }
  function rename(id, v) { const x = cur(), r = rec(x, { id }), name = String(v).trim(); if (!r || !name) return; save([{ m: keyOf(x), p: id, ...r, name }]); }
  function field(id, k, v) { const x = cur(), p = P(id), a = absent(x).find(r => r.p.id === id) || { s: "abs" }; const toInj = a.s === "abs" && k === "note" && String(v).trim(); save([{ m: keyOf(x), p: id, name: p.x ? p.name : "", s: toInj ? "inj" : a.s, note: a.note, back: a.back, [k]: String(v).trim() }], !toInj && !a.guess); }

  function view(u) {
    U = u; const { chip, lab, sel, opt, esc } = u, st = u.S(); if (!asked) load();
    if (!DB) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">نجهز سجل الغيابات...</div>`;
    const x = cur(), t = topic(), k = t[0], d = x ? data() : { h: "", s: "", blocks: [], p: [] }, txt = text(), a = x ? absent(x) : [], faceTag = p => `<span class="w-10 h-10 rounded-full overflow-hidden shrink-0 bg-[#34343D] grid place-items-center text-xs font-bold">${p.photo ? `<img src="${esc(p.photo)}" alt="" class="w-full h-full object-cover object-top" />` : esc(p.num || "")}</span>`;
    const inp = "w-full min-h-[40px] bg-[#0B0B0B] border border-[#34343D] rounded-lg px-3 text-xs text-white";
    const card = r => { const n = streak(x, r.p).length; return `<div class="p-3 rounded-xl bg-[#212127] border border-[#34343D] space-y-3"><div class="flex items-center gap-3">${faceTag(r.p)}<div class="min-w-0 flex-1">${r.p.x ? `<input type="text" maxlength="40" aria-label="اسم اللاعب" value="${esc(nm(r.p))}" onchange="nzAbsence.rename('${r.p.id}',this.value)" class="${inp} mb-1 font-bold" />` : `<p class="text-sm font-bold">${esc(nm(r.p))}</p>`}<p class="text-xs text-[#A9A9B2]">${r.guess ? "مسجل من المباراة الماضية" : n > 1 ? `غاب ${nM(n)} ورا بعض` : x.next && !x.ready ? "متوقع غيابه" : "غاب عن هذي المباراة"}</p></div><button type="button" onclick="nzAbsence.drop('${r.p.id}')" class="shrink-0 min-h-[40px] px-3 rounded-lg border border-[#34343D] text-xs font-bold text-[#F87171]">شيله</button></div>
      <div class="flex flex-wrap gap-1.5">${KINDS.map(q => chip(r.s === q[0], `nzAbsence.mark('${r.p.id}','${q[0]}')`, q[1])).join("")}${r.p.x || (x.next && !x.ready) ? "" : chip(false, `nzAbsence.mark('${r.p.id}','new')`, "ما كان منضم")}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2"><label class="text-[11px] text-[#A9A9B2]">اسم الإصابة أو السبب<input type="text" maxlength="44" value="${esc(r.note || "")}" placeholder="مثل: إصابة في الركبة" onchange="nzAbsence.field('${r.p.id}','note',this.value)" class="${inp} mt-1" /></label><label class="text-[11px] text-[#A9A9B2]">موعد العودة<input type="date" style="color-scheme:dark" value="${esc(r.back || "")}" onchange="nzAbsence.field('${r.p.id}','back',this.value)" class="${inp} mt-1" /></label></div></div>`; };
    const rest = x ? u.squad().filter(p => !a.some(r => r.p.id === p.id)) : [], L1 = "text-[11px] text-[#A9A9B2] block", form = `<div class="p-3 sm:p-4 rounded-xl border border-[#E85F12] space-y-3"><p class="text-sm font-black">أضف لاعب</p><div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <label class="${L1}">اللاعب<select id="abNewPlayer" class="${inp} mt-1">${opt("", "اختر من قائمة الفريق", true)}${rest.map(p => opt(p.id, nm(p))).join("")}</select></label><label class="${L1}">أو اكتب اسمه إذا مو في القائمة<input id="abNewName" type="text" maxlength="40" class="${inp} mt-1" /></label>
      <label class="${L1}">السبب<select id="abNewKind" class="${inp} mt-1">${KINDS.map(q => opt(q[0], q[1], q[0] === "inj")).join("")}</select></label><label class="${L1}">اسم الإصابة أو السبب<input id="abNewNote" type="text" maxlength="44" placeholder="مثل: إصابة في الركبة" class="${inp} mt-1" /></label>
      <label class="${L1}">موعد العودة (اختياري)<input id="abNewBack" type="date" style="color-scheme:dark" class="${inp} mt-1" /></label></div><button type="button" onclick="nzAbsence.add()" class="w-full min-h-[46px] btn-nz-solid text-sm">إضافة</button></div>`, se = k === "season" || k === "player" ? season() : [], hiddenN = se.filter(q => !q.seen).length;
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">
      ${failed ? `<p class="text-xs font-bold text-[#F87171]">ما قدرنا نفتح الأسباب المحفوظة. <button type="button" class="underline" onclick="nzAbsence.reload()">حاول مرة ثانية</button></p>` : ""}
      <div class="flex flex-wrap gap-2">${TOPICS.map(q => chip(q === t, `nzAbsence.set('ab','${q[0]}')`, q[1])).join("")}</div>
      ${k === "match" && x ? `<div>${lab("المباراة")}${sel("nzAbsence.set('abMatch', this.value)", matches().map(q => opt(keyOf(q), `${q.m.home} × ${q.m.away}، ${q.m.date}${q.next ? " (القادمة)" : ""}`, keyOf(q) === keyOf(x))).join(""))}</div>
        ${x.next && !x.ready ? `<p class="text-xs text-[#A9A9B2] leading-relaxed">التشكيلة ما نزلت إلى الآن. أضف الغيابات المعلنة، وإذا نزلت القائمة يتسجل الغايبين لحالهم.</p>` : ""}
        ${form}
        <div class="space-y-3"><div class="flex items-center justify-between gap-3"><p class="text-sm font-black">${a.length ? `خارج القائمة: ${a.length}` : "ما فيه غيابات"}</p></div>
          ${a.length && !(x.next && !x.ready) ? `<label class="flex items-start gap-2 text-xs text-[#D1D5DB] cursor-pointer leading-relaxed"><input type="checkbox" class="mt-0.5 w-4 h-4 accent-[#E85F12] shrink-0" ${st.abRun ? "checked" : ""} onchange="nzAbsence.set('abRun', this.checked)" /><span>طبّق السبب على كل غيابه المتتالي إلى هذي المباراة</span></label>` : ""}${a.map(card).join("")}${x.next && !x.ready ? "" : (l => l.length ? `<div>${lab("شلتهم من الغيابات، اضغط الاسم إذا تبي ترجعه")}<div class="flex flex-wrap gap-2">${l.map(p => chip(false, `nzAbsence.mark('${p.id}','abs')`, nm(p))).join("")}</div></div>` : "")(u.squad().filter(p => !inTeam(x, p) && [NOT_YET, BACK].includes((rec(x, p) || {}).s)))}</div>
        <div>${lab("اللي يظهر في الصورة والتغريدة")}<div class="flex flex-wrap gap-2">${KINDS.map(q => chip(shown(q[0]), `nzAbsence.hide('${q[0]}')`, `${q[2]} ${a.filter(r => r.s === q[0]).length}`)).join("")}</div></div>` : ""}
      ${k === "player" && se.length ? `<div>${lab("اللاعب")}${sel("nzAbsence.set('abPlayer', this.value)", se.map(q => opt(q.p.id, `${nm(q.p)} (${q.n})`, q.p.id === (st.abPlayer || (se.find(z => z.seen) || se[0]).p.id))).join(""))}</div>` : ""}
      ${k === "season" && hiddenN ? `<label class="flex items-start gap-2 text-xs text-[#D1D5DB] cursor-pointer leading-relaxed"><input type="checkbox" class="mt-0.5 w-4 h-4 accent-[#E85F12] shrink-0" ${st.abAll ? "checked" : ""} onchange="nzAbsence.set('abAll', this.checked)" /><span>أظهر اللي ما دخلوا أي قائمة هذا الموسم (${hiddenN})</span></label>` : ""}
      ${k !== "match" ? `<div><h3 class="text-base font-black">${esc(d.h.replace(/^\S+ \| /, ""))}</h3><p class="text-xs text-[#A9A9B2] mb-2">${esc(d.s)}</p>${d.blocks.map(([h, , r]) => `${h ? `<p class="text-xs font-bold text-[#FF8A45] mt-4 mb-2">${esc(h)}</p>` : ""}<div class="space-y-2">${r.map(q => `<div class="flex items-center justify-between gap-3 p-2.5 px-3 rounded-xl bg-[#212127] border border-[#34343D]"><span class="text-[13px] font-bold">${esc(q[0] ? nm(q[0]) : q[2])}</span><b class="text-sm text-[#FF7A2E]">${esc(q[1])}</b></div>`).join("")}</div>`).join("")}</div>` : ""}
      <div>${lab("التغريدة، وتقدر تعدل عليها")}<textarea id="studioText" rows="12" oninput="nzAbsence.typed(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(txt)}</textarea>
        <div class="flex items-center justify-between text-xs text-[#A9A9B2] mt-1"><span id="abLen">${u.tweetLen(txt)} من 280</span>${st.abText != null ? `<button type="button" onclick="nzAbsence.set('abText', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ التغريدة</button><button type="button" onclick="nzStudio.post()" class="min-h-[46px] btn-nz-outline text-sm">فتحها في تويتر</button></div></div>
      <p class="text-xs text-[#A9A9B2] leading-relaxed">انتبه: السبب والتفاصيل اللي تحطها هنا تظهر للجمهور على طول في صفحة «الإصابات والغيابات»، حتى للمباراة القادمة.</p></div>${u.preview()}</div>`;
  }
  window.nzAbsence = { view, text, set, hide, typed, mark, field, add, drop, rename, cast, who, round: () => topic()[0] === "match" ? (cur() || {}).round : "", name: () => topic()[0], reload: load, _test: { TOPICS, matches, absent, season, streak, db: d => { if (d) DB = d; return DB; } } };
})();
