/* صفحة «مقالات الطواحين»: تحت المجهر، خارج المجهر، تعرف على لاعب الزلفي الجديد. تُحمَّل عند فتحها فقط.
   المحتوى من مقالات حساب طواحين نجد في إكس، محفوظ في assets/ext/articles.json وصوره في assets/articles */
(function () {
  const SECTIONS = [["تحت المجهر", "Under the microscope"], ["خارج المجهر", "Out of focus"], ["تعرف على لاعب الزلفي الجديد", "Meet the new signing"]];
  let L = null, failed = false, asked = false;
  function load() {
    asked = true; failed = false;
    fetch("/assets/ext/articles.json?v=1").then(r => r.ok ? r.json() : Promise.reject()).then(d => { L = window.nzArticleList = d; }).catch(() => { failed = true; }).finally(() => { if (["articles", "story-detail"].includes(state.view)) render(); });
  }
  const secEn = s => (SECTIONS.find(x => x[0] === s) || [s, s])[1];
  const day = d => new Date(d + "T12:00:00Z").toLocaleDateString(state.lang === "en" ? "en-GB" : "ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const mins = a => Math.max(1, Math.round(a.body.filter(x => typeof x === "string").join(" ").split(/\s+/).length / 180));
  const read = a => { const n = mins(a); return tr(n === 1 ? "دقيقة قراءة" : n === 2 ? "دقيقتين قراءة" : `${n} ${n < 11 ? "دقائق" : "دقيقة"} قراءة`, `${n} min read`); };
  const wrap = b => `<section class="max-w-[1100px] mx-auto px-3 sm:px-4 py-8 sm:py-12">${b}</section>`;
  const wait = () => wrap(`<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">${failed ? `${tr("تعذر تحميل المقالات", "Could not load the articles")}<br><button type="button" onclick="nzArticles.reload()" class="btn-nz-outline px-5 py-2 mt-4 text-xs">${tr("حاول مرة ثانية", "Try again")}</button>` : tr("لحظات...", "Loading...")}</div>`);
  const card = a => `<article class="min-w-0"><button type="button" onclick="navigate('story-detail', null, ${jsArg(a.id)})" class="ittihad-card overflow-hidden w-full h-full text-start flex flex-col group">
      <span class="block w-full aspect-[5/2] overflow-hidden bg-[#1B1B20]"><img src="${escAttr(a.cover)}" alt="" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" /></span>
      <span class="block p-4 sm:p-5"><span class="block text-xs font-bold text-[#FF8A45] mb-1.5">${tr(a.section, secEn(a.section))}</span><strong class="block text-base sm:text-lg font-extrabold leading-snug">${escAttr(a.title)}</strong><span class="block text-xs text-[#A9A9B2] mt-2">${day(a.date)} · ${read(a)}</span></span></button></article>`;
  function view() {
    if (!L) { if (!asked) load(); return wait(); }
    const cur = state.storySec || "", list = L.filter(a => !cur || a.section === cur);
    return wrap(`<h1 class="text-2xl sm:text-4xl font-black mb-2">${tr("مقالات الطواحين", "NAJD ZULFI ARTICLES")}</h1><p class="text-xs sm:text-sm text-[#A9A9B2] mb-5 leading-relaxed">${tr("تحليلات وتقارير وتعريف باللاعبين الجدد، من كتابة طواحين نجد.", "Analysis, reports and player introductions by Najd Zulfi. Articles are in Arabic.")}</p>
      <div class="flex flex-wrap gap-2 mb-5">${[["", tr("الكل", "All")], ...SECTIONS.map(([a, e]) => [a, tr(a, e)])].map(([k, t]) => `<button type="button" onclick="state.storySec=${jsArg(k)}; render();" aria-pressed="${cur === k}" class="subnav-pill px-4 min-h-[40px] text-xs ${cur === k ? "active" : ""}">${t}</button>`).join("")}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">${list.map(card).join("")}</div>`);
  }
  const clean = t => String(t).replace(/^\ufe0f+/, "").trim();
  function part(b) {
    if (typeof b !== "string") return `<img src="${escAttr(b.img)}" width="${Number(b.w) || ""}" height="${Number(b.h) || ""}" alt="" loading="lazy" decoding="async" class="block w-full h-auto rounded-2xl" />`;
    const t = clean(b); if (!t) return "";
    if (/^▪/.test(t) || (/^\p{Extended_Pictographic}/u.test(t) && t.length < 60)) return `<h2 class="text-lg sm:text-xl font-black text-[#FF8A45] pt-3">${escAttr(t.replace(/^▪\ufe0f?\s*/, ""))}</h2>`;
    return `<p class="text-[#DADAE0]">${escAttr(t).replace(/\n/g, "<br>")}</p>`;
  }
  function detail() {
    if (!L) { if (!asked) load(); return wait(); }
    const a = L.find(x => x.id === state.selectedStoryId);
    if (!a) return wrap(`<div class="text-center space-y-5 py-8"><h1 class="text-xl font-extrabold">${tr("المقال غير موجود", "Article not found")}</h1><button type="button" onclick="navigate('articles')" class="btn-nz-solid px-5 py-2.5 text-xs">${tr("كل المقالات", "All articles")}</button></div>`);
    const p = a.player && (APP_DATA.players || []).find(x => x.id === a.player), more = [...L.filter(x => x !== a && x.section === a.section), ...L.filter(x => x.section !== a.section)].slice(0, 2);
    return `<article class="max-w-[760px] mx-auto px-4 pt-5 pb-10"><img src="${escAttr(a.cover)}" alt="" fetchpriority="high" class="block w-full h-auto rounded-2xl mb-5" />
      <div class="text-xs font-bold text-[#A9A9B2] mb-2"><span class="text-[#FF8A45]">${tr(a.section, secEn(a.section))}</span> · ${day(a.date)} · ${read(a)}</div><h1 class="text-2xl sm:text-4xl font-black leading-snug mb-6">${escAttr(a.title)}</h1>
      <div class="space-y-4 text-[15px] sm:text-base leading-[1.95]" dir="rtl" lang="ar">${a.body.map(part).join("")}</div>
      <div class="flex flex-wrap gap-2 mt-8">${p ? `<button type="button" onclick="navigate('player-detail', null, ${jsArg(p.id)})" class="btn-nz-solid px-5 min-h-[44px] text-xs">${tr("صفحة اللاعب", "Player page")}</button>` : ""}<a href="https://x.com/najdzulfi/status/${encodeURIComponent(a.tweet)}" target="_blank" rel="noopener noreferrer" class="btn-nz-outline inline-flex items-center px-5 min-h-[44px] text-xs">${tr("المقال في إكس", "Read on X")}</a></div></article>
      <section class="max-w-[1100px] mx-auto px-3 sm:px-4 pb-12"><h2 class="text-lg sm:text-2xl font-black mb-4">${tr("مقالات ثانية", "More articles")}</h2><div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">${more.map(card).join("")}</div></section>`;
  }
  window.nzArticles = { view, detail, reload: () => { asked = false; render(); } };
})();
