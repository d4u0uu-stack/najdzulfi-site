/* مواسم الزلفي القديمة في دوري الثانية (2020/21 إلى 2023/24). تُحمَّل عند اختيار الموسم فقط.
   المصدر صفحات الدوري في ويكيبيديا: نتيجة الذهاب والإياب مع كل فريق وجدول المجموعة، بلا تواريخ */
(function () {
  let D = null, failed = false, asked = false;
  const load = () => { asked = true; failed = false; fetch("/assets/ext/archive.json?v=1").then(r => r.ok ? r.json() : Promise.reject()).then(d => { D = d.seasons; }).catch(() => { failed = true; }).finally(() => { if (state.view === "matches") render(); }); };
  const club = g => state.lang === "en" ? g.en : g.club, crest = (g, n) => g.logo ? `<img src="${escAttr(g.logo)}" alt="" loading="lazy" class="object-contain shrink-0" style="width:${n}px;height:${n}px" />` : `<span class="grid place-items-center rounded-full bg-[#2B2B33] text-[11px] font-black shrink-0" style="width:${n}px;height:${n}px">${escAttr(g.club.replace(/^ال/, "").slice(0, 2))}</span>`;
  const box = (r, t) => { const w = r[0] > r[1] ? "#15803D" : r[0] < r[1] ? "#B91C1C" : "#5B5B66"; return `<span class="flex flex-col items-center gap-1 w-[78px]"><b class="px-2.5 py-1 rounded-lg text-sm text-white whitespace-nowrap" style="background:${w}" dir="ltr">${state.lang === "en" ? `${r[0]} - ${r[1]}` : `${r[1]} - ${r[0]}`}</b><small class="text-[11px] text-[#A9A9B2]">${t}</small></span>`; };
  const line = g => `<div class="flex items-center gap-3 px-3 sm:px-5 py-3">${crest(g, 32)}<span class="flex-1 min-w-0 font-bold text-sm sm:text-base truncate">${escAttr(club(g))}</span><span class="flex gap-1 sm:gap-3">${box(g.h, tr("على أرضه", "Home"))}${box(g.a, tr("خارج أرضه", "Away"))}</span></div>`;
  function table(S) {
    const heads = [tr("لعب", "P"), tr("فاز", "W"), tr("تعادل", "D"), tr("خسر", "L"), tr("الفارق", "GD"), tr("النقاط", "Pts")];
    return `<div class="nz-table overflow-x-auto border border-[#2C2C34]"><table class="w-full text-[13px] text-center" style="min-width:560px"><thead><tr class="text-[11px] text-[#A9A9B2]"><th class="py-3 px-3 w-10">#</th><th class="py-3 px-2 text-start">${tr("الفريق", "Team")}</th>${heads.map(t => `<th class="px-2">${t}</th>`).join("")}</tr></thead><tbody>${S.standings.map(r => `<tr class="border-t border-[#2C2C34] ${r.club === "الزلفي" ? "bg-[#E85F12]/20 font-black" : ""}"><td class="py-2.5 px-3">${r.pos}</td><td class="px-2 text-start"><span class="flex items-center gap-2">${crest(r, 24)}${escAttr(club(r))}</span></td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td dir="ltr">${r.gf - r.ga}</td><td class="font-black">${r.pts}</td></tr>`).join("")}</tbody></table></div>${S.standings.filter(r => r.adj).map(r => `<p class="text-xs text-[#A9A9B2] mt-3">${tr(`خُصم من ${r.club} ${Math.abs(r.adj)} نقاط`, `${r.en}: ${r.adj} points`)}</p>`).join("")}`;
  }
  function view(season, tab) {
    const wrap = b => `<section class="max-w-[1000px] mx-auto px-3 sm:px-4 py-8 sm:py-10">${b}</section>`;
    if (!D) { if (!asked) load(); return wrap(`<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">${failed ? tr("تعذر تحميل الأرشيف، حدّث الصفحة", "Could not load the archive, please refresh") : tr("لحظات...", "Loading...")}</div>`); }
    const S = D[season], z = S.standings.find(r => r.club === "الزلفي"), src = `<p class="text-xs text-[#A9A9B2] mt-5 leading-relaxed">${tr("المصدر:", "Source:")} <a href="https://en.wikipedia.org/wiki/Saudi_Second_Division_League" target="_blank" rel="noopener noreferrer" class="underline underline-offset-4">${tr("ويكيبيديا", "Wikipedia")}</a> (CC BY-SA). ${tr("تواريخ مباريات هذا الموسم غير متوفرة في المصدر.", "Match dates are not available for this season.")}</p>`;
    const head = `<h1 class="text-2xl sm:text-4xl font-black mb-1">${tab === "standings" ? tr(`ترتيب موسم ${season}`, `${season} table`) : tr(`نتائج موسم ${season}`, `${season} results`)}</h1><p class="text-sm text-[#A9A9B2] mb-5">${tr(S.league, "Saudi Second Division")}، ${tr(`المركز ${z.pos} في مجموعته، ${z.pts} نقطة`, `${z.pos} in the group, ${z.pts} points`)}</p>`;
    if (tab === "standings") return wrap(head + table(S) + src);
    const tile = (v, t) => `<div class="ittihad-card rounded-2xl p-3 text-center min-w-0"><div class="text-xl sm:text-2xl font-black" dir="ltr">${v}</div><div class="text-[11px] text-[#A9A9B2]">${t}</div></div>`;
    return wrap(head + `<div class="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-5">${tile(z.p, tr("لعب", "Played"))}${tile(z.w, tr("فوز", "Won"))}${tile(z.d, tr("تعادل", "Drawn"))}${tile(z.l, tr("خسارة", "Lost"))}${tile(z.gf, tr("سجل", "For"))}${tile(z.ga, tr("استقبل", "Against"))}</div>
      ${S.note ? `<div class="ittihad-card rounded-2xl p-4 sm:p-5 mb-5"><b class="block text-sm sm:text-base">${tr(S.note, S.noteEn)}</b>${(S.extra || []).map(g => `<div class="-mx-3 sm:-mx-5 mt-2">${line(g)}</div>`).join("")}</div>` : ""}
      <div class="ittihad-card rounded-2xl overflow-hidden divide-y divide-[#2C2C34]">${S.games.map(line).join("")}</div>` + src);
  }
  window.nzArchive = { view };
})();
