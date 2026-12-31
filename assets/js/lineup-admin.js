/* لوحة الإدارة: «التشكيلة». يكتب المشرف تشكيلة الفريقين قبل المباراة أو يعدل التقييم بعدها. تُحمَّل عند فتحها فقط.
   تُحفظ في manualLineups داخل بيانات الموقع وتظهر بعد النشر */
(function () {
  const Z = "الزلفي", FORMS = ["4-2-3-1", "4-3-3", "4-4-2", "4-1-4-1", "4-1-2-3", "4-4-1-1", "3-4-3", "3-5-2", "3-4-2-1", "5-4-1", "5-3-2"];
  let id = "", side = "", D = null, changed = false, pasted = "";
  const clone = x => JSON.parse(JSON.stringify(x)), isUs = (m, s) => m[s] === Z;
  const matches = () => { const seen = new Set(); return [APP_DATA.nextMatch, ...(APP_DATA.fixtures || []).slice(0, 4), ...(APP_DATA.results || []).slice(0, 12)].filter(m => m && m.id && m.home && !seen.has(m.id) && seen.add(m.id)); };
  const blank = () => ({ formation: "4-2-3-1", coach: "", start: Array.from({ length: 11 }, () => ({ num: "", name: "" })), subs: [], keep: false });
  function open_(mid, sd) {
    const m = findMatchById(mid) || APP_DATA.nextMatch; id = m.id; side = sd || (isUs(m, "home") ? "home" : "away"); const man = manualLineup(m) || {}, src = m.matchLineups || {}; changed = false; pasted = "";
    const from = man[side] ? clone(man[side]) : (src[side] || []).length ? { formation: src[side + "Formation"] || "", coach: src[side + "Coach"] || "", start: clone(src[side]), subs: clone(src[side + "Subs"] || []), keep: false } : blank();
    while (from.start.length < 11) from.start.push({ num: "", name: "" }); if (isUs(m, side) && !from.coach) { const c = (APP_DATA.players || []).find(isCoachRecord); from.coach = c ? playerFullName(c) : ""; }
    D = { ...from, ratings: { ...(man.ratings || {}) } };
  }
  const spots = f => { const n = String(f).split("-").map(Number), names = n.length === 4 ? ["دفاع", "ارتكاز", "وسط هجومي", "هجوم"] : ["دفاع", "وسط", "هجوم"], out = ["الحارس"]; n.forEach((k, l) => { for (let i = 0; i < k; i++) out.push(`${names[l] || "لاعب"}${k > 1 ? (i === 0 ? "، يمين" : i === k - 1 ? "، يسار" : "") : ""}`); }); return out; };
  const squad = () => (APP_DATA.players || []).filter(p => !isCoachRecord(p));
  const cls = "bg-[#0B0B0E] border border-[#34343D] rounded-xl px-2.5 min-h-[44px] text-sm text-white";
  function row(p, i, list, label, m) {
    const us = isUs(m, side), key = side[0] + p.num, call = f => `nzLineupAdmin.put('${list}', ${i}, '${f}', this.value)`;
    return `<div class="flex items-center gap-2 py-1.5"><span class="w-[74px] shrink-0 text-xs text-[#A9A9B2] leading-tight">${label}</span>
      <input aria-label="رقم ${label}" value="${escAttr(p.num || "")}" inputmode="numeric" maxlength="3" oninput="${call("num")}" class="${cls} text-center font-black" style="width:52px;flex:none;padding-inline:4px" />
      ${us ? `<select aria-label="${label}" onchange="nzLineupAdmin.pick('${list}', ${i}, this.value)" class="${cls}" style="flex:1 1 0;width:0;min-width:0"><option value="">اختر اللاعب</option>${squad().map(q => `<option value="${escAttr(q.id)}" ${same(q, p) ? "selected" : ""}>${escAttr(playerFullName(q))}</option>`).join("")}${p.name && !squad().some(q => same(q, p)) ? `<option value="-" selected>${escAttr(trPerson(p.name))}</option>` : ""}</select>` : `<input aria-label="اسم ${label}" value="${escAttr(p.name ? trPerson(p.name) : "")}" placeholder="الاسم" oninput="${call("name")}" class="${cls}" style="flex:1 1 0;width:0;min-width:0" />`}
      ${m.hs !== undefined ? `<input aria-label="تقييم ${label}" value="${escAttr(D.ratings[key] || "")}" placeholder="${escAttr(lineupRating(m, side, p) || "تقييم")}" inputmode="decimal" maxlength="4" oninput="nzLineupAdmin.rate('${list}', ${i}, this.value)" class="${cls} text-center" style="width:58px;flex:none;padding-inline:4px" />` : ""}
      ${list === "subs" ? `<button type="button" onclick="nzLineupAdmin.drop(${i})" aria-label="شيل البديل" class="adm-btn adm-danger">×</button>` : ""}</div>`;
  }
  const strip = n => String(n || "").replace(/\s*\((كابتن|C)\)$/, "").trim();
  const same = (q, p) => (p.id && String(q.fotmobId || "") === String(p.id)) || (p.pid && q.id === p.pid) || playerFullName(q) === strip(p.name) || playerFullName(q) === NAMES_AR[strip(p.name)];
  function view() {
    const L = matches(); if (!D || !L.some(m => m.id === id)) open_((L[0] || {}).id);
    const m = findMatchById(id) || APP_DATA.nextMatch, S = spots(D.formation), man = (manualLineup(m) || {})[side], src = ((m.matchLineups || {})[side] || []).length >= 11, forms = FORMS.includes(D.formation) || !D.formation ? FORMS : [D.formation, ...FORMS];
    return admHead("التشكيلة", "اكتبها قبل المباراة وانشر، وتظهر في صفحة المباراة. أول ما ينزل المصدر التشكيلة الرسمية تحل مكانها، إلا إذا ثبّت تشكيلتك.") + `
      <div class="adm-card adm-form"><label class="adm-field"><span>المباراة</span><select onchange="nzLineupAdmin.open(this.value)">${L.map(x => `<option value="${escAttr(x.id)}" ${x.id === m.id ? "selected" : ""}>${escAttr(x.home)} × ${escAttr(x.away)}، ${escAttr(String(x.date || x.dateText || "").split("|")[0].trim())}${x.hs === undefined ? "" : " (انتهت)"}</option>`).join("")}</select></label>
        <div class="adm-two">${["home", "away"].map(s => `<button type="button" onclick="nzLineupAdmin.open('${escAttr(m.id)}', '${s}')" aria-pressed="${s === side}" class="adm-btn ${s === side ? "adm-primary" : ""}">${escAttr(m[s])}</button>`).join("")}</div>
        <p class="text-xs text-[#A9A9B2]">${man ? (src && !man.keep ? "المصدر نزّل التشكيلة الرسمية، فهي الظاهرة الآن مكان تشكيلتك." : "الظاهر الآن في الموقع: تشكيلتك.") : src ? "الظاهر الآن: تشكيلة المصدر، وتقدر تعدل عليها." : "ما فيه تشكيلة لهذا الفريق إلى الآن."}</p></div>
      <div class="adm-card adm-form"><div class="adm-two"><label class="adm-field"><span>الخطة</span><select onchange="nzLineupAdmin.set('formation', this.value)" dir="ltr">${forms.map(f => `<option ${f === D.formation ? "selected" : ""}>${f}</option>`).join("")}</select></label><label class="adm-field"><span>المدرب</span><input value="${escAttr(D.coach || "")}" oninput="nzLineupAdmin.quiet('coach', this.value)" /></label></div>
        <details><summary class="text-sm font-bold text-[#FF8A45] cursor-pointer py-2">عندك التشكيلة مكتوبة؟ الصقها كلها مرة وحدة</summary><label class="adm-field"><span>كل لاعب في سطر: الرقم ثم الاسم. الحارس أول، ثم كل خط من اليمين إلى اليسار، وبعد 11 لاعب يجي البدلاء</span><textarea rows="7" oninput="nzLineupAdmin.quiet('_paste', this.value)" placeholder="22 سعد الصالح">${escAttr(pasted)}</textarea></label><button type="button" onclick="nzLineupAdmin.paste()" class="adm-btn mt-2">رتّبها</button></details>
        <h2>الأساسيون</h2><div>${D.start.slice(0, 11).map((p, i) => row(p, i, "start", S[i] || "لاعب", m)).join("")}</div>
        <div class="adm-row"><h2>البدلاء (${D.subs.length})</h2><button type="button" onclick="nzLineupAdmin.add()" class="adm-btn">إضافة بديل</button></div><div>${D.subs.map((p, i) => row(p, i, "subs", `بديل ${i + 1}`, m)).join("")}</div>
        <label class="flex items-start gap-3 text-sm leading-relaxed"><input type="checkbox" ${D.keep ? "checked" : ""} onchange="nzLineupAdmin.quiet('keep', this.checked)" class="mt-1 accent-[#E85F12]" style="width:18px;height:18px;min-height:0;flex:none" /><span>ثبّت تشكيلتي حتى بعد ما ينزل المصدر التشكيلة الرسمية</span></label>
        ${m.hs !== undefined ? `<p class="text-xs text-[#A9A9B2]">خانة التقييم: اتركها فاضية ويبقى تقييم الطواحين، أو اكتب رقمك من 1 إلى 10.</p>` : ""}
        <div class="adm-row"><button type="button" onclick="nzLineupAdmin.save(true)" class="adm-btn adm-primary adm-grow">حفظ ونشر في الموقع</button><button type="button" onclick="nzLineupAdmin.save(false)" class="adm-btn">حفظ بدون نشر</button>${man || Object.keys(D.ratings).length ? `<button type="button" onclick="nzLineupAdmin.clear()" class="adm-btn adm-danger">حذف تعديلي</button>` : ""}</div></div>`;
  }
  const en = t => String(t || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  function store(entry) {
    const m = findMatchById(id) || APP_DATA.nextMatch, old = manualLineup(m) || {}; pushUndoSnapshot(); const all = { ...(APP_DATA.manualLineups || {}) }; Object.keys(all).forEach(k => { if (all[k] === old) delete all[k]; });
    const next = { ...old, home_: m.home, away_: m.away, cup: /كأس/.test(m.stadium || ""), ...entry }; ["home", "away"].forEach(s => { if (!next[s]) delete next[s]; }); if (!Object.keys(next.ratings || {}).length) delete next.ratings;
    if (next.home || next.away || next.ratings) all[m.id] = next; APP_DATA.manualLineups = all;
  }
  window.nzLineupAdmin = {
    view,
    open(mid, sd) { if (changed && !confirm("عندك تعديل ما انحفظ في هذه التشكيلة، تتركه؟")) return render(); open_(mid, sd); render(); },
    put(list, i, f, v) { D[list][i][f] = f === "num" ? en(v).replace(/\D/g, "") : v; if (f === "name") delete D[list][i].id; changed = true; },
    pick(list, i, pid) {
      const q = squad().find(p => p.id === pid); if (pid === "-") return; const twin = ["start", "subs"].some(l => D[l].some((p, j) => q && same(q, p) && !(l === list && j === i))); if (twin) { showToast("هذا اللاعب موجود في التشكيلة"); return render(); }
      D[list][i] = q ? { num: /^\d+$/.test(q.num || "") ? q.num : "", name: playerFullName(q), pid: q.id, ...(q.fotmobId ? { id: String(q.fotmobId) } : {}) } : { num: "", name: "" }; changed = true; render();
    },
    rate(list, i, v) { const k = side[0] + D[list][i].num, n = Number(en(v).replace(",", ".")); if (!String(v).trim()) delete D.ratings[k]; else if (n >= 1 && n <= 10) D.ratings[k] = n.toFixed(1); changed = true; },
    set(k, v) { D[k] = v; changed = true; render(); }, quiet(k, v) { if (k === "_paste") pasted = v; else { D[k] = v; changed = true; } },
    add() { if (D.subs.length < 15) D.subs.push({ num: "", name: "" }); changed = true; render(); }, drop(i) { D.subs.splice(i, 1); changed = true; render(); },
    paste() {
      const us = isUs(findMatchById(id) || APP_DATA.nextMatch, side), L = en(pasted).split("\n").map(l => l.trim()).filter(Boolean).map(l => { const n = (/\d+/.exec(l) || [""])[0], name = l.replace(/\d+/, "").replace(/^[\s\-–.:|()•]+|[\s\-–.:|(•]+$/g, "").trim(); const q = us && squad().find(p => playerFullName(p) === name || (n && p.num === n)); return q ? { num: n || q.num, name: playerFullName(q), pid: q.id, ...(q.fotmobId ? { id: String(q.fotmobId) } : {}) } : { num: n, name }; }).filter(p => p.name);
      if (L.length < 11) { showToast(`لقينا ${L.length} لاعب فقط، والتشكيلة 11`); return; } D.start = L.slice(0, 11); D.subs = L.slice(11, 26); changed = true; pasted = ""; render(); showToast("ترتبت، راجعها واحفظ");
    },
    save(publish) {
      const m = findMatchById(id) || APP_DATA.nextMatch, start = D.start.slice(0, 11), ok = p => String(p.name || "").trim(), src = (m.matchLineups || {})[side] || [], untouched = src.length && start.every((p, i) => src[i] && p.name === src[i].name && p.num === src[i].num) && D.formation === m.matchLineups[side + "Formation"] && !D.keep;
      if (!start.every(ok)) { showToast(`باقي ${start.filter(p => !ok(p)).length} من الأساسيين بدون اسم`); return; }
      const nums = [...start, ...D.subs].filter(ok).map(p => p.num).filter(Boolean); if (new Set(nums).size !== nums.length) { showToast("فيه رقم مكرر في التشكيلة"); return; }
      store({ ratings: D.ratings, ...(untouched ? {} : { [side]: { formation: D.formation, coach: String(D.coach || "").trim(), keep: Boolean(D.keep), start: start.map(p => ({ ...p, name: p.name.trim() })), subs: D.subs.filter(ok).map(p => ({ ...p, name: p.name.trim() })) } }) });
      changed = false; saveAdminData(publish ? "انحفظت، ونبدأ النشر" : "انحفظت، اضغط «نشر» عشان تظهر للزوار"); if (publish) publishToGitHubLive();
    },
    clear() { if (!confirm("نحذف تشكيلتك وتقييماتك لهذا الفريق ونرجع للمصدر؟")) return; const r = Object.fromEntries(Object.entries(D.ratings).filter(([k]) => k[0] !== side[0])); store({ [side]: null, ratings: r }); D = null; saveAdminData("رجعنا لتشكيلة المصدر، انشر عشان تظهر للزوار"); }
  };
})();
