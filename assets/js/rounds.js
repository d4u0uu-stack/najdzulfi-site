// ترتيب الدوري بعد كل جولة، في صفحة الجداول. يُحمَّل عند فتح الجداول فقط.
// هذا الموسم من goals.json ويتحدث لحاله، والموسمان الماضيان من halves.json (نتائج كل الأندية، وتطابق الجدول النهائي)
(function () {
  const NOW = "2026/27", G = {}, asked = {}, ver = {};
  let memo = {};
  const load = s => {
    const f = s === NOW ? "goals" : "halves", v = f === "goals" ? APP_DATA._updatedAt || "" : "1";
    if (asked[f] && ver[f] === v) return; asked[f] = 1; ver[f] = v; // بيانات أحدث: نجيب نتائجها
    fetch(`/assets/ext/${f}.json?v=${v}`).then(r => r.ok ? r.json() : Promise.reject()).then(d => {
      if (f === "goals") G[NOW] = Object.values(d.games).map(g => g.slice(1, 6)); else Object.assign(G, d);
      asked[f] = 2; memo = {};
    }).catch(() => { asked[f] = 3; }).finally(() => { if (state.view === "matches" && state.matchesTab === "standings") render(); });
  };
  const count = s => G[s] ? Math.max(0, ...G[s].map(g => g[0])) : 0;
  const tally = games => {
    const T = {}, t = c => T[c] = T[c] || { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, form: [] };
    games.forEach(([, h, a, x, y]) => [[h, x, y], [a, y, x]].forEach(([c, f, k]) => {
      const o = t(c); o.p++; o.gf += f; o.ga += k; o.gd += f - k;
      if (f > k) { o.w++; o.pts += 3; } else if (f === k) { o.d++; o.pts++; } else o.l++;
      o.form.push(f > k ? "W" : f === k ? "D" : "L");
    }));
    return T;
  };
  // عند التساوي: فارق الأهداف ثم الأهداف. ومن لعبوا الذهاب والإياب كاملًا بينهم تسبقها المواجهات المباشرة، وبهذا يطابق الجدول الرسمي
  function list(s, n) {
    const key = s + n; if (memo[key]) return memo[key];
    const info = Object.fromEntries((((APP_DATA.standingsBySeason || {})[s]) || (s === NOW ? APP_DATA.standings : []) || []).map(r => [r.club, r]));
    const games = G[s].filter(g => g[0] <= n).sort((a, b) => a[0] - b[0]), T = tally(games), by = {};
    Object.keys(info).forEach(c => { T[c] = T[c] || { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, form: [] }; });
    Object.keys(T).forEach(c => (by[T[c].pts] = by[T[c].pts] || []).push(c));
    const cmp = (x, y) => y.gd - x.gd || y.gf - x.gf, next = {};
    G[s].filter(g => g[0] === n + 1).forEach(([, h, a]) => { next[h] = a; next[a] = h; });
    const order = Object.keys(by).map(Number).sort((a, b) => b - a).flatMap(p => {
      const c = by[p], mutual = games.filter(g => c.includes(g[1]) && c.includes(g[2])), M = c.length > 1 && mutual.length === c.length * (c.length - 1) ? tally(mutual) : null;
      return c.sort((a, b) => (M ? M[b].pts - M[a].pts || cmp(M[a], M[b]) : 0) || cmp(T[a], T[b]) || a.localeCompare(b, "ar"));
    });
    const rows = order.map((c, i) => ({ ...T[c], pos: i + 1, club: c, clubEn: (info[c] || {}).clubEn, logo: (info[c] || {}).logo, isZulfi: c === "الزلفي", form: T[c].form.slice(-5), next: next[c] ? { club: next[c], logo: (info[next[c]] || {}).logo } : n === count(s) ? (info[c] || {}).next : null, byRound: n < count(s) || s !== NOW }));
    return memo[key] = rows;
  }
  const picked = s => { const r = state.tableRound; return r && r.s === s && r.n <= count(s) ? r.n : 0; };
  function set(n) { state.tableRound = { s: state.season, n: Number(n) || 0 }; render(); }
  function title(s) { const n = picked(s); return n ? tr(`ترتيب الجولة ${n}`, `Table after round ${n}`) : ""; }
  function bar(s) {
    load(s); const last = count(s), n = picked(s);
    if (!last) return asked[s === NOW ? "goals" : "halves"] === 3 ? `<p class="text-xs text-[#A9A9B2] mb-6">${tr("تعذر تحميل الجولات، حدّث الصفحة", "Could not load the rounds, please refresh")}</p>` : `<div class="h-11 mb-6"></div>`;
    const at = n || last, step = (to, icon, t) => `<button type="button" onclick="nzRounds.set(${to})" ${to < 1 || to > last ? "disabled" : ""} aria-label="${t}" class="w-11 h-11 grid place-items-center rounded-xl border border-[#2C2C34] bg-[#141419] text-white shrink-0 disabled:opacity-30"><i data-lucide="${icon}" class="w-5 h-5"></i></button>`;
    const en = state.lang === "en";
    return `<div class="flex items-center gap-2 mb-6 max-w-[420px]">
      ${step(at - 1, en ? "chevron-left" : "chevron-right", tr("الجولة السابقة", "Previous round"))}
      <select onchange="nzRounds.set(this.value)" aria-label="${tr("اختر الجولة", "Choose a round")}" class="flex-1 min-w-0 h-11 bg-[#0B0B0B] border border-[#333] text-white text-sm font-bold px-3 rounded-xl">
        <option value="0" ${n ? "" : "selected"}>${s === NOW ? tr("الترتيب الحالي", "Current table") : tr("الترتيب النهائي", "Final table")}</option>
        ${Array.from({ length: last }, (_, i) => last - i).map(r => `<option value="${r}" ${r === n ? "selected" : ""}>${tr(`ترتيب الجولة ${r}`, `Round ${r}`)}</option>`).join("")}
      </select>
      ${step(n ? n + 1 : last + 1, en ? "chevron-right" : "chevron-left", tr("الجولة التالية", "Next round"))}
    </div>`;
  }
  // مباراة مؤجلة لم تُلعب: نذكرها حتى يُفهم نقص المباريات
  function note(s) {
    const n = picked(s); if (!n || !G[s]) return "";
    const clubs = [...new Set(G[s].flatMap(g => [g[1], g[2]]))], late = [];
    for (let r = 1; r <= n; r++) { const on = new Set(G[s].filter(g => g[0] === r).flatMap(g => [g[1], g[2]])), off = clubs.filter(c => !on.has(c)); if (off.length) late.push(off.length === 2 ? tr(`مباراة ${off[0]} و${off[1]} من الجولة ${r} لم تُلعب بعد.`, `${trClub(off[0])} v ${trClub(off[1])} (round ${r}) has not been played yet.`) : tr(`الجولة ${r} لم تكتمل بعد.`, `Round ${r} is not complete yet.`)); }
    return `<p class="text-xs text-[#A9A9B2] mt-4 leading-relaxed">${tr("محسوب من نتائج كل الأندية، والمباراة المؤجلة تُحسب مع جولتها.", "Calculated from every club's results. A postponed match counts with its own round.")} ${late.join(" ")}</p>`;
  }
  window.nzRounds = { bar, title, note, set, rows: s => { const n = picked(s); return n ? list(s, n) : null; }, _test: { G, list, count } };
})();
