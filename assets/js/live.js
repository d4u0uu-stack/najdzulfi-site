// المباراة المباشرة للجمهور: النتيجة والدقيقة والأحداث والتشكيلة والإحصائيات أثناء اللعب.
// الأرقام من /api/live/now (الخادم يقرأها كل دقيقة)، وهذا الملف يعرضها فقط ولا يسأل إلا وقت المباراة.
window.nzLive = (() => {
  const BEFORE = 60 * 60000, AFTER = 4 * 3600000;
  const EN = { "Ball possession": "الاستحواذ", "Expected goals (xG)": "الأهداف المتوقعة (xG)", "Total shots": "إجمالي التسديدات", "Shots on target": "التسديدات على المرمى", "Shots off target": "تسديدات خارج المرمى", "Blocked shots": "تسديدات متصدة", "Big chances": "فرص محققة", "Big chances missed": "فرص محققة ضائعة",
    "Passes": "التمريرات", "Accurate passes": "التمريرات الصحيحة", "Touches in opposition box": "لمسات داخل منطقة الخصم", "Corners": "الركنيات", "Offsides": "التسلل", "Fouls committed": "الأخطاء", "Yellow cards": "بطاقات صفراء", "Red cards": "بطاقات حمراء", "Keeper saves": "تصديات الحارس", "Tackles": "الافتكاكات",
    "Interceptions": "الاعتراضات", "Clearances": "التشتيتات", "Accurate crosses": "عرضيات صحيحة", "Accurate long balls": "تمريرات طويلة صحيحة", "Aerial duels won": "صراعات هوائية ناجحة", "Blocks": "تصديات دفاعية (بلوك)", "Duels won": "صراعات ثنائية ناجحة", "Ground duels won": "صراعات أرضية ناجحة", "Hit woodwork": "تسديدات في القائم/العارضة",
    "Opposition half": "تمريرات في نصف ملعب الخصم", "Own half": "تمريرات في نصف الملعب", "Shots inside box": "تسديدات داخل المنطقة", "Shots outside box": "تسديدات خارج المنطقة", "Successful dribbles": "مراوغات ناجحة", "Throws": "رميات تماس" };
  let data = null, got = 0, shape = "", busy = false, asked = 0;

  // المباراة القادمة هي نفسها اللي يلتقطها الخادم؟ نقارن الفريقين والموعد، لأن الرقم قد يبقى من مباراة سابقة
  const isNext = m => { const n = APP_DATA.nextMatch || {}; return Boolean(m && m.home === n.home && m.away === n.away && (m === n || m.id === n.id || m.hs === undefined)); };
  const near = () => { const ko = Date.parse((APP_DATA.nextMatch || {}).targetIso), d = Date.now() - ko; return d > -BEFORE && d < AFTER; };
  function of(m) {
    const n = APP_DATA.nextMatch || {};
    if (!data || !isNext(m) || data.home !== n.home || data.away !== n.away || Math.abs(data.ko - Date.parse(n.targetIso)) > 12 * 3600000) return null;
    return data.snap && data.snap.phase !== "off" ? data.snap : null;
  }
  const started = m => { const s = of(m); return s && s.phase !== "pre" ? s : null; };
  const playing = m => { const s = started(m); return Boolean(s && s.phase !== "FT"); };

  const own = id => (id && (APP_DATA.players || []).find(p => String(p.fotmobId || "") === String(id))) || null;
  const nm = (id, raw) => { const p = own(id); return p ? `${p.first} ${p.last}`.trim() : NAMES_AR[raw] || raw || ""; };
  const stats = l => (l || []).map(r => ({ name: EN[r.name] || r.name, home: r.home, away: r.away }));
  const evs = s => (s.events || []).map(e => ({ ...e, name: nm(e.id, e.name), ...(e.assist ? { assist: nm(e.assistId, e.assist) } : {}), ...(e.out ? { out: nm(e.outId, e.out) } : {}) }));

  // نسخة من المباراة بأرقامها المباشرة، بنفس شكل المباريات المحفوظة حتى تعرضها نفس الصفحة
  function merge(m) {
    const s = of(m);
    if (!s) return m;
    const on = s.phase !== "pre", EV = evs(s), subs = EV.filter(e => e.type === "sub");
    const row = side => (p, i) => {
      const name = nm(p.id, p.name), off = subs.find(e => e.side === side && e.outId && e.outId === p.id), sit = i < 0;
      return { id: p.id, num: p.num, name, rating: p.r ? p.r.toFixed(1) : "", pos: off ? tr(`خرج ${off.min}'`, `Off ${off.min}'`) : !sit && i === 0 ? tr("حارس مرمى", "Goalkeeper") : "" };
    };
    const bench = side => p => { const inn = subs.find(e => e.side === side && e.id && e.id === p.id); return { ...row(side)(p, -1), ...(inn ? { pos: tr(`دخل ${inn.min}'`, `On ${inn.min}'`) } : {}) }; };
    const xi = s.xi || {}, bn = s.bench || {}, out = { ...m, live: s };
    if ((xi.home || []).length || (xi.away || []).length) out.matchLineups = { home: (xi.home || []).map(row("home")), away: (xi.away || []).map(row("away")), homeSubs: (bn.home || []).map(bench("home")), awaySubs: (bn.away || []).map(bench("away")), homeFormation: (s.form || {}).home, awayFormation: (s.form || {}).away };
    if (on) Object.assign(out, { hs: s.hs, as: s.as, matchEvents: EV, matchStats: stats(s.stats), matchHalves: (s.second || []).length && (s.first || []).length ? { first: stats(s.first), second: stats(s.second) } : null });
    return out;
  }

  // الوقت يمشي في الجهاز بالثانية بين قراءة وقراءة، ويوقف إذا تأخر المصدر أكثر من 6 دقائق
  function clock(s) {
    if (s.phase === "HT") return tr("بين الشوطين", "Half-time");
    if (s.phase === "FT") return tr("انتهت المباراة", "Full time");
    const t = Math.floor((s.sec != null ? s.sec : s.min * 60) + Math.min(360000, s.age + Date.now() - got) / 1000), p = n => String(n).padStart(2, "0");
    return `${p(Math.floor(t / 60))}:${p(t % 60)}`;
  }
  const part = s => ({ "1H": tr("الشوط الأول", "1st half"), "2H": tr("الشوط الثاني", "2nd half") })[s.phase] || "";
  const badge = s => s.phase === "FT" ? "" : `<span class="nz-live"><i></i>${tr("مباشر", "LIVE")}</span>`;

  // فوق النتيجة: الشوط والوقت
  const time = s => `<div class="nz-live-time">${part(s) ? `<span>${part(s)}</span>` : ""}<b ${part(s) ? 'data-live-clock dir="ltr"' : 'class="is-word"'}>${clock(s)}</b></div>`;

  // مكان العد التنازلي: المسجلون أو آخر الأحداث
  function panel(m, all) {
    const s = m.live, icon = { goal: "⚽", yellow: '<b class="nz-card-y"></b>', red: '<b class="nz-card-r"></b>', sub: '<span class="text-[#22C55E] font-black">⇄</span>' };
    const list = all ? (m.matchEvents || []).slice(-4).reverse() : (m.matchEvents || []).filter(e => e.type === "goal" || e.type === "red");
    const late = s.phase !== "FT" && s.age + Date.now() - got > 6 * 60000;
    return `<div class="space-y-3">
      ${list.length ? `<ul class="nz-live-ev">${list.map(e => `<li><b dir="ltr">${escAttr(e.min)}'</b><span class="w-5 text-center shrink-0">${icon[e.type] || ""}</span><span class="flex-1 min-w-0 truncate">${escAttr(trPerson(e.name))}${e.type === "sub" ? ` <small>${tr("بدل", "for")} ${escAttr(trPerson(e.out))}</small>` : e.note === "pen" ? ` <small>${tr("ركلة جزاء", "pen")}</small>` : e.note === "own" ? ` <small>${tr("عكسي", "own goal")}</small>` : ""}</span><small class="shrink-0">${escAttr(trClub(e.side === "home" ? m.home : m.away))}</small></li>`).join("")}</ul>` : all ? `<p class="text-xs text-[#A9A9B2]">${tr("أول ما يصير حدث يطلع هنا.", "Events will show here as they happen.")}</p>` : ""}
      ${late ? `<p class="text-[11px] text-[#A9A9B2]">${tr("التحديث متأخر من المصدر، ونحاول كل دقيقة.", "The source is running late. Retrying every minute.")}</p>` : ""}
    </div>`;
  }

  async function poll() {
    if (busy || document.hidden || !near()) return;
    const s = data && data.snap, wait = s && s.phase === "FT" ? 300000 : s && s.phase === "pre" ? 90000 : 55000;
    if (Date.now() - asked < wait) return;
    busy = true; asked = Date.now();
    try {
      const r = await fetch("/api/live/now", { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        if (d && d.snap) {
          data = d; got = Date.now();
          const { at, age, min, sec, ...rest } = d.snap, k = JSON.stringify(rest);
          if (k !== shape) { shape = k; draw(); }
        }
      }
    } catch (e) {} finally { busy = false; }
    tick();
  }
  // لا نعيد الرسم وهو يشاهد مقطع أو يكتب توقعه قبل البداية
  function draw() {
    if (state.view === "home" || (state.view === "match-detail" && state.matchDetailTab !== "media" && !(state.matchDetailTab === "predictions" && data.snap.phase === "pre"))) render();
  }
  function tick() {
    const s = data && data.snap;
    if (s && part(s)) document.querySelectorAll("[data-live-clock]").forEach(el => { const t = clock(s); if (el.textContent !== t) el.textContent = t; });
  }
  setInterval(tick, 1000);
  setInterval(poll, 5000);
  document.addEventListener("visibilitychange", poll);
  poll();
  return { of, started, playing, merge, panel, badge, time, _set: (d) => { data = d; got = Date.now(); render(); } };
})();
