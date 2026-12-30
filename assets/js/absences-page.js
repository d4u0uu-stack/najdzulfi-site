/* صفحة «الإصابات والغيابات» العامة. تُحمَّل عند فتحها فقط.
   الغائب = لاعب في الفريق وما ظهر في التشكيلة الأساسية ولا الدكة. الأسباب من absences.json ومن اللي يحدده المستخدم في الصفحة الخاصة */
(function () {
  const ZULFI = "الزلفي";
  const KIND = { inj: ["إصابة", "Injured"], sus: ["إيقاف", "Suspended"], out: ["استبعاد", "Left out"], fit: ["عدم جاهزية", "Not match fit"], own: ["ظروف خاصة", "Personal reasons"], abs: ["غائب", "Absent"] }, ORDER = Object.keys(KIND);
  let DB = null, asked = false;
  async function load() {
    asked = true;
    const [seed, live] = await Promise.all([fetch("/assets/absences.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : {}).catch(() => ({})), siteApi("absences").then(r => r.ok && r.data && r.data.list || {}).catch(() => ({}))]);
    DB = {}; [seed, live].forEach(l => Object.entries(l).forEach(([m, v]) => { DB[m] = { ...(DB[m] || {}), ...v }; }));
    if (state.view === "absences") render();
  }
  // نفس مطابقة الأسماء في الصفحة الخاصة: الاسم، أو نفس الرقم مع كلمة مشتركة في الاسم
  const norm = s => String(s || "").toLowerCase().replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}]/gu, "");
  const nameAr = p => `${p.first} ${p.last}`.trim(), words = s => String(s).trim().split(/\s+/).map(norm);
  const squad = () => (APP_DATA.players || []).filter(p => !isCoachRecord(p));
  function there(p, list) {
    const names = [norm(nameAr(p)), norm(`${p.firstEn || ""} ${p.lastEn || ""}`)].filter(Boolean), w = words(nameAr(p));
    return list.some(l => names.includes(norm(l.name)) || (/^\d+$/.test(p.num || "") && l.num === p.num && (/[a-z]/i.test(l.name) || words(l.name).some(q => q.length > 2 && w.includes(q)))));
  }
  const extras = why => Object.entries(why).filter(([id, r]) => id.startsWith("x-") && r.name && KIND[r.s]).map(([id, r]) => ({ p: { id, name: r.name }, ...r })); // لاعب مكتوب بالاسم وليس في قائمة الفريق
  const roundOf = m => Number((/الجولة\s*(\d+)/.exec(m.stadium || "") || [])[1]) || 0;
  function matches() {
    const S = squad(), out = [];
    (APP_DATA.results || []).forEach(m => {
      const side = m.home === ZULFI ? "home" : m.away === ZULFI ? "away" : "", lu = m.matchLineups || {}, round = roundOf(m); if (!side || (!round && !/كأس/.test(m.stadium || ""))) return;
      const list = [...(lu[side] || []), ...(lu[side + "Subs"] || [])]; if (list.length < 12) return; // بدون دكة ما نعرف الغائبين
      const why = DB[String(m.fotmobId || m.id)] || {};
      out.push({ m, round, abs: S.filter(p => !there(p, list) || KIND[(why[p.id] || {}).s]).map(p => ({ p, s: "abs", ...(why[p.id] || {}) })).filter(r => KIND[r.s]).concat(extras(why)) });
    });
    const n = APP_DATA.nextMatch || {}, key = String(n.fotmobId || "");
    if (key && !out.some(x => String(x.m.fotmobId) === key)) { // قبل اللقاء: المعلن فقط
      const why = DB[key] || {}, abs = S.filter(p => KIND[(why[p.id] || {}).s]).map(p => ({ p, ...why[p.id] })).concat(extras(why));
      if (abs.length) out.push({ next: 1, m: { ...n, date: String(n.dateText || "").split(" | ")[0] }, round: roundOf(n), abs });
    }
    out.forEach(x => x.abs.sort((a, b) => ORDER.indexOf(a.s) - ORDER.indexOf(b.s)));
    return out.sort((a, b) => (a.round || 999) - (b.round || 999)); // من الجولة الأولى وطالع، والكأس في الآخر
  }
  const day = d => { const t = Date.parse(d + "T12:00:00Z"); return isNaN(t) ? "" : new Date(t).toLocaleDateString(state.lang === "en" ? "en-GB" : "ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", timeZone: "UTC" }); };
  function card(r) {
    const q = r.p.name ? { first: trPerson(r.p.name), last: "" } : trPlayerName(r.p), name = escAttr(`${q.first} ${q.last}`.trim()), k = KIND[r.s], known = r.s !== "abs", more = [r.note && tr(r.note, r.noteEn || enText(r.note)), r.back && tr(`يعود ${day(r.back)}`, `Back ${day(r.back)}`)].filter(Boolean).join(tr("، ", ", "));
    return `<button type="button" ${r.p.name ? "disabled" : `onclick="navigate('player-detail', null, '${r.p.id}')"`} class="nzab-card text-start"><span class="nzab-pic">${r.p.photo ? `<img src="${escAttr(r.p.photo)}" alt="" loading="lazy" />` : ""}<b class="nzab-name">${name}</b><i class="nzab-tag ${known ? "" : "nzab-off"}">${tr(k[0], k[1])}</i></span>${more ? `<span class="nzab-note">${escAttr(more)}</span>` : ""}</button>`;
  }
  const label = x => x.round ? tr(`الجولة ${x.round}`, `Round ${x.round}`) : tr("كأس الملك", "King's Cup"), idOf = x => "ab-" + (x.round || "cup");
  function row(x) {
    const m = x.m, logo = (s, c) => s ? `<img src="${escAttr(s)}" alt="${escAttr(trClub(c))}" class="w-9 h-9 sm:w-11 sm:h-11 object-contain" />` : "", mid = x.next ? `<span class="text-xs font-bold text-[#FF8A45]">${tr("القادمة", "Next")}</span>` : `<b class="text-lg sm:text-xl" dir="ltr">${state.lang === "en" ? `${m.hs} - ${m.as}` : `${m.as} - ${m.hs}`}</b>`;
    return `<section id="${idOf(x)}" class="ittihad-card p-4 sm:p-6" style="scroll-margin-top:120px"><div class="flex items-center justify-between gap-3 mb-4 sm:mb-5"><div class="min-w-0"><h2 class="text-base sm:text-xl font-black">${label(x)}</h2><p class="text-xs text-[#A9A9B2] mt-0.5">${escAttr(trClub(m.home))} × ${escAttr(trClub(m.away))}</p><p class="text-xs text-[#A9A9B2]">${escAttr(trDate(m.date))}</p></div><div class="flex items-center gap-2.5 sm:gap-3.5 shrink-0">${logo(m.homeLogo, m.home)}${mid}${logo(m.awayLogo, m.away)}</div></div>${x.abs.length ? `<div class="nzab-grid">${x.abs.map(card).join("")}</div>` : `<p class="text-sm text-[#A9A9B2]">${tr("القائمة مكتملة بدون غيابات", "Full squad, nobody missing")}</p>`}${x.next ? `<p class="text-xs text-[#A9A9B2] mt-4">${tr("الغيابات المعلنة إلى الآن، وتكتمل القائمة بعد المباراة.", "Announced so far. The list is completed after the match.")}</p>` : ""}</section>`;
  }
  const CSS = `.nzab-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 10px}@media(min-width:640px){.nzab-grid{grid-template-columns:repeat(5,minmax(0,1fr));gap:22px 16px}}@media(min-width:1024px){.nzab-grid{grid-template-columns:repeat(7,minmax(0,1fr))}}
.nzab-card{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;min-width:0}.nzab-pic{position:relative;display:block;aspect-ratio:3/5;background:#D9DADF}.nzab-pic img{position:absolute;top:0;bottom:0;inset-inline-end:0;width:68%;height:100%;object-fit:cover;object-position:50% 0;filter:grayscale(1) contrast(1.05)}
.nzab-name{position:absolute;top:0;bottom:0;inset-inline-start:0;width:32%;background:#111114;color:#fff;writing-mode:vertical-rl;transform:rotate(180deg);display:flex;align-items:center;justify-content:flex-start;padding:8px 0;font-size:12px;font-weight:900;line-height:1.1;white-space:nowrap;overflow:hidden}@media(min-width:640px){.nzab-name{font-size:14px}}
.nzab-tag{position:absolute;bottom:8px;inset-inline-end:-4px;background:#E85F12;color:#0B0B0E;font-style:normal;font-weight:900;font-size:11px;padding:3px 8px}.nzab-off{background:#3A3A44;color:#fff}.nzab-note{display:block;font-size:11px;line-height:1.5;color:#C9C9D1;margin-top:6px}.nzab-card:focus-visible{outline:2px solid #E85F12;outline-offset:3px}`;
  function view() {
    if (!asked) load();
    const head = `<h1 class="text-2xl sm:text-4xl font-black mb-2">${tr("الإصابات والغيابات", "INJURIES AND ABSENCES")}</h1>`, wrap = b => `<style>${CSS}</style><section class="max-w-[1100px] mx-auto px-3 sm:px-4 py-8 sm:py-12">${head}${b}</section>`;
    if (!DB) return wrap(`<div class="ittihad-card p-8 text-center text-sm text-[#9CA3AF]">${tr("لحظات...", "Loading...")}</div>`);
    const L = matches(); if (!L.length) return wrap(`<div class="ittihad-card p-8 text-center text-sm text-[#9CA3AF]">${tr("الغيابات تظهر بعد أول مباراة", "Absences appear after the first match")}</div>`);
    return wrap(`<p class="text-xs sm:text-sm text-[#9CA3AF] mb-4 leading-relaxed">${tr("لاعبو الزلفي خارج القائمة في كل لقاء من الجولة الأولى. كلمة «غائب» تعني أن السبب غير معلن.", "Al-Zulfi players outside the squad in every match from round one. “Absent” means no reason was announced.")}</p>
      <nav class="flex flex-wrap gap-1.5 mb-5" aria-label="${tr("الجولات", "Rounds")}">${L.map(x => `<button type="button" onclick="document.getElementById('${idOf(x)}').scrollIntoView({behavior:'smooth'})" aria-label="${label(x)}" class="min-w-[40px] min-h-[40px] px-2.5 rounded-lg text-xs font-black border ${x.next ? "bg-[#E85F12] border-[#E85F12] text-[#0B0B0E]" : "bg-[#17171B] border-[#34343D] text-white"}">${x.round || tr("الكأس", "Cup")}</button>`).join("")}</nav>
      <div class="space-y-4 sm:space-y-5">${L.map(row).join("")}</div>`);
  }
  window.nzAbsencesPage = { view, refresh: () => { asked = false; }, _test: { matches } };
})();
