/* صفحتا «ألعاب الزلفي» (كل الفئات والرياضات) و«حكام مباريات الزلفي». تُحمَّل عند فتحها فقط.
   البيانات: assets/ext/teams.json وreferees.json، يكتبها scripts/club_teams.py من مسابقات الاتحاد السعودي */
(function () {
  const Z = "الزلفي", SPORTS = [
    ["كرة القدم", "Football", [["f1", "الفريق الأول", "First team"], ["f21", "تحت 21", "U-21"], ["f18", "تحت 18", "U-18"], ["f17", "تحت 17", "U-17"], ["f16", "تحت 16", "U-16"], ["f15", "تحت 15", "U-15"], ["f14", "تحت 14", "U-14"], ["f13", "البراعم تحت 13", "U-13"], ["f12", "البراعم تحت 12", "U-12"], ["f11", "البراعم تحت 11", "U-11"], ["f9", "البراعم تحت 9", "U-9"], ["f7", "البراعم تحت 7", "U-7"], ["f5", "البراعم تحت 5", "U-5"]]],
    ["كرة الصالات", "Futsal", [["s1", "الصالات، الفريق الأول", "Futsal first team"], ["s20", "الصالات تحت 20", "Futsal U-20"]]],
    ["كرة القدم النسائية", "Women's football", [["w1", "السيدات", "Women"], ["w17", "الناشئات تحت 17", "Girls U-17"], ["w15", "الفتيات تحت 15", "Girls U-15"]]],
    ["الألعاب الأخرى", "Other games", [["e1", "كرة القدم الإلكترونية", "Esports"], ["b1", "كرة القدم الشاطئية", "Beach soccer"]]]
  ]; // تظهر الفئة إذا لها مباريات معلنة فقط
  const ALL = SPORTS.flatMap(s => s[2]), label = id => { const t = ALL.find(x => x[0] === id); return t ? tr(t[1], t[2]) : id; };
  const MAIN = "main", ROLE = { main: ["حكم ساحة", "Referee"], line: ["حكم مساعد", "Assistant"], fourth: ["حكم رابع", "Fourth official"], var: ["حكم الفيديو", "VAR"], avar: ["مساعد الفيديو", "AVAR"] };
  let T = null, R = null, failed = false, asked = false;
  function load() {
    asked = true; failed = false;
    const get = f => fetch(`/assets/ext/${f}.json`, { cache: "no-cache" }).then(r => r.ok ? r.json() : Promise.reject());
    Promise.all([get("teams"), get("referees")]).then(([t, r]) => { T = t; R = r.refs; window.nzRefNames = Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v.name])); }).catch(() => { failed = true; }).finally(() => { if (/^(teams|referee|admin)/.test(state.view)) render(); });
  }
  const wrap = b => `<section class="max-w-[1000px] mx-auto px-3 sm:px-4 py-8 sm:py-10">${b}</section>`;
  const wait = () => { if (!asked) load(); return wrap(`<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">${failed ? tr("تعذر التحميل، حدّث الصفحة", "Could not load, please refresh") : tr("لحظات...", "Loading...")}</div>`); };
  const num = n => `<span dir="ltr">${n}</span>`, cName = n => { const c = T.clubs[n]; return escAttr(state.lang === "en" ? CLUB_EN_MAP[n] || (c && c.en) || n : n); };
  const crest = (n, s) => { const l = (T.clubs[n] || {}).logo; return l ? `<img src="${escAttr(l.replace(/^\./, ""))}" alt="" loading="lazy" decoding="async" class="object-contain shrink-0" style="width:${s}px;height:${s}px;border-radius:5px" />` : `<span class="grid place-items-center rounded-full bg-[#2B2B33] text-[11px] font-black shrink-0" style="width:${s}px;height:${s}px">${escAttr(n.replace(/^(نادي |[أا]كاديمية )?(ال)?/, "").slice(0, 2))}</span>`; };
  const day = (d, y) => { const t = Date.parse(d + "T12:00:00Z"); return isNaN(t) ? "" : new Date(t).toLocaleDateString(state.lang === "en" ? "en-GB" : "ar-SA-u-ca-gregory-nu-latn", { weekday: y ? undefined : "long", day: "numeric", month: "long", year: y ? "numeric" : undefined, timeZone: "UTC" }); };
  const clock = t => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${tr(h < 12 ? "ص" : "م", h < 12 ? "AM" : "PM")}`; };
  const round = r => state.lang === "en" ? String(r || "").replace("الجولة", "Round").replace("دور الـ", "Round of").replace("تصفيات", "Qualifying") : String(r || "").replace("Third Place - Region", "تحديد المركز الثالث").replace("Final - Region", "نهائي المنطقة");
  const mark = g => { if (g.hs === undefined || g.as === undefined) return ""; const d = (g.h === Z ? 1 : -1) * (g.hs - g.as); return d > 0 ? "w" : d < 0 ? "l" : "d"; };
  const COLOR = { w: "#15803D", l: "#B91C1C", d: "#5B5B66" };
  const sum = L => L.reduce((a, g) => { const k = mark(g); if (!k) return a; a.p++; a[k]++; a.gf += g.h === Z ? g.hs : g.as; a.ga += g.h === Z ? g.as : g.hs; return a; }, { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 });
  const tile = (v, t) => `<div class="ittihad-card rounded-2xl p-3 text-center min-w-0"><div class="text-xl sm:text-2xl font-black" dir="ltr">${v}</div><div class="text-[11px] text-[#A9A9B2]">${t}</div></div>`;
  const tiles = s => `<div class="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-5">${tile(s.p, tr("لعب", "Played"))}${tile(s.w, tr("فوز", "Won"))}${tile(s.d, tr("تعادل", "Drawn"))}${tile(s.l, tr("خسارة", "Lost"))}${tile(s.gf, tr("سجل", "For"))}${tile(s.ga, tr("استقبل", "Against"))}</div>`;
  const score = g => mark(g) ? `<b class="flex items-center justify-center gap-1.5 min-w-[62px] px-2 py-1 rounded-lg text-sm text-white" style="background:${COLOR[mark(g)]}"><span>${g.hs}</span><span>-</span><span>${g.as}</span></b>` : `<span class="min-w-[62px] text-center text-xs font-bold text-[#A9A9B2]">${g.done ? tr("بلا نتيجة", "No score") : g.t ? clock(g.t) : tr("الوقت لم يُحدد", "Time TBC")}</span>`;
  const sideOf = (n, end) => `<span class="flex-1 min-w-0 flex items-center gap-2 ${end ? "flex-row-reverse text-end" : ""}">${crest(n, 28)}<span class="min-w-0 text-[13px] sm:text-sm font-bold leading-tight ${n === Z ? "text-[#FF8A45]" : ""}">${cName(n)}</span></span>`;
  const row = (g, top, foot) => `<div class="px-3 sm:px-5 py-3"><div class="flex justify-between gap-3 text-[11px] text-[#A9A9B2] mb-2"><span>${top}</span><span>${day(g.d)}</span></div><div class="flex items-center gap-2">${sideOf(g.h)}${score(g)}${sideOf(g.a, 1)}</div>${g.pen ? `<div class="text-center text-[11px] text-[#A9A9B2] mt-1">${tr("ركلات الترجيح", "Penalties")} ${num(escAttr(g.pen))}</div>` : ""}${foot || ""}</div>`;
  const box = rows => `<div class="ittihad-card rounded-2xl overflow-hidden divide-y divide-[#2C2C34]">${rows.join("")}</div>`;
  const tabs = (list, cur, fn) => `<div class="flex gap-2 mb-5" role="group">${list.map(([k, t]) => `<button type="button" aria-pressed="${k === cur}" onclick="nzTeams.${fn}('${k}')" class="flex-1 min-h-[44px] rounded-xl text-sm font-extrabold border ${k === cur ? "bg-[#E85F12] border-[#E85F12] text-[#111]" : "bg-[#1D1D23] border-[#2C2C34] text-[#C9C9D1]"}">${t}</button>`).join("")}</div>`;

  // قائمتان فوق اسم الفئة: اللعبة، ثم فئاتها
  const listed = s => s[2].filter(t => T.teams[t[0]]), go = id => `navigate('teams', null, ${id})`;
  function menus(id) {
    const cur = SPORTS.findIndex(s => s[2].some(t => t[0] === id)), box = (t, act, opts, off) => `<label class="block flex-1 min-w-0"><span class="block text-xs font-bold text-[#A9A9B2] mb-1.5">${t}</span><select onchange="${act}" ${off ? "disabled" : ""} class="w-full min-h-[48px] rounded-xl bg-[#1D1D23] border border-[#2C2C34] px-3 text-sm font-extrabold text-white disabled:opacity-50">${opts}</select></label>`;
    const opt = (v, t, on) => `<option value="${v}" ${on ? "selected" : ""}>${t}</option>`;
    return `<div class="flex gap-3 mb-6">${box(tr("اللعبة", "Game"), "nzTeams.sport(this.value)", opt("", tr("كل الألعاب", "All games"), cur < 0) + SPORTS.map((s, i) => listed(s).length ? opt(i, tr(s[0], s[1]), i === cur) : "").join(""))}${box(tr("الفئة", "Team"), go("this.value"), cur < 0 ? opt("", tr("اختر اللعبة أول", "Pick a game first"), 1) : listed(SPORTS[cur]).map(t => opt(t[0], tr(t[1], t[2]), t[0] === id)).join(""), cur < 0)}</div>`;
  }
  function home() {
    if (!T) return wait();
    const card = ([id]) => {
      const C = T.teams[id], s = sum(C.flatMap(c => c.games)), lg = C.find(c => c.table.length), pos = lg ? lg.table.findIndex(r => r.c === Z) + 1 : 0, next = C.flatMap(c => c.games).filter(g => !g.done).sort((a, b) => a.d < b.d ? -1 : 1)[0], last = C.flatMap(c => c.games).filter(mark).sort((a, b) => a.d < b.d ? 1 : -1)[0], g = last || next, opp = g && (g.h === Z ? g.a : g.h);
      return `<button type="button" onclick="navigate('teams', null, '${id}')" class="ittihad-card rounded-2xl p-4 text-start w-full hover:border-[#7A7A86]"><span class="flex items-center justify-between gap-3"><b class="text-base sm:text-lg">${label(id)}</b>${pos ? `<span class="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#2B2B33] shrink-0">${tr(`المركز ${pos}`, `Position ${pos}`)}</span>` : ""}</span>
        <span class="block text-xs text-[#A9A9B2] mt-1">${escAttr(tr(C[0].name, C[0].en))}</span>
        <span class="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-sm font-bold"><span>${s.p} ${tr("لعب", "P")}</span><span>${s.w} ${tr("فوز", "W")}</span><span>${s.d} ${tr("تعادل", "D")}</span><span>${s.l} ${tr("خسارة", "L")}</span></span>
        ${g ? `<span class="flex items-center gap-2 mt-3 text-xs text-[#C9C9D1]">${crest(opp, 22)}<span>${last ? tr("آخر مباراة ضد", "Last match vs") : tr("القادمة ضد", "Next vs")} ${cName(opp)}</span>${last ? `<b class="ms-auto px-2 py-0.5 rounded-md text-white flex gap-1" style="background:${COLOR[mark(g)]}"><span>${g.hs}</span><span>-</span><span>${g.as}</span></b>` : `<span class="ms-auto">${day(g.d)}</span>`}</span>` : ""}</button>`;
    };
    return wrap(`${menus("")}<h1 class="text-2xl sm:text-4xl font-black mb-1">${tr("ألعاب الزلفي", "Al-Zulfi club games")}</h1><p class="text-sm text-[#A9A9B2] mb-6">${tr(`كل الفئات والرياضات، موسم ${T.season}. اضغط على الفريق وشوف نتائجه ومبارياته وترتيبه.`, `All age groups and sports, ${T.season}. Tap a team for results, fixtures and table.`)}</p>
      ${SPORTS.filter(x => listed(x).length).map(x => `<h2 class="text-lg sm:text-xl font-black mt-8 mb-3">${tr(x[0], x[1])}</h2><div class="grid sm:grid-cols-2 gap-3">${listed(x).map(card).join("")}</div>`).join("")}`);
  }

  function table(c) {
    const H = [tr("لعب", "P"), tr("فاز", "W"), tr("تعادل", "D"), tr("خسر", "L"), tr("الفارق", "GD"), tr("النقاط", "Pts")];
    return `<div class="nz-table border border-[#2C2C34]"><table class="w-full text-[12px] sm:text-[13px] text-center" style="table-layout:fixed"><colgroup><col style="width:30px"><col>${H.map((_, i) => `<col style="width:${i > 3 ? 42 : 34}px">`).join("")}</colgroup><thead><tr class="text-[10px] sm:text-[11px] text-[#A9A9B2]"><th class="py-3">#</th><th class="text-start px-1">${tr("الفريق", "Team")}</th>${H.map(t => `<th>${t}</th>`).join("")}</tr></thead><tbody>${c.table.map((r, i) => `<tr class="border-t border-[#2C2C34] ${r.c === Z ? "bg-[#E85F12]/20 font-black" : ""}"><td class="py-2.5">${i + 1}</td><td class="px-1 text-start"><span class="flex items-center gap-1.5">${crest(r.c, 22)}<span class="min-w-0 leading-tight">${cName(r.c)}</span></span></td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td dir="ltr">${r.gf - r.ga}</td><td class="font-black">${r.pts}</td></tr>`).join("")}</tbody></table></div><p class="text-xs text-[#A9A9B2] mt-3">${tr("الترتيب محسوب من نتائج المباريات المعلنة.", "Table computed from announced results.")}</p>`;
  }

  function team() {
    if (!T) return wait();
    const id = state.selectedTeamId, C = T.teams[id]; if (!C) return ALL.some(t => t[0] === id) ? wrap(`${menus(id)}<h1 class="text-2xl sm:text-4xl font-black mb-5">${tr("الزلفي", "Al-Zulfi")} ${label(id)}</h1><div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">${tr("ما له مباريات معلنة هذا الموسم. أول ما تنزل تظهر هنا.", "No announced matches this season. They will appear here once announced.")}</div>`) : home();
    const games = C.flatMap(c => c.games.map(g => ({ ...g, c }))), done = games.filter(g => g.done).sort((a, b) => a.d < b.d ? 1 : -1), next = games.filter(g => !g.done).sort((a, b) => a.d < b.d ? -1 : 1), lg = C.filter(c => c.table.length), many = C.length > 1;
    const list = [["results", tr("النتائج", "Results"), done.length], ["fixtures", tr("المباريات", "Fixtures"), next.length], ["table", tr("الترتيب", "Table"), lg.length]], cur = list.some(t => t[0] === state.teamTab) ? state.teamTab : done.length ? "results" : "fixtures";
    const top = g => [many ? escAttr(tr(g.c.name, g.c.en)) : "", escAttr(round(g.r))].filter(Boolean).join("، "), none = t => `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">${t}</div>`;
    const body = cur === "table" ? (lg.length ? lg.map(table).join("") : none(tr("ما فيه جدول لهذي البطولة.", "No table for this competition."))) : cur === "results" ? (done.length ? box(done.map(g => row(g, top(g)))) : none(tr("ما لعب إلى الآن.", "No matches played yet."))) : next.length ? box(next.map(g => row(g, top(g), g.st ? `<div class="text-center text-[11px] text-[#A9A9B2] mt-2">${escAttr(g.st)}</div>` : ""))) : none(tr("ما فيه مباريات قادمة معلنة.", "No announced fixtures."));
    return wrap(`${menus(id)}
      <h1 class="text-2xl sm:text-4xl font-black mb-1">${tr("الزلفي", "Al-Zulfi")} ${label(id)}</h1><p class="text-sm text-[#A9A9B2] mb-5">${C.map(c => escAttr(tr(c.name, c.en))).join(tr("، و", ", "))}، ${T.season}</p>
      ${tiles(sum(done))}${tabs(list, cur, "tab")}${body}`);
  }

  // ---------- الحكام. الموسم الحالي من مسابقات الاتحاد، والمواسم السابقة يختار المشرف حكم كل مباراة من اللوحة (refMatches)، والصور منه (refPhotos)
  const plain = n => String(n || "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
  const seasonOfGame = g => { const y = Number(g.d.slice(0, 4)), k = Number(g.d.slice(5, 7)) >= 7 ? y : y - 1; return `${k}/${k + 1}`; };
  const oldMatches = () => Object.values(APP_DATA.resultsBySeason || {}).flat();
  function people() {
    const out = Object.fromEntries(Object.entries(R).map(([id, r]) => [id, { ...r, games: [...r.games] }])), by = {}, own = APP_DATA.refMatches || {};
    Object.entries(out).forEach(([id, r]) => { const k = plain(r.name); if (!by[k] || r.games.some(g => g.team === "f1")) by[k] = id; });
    oldMatches().forEach(m => {
      const name = String(own[m.id] || "").trim(); if (!name) return;
      const key = plain(name), id = by[key] = by[key] || "m-" + key.replace(/ /g, "-"); out[id] = out[id] || { name, en: "", nat: "", natEn: "", games: [] };
      const d = new Date(parseArDateMs(m.date) + 12 * 36e5), iso = isNaN(d) ? "" : d.toISOString().slice(0, 10);
      if (out[id].games.some(g => g.d === iso && g.h === m.home && g.as_ === MAIN)) return;
      Object.values(out).forEach(r => { r.games = r.games.filter(g => !(g.id === m.id && g.as_ === MAIN)); }); // اختيار المشرف يغلب المحفوظ
      out[id].games.push({ id: m.id, d: iso, h: m.home, a: m.away, hs: Number(m.hs), as: Number(m.as), r: (/الجولة \d+/.exec(m.stadium || "") || [""])[0], team: "f1", as_: MAIN });
    });
    Object.values(out).forEach(r => r.games.sort((a, b) => a.d < b.d ? 1 : -1));
    Object.keys(out).forEach(k => { if (!out[k].games.length) delete out[k]; });
    window.nzRefNames = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.name]));
    return out;
  }
  const initials = n => String(n).split(" ").filter(Boolean).slice(0, 2).map(w => w.replace(/^ال/, "")[0] || "").join(" ");
  const face = (r, s) => { const ph = (APP_DATA.refPhotos || {})[plain(r.name)], c = `class="shrink-0 rounded-full object-cover bg-[#2B2B33]" style="width:${s}px;height:${s}px"`; return ph ? `<img src="${escAttr(ph)}" alt="" loading="lazy" decoding="async" ${c} />` : `<span class="shrink-0 rounded-full bg-[#2B2B33] text-[#C9C9D1] grid place-items-center font-black" aria-hidden="true" style="width:${s}px;height:${s}px;font-size:${Math.round(s * .32)}px">${escAttr(initials(r.name))}</span>`; };
  // بطاقات الفريق الأول موجودة في أحداث المباراة
  function cards(g) {
    if (g.team !== "f1") return null; const m = [...(APP_DATA.results || []), ...oldMatches()].find(x => x.home === g.h && x.away === g.a && Number(x.hs) === g.hs && Number(x.as) === g.as && Math.abs(parseArDateMs(x.date) - Date.parse(g.d)) < 3 * 864e5); if (!m) return null;
    const ev = m.matchEvents || []; if (!ev.some(e => e.type === "sub")) return { m }; // أحداث ناقصة: ما نعد منها بطاقات
    const us = g.h === Z ? "home" : "away", n = (t, o) => ev.filter(e => e.type === t && (e.side === us) === o).length; return { m, full: 1, y: n("yellow", true), r: n("red", true), oy: n("yellow", false), or: n("red", false) };
  }
  const count = n => tr(n === 1 ? "مباراة" : n === 2 ? "مباراتان" : `${n} ${n < 11 ? "مباريات" : "مباراة"}`, `${n} match${n > 1 ? "es" : ""}`);
  const bar = s => `<span class="flex gap-1 mt-3" aria-hidden="true">${s.p ? ["w", "d", "l"].map(k => s[k] ? `<i style="flex:${s[k]};height:6px;border-radius:3px;background:${COLOR[k]}"></i>` : "").join("") : ""}</span>`;
  function seasonPick(list) { // يظهر إذا فيه أكثر من موسم
    const all = [...new Set(list.flatMap(r => r.games.map(seasonOfGame)))].sort().reverse(); if (!all.includes(state.refSeason)) state.refSeason = "";
    return all.length < 2 ? "" : `<label class="block mb-5"><span class="block text-xs font-bold text-[#A9A9B2] mb-1.5">${tr("الموسم", "Season")}</span><select onchange="state.refSeason=this.value; render()" class="w-full min-h-[48px] rounded-xl bg-[#1D1D23] border border-[#2C2C34] px-3 text-sm font-extrabold text-white"><option value="">${tr("كل المواسم", "All seasons")}</option>${all.map(x => `<option ${x === state.refSeason ? "selected" : ""}>${x}</option>`).join("")}</select></label>`;
  }
  const inSeason = g => !state.refSeason || seasonOfGame(g) === state.refSeason;
  function refs() {
    if (!T) return wait();
    const A = people(), pick = seasonPick(Object.values(A)), first = state.refScope !== "all", role = ["main", "line", "video"].includes(state.refRole) ? state.refRole : "main", ok = g => inSeason(g) && (!first || g.team === "f1") && (role === "main" ? g.as_ === MAIN : role === "line" ? g.as_ === "line" : ["fourth", "var", "avar"].includes(g.as_));
    const L = Object.entries(A).map(([id, r]) => ({ id, r, g: r.games.filter(ok) })).filter(x => x.g.length).sort((a, b) => b.g.length - a.g.length || (a.g[0].d < b.g[0].d ? 1 : -1)), when = state.refSeason || (pick ? "" : T.season);
    return wrap(`<h1 class="text-2xl sm:text-4xl font-black mb-1">${tr("حكام مباريات الزلفي", "Al-Zulfi match officials")}</h1><p class="text-sm text-[#A9A9B2] mb-5">${when ? tr(`كل حكم أدار مباراة للزلفي في موسم ${when}، ونتائج الفريق معه.`, `Everyone who officiated an Al-Zulfi match in ${when}, with the team's results.`) : tr("كل حكم أدار مباراة للزلفي، ونتائج الفريق معه في كل المواسم.", "Everyone who officiated an Al-Zulfi match, with the team's results across seasons.")}</p>
      ${pick}${tabs([["first", tr("الفريق الأول", "First team")], ["all", tr("كل الفئات", "All teams")]], first ? "first" : "all", "scope")}${tabs([["main", tr("حكام الساحة", "Referees")], ["line", tr("المساعدون", "Assistants")], ["video", tr("الرابع والفيديو", "4th & VAR")]], role, "role")}
      ${L.length ? `<div class="grid sm:grid-cols-2 gap-3">${L.map(({ id, r, g }) => { const s = sum(g); return `<button type="button" onclick="navigate('referees', null, ${jsArg(id)})" class="ittihad-card rounded-2xl p-4 text-start hover:border-[#7A7A86]"><span class="flex items-center gap-3">${face(r, 52)}<b class="text-base min-w-0 flex-1">${escAttr(tr(r.name, r.en || r.name))}</b><span class="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#2B2B33] shrink-0">${count(g.length)}</span></span>${bar(s)}<span class="flex gap-4 mt-2 text-xs text-[#C9C9D1]"><span>${tr("فوز", "W")} ${s.w}</span><span>${tr("تعادل", "D")} ${s.d}</span><span>${tr("خسارة", "L")} ${s.l}</span></span></button>`; }).join("")}</div>` : `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">${tr("ما عندنا حكام بهذا الاختيار.", "No officials for this selection.")}</div>`}`);
  }
  function referee() {
    if (!T) return wait();
    const r = people()[state.selectedRefId]; if (!r) return refs();
    const s = sum(r.games), C = r.games.filter(g => g.as_ === MAIN).map(cards).filter(c => c && c.full), add = k => C.reduce((a, c) => a + c[k], 0), roles = Object.keys(ROLE).map(k => [k, r.games.filter(g => g.as_ === k).length]).filter(x => x[1]), years = [...new Set(r.games.map(seasonOfGame))];
    return wrap(`<div class="flex items-center gap-4 mb-5">${face(r, 84)}<div class="min-w-0"><h1 class="text-2xl sm:text-4xl font-black mb-1">${escAttr(tr(r.name, r.en || r.name))}</h1><p class="text-sm text-[#A9A9B2]">${[tr(r.nat, r.natEn), ...roles.map(([k, n]) => `${tr(...ROLE[k])} (${n})`)].filter(Boolean).join("، ")}</p></div></div>
      <h2 class="text-base font-black mb-2">${tr("نتائج الزلفي في هذي المباريات", "Al-Zulfi's record in these matches")}</h2>${tiles(s)}
      ${years.length > 1 ? `<h2 class="text-base font-black mb-2">${tr("حسب الموسم", "By season")}</h2><div class="ittihad-card rounded-2xl p-4 mb-5 space-y-4">${years.map(y => { const q = sum(r.games.filter(g => seasonOfGame(g) === y)); return `<div><div class="flex justify-between gap-3 text-sm"><b dir="ltr">${y}</b><span class="text-[#C9C9D1]">${tr("فوز", "W")} ${q.w}، ${tr("تعادل", "D")} ${q.d}، ${tr("خسارة", "L")} ${q.l}</span></div>${bar(q)}</div>`; }).join("")}</div>` : ""}
      ${C.length ? `<h2 class="text-base font-black mb-2">${tr(`البطاقات وهو حكم الساحة${C.length > 1 ? `، في ${C.length === 2 ? "مباراتين" : C.length + " مباريات"} للفريق الأول` : "، في مباراة واحدة للفريق الأول"}`, `Cards as referee, ${C.length} first-team match${C.length > 1 ? "es" : ""}`)}</h2><div class="ittihad-card rounded-2xl p-4 mb-5 grid grid-cols-2 gap-4 text-sm">${[[Z, "y", "r"], [tr("الخصوم", "Opponents"), "oy", "or"]].map(([t, y, x]) => `<div><div class="font-black mb-2">${t === Z ? trClub(Z) : t}</div><div class="flex gap-4"><span class="flex items-center gap-1.5"><i class="nz-card-y"></i>${add(y)}</span><span class="flex items-center gap-1.5"><i class="nz-card-r"></i>${add(x)}</span></div></div>`).join("")}</div>` : ""}
      <h2 class="text-base font-black mb-2">${tr("المباريات", "Matches")}</h2>${box(r.games.map(g => { const c = cards(g); return row(g, `${label(g.team)}، ${escAttr(round(g.r))}${years.length > 1 ? `، <span dir="ltr">${seasonOfGame(g)}</span>` : ""}`, `<div class="flex items-center justify-between gap-3 mt-2 text-xs"><span class="text-[#FF8A45] font-bold">${tr(...ROLE[g.as_])}</span>${c ? `<button type="button" onclick="navigate('match-detail', null, ${jsArg(c.m.id)})" class="underline underline-offset-4 min-h-[32px]">${tr("صفحة المباراة", "Match page")}</button>` : ""}</div>`); }))}`);
  }

  // ---------- لوحة الإدارة: صور الحكام، وحكم كل مباراة في المواسم السابقة
  function admin() {
    const head = admHead("الحكام", "حكام هذا الموسم ينزلون تلقائيًا. أضف صورهم، واختر حكم كل مباراة من المواسم السابقة والإحصائيات تنحسب لحالها.");
    if (!T) { if (!asked) load(); return head + `<p class="adm-note">${failed ? "تعذر التحميل، حدّث الصفحة." : "لحظات..."}</p>`; }
    const have = {}; Object.values(R).forEach(r => r.games.forEach(g => { if (g.as_ === MAIN) have[g.id] = r.name; }));
    const A = Object.values(people()), main = A.filter(r => r.games.some(g => g.as_ === MAIN && g.team === "f1")).sort((a, b) => a.name.localeCompare(b.name, "ar")), S = Object.keys(APP_DATA.resultsBySeason || {}).sort().reverse(), cur = S.includes(state.admRefSeason) ? state.admRefSeason : S[0], list = (APP_DATA.resultsBySeason || {})[cur] || [], own = APP_DATA.refMatches || {}, done = list.filter(m => own[m.id] || have[m.id]).length, pics = APP_DATA.refPhotos || {};
    return head + `<datalist id="admRefNames">${[...new Set(A.filter(r => r.games.some(g => g.as_ === MAIN)).map(r => r.name))].sort().map(n => `<option value="${escAttr(n)}"></option>`).join("")}</datalist>
      <div class="adm-card"><div><h2>حكم كل مباراة</h2><p>اكتب الاسم أو اختره. كمّلت ${done} من ${list.length} مباراة في هذا الموسم.</p></div>
        <label class="adm-field"><span>الموسم</span><select onchange="state.admRefSeason=this.value; render()">${S.map(x => `<option ${x === cur ? "selected" : ""}>${x}</option>`).join("")}</select></label>
        ${list.map(m => `<label class="adm-field"><span>${escAttr(m.home)} ${m.hs} - ${m.as} ${escAttr(m.away)}، ${escAttr(m.date)}</span><input list="admRefNames" maxlength="40" value="${escAttr(own[m.id] || have[m.id] || "")}" placeholder="اسم حكم الساحة" onchange="nzTeams.setRef(${jsArg(m.id)}, this.value)" /></label>`).join("")}</div>
      <div class="adm-card"><div><h2>صور حكام الساحة</h2><p>معهم صورة: ${main.filter(r => pics[plain(r.name)]).length} من ${main.length}.</p></div>
        ${main.map(r => { const k = plain(r.name); return `<div class="adm-row" style="align-items:center"><span class="flex items-center gap-3 min-w-0">${face(r, 48)}<b>${escAttr(r.name)}</b></span><span class="flex gap-2"><label class="adm-btn">${pics[k] ? "تغيير" : "إضافة صورة"}<input type="file" accept="image/*" class="hidden" onchange="handleAdminImageUpload(this, url => nzTeams.setFace(${jsArg(k)}, url), { maxDim: 400 })" /></label>${pics[k] ? `<button type="button" class="adm-btn adm-danger" onclick="nzTeams.setFace(${jsArg(k)}, '')">حذف</button>` : ""}</span></div>`; }).join("")}</div>`;
  }
  const edit = (key, k, v) => { pushUndoSnapshot(); const all = { ...(APP_DATA[key] || {}) }; if (v) all[k] = v; else delete all[k]; APP_DATA[key] = all; };
  window.nzTeams = { admin, setRef(id, v) { edit("refMatches", id, v.replace(/\s+/g, " ").trim()); quietSave(); }, setFace(k, url) { edit("refPhotos", k, url); saveAdminData(url ? "انحفظت الصورة، اضغط «نشر» عشان تظهر للزوار" : "انحذفت الصورة"); render(); }, view: () => state.view === "teams" ? (state.selectedTeamId ? team() : home()) : state.selectedRefId ? referee() : refs(), tab(k) { state.teamTab = k; render(); }, sport(i) { const L = i === "" ? [] : listed(SPORTS[i]); navigate("teams", null, L.length ? (L.find(t => T.teams[t[0]]) || L[0])[0] : ""); }, scope(k) { state.refScope = k; render(); }, role(k) { state.refRole = k; render(); } };
})();
