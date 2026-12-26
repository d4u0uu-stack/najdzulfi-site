/* صفحة «إحصائيات الفريق» العامة. تُحمَّل عند فتحها فقط.
   كل رقم محسوب من مباريات الدوري هذا الموسم في data.json، ومقارنة الدوري من assets/ext/clubs.json */
(function () {
  const ZULFI = "الزلفي";
  let CLUBS = null, asked = false;
  const n1 = v => String(Math.round(v * 10) / 10), pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const count = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
  const matchAr = n => count(n, "مباراة واحدة", "مباراتين", "مباريات", "مباراة"), goalAr = n => n ? count(n, "هدف واحد", "هدفين", "أهداف", "هدفًا") : "بدون أهداف";
  const M = n => tr(matchAr(n), `${n} ${n === 1 ? "match" : "matches"}`), G = n => tr(goalAr(n), `${n} ${n === 1 ? "goal" : "goals"}`);

  function league() {
    return (APP_DATA.results || []).filter(m => /الجولة\s*\d+/.test(m.stadium || "") && (m.home === ZULFI || m.away === ZULFI)).map(m => {
      const home = m.home === ZULFI, gf = Number(home ? m.hs : m.as), ga = Number(home ? m.as : m.hs), side = home ? "home" : "away";
      const goals = (m.matchEvents || []).filter(e => e.type === "goal").map(e => ({ min: parseInt(e.min, 10), us: e.side === side, name: e.name, assist: e.assist, note: e.note }));
      const okGoals = goals.filter(g => g.us).length === gf && goals.filter(g => !g.us).length === ga; // أحداث ناقصة لا تدخل في التوقيت
      return { m, home, gf, ga, side, opp: home ? m.away : m.home, round: Number(/الجولة\s*(\d+)/.exec(m.stadium)[1]), res: gf > ga ? "w" : gf < ga ? "l" : "d", goals: okGoals ? goals : null };
    }).sort((a, b) => a.round - b.round);
  }
  const rec = l => ({ n: l.length, w: l.filter(x => x.res === "w").length, d: l.filter(x => x.res === "d").length, l: l.filter(x => x.res === "l").length, gf: l.reduce((s, x) => s + x.gf, 0), ga: l.reduce((s, x) => s + x.ga, 0), cs: l.filter(x => !x.ga).length });
  const pts = r => r.w * 3 + r.d;
  function longest(list, ok) { let best = [], cur = []; list.forEach(x => { cur = ok(x) ? [...cur, x] : []; if (cur.length > best.length) best = cur; }); return best; }
  function total(list, name) { // [لنا، علينا، عدد المباريات]
    const v = list.map(x => { const r = (x.m.matchStats || []).find(s => s.name === name); return r && [parseFloat(x.home ? r.home : r.away), parseFloat(x.home ? r.away : r.home), x]; }).filter(r => r && !isNaN(r[0]) && !isNaN(r[1]));
    return v.length ? { us: v.reduce((s, r) => s + r[0], 0), them: v.reduce((s, r) => s + r[1], 0), n: v.length, rows: v } : null;
  }
  const score = x => `<span dir="ltr">${x.home ? `${x.gf} - ${x.ga}` : `${x.ga} - ${x.gf}`}</span>`;
  const vs = x => `${escAttr(trClub(x.home ? ZULFI : x.opp))} ${score(x)} ${escAttr(trClub(x.home ? x.opp : ZULFI))}`;

  // [المفتاح، عربي، إنجليزي، الأفضل 1 الأعلى / -1 الأقل، لاحقة، القسم، عبارة القوة، عبارة الضعف]
  const RANKED = [
    ["goals_team_match", "أهداف في المباراة", "Goals per match", 1, "", "a", "هجوم فعّال أمام المرمى", "قلة الأهداف المسجلة"],
    ["ontarget_scoring_att_team", "تسديدات على المرمى في المباراة", "Shots on target per match", 1, "", "a", "كثرة التسديد على المرمى", "قلة التسديد على المرمى"],
    ["big_chance_team", "فرص محققة", "Big chances", 1, "", "a", "صناعة الفرص المحققة", "قلة الفرص المحققة"],
    ["big_chance_missed_team", "فرص محققة ضائعة", "Big chances missed", -1, "", "a", "استغلال الفرص المحققة", "إهدار الفرص المحققة"],
    ["touches_in_opp_box_team", "لمسات داخل منطقة الخصم", "Touches in opposition box", 1, "", "a", "وصول متكرر لمنطقة الخصم", "وصول قليل لمنطقة الخصم"],
    ["corner_taken_team", "الركنيات", "Corners", 1, "", "a", "كسب الركنيات", "قلة الركنيات"],
    ["_set_piece_goals_team", "أهداف من كرات ثابتة", "Set piece goals", 1, "", "a", "خطورة في الكرات الثابتة", "ضعف الاستفادة من الكرات الثابتة"],
    ["penalty_won_team", "ركلات جزاء له", "Penalties won", 1, "", "a", "كسب ركلات الجزاء", "قلة ركلات الجزاء المكتسبة"],
    ["goals_conceded_team_match", "أهداف عليه في المباراة", "Goals conceded per match", -1, "", "d", "صلابة دفاعية", "استقبال أهداف كثيرة"],
    ["clean_sheet_team", "شباك نظيفة", "Clean sheets", 1, "", "d", "الخروج بشباك نظيفة", "قلة الشباك النظيفة"],
    ["_set_piece_goals_conceded_team", "أهداف عليه من كرات ثابتة", "Set piece goals conceded", -1, "", "d", "الدفاع في الكرات الثابتة", "الدفاع في الكرات الثابتة"],
    ["total_tackle_team", "افتكاكات في المباراة", "Tackles per match", 1, "", "d", "افتكاك الكرة", "قلة الافتكاكات"],
    ["interception_team", "اعتراضات في المباراة", "Interceptions per match", 1, "", "d", "قطع تمريرات الخصم", "قلة الاعتراضات"],
    ["effective_clearance_team", "تشتيتات في المباراة", "Clearances per match", 0, "", "d"],
    ["saves_team", "تصديات في المباراة", "Saves per match", 0, "", "d"],
    ["possession_percentage_team", "الاستحواذ", "Possession", 1, "%", "p", "السيطرة على الكرة", "الاستحواذ على الكرة"],
    ["accurate_pass_team", "تمريرات صحيحة في المباراة", "Accurate passes per match", 1, "", "p", "بناء اللعب بالتمرير", "قلة التمريرات الصحيحة"],
    ["accurate_long_balls_team", "كرات طويلة ناجحة في المباراة", "Accurate long balls per match", 1, "", "p", "الكرات الطويلة", "نجاح الكرات الطويلة"],
    ["accurate_cross_team", "عرضيات ناجحة في المباراة", "Accurate crosses per match", 1, "", "p", "العرضيات", "نجاح العرضيات"],
    ["poss_won_att_3rd_team", "استعادة الكرة في ثلث الخصم", "Possession won in final third", 1, "", "p", "الضغط العالي", "الضغط العالي على الخصم"],
    ["fk_foul_lost_team", "أخطاء في المباراة", "Fouls per match", -1, "", "c", "لعب نظيف بأخطاء قليلة", "كثرة الأخطاء"],
    ["total_yel_card_team", "بطاقات صفراء", "Yellow cards", -1, "", "c", "قلة البطاقات الصفراء", "كثرة البطاقات الصفراء"],
    ["total_red_card_team", "بطاقات حمراء", "Red cards", -1, "", "c", "", ""],
    ["penalty_conceded_team", "ركلات جزاء عليه", "Penalties conceded", -1, "", "c", "", "ركلات الجزاء عليه"]
  ];
  const ZERO_OK = ["penalty_won_team", "penalty_conceded_team", "total_red_card_team", "_set_piece_goals_team", "_set_piece_goals_conceded_team", "clean_sheet_team"];
  function ranks() {
    if (!CLUBS || !CLUBS[ZULFI]) return [];
    const val = (c, k) => { const s = (CLUBS[c].stats || {})[k]; return s ? s[0] : ZERO_OK.includes(k) ? 0 : null; };
    return RANKED.map(([k, ar, en, dir, unit, grp, good, bad]) => {
      const all = Object.keys(CLUBS).map(c => val(c, k)), mine = val(ZULFI, k);
      if (mine == null || all.some(v => v == null)) return null;
      const better = dir < 0 ? all.filter(v => v < mine).length : all.filter(v => v > mine).length, same = all.filter(v => v === mine).length;
      return { k, label: tr(ar, en), ar, dir, unit, grp, good, bad, v: mine, rank: better + 1, same, n: all.length, avg: all.reduce((s, v) => s + v, 0) / all.length };
    }).filter(Boolean);
  }

  // نقاط القوة والضعف: من ترتيبه بين أندية الدوري، ومن أرقام مبارياته
  function strengths(L, R) {
    const up = [], down = [], say = r => tr(`${r.label}: ${r.v}${r.unit}، المركز ${r.rank} من ${r.n}، ومتوسط الدوري ${n1(r.avg)}${r.unit}`, `${r.label}: ${r.v}${r.unit}, ranked ${r.rank} of ${r.n}. League average ${n1(r.avg)}${r.unit}`);
    R.filter(r => r.dir && r.good && r.rank <= 5 && r.same < 5).sort((a, b) => a.rank - b.rank).slice(0, 5).forEach(r => up.push([tr(r.good, r.label), say(r)]));
    R.filter(r => r.dir && r.bad && r.rank >= 11 && r.same < 5 && Math.abs(r.v - r.avg) > r.avg * .03).sort((a, b) => b.rank - a.rank).slice(0, 5).forEach(r => down.push([tr(r.bad, r.label), say(r)]));
    const h = rec(L.filter(x => x.home)), t = L.filter(x => x.goals);
    if (h.n >= 4 && !h.l) up.push([tr("لا يخسر على أرضه", "Unbeaten at home"), tr(`لعب ${matchAr(h.n)} على أرضه بلا خسارة، واستقبل فيها ${goalAr(h.ga)}`, `${h.n} home matches without defeat, ${h.ga} conceded`)]);
    const led = t.filter(x => x.goals.length && x.goals.slice().sort((a, b) => a.min - b.min)[0].us), r1 = rec(led);
    if (r1.n >= 4 && r1.w / r1.n >= .7) up.push([tr("يحافظ على تقدمه", "Protects the lead"), tr(`إذا سجل أولًا فاز في ${r1.w} من ${r1.n}`, `Won ${r1.w} of ${r1.n} after scoring first`)]);
    const behind = t.filter(x => x.goals.length && !x.goals.slice().sort((a, b) => a.min - b.min)[0].us), r2 = rec(behind);
    if (r2.n >= 2 && !r2.w) down.push([tr("صعوبة العودة بعد التأخر", "Struggles after conceding first"), tr(`استقبل الهدف الأول في ${matchAr(r2.n)} ولم يفز في أي منها`, `Conceded first in ${r2.n} matches and won none`)]);
    const blank = L.filter(x => !x.gf).length;
    if (blank / L.length >= .25) down.push([tr("مباريات بلا تسجيل", "Matches without scoring"), tr(`لم يسجل في ${matchAr(blank)} من ${L.length}`, `Failed to score in ${blank} of ${L.length}`)]);
    return [up, down];
  }

  const card = (title, body, note) => `<div class="ittihad-card p-4 sm:p-6"><h2 class="text-base sm:text-xl font-black mb-1">${title}</h2>${note ? `<p class="text-xs text-[#9CA3AF] mb-4">${note}</p>` : `<div class="mb-4"></div>`}${body}</div>`;
  const tile = (v, l, hot) => `<div class="bg-[#121216] border border-[#26262b] rounded-xl p-3 text-center min-w-0"><div class="text-xl sm:text-2xl font-black ${hot ? "text-[#E85F12]" : "text-white"}" dir="ltr">${v}</div><div class="text-[11px] font-bold text-[#9CA3AF] mt-1">${l}</div></div>`;
  const tiles = list => `<div class="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-3">${list.map(t => tile(...t)).join("")}</div>`;
  const rowsOf = list => `<div class="divide-y divide-[#26262b]">${list.map(([l, v]) => `<div class="flex items-center justify-between gap-3 py-2.5 text-[13px] sm:text-sm"><span class="text-[#C9C9D1]">${l}</span><b class="text-end">${v}</b></div>`).join("")}</div>`;
  const legend = () => `<div class="flex items-center gap-4 text-xs text-[#C9C9D1] mb-3"><span class="inline-flex items-center gap-2"><i class="w-3 h-3 rounded-[3px] bg-[#E85F12]"></i>${tr("الزلفي", "Al-Zulfi")}</span><span class="inline-flex items-center gap-2"><i class="w-3 h-3 rounded-[3px] bg-[#8B8B93]"></i>${tr("الخصوم", "Opponents")}</span></div>`;
  function duel(rows) { // له مقابل الخصم
    return legend() + `<div class="space-y-3.5">${rows.map(([l, a, b, u = ""]) => { const s = a + b || 1; return `<div><div class="flex items-center justify-between text-[13px] sm:text-sm mb-1.5"><b class="text-[#E85F12] w-14" dir="ltr">${n1(a)}${u}</b><span class="text-[#C9C9D1] text-center">${l}</span><b class="w-14 text-end" dir="ltr">${n1(b)}${u}</b></div><div class="flex gap-[2px] h-2"><i class="bg-[#E85F12] rounded-full" style="width:${a / s * 100}%"></i><i class="bg-[#8B8B93] rounded-full" style="width:${b / s * 100}%"></i></div></div>`; }).join("")}</div>`;
  }

  function view() {
    if (!asked) {
      asked = true;
      fetch(`/assets/ext/clubs.json?v=${APP_DATA._updatedAt || ""}`).then(r => r.ok ? r.json() : null).then(d => { if (d) CLUBS = d.clubs; }).catch(() => {}).then(() => { if (state.view === "team-stats") render(); });
    }
    const L = league(), z = (APP_DATA.standings || []).find(r => r.club === ZULFI) || {};
    if (!L.length) return `<section class="max-w-[1100px] mx-auto px-4 py-10"><h1 class="text-2xl sm:text-4xl font-black mb-6">${tr("إحصائيات الفريق", "TEAM STATS")}</h1><div class="ittihad-card p-8 text-center text-sm text-[#9CA3AF]">${tr("الأرقام تظهر بعد أول مباراة", "Numbers appear after the first match")}</div></section>`;
    const all = rec(L), h = rec(L.filter(x => x.home)), a = rec(L.filter(x => !x.home)), R = ranks(), [up, down] = strengths(L, R), T = L.filter(x => x.goals);
    const out = [];
    out.push(card(`${tr("ملخص الموسم", "Season summary")} <span dir="ltr">2026/27</span>`, tiles([[z.pos ? "#" + z.pos : "-", tr("المركز", "Position"), 1], [pts(all), tr("النقاط", "Points"), 1], [all.n, tr("لعب", "Played")], [all.w, tr("فوز", "Won")], [all.d, tr("تعادل", "Drawn")], [all.l, tr("خسارة", "Lost")], [all.gf, tr("سجل", "Scored")], [all.ga, tr("استقبل", "Conceded")], [(all.gf - all.ga > 0 ? "+" : "") + (all.gf - all.ga), tr("الفارق", "Difference")], [all.cs, tr("شباك نظيفة", "Clean sheets")], [(pts(all) / all.n).toFixed(2), tr("نقطة في المباراة", "Points per match")], [pct(all.w, all.n) + "%", tr("نسبة الفوز", "Win rate")], [n1(all.gf / all.n), tr("هدف له في المباراة", "Goals per match")], [n1(all.ga / all.n), tr("هدف عليه في المباراة", "Conceded per match")], [pct(pts(all), all.n * 3) + "%", tr("من النقاط الممكنة", "Of possible points")]])));
    const sw = (list, color, title) => `<div class="ittihad-card p-4 sm:p-6"><h2 class="text-base sm:text-xl font-black mb-4 flex items-center gap-2.5"><i class="w-2.5 h-2.5 rounded-full" style="background:${color}"></i>${title}</h2><ul class="space-y-3.5">${list.map(([t, d]) => `<li><b class="block text-sm sm:text-base">${t}</b><span class="block text-xs sm:text-[13px] text-[#A9A9B2] leading-relaxed mt-0.5">${d}</span></li>`).join("")}</ul></div>`;
    if (up.length || down.length) out.push(`<div class="grid md:grid-cols-2 gap-4 sm:gap-5 items-start">${up.length ? sw(up, "#22C55E", tr("نقاط القوة", "Strengths")) : ""}${down.length ? sw(down, "#EF4444", tr("نقاط الضعف", "Weaknesses")) : ""}</div>`);
    if (R.length) out.push(card(tr("ترتيبه بين أندية الدوري", "Rank among league clubs"), `<div class="grid md:grid-cols-2 gap-x-10 gap-y-7">${[["a", tr("الهجوم", "Attack")], ["d", tr("الدفاع", "Defence")], ["p", tr("اللعب والاستحواذ", "Possession and passing")], ["c", tr("الأخطاء والبطاقات", "Discipline")]].map(([g, t]) => `<div><h3 class="text-sm font-black text-[#E85F12] mb-3">${t}</h3><div class="space-y-3">${R.filter(r => r.grp === g).map(r => `<div><div class="flex items-center justify-between gap-2 text-[13px]"><span class="text-[#D1D5DB]">${r.label}</span><span class="shrink-0"><b dir="ltr">${r.v}${r.unit}</b> <span class="text-[#A9A9B2] text-xs">${tr(`${r.dir ? "المركز" : "ترتيبه"} ${r.rank}`, `#${r.rank}`)}</span></span></div><div class="h-1.5 mt-1.5 rounded-full bg-[#26262b] overflow-hidden"><i class="block h-full rounded-full" style="width:${Math.max(5, (r.n - r.rank + 1) / r.n * 100)}%;background:${!r.dir ? "#8B8B93" : r.rank <= 6 ? "#22C55E" : r.rank <= 12 ? "#E85F12" : "#EF4444"}"></i></div></div>`).join("")}</div></div>`).join("")}</div>`, tr("كل ما طال الشريط كان ترتيب الزلفي أفضل. الأخضر من أفضل 6 أندية، والأحمر من آخر 6.", "Longer bar means a better rank. Green is top 6, red is bottom 6.")));

    const ven = (r, t) => `<div><h3 class="text-sm font-black text-[#E85F12] mb-1">${t}</h3>${rowsOf([[tr("لعب", "Played"), r.n], [tr("فوز، تعادل، خسارة", "W, D, L"), `<span dir="ltr">${r.w} - ${r.d} - ${r.l}</span>`], [tr("النقاط", "Points"), `${pts(r)} ${tr("من", "of")} ${r.n * 3}`], [tr("سجل", "Scored"), r.gf], [tr("استقبل", "Conceded"), r.ga], [tr("شباك نظيفة", "Clean sheets"), r.cs]])}</div>`;
    out.push(card(tr("على أرضه وخارجها", "Home and away"), `<div class="grid grid-cols-2 gap-5 sm:gap-10">${ven(h, tr("على أرضه", "Home"))}${ven(a, tr("خارج أرضه", "Away"))}</div>`));

    if (T.length) {
      const bins = [[1, 15], [16, 30], [31, 45], [46, 60], [61, 75], [76, 90]], gs = T.flatMap(x => x.goals), c = bins.map(([p, q]) => [gs.filter(g => g.us && g.min >= p && g.min <= q).length, gs.filter(g => !g.us && g.min >= p && g.min <= q).length]), top = Math.max(1, ...c.flat());
      const bar = (v, col) => `<div class="flex flex-col items-center justify-end h-full w-1/2 max-w-[26px]"><b class="text-[11px] mb-1">${v}</b><i class="block w-full rounded-t-[4px]" style="height:${v / top * 82}%;min-height:2px;background:${col}"></i></div>`;
      const first = T.filter(x => x.goals.length).map(x => [x, x.goals.slice().sort((p, q) => p.min - q.min)[0]]), f1 = rec(first.filter(q => q[1].us).map(q => q[0])), f2 = rec(first.filter(q => !q[1].us).map(q => q[0])), late = gs.filter(g => g.us && g.min >= 76).length;
      out.push(card(tr("متى تأتي الأهداف", "When goals come"), legend() + `<div class="grid grid-cols-6 gap-1.5 sm:gap-4 h-40 border-b border-[#34343D]" role="img" aria-label="${tr("الأهداف حسب الدقيقة", "Goals by minute")}">${c.map(([u, t]) => `<div class="flex items-end justify-center gap-[2px] h-full">${bar(u, "#E85F12")}${bar(t, "#8B8B93")}</div>`).join("")}</div><div class="grid grid-cols-6 gap-1.5 sm:gap-4 text-center text-[11px] text-[#A9A9B2] mt-2 mb-5">${bins.map(b => `<span dir="ltr">${b[0]}-${b[1]}</span>`).join("")}</div>` + rowsOf([
        [tr("في الشوط الأول", "First half"), tr(`له ${gs.filter(g => g.us && g.min <= 45).length}، عليه ${gs.filter(g => !g.us && g.min <= 45).length}`, `${gs.filter(g => g.us && g.min <= 45).length} for, ${gs.filter(g => !g.us && g.min <= 45).length} against`)],
        [tr("في الشوط الثاني", "Second half"), tr(`له ${gs.filter(g => g.us && g.min > 45).length}، عليه ${gs.filter(g => !g.us && g.min > 45).length}`, `${gs.filter(g => g.us && g.min > 45).length} for, ${gs.filter(g => !g.us && g.min > 45).length} against`)],
        [tr("أهدافه في آخر ربع ساعة", "Goals in the last 15 minutes"), tr(`${late} (${pct(late, gs.filter(g => g.us).length)}%)`, `${late} (${pct(late, gs.filter(g => g.us).length)}%)`)],
        f1.n && [tr(`إذا سجل أولًا (${matchAr(f1.n)})`, `Scoring first (${f1.n})`), tr(`فاز ${f1.w}، تعادل ${f1.d}، خسر ${f1.l}`, `${f1.w}W ${f1.d}D ${f1.l}L`)],
        f2.n && [tr(`إذا استقبل أولًا (${matchAr(f2.n)})`, `Conceding first (${f2.n})`), tr(`فاز ${f2.w}، تعادل ${f2.d}، خسر ${f2.l}`, `${f2.w}W ${f2.d}D ${f2.l}L`)]].filter(Boolean)), tr("الوقت بدل الضائع محسوب مع آخر دقيقة في الشوط", "Added time counts with the end of the half")));
      const ht = x => { const u = x.goals.filter(g => g.us && g.min <= 45).length, t = x.goals.filter(g => !g.us && g.min <= 45).length; return u > t ? "w" : u < t ? "l" : "d"; };
      out.push(card(tr("من نهاية الشوط الأول إلى صافرة النهاية", "From half time to full time"), rowsOf([["w", tr("متقدم", "Leading")], ["d", tr("متعادل", "Level")], ["l", tr("متأخر", "Trailing")]].map(([k, t]) => { const r = rec(T.filter(x => ht(x) === k)); return r.n ? [`${t} (${M(r.n)})`, tr(`فاز ${r.w}، تعادل ${r.d}، خسر ${r.l}`, `${r.w}W ${r.d}D ${r.l}L`)] : [t, tr("ما حصلت", "Never")]; }))));
      const us = gs.filter(g => g.us), who = {}, mk = {}; us.filter(g => g.note !== "own").forEach(g => { { const w = trPerson(g.name); who[w] = (who[w] || 0) + 1; } if (g.assist) { const w = trPerson(g.assist); mk[w] = (mk[w] || 0) + 1; } });
      const S = Object.entries(who).sort((p, q) => q[1] - p[1]), A = Object.entries(mk).sort((p, q) => q[1] - p[1]), three = S.slice(0, 3).reduce((s, q) => s + q[1], 0), pen = us.filter(g => g.note === "pen").length, own = us.filter(g => g.note === "own").length, asst = us.filter(g => g.assist).length;
      if (us.length) out.push(card(tr("من يسجل للزلفي", "Who scores for Al-Zulfi"), rowsOf([
        [tr("عدد الهدافين", "Different scorers"), S.length], S[0] && [tr("الهداف", "Top scorer"), `${escAttr(S[0][0])} (${S[0][1]})`], A[0] && [tr("أكثر من صنع", "Top assister"), `${escAttr(A[0][0])} (${A[0][1]})`],
        [tr("نصيب أعلى 3 هدافين", "Share of the top 3 scorers"), tr(`${three} من ${us.length} (${pct(three, us.length)}%)`, `${three} of ${us.length} (${pct(three, us.length)}%)`)],
        [tr("أهداف بصناعة زميل", "Assisted goals"), `${asst} (${pct(asst, us.length)}%)`], [tr("من ركلات الجزاء", "Penalties"), pen], own && [tr("أهداف عكسية له", "Own goals in favour"), own]].filter(Boolean))));
    }

    const P = [["الاستحواذ", "Possession", "%"], ["إجمالي التسديدات", "Shots"], ["التسديدات على المرمى", "Shots on target"], ["تسديدات داخل المنطقة", "Shots inside the box"], ["فرص محققة", "Big chances"], ["لمسات داخل منطقة الخصم", "Touches in opposition box"], ["التمريرات الصحيحة", "Accurate passes"], ["تمريرات في نصف ملعب الخصم", "Passes in opposition half"], ["عرضيات صحيحة", "Accurate crosses"], ["الركنيات", "Corners"], ["الافتكاكات", "Tackles"], ["الاعتراضات", "Interceptions"], ["التشتيتات", "Clearances"], ["صراعات ثنائية ناجحة", "Duels won"], ["صراعات هوائية ناجحة", "Aerial duels won"], ["مراوغات ناجحة", "Successful dribbles"], ["الأخطاء", "Fouls"], ["التسلل", "Offsides"]].map(([k, en, u]) => { const t = total(L, k); return t && [tr(k, en), t.us / t.n, t.them / t.n, u]; }).filter(Boolean);
    if (P.length) out.push(card(tr("معدله في المباراة مقابل خصومه", "Average per match against opponents"), duel(P)));
    const sh = total(L, "إجمالي التسديدات"), on = total(L, "التسديدات على المرمى"), wood = total(L, "تسديدات في القائم/العارضة"), big = total(L, "فرص محققة"), miss = total(L, "فرص محققة ضائعة"), fl = total(L, "الأخطاء"), yc = total(L, "بطاقات صفراء"), sv = total(L, "تصديات الحارس");
    if (sh && on) out.push(card(tr("أرقام فريدة", "Deeper numbers"), rowsOf([
      [tr("يسجل هدفًا كل", "Scores once every"), tr(`${n1(sh.us / Math.max(1, all.gf))} تسديدة`, `${n1(sh.us / Math.max(1, all.gf))} shots`)], [tr("خصومه يسجلون هدفًا كل", "Opponents score once every"), tr(`${n1(sh.them / Math.max(1, all.ga))} تسديدة`, `${n1(sh.them / Math.max(1, all.ga))} shots`)],
      [tr("دقة تسديده على المرمى", "Shot accuracy"), pct(on.us, sh.us) + "%"], big && miss && [tr("استغلال الفرص المحققة", "Big chances taken"), pct(big.us - miss.us, big.us) + "%"], sv && [tr("نسبة تصديات الحارس", "Save rate"), pct(sv.us, sv.us + all.ga) + "%"],
      wood && [tr("تسديدات في القائم أو العارضة", "Hit the woodwork"), wood.us], fl && yc && yc.us && [tr("بطاقة صفراء كل", "A yellow card every"), tr(`${n1(fl.us / yc.us)} خطأ`, `${n1(fl.us / yc.us)} fouls`)],
      [tr("دقيقة لكل هدف يسجله", "Minutes per goal scored"), Math.round(all.n * 90 / Math.max(1, all.gf))], [tr("دقيقة لكل هدف يستقبله", "Minutes per goal conceded"), Math.round(all.n * 90 / Math.max(1, all.ga))]].filter(Boolean))));

    const run = (l, t) => l.length > 1 && [t, `${M(l.length)}<span class="block text-[11px] font-normal text-[#A9A9B2]">${tr(`من الجولة ${l[0].round} إلى ${l[l.length - 1].round}`, `Rounds ${l[0].round} to ${l[l.length - 1].round}`)}</span>`];
    out.push(card(tr("أطول السلاسل", "Longest runs"), rowsOf([run(longest(L, x => x.res === "w"), tr("انتصارات متتالية", "Wins")), run(longest(L, x => x.res !== "l"), tr("بلا خسارة", "Unbeaten")), run(longest(L, x => !x.ga), tr("بشباك نظيفة", "Clean sheets")), run(longest(L, x => x.gf), tr("سجل فيها كلها", "Scored in every match")), run(longest(L, x => x.res !== "w"), tr("بلا فوز", "Without a win"))].filter(Boolean))));

    const mon = {}; L.forEach(x => { const k = x.m.month || String(x.m.date).split(" ").slice(1).join(" "); (mon[k] = mon[k] || []).push(x); });
    const pos = c => ((APP_DATA.standings || []).find(r => r.club === c) || {}).pos || 99, half = Math.ceil((APP_DATA.standings || []).length / 2), tier = (t, f) => { const r = rec(L.filter(x => f(pos(x.opp)))); return r.n && [t, tr(`${pts(r)} من ${r.n * 3}`, `${pts(r)} of ${r.n * 3}`) + `<span class="block text-[11px] font-normal text-[#A9A9B2]">${tr(`فاز ${r.w}، تعادل ${r.d}، خسر ${r.l}`, `${r.w}W ${r.d}D ${r.l}L`)}</span>`]; };
    out.push(`<div class="grid md:grid-cols-2 gap-4 sm:gap-5 items-start">${card(tr("شهر بشهر", "Month by month"), rowsOf(Object.entries(mon).map(([k, l]) => { const r = rec(l); return [escAttr(tr(k, fmtMonth(l[0].m))), tr(`${pts(r)} من ${r.n * 3}`, `${pts(r)} of ${r.n * 3}`)]; })), tr("النقاط من أصل الممكن", "Points won out of those available"))}${card(tr("حسب قوة الخصم", "By opponent strength"), rowsOf([tier(tr("أمام أول 6 في الترتيب", "Against the top 6"), p => p <= 6), tier(tr("أمام النصف الأعلى", "Against the top half"), p => p <= half), tier(tr("أمام النصف الأدنى", "Against the bottom half"), p => p > half)].filter(Boolean)), tr("النقاط من أصل الممكن", "Points won out of those available"))}</div>`);

    const best = (k, dir, side = 0) => { const t = total(L, k); return t && t.rows.slice().sort((p, q) => (q[side] - p[side]) * dir)[0]; }, w = L.filter(x => x.res === "w").sort((p, q) => (q.gf - q.ga) - (p.gf - p.ga) || q.gf - p.gf)[0], l = L.filter(x => x.res === "l").sort((p, q) => (q.ga - q.gf) - (p.ga - p.gf) || q.ga - p.ga)[0];
    const at = (r, u = "") => r && `<span dir="ltr">${r[0]}${u}</span> <span class="block text-[11px] font-normal text-[#A9A9B2]">${tr("أمام", "vs")} ${escAttr(trClub(r[2].opp))}</span>`, at1 = r => r && `${r[1]} <span class="block text-[11px] font-normal text-[#A9A9B2]">${tr("أمام", "vs")} ${escAttr(trClub(r[2].opp))}</span>`;
    out.push(card(tr("أرقام قياسية هذا الموسم", "Season records"), rowsOf([w && [tr("أكبر فوز", "Biggest win"), vs(w)], l && [tr("أكبر خسارة", "Biggest defeat"), vs(l)], [tr("أعلى استحواذ", "Highest possession"), at(best("الاستحواذ", 1), "%")], [tr("أكثر تسديدات له", "Most shots"), at(best("إجمالي التسديدات", 1))], [tr("أقل تسديدات عليه", "Fewest shots faced"), at1(best("إجمالي التسديدات", -1, 1))], [tr("أكثر تصديات", "Most saves"), at(best("تصديات الحارس", 1))], [tr("أكثر ركنيات", "Most corners"), at(best("الركنيات", 1))]].filter(r => r && r[1]))));

    return `<section class="max-w-[1100px] mx-auto px-3 sm:px-4 py-8 sm:py-12"><h1 class="text-2xl sm:text-4xl font-black mb-2">${tr("إحصائيات الفريق", "TEAM STATS")}</h1><p class="text-xs sm:text-sm text-[#9CA3AF] mb-6">${tr(`من ${matchAr(all.n)} في دوري الأولى هذا الموسم، وتتحدث بعد كل جولة.`, `From ${all.n} First Division matches this season, updated after every round.`)}</p><div class="space-y-4 sm:space-y-5">${out.join("")}</div></section>`;
  }
  const EN_M = { يناير: "January", فبراير: "February", مارس: "March", أبريل: "April", مايو: "May", يونيو: "June", يوليو: "July", أغسطس: "August", سبتمبر: "September", أكتوبر: "October", نوفمبر: "November", ديسمبر: "December" };
  const fmtMonth = m => { const p = String(m.date).split(" "); return `${EN_M[p[1]] || p[1]} ${p[2]}`; };
  window.nzTeamStats = { view, _test: { league, rec, ranks, strengths } };
})();
