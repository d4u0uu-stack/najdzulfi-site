/* لوحة الإدارة: «التشكيلة». المتوقعة (homeExp/awayExp) يكتبها المشرف قبل المباراة، والمعتمدة (home/away) تعديله على التشكيلة الرسمية لأي مباراة. تُحمَّل عند فتحها فقط.
   تُحفظ في manualLineups داخل بيانات الموقع وتظهر بعد النشر */
(function () {
  const Z = "الزلفي", FORMS = ["4-2-3-1", "4-3-3", "4-4-2", "4-1-4-1", "4-1-2-3", "4-4-1-1", "3-4-3", "3-5-2", "3-4-2-1", "5-4-1", "5-3-2"];
  let id = "", side = "", kind = "", D = null, other = "", changed = false, pasted = "", coach0 = "";
  const clone = x => JSON.parse(JSON.stringify(x)), isUs = (m, s) => m[s] === Z;
  // القادمة، ثم كل مباريات هذا الموسم، ثم المواسم السابقة
  function groups() {
    const seen = new Set(), pick = l => (l || []).filter(m => m && m.id && m.home && !seen.has(m.id) && seen.add(m.id));
    return [["المباريات القادمة", pick([APP_DATA.nextMatch, ...(APP_DATA.fixtures || []).slice(0, 6)])], ["مباريات هذا الموسم", pick(APP_DATA.results)], ...Object.keys(APP_DATA.resultsBySeason || {}).sort().reverse().map(s => [`موسم ${s}`, pick(APP_DATA.resultsBySeason[s])])].filter(g => g[1].length);
  }
  const matches = () => groups().flatMap(g => g[1]), slot = () => side + (kind === "exp" ? "Exp" : ""), played = m => m.hs !== undefined, srcOk = (m, s) => ((m.matchLineups || {})[s] || []).length >= 11;
  const blank = () => ({ formation: "4-2-3-1", coach: "", start: Array.from({ length: 11 }, () => ({ num: "", name: "" })), subs: [] });
  function open_(mid, sd, kd) {
    const m = findMatchById(mid) || APP_DATA.nextMatch; id = m.id; side = sd || (isUs(m, "home") ? "home" : "away"); const man = manualLineup(m) || {}, src = m.matchLineups || {}; kind = kd || (played(m) || man[side] || srcOk(m, side) ? "real" : "exp"); changed = false; pasted = ""; other = "";
    const from = man[slot()] ? clone(man[slot()]) : kind === "exp" ? blank() : (src[side] || []).length ? { formation: src[side + "Formation"] || "", coach: src[side + "Coach"] || "", start: clone(src[side]), subs: clone(src[side + "Subs"] || []) } : blank();
    while (from.start.length < 11) from.start.push({ num: "", name: "" }); if (isUs(m, side) && !from.coach && ![].concat(...Object.values(APP_DATA.resultsBySeason || {})).includes(m)) { const c = (APP_DATA.players || []).find(isCoachRecord); from.coach = c ? playerFullName(c) : ""; }
    D = { ...from, ratings: { ...(man.ratings || {}) } }; coach0 = String(from.coach || "").trim();
  }
  const spots = f => { const n = String(f).split("-").map(Number), names = n.length === 4 ? ["دفاع", "ارتكاز", "وسط هجومي", "هجوم"] : ["دفاع", "وسط", "هجوم"], out = ["الحارس"]; n.forEach((k, l) => { for (let i = 0; i < k; i++) out.push(`${names[l] || "لاعب"}${k > 1 ? (i === 0 ? "، يمين" : i === k - 1 ? "، يسار" : "") : ""}`); }); return out; };
  // لاعبو الفريق الحالي، ومعهم كل من ظهر في تشكيلات الزلفي في موسم المباراة (اللي غادروا ما هم في قائمة الفريق)
  let poolKey = "", poolList = [];
  function squad() {
    const now = (APP_DATA.players || []).filter(p => !isCoachRecord(p)), S = Object.keys(APP_DATA.resultsBySeason || {}).find(k => APP_DATA.resultsBySeason[k].some(m => m.id === id)), key = (S || "now") + now.length;
    if (key === poolKey) return poolList;
    const out = S ? [] : [...now];
    (S ? APP_DATA.resultsBySeason[S] : APP_DATA.results || []).forEach(m => { const s = isUs(m, "home") ? "home" : "away", lu = m.matchLineups || {}; [...(lu[s] || []), ...(lu[s + "Subs"] || [])].forEach(p => { if (out.some(q => same(q, p))) return; const q = now.find(x => same(x, p)); out.push(q || { id: "x" + (p.id || p.name), first: trPerson(strip(p.name)), last: "", num: p.num, fotmobId: p.id, raw: strip(p.name) }); }); });
    if (S && !out.length) out.push(...now);
    poolKey = key; return poolList = out;
  }
  const cls = "bg-[#0B0B0E] border border-[#34343D] rounded-xl px-2.5 min-h-[44px] text-sm text-white";
  function row(p, i, list, label, m) {
    const us = isUs(m, side), key = side[0] + p.num, call = f => `nzLineupAdmin.put('${list}', ${i}, '${f}', this.value)`;
    return `<div class="flex items-center gap-2 py-1.5"><span class="w-[74px] shrink-0 text-xs text-[#A9A9B2] leading-tight">${label}</span>
      <input aria-label="رقم ${label}" value="${escAttr(p.num || "")}" inputmode="numeric" maxlength="3" oninput="${call("num")}" class="${cls} text-center font-black" style="width:52px;flex:none;padding-inline:4px" />
      ${us && other !== list + i ? `<select aria-label="${label}" onchange="nzLineupAdmin.pick('${list}', ${i}, this.value)" class="${cls}" style="flex:1 1 0;width:0;min-width:0"><option value="">اختر اللاعب</option>${squad().map(q => `<option value="${escAttr(q.id)}" ${same(q, p) ? "selected" : ""}>${escAttr(playerFullName(q))}</option>`).join("")}${p.name && !squad().some(q => same(q, p)) ? `<option value="-" selected>${escAttr(trPerson(p.name))}</option>` : ""}<option value="+">لاعب ثاني، أكتب اسمه</option></select>` : `<input aria-label="اسم ${label}" value="${escAttr(p.name ? trPerson(p.name) : "")}" placeholder="الاسم" oninput="${call("name")}" class="${cls}" style="flex:1 1 0;width:0;min-width:0" />`}
      ${played(m) && kind !== "exp" ? `<input aria-label="تقييم ${label}" value="${escAttr(D.ratings[key] || "")}" placeholder="${escAttr(lineupRating(m, side, p) || "تقييم")}" inputmode="decimal" maxlength="4" oninput="nzLineupAdmin.rate('${list}', ${i}, this.value)" class="${cls} text-center" style="width:58px;flex:none;padding-inline:4px" />` : ""}
      ${list === "subs" ? `<button type="button" onclick="nzLineupAdmin.drop(${i})" aria-label="شيل البديل" class="adm-btn adm-danger">×</button>` : ""}</div>`;
  }
  const strip = n => String(n || "").replace(/\s*\((كابتن|C)\)$/, "").trim();
  const same = (q, p) => (p.id && String(q.fotmobId || "") === String(p.id)) || (p.pid && q.id === p.pid) || (q.raw && q.raw === strip(p.name)) || playerFullName(q) === strip(p.name) || playerFullName(q) === NAMES_AR[strip(p.name)];
  function view() {
    const L = matches(); if (!D || !L.some(m => m.id === id)) open_((L[0] || {}).id);
    const m = findMatchById(id) || APP_DATA.nextMatch, S = spots(D.formation), all = manualLineup(m) || {}, man = all[slot()], src = srcOk(m, side), exp = kind === "exp", hasExp = Boolean(all[side + "Exp"]), forms = FORMS.includes(D.formation) || !D.formation ? FORMS : [D.formation, ...FORMS];
    return admHead("التشكيلة", "المتوقعة تكتبها قبل المباراة وتظهر للزوار بعلامة «تشكيلة متوقعة». والمعتمدة تنزل تلقائيًا، وتقدر تصحح أي خطأ فيها لأي مباراة من المواسم السابقة.") + `
      <div class="adm-card adm-form"><label class="adm-field"><span>المباراة</span><select onchange="nzLineupAdmin.open(this.value)">${groups().map(([t, l]) => `<optgroup label="${escAttr(t)}">${l.map(x => `<option value="${escAttr(x.id)}" ${x.id === m.id ? "selected" : ""}>${escAttr(x.home)} × ${escAttr(x.away)}، ${escAttr(String(x.date || x.dateText || "").split("|")[0].trim())}${x.hs === undefined ? "" : ` (${x.hs}-${x.as})`}</option>`).join("")}</optgroup>`).join("")}</select></label>
        <div class="adm-two">${["home", "away"].map(s => `<button type="button" onclick="nzLineupAdmin.open('${escAttr(m.id)}', '${s}')" aria-pressed="${s === side}" class="adm-btn ${s === side ? "adm-primary" : ""}">${escAttr(m[s])}</button>`).join("")}</div>
        <div class="adm-two">${[["exp", "المتوقعة"], ["real", "المعتمدة"]].map(([k, t]) => `<button type="button" onclick="nzLineupAdmin.open('${escAttr(m.id)}', '${side}', '${k}')" aria-pressed="${k === kind}" class="adm-btn ${k === kind ? "adm-primary" : ""}">${t}</button>`).join("")}</div>
        <p class="text-xs text-[#A9A9B2]">${exp ? (man ? (src || all[side] ? "توقعك محفوظ، والزائر يشوفه من زر «المتوقعة» جنب المعتمدة." : "الظاهر الآن في الموقع: تشكيلتك المتوقعة.") : "ما كتبت تشكيلة متوقعة لهذا الفريق.") : man ? "الظاهر الآن في الموقع: المعتمدة بعد تعديلك." : src ? "الظاهر الآن: التشكيلة الرسمية مثل ما نزلت، وأي تعديل تحفظه يحل مكانها." : played(m) ? "ما عندنا تشكيلة لهذه المباراة. اكتب اللي تعرفه منها، وإذا كملت 11 تطلع على الملعب." : "التشكيلة الرسمية ما نزلت إلى الآن، وتقدر تكتبها بنفسك."}</p>
        ${!exp && hasExp && !src && !man ? `<button type="button" onclick="nzLineupAdmin.fromExp()" class="adm-btn">عبّها من المتوقعة</button>` : ""}</div>
      <div class="adm-card adm-form"><div class="adm-two"><label class="adm-field"><span>الخطة</span><select onchange="nzLineupAdmin.set('formation', this.value)" dir="ltr">${forms.map(f => `<option ${f === D.formation ? "selected" : ""}>${f}</option>`).join("")}</select></label><label class="adm-field"><span>المدرب</span><input value="${escAttr(D.coach || "")}" oninput="nzLineupAdmin.quiet('coach', this.value)" /></label></div>
        <details><summary class="text-sm font-bold text-[#FF8A45] cursor-pointer py-2">عندك التشكيلة مكتوبة؟ الصقها كلها مرة وحدة</summary><label class="adm-field"><span>كل لاعب في سطر: الرقم ثم الاسم. الحارس أول، ثم كل خط من اليمين إلى اليسار، وبعد 11 لاعب يجي البدلاء</span><textarea rows="7" oninput="nzLineupAdmin.quiet('_paste', this.value)" placeholder="22 سعد الصالح">${escAttr(pasted)}</textarea></label><button type="button" onclick="nzLineupAdmin.paste()" class="adm-btn mt-2">رتّبها</button></details>
        <h2>الأساسيون</h2><div>${D.start.slice(0, 11).map((p, i) => row(p, i, "start", S[i] || "لاعب", m)).join("")}</div>
        <div class="adm-row"><h2>البدلاء (${D.subs.length})</h2><button type="button" onclick="nzLineupAdmin.add()" class="adm-btn">إضافة بديل</button></div><div>${D.subs.map((p, i) => row(p, i, "subs", `بديل ${i + 1}`, m)).join("")}</div>
        ${played(m) && !exp ? `<p class="text-xs text-[#A9A9B2]">خانة التقييم: اتركها فاضية ويبقى تقييم الطواحين، أو اكتب رقمك من 1 إلى 10.</p>` : ""}
        <div class="adm-row"><button type="button" onclick="nzLineupAdmin.save(true)" class="adm-btn adm-primary adm-grow">حفظ ونشر في الموقع</button><button type="button" onclick="nzLineupAdmin.save(false)" class="adm-btn">حفظ بدون نشر</button>${man || (!exp && Object.keys(D.ratings).length) ? `<button type="button" onclick="nzLineupAdmin.clear()" class="adm-btn adm-danger">حذف تعديلي</button>` : ""}</div></div>`;
  }
  const en = t => String(t || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  function store(entry) {
    const m = findMatchById(id) || APP_DATA.nextMatch, old = manualLineup(m) || {}; pushUndoSnapshot(); const all = { ...(APP_DATA.manualLineups || {}) }; Object.keys(all).forEach(k => { if (all[k] === old) delete all[k]; });
    const next = { ...old, home_: m.home, away_: m.away, cup: /كأس/.test(m.stadium || ""), ...entry }; ["home", "away", "homeExp", "awayExp"].forEach(s => { if (!next[s]) delete next[s]; }); if (!Object.keys(next.ratings || {}).length) delete next.ratings;
    if (next.home || next.away || next.homeExp || next.awayExp || next.ratings) all[m.id] = next; APP_DATA.manualLineups = all;
  }
  window.nzLineupAdmin = {
    view,
    open(mid, sd, kd) { if (changed && !confirm("عندك تعديل ما انحفظ في هذه التشكيلة، تتركه؟")) return render(); open_(mid, sd, kd); render(); },
    fromExp() { const x = (manualLineup(findMatchById(id) || APP_DATA.nextMatch) || {})[side + "Exp"]; if (!x) return; D = { ...clone(x), ratings: D.ratings }; changed = true; render(); },
    put(list, i, f, v) { D[list][i][f] = f === "num" ? en(v).replace(/\D/g, "") : v; if (f === "name") ["id", "pid", "rating", "nz"].forEach(k => delete D[list][i][k]); changed = true; },
    pick(list, i, pid) {
      if (pid === "+") { other = list + i; D[list][i] = { num: "", name: "" }; changed = true; return render(); }
      const q = squad().find(p => p.id === pid); if (pid === "-") return;
      // اللاعب موجود في مكان ثاني: يتبادلون الأماكن
      for (const l of ["start", "subs"]) { const j = D[l].findIndex((p, k) => q && p.name && same(q, p) && !(l === list && k === i)); if (j < 0) continue; const here = D[list][i]; D[list][i] = D[l][j]; if (here.name || l === "start") D[l][j] = here; else D.subs.splice(j, 1); changed = true; render(); return showToast(here.name ? `تبادل ${trPerson(strip(here.name))} و${playerFullName(q)} الأماكن` : `انتقل ${playerFullName(q)} لهذا المكان`, "ok"); }
      const taken = q && ["start", "subs"].some(l => D[l].some((p, k) => p.num && p.num === q.num && !(l === list && k === i)));
      D[list][i] = q ? { num: /^\d+$/.test(q.num || "") && !taken ? q.num : "", name: q.raw || playerFullName(q), ...(q.raw ? {} : { pid: q.id }), ...(q.fotmobId ? { id: String(q.fotmobId) } : {}) } : { num: "", name: "" }; changed = true; render();
    },
    rate(list, i, v) { const k = side[0] + D[list][i].num, n = Number(en(v).replace(",", ".")); if (!String(v).trim()) delete D.ratings[k]; else if (n >= 1 && n <= 10) D.ratings[k] = n.toFixed(1); changed = true; },
    set(k, v) { D[k] = v; changed = true; render(); }, quiet(k, v) { if (k === "_paste") pasted = v; else { D[k] = v; changed = true; } },
    add() { if (D.subs.length < 15) D.subs.push({ num: "", name: "" }); changed = true; render(); }, drop(i) { D.subs.splice(i, 1); changed = true; render(); },
    paste() {
      const us = isUs(findMatchById(id) || APP_DATA.nextMatch, side), L = en(pasted).split("\n").map(l => l.trim()).filter(Boolean).map(l => { const n = (/\d+/.exec(l) || [""])[0], name = l.replace(/\d+/, "").replace(/^[\s\-–.:|()•]+|[\s\-–.:|(•]+$/g, "").trim(); const q = us && squad().find(p => playerFullName(p) === name || (n && p.num === n)); return q ? { num: n || q.num, name: playerFullName(q), pid: q.id, ...(q.fotmobId ? { id: String(q.fotmobId) } : {}) } : { num: n, name }; }).filter(p => p.name);
      if (L.length < 11) { showToast(`لقينا ${L.length} لاعب فقط، والتشكيلة 11`); return; } D.start = L.slice(0, 11); D.subs = L.slice(11, 26); changed = true; pasted = ""; render(); showToast("ترتبت، راجعها واحفظ");
    },
    save(publish) {
      const m = findMatchById(id) || APP_DATA.nextMatch, start = D.start.slice(0, 11), ok = p => String(p.name || "").trim(), src = (m.matchLineups || {})[side] || [], untouched = src.length && start.every((p, i) => src[i] && p.name === src[i].name && p.num === src[i].num) && D.formation === m.matchLineups[side + "Formation"] && String(D.coach || "").trim() === (m.matchLineups[side + "Coach"] || (manualLineup(m) || {})[side] && "" || coach0) && JSON.stringify(D.subs.map(p => [p.num, p.name])) === JSON.stringify((m.matchLineups[side + "Subs"] || []).map(p => [p.num, p.name]));
      const left = start.filter(p => !ok(p)).length;
      // مباراة ما لها تشكيلة في المصدر: تنحفظ بالأسماء المعروفة وتطلع كقائمة
      if (left && (kind === "exp" || src.length >= 11 || !played(m))) { showToast(`باقي ${left} من الأساسيين بدون اسم`); return; }
      if (left === 11 && !untouched) { showToast("اكتب اسم لاعب واحد على الأقل"); return; }
      const nums = [...start, ...D.subs].filter(ok).map(p => p.num).filter(Boolean); if (new Set(nums).size !== nums.length) { showToast(`الرقم ${nums.find((n, i) => nums.indexOf(n) !== i)} مكرر في التشكيلة`); return; }
      store({ ratings: D.ratings, ...(untouched && kind !== "exp" ? { [side]: null } : { [slot()]: { formation: D.formation, coach: String(D.coach || "").trim(), start: start.filter(ok).map(p => ({ ...p, name: p.name.trim() })), subs: D.subs.filter(ok).map(p => ({ ...p, name: p.name.trim() })) } }) });
      changed = false; saveAdminData(left && !publish ? `انحفظت بـ${11 - left} من 11، وتطلع كقائمة لين تكمل` : publish ? "انحفظت، ونبدأ النشر" : "انحفظت، اضغط «نشر» عشان تظهر للزوار"); if (publish) publishToGitHubLive();
    },
    clear() { if (!confirm(kind === "exp" ? "نحذف التشكيلة المتوقعة لهذا الفريق؟" : "نحذف تعديلك وتقييماتك لهذا الفريق ونرجع للتشكيلة الرسمية؟")) return; const r = kind === "exp" ? D.ratings : Object.fromEntries(Object.entries(D.ratings).filter(([k]) => k[0] !== side[0])); store({ [slot()]: null, ratings: r }); D = null; saveAdminData("انحذف، انشر عشان يتغير عند الزوار"); }
  };
})();
