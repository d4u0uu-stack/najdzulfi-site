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
  // شريط الجولات: شعار الخصم ورقم الجولة وعدد الغائبين، والضغط يعرض جولة وحدة
  function picker(L, cur) {
    const i = L.indexOf(cur), go = x => x ? `onclick="nzAbsencesPage.pick('${idOf(x)}')"` : "disabled", arrow = (x, ic, t) => `<button type="button" ${go(x)} aria-label="${t}" class="nzab-ar"><i data-lucide="${ic}" class="w-5 h-5"></i></button>`, en = state.lang === "en";
    return `<div class="nzab-bar">${arrow(L[i - 1], en ? "chevron-left" : "chevron-right", tr("الجولة السابقة", "Previous round"))}<div id="nzabStrip" class="nzab-strip">${L.map(x => {
      const home = x.m.home === ZULFI, opp = home ? x.m.away : x.m.home, logo = home ? x.m.awayLogo : x.m.homeLogo;
      return `<button type="button" ${go(x)} aria-pressed="${x === cur}" aria-label="${label(x)}، ${escAttr(trClub(opp))}، ${tr("الغائبون", "absent")} ${x.abs.length}" class="nzab-r"><small>${x.next ? tr("القادمة", "Next") : x.round ? tr("الجولة", "Round") : tr("كأس", "Cup")}</small><b>${x.round || tr("الملك", "King's")}</b>${logo ? `<img src="${escAttr(logo)}" alt="" />` : `<span class="h-7"></span>`}<em>${x.abs.length ? tr(`${x.abs.length} غياب`, `${x.abs.length} out`) : tr("مكتمل", "Full")}</em></button>`; }).join("")}</div>${arrow(L[i + 1], en ? "chevron-right" : "chevron-left", tr("الجولة التالية", "Next round"))}</div>`;
  }
  const CSS = `.nzab-bar{display:flex;align-items:center;gap:6px;margin-bottom:18px}.nzab-ar{flex:none;display:grid;place-items:center;width:40px;height:64px;border-radius:14px;background:#17171B;border:1px solid #34343D;color:#fff}.nzab-ar:disabled{opacity:.3}.nzab-strip{flex:1;min-width:0;display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:3px 1px}.nzab-strip::-webkit-scrollbar{display:none}
.nzab-r{flex:none;width:74px;display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 4px 8px;border-radius:16px;background:#17171B;border:1px solid #34343D;color:#fff;line-height:1.15}.nzab-r small{font-size:11px;color:#A9A9B2}.nzab-r b{font-size:19px;font-weight:900}.nzab-r img{width:30px;height:30px;object-fit:contain;margin:2px 0}.nzab-r em{font-style:normal;font-size:11px;font-weight:700;color:#C9C9D1}.nzab-r[aria-pressed=true]{background:#E85F12;border-color:#E85F12;color:#0B0B0E}.nzab-r[aria-pressed=true] :is(small,em){color:#0B0B0E}.nzab-ar:focus-visible,.nzab-r:focus-visible{outline:2px solid #fff;outline-offset:1px}
.nzab-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 10px}@media(min-width:640px){.nzab-grid{grid-template-columns:repeat(5,minmax(0,1fr));gap:22px 16px}}@media(min-width:1024px){.nzab-grid{grid-template-columns:repeat(7,minmax(0,1fr))}}
.nzab-card{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;min-width:0}.nzab-pic{position:relative;display:block;aspect-ratio:3/5;background:#D9DADF}.nzab-pic img{position:absolute;top:0;bottom:0;inset-inline-end:0;width:68%;height:100%;object-fit:cover;object-position:50% 0;filter:grayscale(1) contrast(1.05)}
.nzab-name{position:absolute;top:0;bottom:0;inset-inline-start:0;width:32%;background:#111114;color:#fff;writing-mode:vertical-rl;transform:rotate(180deg);display:flex;align-items:center;justify-content:flex-start;padding:8px 0;font-size:12px;font-weight:900;line-height:1.1;white-space:nowrap;overflow:hidden}@media(min-width:640px){.nzab-name{font-size:14px}}
.nzab-tag{position:absolute;bottom:8px;inset-inline-end:-4px;background:#E85F12;color:#0B0B0E;font-style:normal;font-weight:900;font-size:11px;padding:3px 8px}.nzab-off{background:#3A3A44;color:#fff}.nzab-note{display:block;font-size:11px;line-height:1.5;color:#C9C9D1;margin-top:6px}.nzab-card:focus-visible{outline:2px solid #E85F12;outline-offset:3px}`;
  function view() {
    if (!asked) load();
    const head = `<h1 class="text-2xl sm:text-4xl font-black mb-2">${tr("الإصابات والغيابات", "INJURIES AND ABSENCES")}</h1>`, wrap = b => `<style>${CSS}</style><section class="max-w-[1100px] mx-auto px-3 sm:px-4 py-8 sm:py-12">${head}${b}</section>`;
    if (!DB) return wrap(`<div class="ittihad-card p-8 text-center text-sm text-[#9CA3AF]">${tr("لحظات...", "Loading...")}</div>`);
    const L = matches(); if (!L.length) return wrap(`<div class="ittihad-card p-8 text-center text-sm text-[#9CA3AF]">${tr("الغيابات تظهر بعد أول مباراة", "Absences appear after the first match")}</div>`);
    const cur = L.find(x => idOf(x) === state.absRound) || L.find(x => x.next) || L.filter(x => x.round).pop() || L[0];
    requestAnimationFrame(() => { const s = document.getElementById("nzabStrip"), b = s && s.querySelector("[aria-pressed=true]"); if (b) s.scrollLeft += b.getBoundingClientRect().left - s.getBoundingClientRect().left - (s.clientWidth - b.offsetWidth) / 2; });
    return wrap(`<p class="text-xs sm:text-sm text-[#9CA3AF] mb-4 leading-relaxed">${tr("لاعبو الزلفي خارج القائمة في كل لقاء من الجولة الأولى. كلمة «غائب» تعني أن السبب غير معلن.", "Al-Zulfi players outside the squad in every match from round one. “Absent” means no reason was announced.")}</p>
      ${picker(L, cur)}
      <div aria-live="polite">${row(cur)}</div>`);
  }
  window.nzAbsencesPage = { view, pick: id => { state.absRound = id; render(); }, refresh: () => { asked = false; }, _test: { matches } };
})();
