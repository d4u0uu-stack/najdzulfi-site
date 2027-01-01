// قسم «الشهر» في الصفحة الخاصة: مباريات الشهر (تقويم أو طريق الطواحين)، ولاعب الشهر، وتفاصيل الشهر الماضي والجديد
// المواعيد من جدول المباريات، واللي انتهت تظهر نتيجتها بدل وقتها، فالصورة تتحدث لحالها
(function () {
  const Z = "الزلفي", TAG = "#طواحين_نجد", MON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"], WD = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const KINDS = [["cal", "تقويم الشهر"], ["road", "طريق الطواحين"]], HOME = "#F28C28", AWAY = "#17130F", INKS = "nz_month_inks";
  let U = null; const st = () => U.S(), tab = () => state.dbTab;
  // التعديل اليدوي: لكل صفحة وشهر كلامها، والألوان واسم «داخل الأرض» و«خارج الأرض» تبقى محفوظة في الجهاز
  const ek = f => `${tab()}|${cur()}|${f}`, ed = (f, v) => { const e = (st().moE || {})[ek(f)]; return e == null ? v : e; };
  const inks = () => { if (!st().moInk) { try { st().moInk = JSON.parse(localStorage.getItem(INKS)) || {}; } catch (e) { st().moInk = {}; } } return st().moInk; };
  const ink = g => g ? inks().home || HOME : inks().away || AWAY, spot = g => g ? inks().homeT || "داخل الأرض" : inks().awayT || "خارج الأرض";
  const lum = h => { const [a, b, c] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return (a * 299 + b * 587 + c * 114) / 1000; }, on = h => lum(h) > 130 ? "#17130F" : "#fff";
  // ---------- المباريات
  function games() {
    const out = new Map(), when = d => { const [a, b, y] = String(d || "").trim().split(/\s+/), m = MON.indexOf(b); return m < 0 || !+a || !+y ? null : { d: +a, m, y: +y, wd: WD[new Date(Date.UTC(+y, m, +a)).getUTCDay()] }; };
    const add = (f, x) => { const q = when(f.date); if (!q || ![f.home, f.away].includes(Z)) return; const home = f.home === Z, k = `${q.y}-${q.m}-${q.d}`; if (out.has(k)) return;
      out.set(k, { ...q, home, opp: home ? f.away : f.home, logo: home ? f.awayLogo : f.homeLogo, mine: home ? f.homeLogo : f.awayLogo, rd: (/الجولة\s*(\d+)/.exec(`${f.stadium || ""} ${f.round || ""}`) || [])[1] || (x && x.round) || "", cup: x && x.cup, time: (/(\d{1,2}:\d{2})\s*([مص])/.exec(f.time || "") || []).slice(1).join(" ").replace(/^0/, ""), res: x && x.res, gf: x && x.gf, ga: x && x.ga }); };
    U.appearances().matches.forEach(x => add(x.m, x)); (APP_DATA.fixtures || []).forEach(f => add(f)); return [...out.values()].sort((a, b) => a.y - b.y || a.m - b.m || a.d - b.d);
  }
  const key = g => `${g.y}-${g.m}`, now = () => { const t = new Date(Date.now() + 3 * 36e5); return `${t.getUTCFullYear()}-${t.getUTCMonth()}`; };
  const months = () => { const [y, m] = now().split("-").map(Number); return [...new Set(games().filter(g => (g.y - y) * 12 + g.m - m >= -1).map(key))]; };
  const back = () => [...new Set(U.appearances().matches.map(x => { const d = String(x.m.date).split(" "); return `${d[2]}-${MON.indexOf(d[1])}`; }))]; // الأشهر اللي لعبنا فيها، الأحدث أول
  const next = () => months().filter(k => games().some(g => key(g) === k && !g.res)), last = () => back()[0] || "";
  const cur = () => tab() === "month" ? curM() : tab() === "moplayer" ? (back().includes(st().moB) ? st().moB : last()) : ([...next(), ...back()].includes(st().moD) ? st().moD : last() || next()[0] || "");
  const curM = () => { const l = months(); return l.includes(st().mo) ? st().mo : l.includes(now()) ? now() : l.find(k => { const [a, b] = k.split("-").map(Number), [y, m] = now().split("-").map(Number); return (a - y) * 12 + b - m >= 0; }) || l[l.length - 1]; };
  const list = () => games().filter(g => key(g) === cur()), label = k => { const [y, m] = k.split("-"); return `${MON[m]} ${y}`; }, kind = () => st().moKind || "cal";
  const nM = n => U.count(n, "مباراة واحدة", "مباراتان", "مباريات", "مباراة"), scoreOf = g => `${g.gf}-${g.ga}`;
  function text() {
    if (st().moText != null) return st().moText; if (tab() === "moplayer") return textP(); if (tab() === "mosum") return textD(); const l = list(); if (!l.length) return "";
    const h = l.filter(g => g.home).length, line = g => `${g.home ? "🏟️" : "🚌"} ${g.wd} ${g.d}: ${g.opp}${g.res ? ` (${scoreOf(g)})` : g.time ? `، ${g.time}` : ""}`;
    return [`🗓️ | مباريات #الزلفي في ${label(cur())}`, l.map(line).join("\n"), `${nM(l.length)}: ${h ? `${h} على أرضنا` : "كلها خارج أرضنا"}${h && l.length - h ? ` و${l.length - h} خارجها` : ""}`, TAG].join("\n\n");
  }
  function set(k, v) { const s = st(); s.moText = null; s[k] = v; render(); }
  function typed(v) { st().moText = v; const l = document.getElementById("moLen"); if (l) l.textContent = U.tweetLen(v) + " من 280"; }
  function edit(f, v) { const s = st(); (s.moE = s.moE || {})[ek(f)] = v; clearTimeout(wait); wait = setTimeout(U.redraw, 250); }
  function setInk(k, v, done) { if (!k) st().moInk = {}; else if (v) inks()[k] = v; else delete inks()[k]; try { localStorage.setItem(INKS, JSON.stringify(st().moInk)); } catch (e) {} if (!k || done) render(); else { clearTimeout(wait); wait = setTimeout(U.redraw, 120); } }
  function undo() { const s = st(), p = `${tab()}|${cur()}|`; Object.keys(s.moE || {}).forEach(k => { if (k.startsWith(p)) delete s.moE[k]; }); s.moKeys = null; render(); }
  let wait = 0;
  const field = (t, f, v, act) => `<label class="block text-xs text-[#A9A9B2]">${U.esc(t)}<input value="${U.esc(v)}" oninput="${act || `nzMonth.edit('${f}', this.value)`}" class="mt-1 w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl px-3 min-h-[44px] text-sm text-white" /></label>`;
  const colour = (t, k, v) => `<label class="min-h-[48px] px-3 rounded-xl text-xs font-bold border border-[#34343D] bg-[#212127] text-[#D1D5DB] flex items-center justify-between gap-2 cursor-pointer">${t}<input type="color" value="${v}" oninput="nzMonth.ink('${k}',this.value)" onchange="nzMonth.ink('${k}',this.value,1)" style="width:34px;height:30px;min-height:0;padding:0;border:0;background:none;flex:none" /></label>`;
  const dirty = () => Object.keys(st().moE || {}).some(k => k.startsWith(`${tab()}|${cur()}|`)) || Boolean(tab() === "moplayer" && st().moKeys);
  const editor = body => `<details class="rounded-xl border border-[#34343D] px-3" ${st().open.mo ? "open" : ""} ontoggle="nzStudio.open('mo', this.open)"><summary class="py-3 text-sm font-bold cursor-pointer">تعديل الكلام والألوان في الصورة</summary><div class="space-y-3 pb-3">${body}${dirty() ? `<button type="button" onclick="nzMonth.undo()" class="text-xs font-bold text-[#FF8A45] underline">رجّع الكلام الأصلي</button>` : ""}</div></details>`;
  const words = () => { const t = text(), n = U.tweetLen(t); return `<div>${U.lab("النص، وتقدر تعدل عليه")}<textarea id="studioText" rows="${t.split("\n").length + 2}" oninput="nzMonth.typed(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${U.esc(t)}</textarea>
        <div class="flex items-center justify-between text-xs text-[#A9A9B2] mt-1"><span id="moLen">${n} من 280</span>${st().moText != null ? `<button type="button" onclick="nzMonth.set('moText', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ النص</button><button type="button" onclick="nzStudio.post()" class="min-h-[46px] btn-nz-outline text-sm">فتحها في تويتر</button></div></div>`; };
  const page = (...b) => `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">${b.join("")}${words()}</div>${U.preview()}</div>`;
  function view(u) {
    U = u; if (st().moTab !== tab()) { st().moTab = tab(); st().moText = null; } // كل صفحة لها نصها
    if (tab() === "moplayer") return viewP(); if (tab() === "mosum") return viewD();
    const { chip, lab } = u, M = months(); if (!M.length) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">ما فيه مباريات مجدولة حاليًا. أول ما ينزل الجدول تظهر هنا.</div>`;
    const l = list(), cal = kind() === "cal";
    return page(`<div>${lab("الشهر")}<div class="flex flex-wrap gap-2">${M.map(k => chip(k === cur(), `nzMonth.set('mo','${k}')`, label(k))).join("")}</div></div>`,
      `<div>${lab("التصميم")}<div class="flex flex-wrap gap-2">${KINDS.map(([k, q]) => chip(k === kind(), `nzMonth.set('moKind','${k}')`, q)).join("")}</div></div>`,
      `<p class="text-xs text-[#A9A9B2] leading-relaxed">المواعيد من جدول الدوري وتتحدث لحالها، وأي مباراة تنتهي تظهر نتيجتها بدل وقتها.</p>`,
      editor(`<div class="grid grid-cols-2 gap-2">${colour("لون داخل الأرض", "home", ink(true))}${colour("لون خارج الأرض", "away", ink(false))}</div>
        ${cal ? field("العنوان", "title", ed("title", `مباريات ${label(cur())}`)) + field("السطر تحت العنوان", "sub", ed("sub", nM(l.length))) : ""}
        <div class="grid grid-cols-2 gap-2">${field("اسم داخل الأرض", "", spot(true), "nzMonth.ink('homeT', this.value)")}${field("اسم خارج الأرض", "", spot(false), "nzMonth.ink('awayT', this.value)")}</div>
        ${l.map(g => field(`${g.wd} ${g.d}: ${g.opp}${g.res ? " (النتيجة)" : " (الوقت)"}`, `t${g.d}`, ed(`t${g.d}`, g.res ? `${g.gf}-${g.ga}` : g.time))).join("")}
        ${Object.keys(inks()).length ? `<button type="button" onclick="nzMonth.ink()" class="block text-xs font-bold text-[#FF8A45] underline">رجّع الألوان الأصلية</button>` : ""}`));
  }

  // ---------- الرسم
  const tint = (g, col) => { const q = document.createElement("canvas"); q.width = g.width; q.height = g.height; const x = q.getContext("2d"); x.drawImage(g, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, q.width, q.height); return q; };
  const rand = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  async function draw(cv) {
    if (tab() === "moplayer") return drawP(cv); if (tab() === "mosum") return drawD(cv);
    const size = st().size, [W, H] = U.SIZES[size], l = list(), [logo, mine, ...pics] = await Promise.all([U.img(APP_DATA.siteConfig && APP_DATA.siteConfig.customLogo), U.img((l[0] || {}).mine), ...l.map(g => U.img(g.logo))]);
    if (kind() === "cal") return calendar(cv, size, l, pics);
    cv.width = W; cv.height = H; const c = cv.getContext("2d"); c.direction = "rtl"; c.textBaseline = "alphabetic"; c.imageSmoothingQuality = "high";
    road(c, W, H, size, l, logo, mine, pics);
  }
  const sayer = c => (t, x, y, px, w, room, col, al) => { c.textAlign = al || "center"; const s = U.fit(c, t, Math.round(px), w, room, 12); c.fillStyle = col; c.fillText(t, x, y); return s; };
  // ليل نجد: الطاحونة قدام القمر، ومنها يمتد طريق بين الكثبان وكل مباراة محطة مضيئة عليه
  function road(c, W, H, size, l, logo, mine, pics) {
    const wide = size === "wide", story = size === "story", say = sayer(c), n = l.length, hy = wide ? 400 : story ? 640 : 430, sx = wide ? 300 : 285, sr = wide ? 185 : story ? 205 : 180, sy = hy - sr * .52, end = H - (story ? 210 : wide ? 74 : 96);
    let g = c.createLinearGradient(0, 0, 0, hy); [[0, "#0C0A1E"], [.42, "#2B1433"], [.74, "#8A3423"], [1, "#F08A35"]].forEach(q => g.addColorStop(...q)); c.fillStyle = g; c.fillRect(0, 0, W, hy + 60);
    const r = rand(77); for (let i = 0; i < 150; i++) { const y = r() * hy * .72, s = r() * 2.1 + .5; c.globalAlpha = (1 - y / hy) * (.35 + r() * .65); c.fillStyle = "#FFF3DC"; c.beginPath(); c.arc(r() * W, y, s, 0, 7); c.fill(); } c.globalAlpha = 1;
    g = c.createRadialGradient(sx, sy, sr * .6, sx, sy, sr * 2.6); g.addColorStop(0, "rgba(255,205,130,.6)"); g.addColorStop(1, "rgba(255,170,90,0)"); c.fillStyle = g; c.fillRect(0, 0, W, hy);
    g = c.createRadialGradient(sx - sr * .3, sy - sr * .35, sr * .1, sx, sy, sr); g.addColorStop(0, "#FFF8E6"); g.addColorStop(1, "#FFC873"); c.fillStyle = g; c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fill();
    // الكثبان من الأبعد للأقرب
    const dune = (y, a, f, p, from, to) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8) c.lineTo(x, y + Math.sin(x / W * f + p) * a + Math.sin(x / W * f * 2.3 + p * 2) * a * .3); c.lineTo(W, H); c.closePath(); const q = c.createLinearGradient(0, y - a, 0, y + (H - hy) * .5); q.addColorStop(0, from); q.addColorStop(1, to); c.fillStyle = q; c.fill(); }, D = H - hy;
    dune(hy - 6, 16, 5, 1.2, "#A2431F", "#5C2417");
    if (logo) { const w = sr * 1.75, h = w * logo.height / logo.width; c.drawImage(tint(logo, "#1B0C12"), sx - w / 2, hy + 20 - h, w, h); }
    dune(hy + D * .16, 26, 4.4, 3.4, "#7D311B", "#3E1914"); dune(hy + D * .46, 34, 3.8, .6, "#5A2317", "#2A1112"); dune(hy + D * .76, 30, 4.8, 2.2, "#3D1814", "#170A0E");
    // المحطات: طوليًا بالتناوب يمين ويسار، وفي العريض من اليمين لليسار
    const y0 = hy + (wide ? 0 : story ? 60 : 44), row = (end - y0) / Math.max(1, n), cw = (W - 100) / Math.max(1, n), R = wide ? Math.min(76, cw * .3) : Math.min(story ? 104 : 88, row * .37);
    const P = l.map((m, i) => wide ? [W - 50 - cw * (i + .5), hy + 118 + (i % 2 ? 26 : -8)] : [i % 2 ? 64 + R : W - 64 - R, y0 + row * (i + .5)]);
    const path = wide ? [[W + 80, hy + 190], ...P, [sx - 250, hy + 60], [sx - 60, hy + 22]] : [[sx + 20, hy + 18], [sx + 250, hy + 40], ...P, [P[n - 1][0] + (n % 2 ? -190 : 200), end + 8], [W / 2, H + 60]], S = [];
    for (let i = 0; i < path.length - 1; i++) { const a = path[Math.max(0, i - 1)], b = path[i], d = path[i + 1], e = path[Math.min(path.length - 1, i + 2)]; for (let k = 0; k < 40; k++) { const t = k / 40, f = j => .5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t * t * t); S.push([f(0), f(1)]); } }
    const far = y => Math.max(0, Math.min(1, (y - hy) / (wide ? 190 : D))), rw = y => 8 + far(y) * (wide ? 40 : 46);
    [[22, "rgba(255,150,60,.10)"], [10, "rgba(255,150,60,.20)"], [0, "#F6C98C"]].forEach(([x, col]) => { c.strokeStyle = col; c.lineCap = "round"; for (let i = 1; i < S.length; i++) { c.lineWidth = rw(S[i][1]) + x; c.beginPath(); c.moveTo(...S[i - 1]); c.lineTo(...S[i]); c.stroke(); } });
    c.strokeStyle = "#8A3A1C"; for (let i = 2; i < S.length; i += 5) { c.lineWidth = Math.max(1.5, rw(S[i][1]) * .1); c.beginPath(); c.moveTo(...S[i - 1]); c.lineTo(...S[i]); c.stroke(); }
    // العنوان
    const X = W - 64, ty = wide ? 168 : story ? 330 : 180, name = MON[l[0].m]; c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = 24; const tr = wide ? 760 : 560;
    say(name, X, ty, wide ? 150 : 158, 900, tr, "#FFF6E8", "right"); say(`مباريات الزلفي ${l[0].y}`, X, ty + 92, 44, 800, tr, "#FFC98A", "right"); say(`${nM(n)} في الشهر`, X, ty + 142, 32, 700, tr, "#FFF6E8", "right"); c.shadowBlur = 0;
    l.forEach((m, i) => {
      const [x, y] = P[i], col = lum(ink(m.home)) < 90 ? "#F3E9DA" : ink(m.home), right = i % 2 === 0; let bx, by, bw, bh;
      if (wide) { bw = Math.min(cw - 26, 420); bh = 232; bx = x - bw / 2; by = end - bh - 10; } else { bh = Math.min(story ? 236 : 208, row - 22); bw = W - 128 - R * 1.5; bx = right ? 64 : W - 64 - bw; by = y - bh / 2; }
      let q = c.createRadialGradient(x, y, R * .7, x, y, R * 1.75); q.addColorStop(0, col + "99"); q.addColorStop(1, col + "00"); c.fillStyle = q; c.beginPath(); c.arc(x, y, R * 1.75, 0, 7); c.fill();
      U.rr(c, bx, by, bw, bh, 30); c.fillStyle = "rgba(18,8,14,.86)"; c.fill(); c.lineWidth = 3; c.strokeStyle = col; c.stroke();
      const place = spot(m.home), typedT = ed(`t${m.d}`, null), info = m.res ? `انتهت ${m.res === "w" ? "بفوز الزلفي" : m.res === "l" ? "بخسارة الزلفي" : "بالتعادل"}` : typedT || m.time || "الوقت لم يحدد", rd = m.cup ? "كأس الملك" : m.rd ? `الجولة ${m.rd}` : "";
      if (wide && cw < 340) { // شهر مزدحم: كل شي في النص تحت بعض
        const mx = bx + bw / 2, u = bw - 24; say(m.opp, mx, by + 84, 38, 900, u, "#fff"); say(`${m.wd} ${m.d}`, mx, by + 128, 33, 900, u, col); say(m.res ? `${m.gf} مقابل ${m.ga}` : info, mx, by + 170, 30, 800, u, "#FFD9AE"); say(`${place}${rd ? `، ${rd}` : ""}`, mx, by + 208, 23, 700, u, "#fff");
      } else if (wide) {
        say(String(m.d), bx + 26, by + 96, 92, 900, 130, col, "left"); say(m.opp, bx + bw - 26, by + 84, 46, 900, bw - 190, "#fff", "right"); say(m.wd, bx + bw - 26, by + 128, 30, 700, bw - 190, "#FFD9AE", "right");
        say(m.res ? scoreOf(m).split("-").reverse().join(" - ") : info, bx + bw - 26, by + 196, 38, 900, bw * .5, "#fff", "right"); say(`${place}${rd ? `، ${rd}` : ""}`, bx + 26, by + 194, 25, 800, bw * .46, col, "left");
      } else if (bh < 150) { // شهر مزدحم: سطرين بخط أوضح
        const tx = right ? bx + bw - R * .62 - 12 : bx + bw - 30, dx = right ? bx + 28 : bx + R * .62 + 12, k = bh / 110; say(String(m.d), dx, by + bh * .5 + 27 * k, 76 * k, 900, 110, col, "left");
        say(m.opp, tx, by + 50 * k, 42 * k, 900, 330, "#fff", "right"); say([m.wd, rd, place].filter(Boolean).join("، "), tx, by + 91 * k, 27 * k, 700, 400, "#FFD9AE", "right");
        const px = right ? dx + 210 : dx + 200; U.rr(c, px - 72, by + bh / 2 - 27, 144, 54, 16); c.fillStyle = col; c.fill(); c.direction = m.res ? "ltr" : "rtl"; say(m.res ? `${m.ga} - ${m.gf}` : typedT || m.time || "لم يحدد", px, by + bh / 2 + 12, 32, 900, 130, "#190B10"); c.direction = "rtl";
      } else {
        const k = bh / 208, tx = right ? bx + bw - R * .62 : bx + bw - 34, dx = right ? bx + 34 : bx + R * .62, room = bw - R * .62 - 34 - 170; // رقم اليوم في طرف، والكلام في الطرف الثاني
        say(String(m.d), dx, by + bh * .5 + 26 * k, 128 * k, 900, 150, col, "left"); say(name, dx, by + bh * .5 + 74 * k, 32 * k, 800, 150, "#FFD9AE", "left");
        say(`${m.wd}${rd ? ` | ${rd}` : ""}`, tx, by + 52 * k, 31 * k, 700, room, "#FFD9AE", "right"); say(m.opp, tx, by + 114 * k, 60 * k, 900, room, "#fff", "right");
        const t = m.res ? `${m.ga} - ${m.gf}` : info; c.direction = m.res ? "ltr" : "rtl"; const s = U.fit(c, t, Math.round(34 * k), 900, room * .5, 14), w = c.measureText(t).width + 34 * k; U.rr(c, tx - w, by + 138 * k, w, 52 * k, 16 * k); c.fillStyle = col; c.fill(); say(t, tx - w / 2, by + 138 * k + 26 * k + s * .36, s, 900, w, "#190B10"); c.direction = "rtl";
        say(place, tx - w - 20 * k, by + 175 * k, 30 * k, 800, room - w - 20, "#fff", "right");
      }
      // المحطة: شعار الخصم لحاله بدون خلفية
      crest(c, pics[i], x, y, R * 1.9, "#FFF6E8");
    });
    const fy = H - (story ? 120 : wide ? 28 : 38); say("طواحين نجد", X, fy, 28, 800, 300, "#FFF6E8", "right"); c.direction = "ltr"; say("@najdzulfi", 64, fy, 26, 700, 300, "#FFD9AE", "left"); c.direction = "rtl"; c.textAlign = "right";
  }
  // الشعار لحاله. إذا قرب لونه من لون الخانة ياخذ ظلًا رفيعًا على شكله حتى يبان
  // الحد حول الشعار خط واضح من شكله نفسه، مو ظل مغبش
  function crest(c, g, x, y, s, rim) { if (!g) return; if (rim) { const q = tint(g, rim), o = Math.max(2, s * .025); for (let i = 0; i < 16; i++) U.inside(c, q, x + Math.cos(i * Math.PI / 8) * o, y + Math.sin(i * Math.PI / 8) * o, s); } U.inside(c, g, x, y, s); }
  const shade = new Map(), CELL = "#FFFDF9";
  function tone(g) { // متوسط لون الشعار من غير الشفاف
    if (shade.has(g)) return shade.get(g); const q = document.createElement("canvas"); q.width = q.height = 24; const x = q.getContext("2d"); let v = null;
    try { x.drawImage(g, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data, t = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 120) { n++; t.forEach((_, j) => { t[j] += d[i + j]; }); } v = n ? t.map(k => k / n) : null; } catch (e) {}
    shade.set(g, v); return v;
  }
  function rimFor(g, col) { const t = g && tone(g); if (!t) return ""; const near = Math.hypot(...[1, 3, 5].map((i, j) => parseInt(col.slice(i, i + 2), 16) - t[j])); return near > 150 && Math.abs(lum(col) - (.299 * t[0] + .587 * t[1] + .114 * t[2])) > 70 ? "" : lum(col) < 90 ? "#fff" : "#17130F"; }
  const HOUSE = ["M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8", "M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"], BUS = ["M8 6v6", "M15 6v6", "M2 12h19.6", "M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3", "M9 18h5", "M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0", "M18 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0"];
  function icon(c, home, x, y, s) { c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.strokeStyle = on(ink(home)); c.lineWidth = 2.2; c.lineCap = c.lineJoin = "round"; (home ? HOUSE : BUS).forEach(d => c.stroke(new Path2D(d))); c.restore(); }
  // مفتاح الألوان تحت يسار: مربع بلونه وعلامته، وجنبه اسمه
  function legend(c, x, mid, kinds) {
    const s = 50; [...kinds].reverse().forEach(h => { const t = spot(h), px = U.fit(c, t, 27, 800, 300, 14), w = c.measureText(t).width; c.textAlign = "left"; c.fillStyle = c.K.ink; c.fillText(t, x, mid + px * .36); x += w + 12;
      U.rr(c, x, mid - s / 2, s, s, 14); c.fillStyle = ink(h); c.fill(); if (c.dim) { c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 2; c.stroke(); } icon(c, h, x + 9, mid - 16, 32); x += s + 34; }); c.textAlign = "right";
  }
  // تقويم الشهر كامل بألوان صور الإحصائيات، وأيام المباريات فيها شعار الخصم لحاله
  async function calendar(cv, size, l, pics) {
    const { c, W, H } = await U.base(cv, size, st().photo, U.SIZES[size][1]), say = sayer(c), wide = size === "wide", story = size === "story", X = W - 64, top = story ? 340 : wide ? 96 : 240, bottom = H - (story ? 250 : 112) - 70, { y, m } = l[0], first = new Date(Date.UTC(y, m, 1)).getUTCDay(), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), rows = Math.ceil((first + days) / 7);
    if (c.dim) { c.fillStyle = "rgba(11,11,14,.45)"; c.fillRect(0, 0, W, H); }
    say(ed("title", `مباريات ${MON[m]} ${y}`), X, top - 20, wide ? 46 : 60, 900, W - 290, c.K.ink, "right"); say(ed("sub", nM(l.length)), X, top + 28, 27, 700, W - 290, c.K.soft, "right");
    const y0 = top + 62, cw = (W - 128) / 7, hh = 48, ch = Math.min(cw * 1.35, (bottom - y0 - hh - 8) / rows); WD.forEach((d, i) => say(d, X - cw * (i + .5), y0 + 34, 25, 800, cw - 10, c.K.soft));
    for (let d = 1; d <= days; d++) {
      const p = first + d - 1, x = X - cw * (p % 7 + 1) + 5, yy = y0 + hh + 8 + ch * Math.floor(p / 7), w = cw - 10, h = ch - 10, i = l.findIndex(g => g.d === d), g = l[i]; U.rr(c, x, yy, w, h, 18); c.fillStyle = !g ? (c.dim ? "rgba(255,255,255,.13)" : "rgba(255,255,255,.5)") : CELL; c.fill();
      if (!g) { say(String(d), x + w / 2, yy + h / 2 + 11, 32, 800, w, c.K.soft); continue; }
      // خانة المباراة: الشعار على أرضية فاتحة حتى تبان ألوانه، ولون الأرض شريط فيه الوقت
      const flat = w > h * 1.5, foot = flat ? 0 : 36, side = flat ? w - h * 1.05 : 0, s = flat ? h * .8 : Math.min(w * .74, h - foot - 14), col = on(ink(g.home)), t = ed(`t${d}`, g.res ? `${g.gf}-${g.ga}` : g.time || g.opp), score = /^(\d+)\s*-\s*(\d+)$/.exec(t), rim = rimFor(pics[i], CELL);
      c.save(); U.rr(c, x, yy, w, h, 18); c.clip(); c.fillStyle = ink(g.home); if (flat) c.fillRect(x + w - side, yy, side, h); else c.fillRect(x, yy + h - foot, w, foot); c.restore();
      U.rr(c, x + 1.5, yy + 1.5, w - 3, h - 3, 17); c.strokeStyle = ink(g.home); c.lineWidth = 3; c.stroke();
      // الخانة العريضة (مقاس إكس): الشعار يسار، واليوم والوقت يمين. والطولية: الشعار في النص والوقت تحته
      if (flat) { const mx = x + w - side / 2; crest(c, pics[i], x + (w - side) / 2, yy + h / 2, s, rim); say(String(d), mx, yy + h * .44, Math.min(32, h * .36), 900, side - 12, col); c.direction = score ? "ltr" : "rtl"; say(score ? `${score[2]}-${score[1]}` : t, mx, yy + h * .84, Math.min(28, h * .32), 900, side - 12, col); c.direction = "rtl"; continue; }
      crest(c, pics[i], x + w / 2 - (w - s > 50 ? 0 : 10), yy + (h - foot) / 2 + 2, s, rim); say(String(d), x + w - 9, yy + 27, 23, 900, w * .4, "#17130F", "right");
      c.direction = score ? "ltr" : "rtl"; say(score ? `${score[2]}-${score[1]}` : t, x + w / 2, yy + h - 10, 26, 900, w - 10, col); c.direction = "rtl";
    }
    legend(c, 64, bottom + 30, [true, false].filter(h => l.some(g => g.home === h))); U.foot(c, W, H, size);
  }

  // ---------- لاعب الشهر: أعلى متوسط تقييم لمن لعب نصف مباريات الشهر أو أكثر
  const inMonth = k => U.appearances().matches.filter(x => { const d = String(x.m.date).split(" "); return `${d[2]}-${MON.indexOf(d[1])}` === k; }).sort((a, b) => a.t - b.t);
  function cands(k) {
    const L = inMonth(k).filter(x => x.hasStats), by = new Map(); L.forEach(x => x.team.forEach(r => { if (!r.played) return; const q = by.get(r.name) || { name: r.name, p: null, rows: [] }; q.p = q.p || r.p; q.rows.push(r); by.set(r.name, q); }));
    const need = Math.ceil(L.length / 2), l = [...by.values()].map(q => ({ ...q, a: U.sum(q.rows), ok: q.rows.length >= need })); l.forEach(q => { q.ga = q.a.get("goals") + q.a.get("assists"); });
    return l.filter(q => q.a.rating).sort((a, b) => b.ok - a.ok || b.a.rating - a.a.rating || b.ga - a.ga);
  }
  const best = () => { const l = cands(cur()); return l.find(q => q.name === st().moP) || l[0]; }, rate = a => a.rating.toFixed(2), BY = () => Object.fromEntries(U.METRICS.map(m => [m[0], m])), MAX = 9;
  function keysP(q) {
    if (st().moKeys) return st().moKeys; const M = BY(), role = q.p ? U.role(q.p) : "mid", ok = k => { const v = M[k] && M[k][2](q.a); return v && !/^0(\D|$)/.test(v); };
    return [...new Set(["rating", "n", ...(role === "gk" ? [] : ["goals", "assists"]), ...U.ROLE_KEYS[role]])].filter(ok).slice(0, 6);
  }
  const asst = n => U.count(n, "تمريرة حاسمة", "تمريرتان حاسمتان", "تمريرات حاسمة", "تمريرة حاسمة"), tagged = n => "#" + n.trim().replace(/\s+/g, "_");
  function textP() {
    const q = best(); if (!q) return ""; const a = q.a, M = BY(), gk = q.p && U.role(q.p) === "gk", v = k => M[k][2](a), g = a.get("goals"), s = a.get("assists"), name = ed("name", q.name), skip = ["rating", "n", "goals", "assists"];
    const b = [nM(a.n), `متوسط التقييم: ${rate(a)}`, g && U.nG(g), s && asst(s), ...keysP(q).filter(k => !skip.includes(k)).slice(0, 3).map(k => `${M[k][1]}: ${v(k)}`)].filter(Boolean).map(t => `▪️ ${t}`);
    return [`🏅 | لاعب شهر ${label(cur())} في #الزلفي`, `${gk ? "🧤" : "⭐️"} ${tagged(name)}`, b.join("\n"), TAG].join("\n\n");
  }
  function pick(n) { const s = st(); s.moP = n; s.moKeys = null; s.moText = null; ["name", "sub"].forEach(f => { if (s.moE) delete s.moE[ek(f)]; }); Object.keys(s.moE || {}).forEach(k => { if (k.startsWith(ek("v-"))) delete s.moE[k]; }); render(); }
  function toggle(k) { const l = keysP(best()).slice(); if (l.includes(k)) l.splice(l.indexOf(k), 1); else if (l.length >= MAX) return showToast("الصورة تكفي 9 أرقام، شيل واحد أول"); else l.push(k); st().moKeys = l; st().moText = null; render(); }
  const pickMonth = (k, list) => U.sel(`nzMonth.set('${k}', this.value)`, list.map(m => U.opt(m, label(m), m === cur())).join(""));
  function viewP() {
    const { chip, lab, esc } = U, l = cands(cur()), q = best(); if (!back().length) return none("ما فيه مباريات ملعوبة للحين.");
    const head = `<div>${lab("الشهر")}${pickMonth("moB", back())}</div>`; if (!q) return `<div class="ittihad-card p-4 sm:p-5 space-y-4">${head}<p class="text-sm text-[#A9A9B2]">ما فيه أرقام لاعبين مسجلة في هذا الشهر.</p></div>`;
    const keys = keysP(q), M = BY(), n = l.filter(x => x.ok).length, kind = st().moPk || "card", C = (x, i) => `<button type="button" data-n="${esc(x.name)}" onclick="nzMonth.pick(this.dataset.n)" aria-pressed="${x === q}" class="w-full min-h-[48px] flex items-center justify-between gap-3 px-3 rounded-xl border text-sm ${x === q ? "bg-[#E85F12]/15 border-[#E85F12]" : "bg-[#212127] border-[#34343D]"}"><span class="font-bold text-white">${i + 1}. ${esc(x.name)}</span><span class="text-xs text-[#C9C9D0]">${nM(x.a.n)}، <b class="text-white">${rate(x.a)}</b></span></button>`;
    return page(head, `<div>${lab("التصميم")}<div class="flex flex-wrap gap-2">${chip(kind === "card", "nzMonth.set('moPk','card')", "بطاقة لاعب الشهر")}${chip(kind === "top", "nzMonth.set('moPk','top')", "أفضل 5 في الشهر")}</div></div>`,
      `<div>${lab("الترتيب بمتوسط التقييم، لمن لعب نصف مباريات الشهر أو أكثر")}<div class="space-y-2">${l.slice(0, 5).map(C).join("")}</div>${l.length > 5 ? `<div class="mt-2">${U.sel("nzMonth.pick(this.value)", `<option value="">لاعب ثاني...</option>` + l.slice(5).map((x, i) => U.opt(x.name, `${x.name}، ${nM(x.a.n)}، ${rate(x.a)}${i + 5 >= n ? " (أقل من نصف المباريات)" : ""}`, x === q)).join(""))}</div>` : ""}</div>`,
      kind === "card" ? `<div>${lab(`الأرقام في الصورة (${keys.length} من ${MAX})`)}<div class="flex flex-wrap gap-2">${U.METRICS.filter(m => (q.p && U.role(q.p) === "gk") || !U.GK_ONLY.includes(m[0])).map(m => { const v = m[2](q.a); return v === "" ? "" : chip(keys.includes(m[0]), `nzMonth.toggle('${m[0]}')`, `${m[1]} <span dir="ltr">${v}</span>`); }).join("")}</div></div>` : "",
      kind === "card" ? editor(field("العنوان", "title", ed("title", `لاعب شهر ${MON[cur().split("-")[1]]}`)) + field("الاسم", "name", ed("name", q.name)) + field("السطر تحت الاسم", "sub", ed("sub", subP(q))) + keys.map(k => `<div class="grid grid-cols-2 gap-2">${field("اسم الخانة", `k-${k}`, ed(`k-${k}`, M[k][1]))}${field("الرقم", `v-${k}`, ed(`v-${k}`, M[k][2](q.a)))}</div>`).join("")) : editor(field("العنوان", "ttop", ed("ttop", topTitle()))));
  }
  const none = t => `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">${t}</div>`, topTitle = () => `أفضل 5 لاعبين في ${label(cur())}`, subP = q => [q.p && q.p.pos, q.p && /^\d+$/.test(q.p.num || "") && `رقم ${q.p.num}`, label(cur())].filter(Boolean).join(" | ");
  async function drawP(cv) {
    const q = best(), size = st().size, story = size === "story", wide = size === "wide", { c, W, H, top } = await U.base(cv, size, st().photo, U.SIZES[size][1]), say = sayer(c), bottom = H - (story ? 250 : 116), X = W - 64;
    if (c.dim) { c.fillStyle = "rgba(11,11,14,.45)"; c.fillRect(0, 0, W, H); }
    if (st().moPk === "top") { const l = cands(cur()).filter(x => x.ok).slice(0, 5), faces = await Promise.all(l.map(x => U.img(U.faceByName(x.name, Z)))); return U.drawBars(c, W, H, size, story ? 400 : wide ? 110 : 260, bottom, X, { title: ed("ttop", topTitle()), sub: "حسب متوسط التقييم، لمن لعب نصف مباريات الشهر أو أكثر", rows: l.map(x => [x.name, x.a.rating, rate(x.a)]), faces, hot: l[0] && l[0].name }); }
    const pic = await U.img(U.faceByName(q.name, Z)), M = BY(), keys = keysP(q), pw = wide ? 520 : story ? 700 : 560, ph = wide ? 640 : story ? 760 : 560, px = wide ? X - pw : (W - pw) / 2, py = wide ? 130 : story ? 330 : 190;
    const tx = wide ? 64 + (px - 64 - 50) / 2 : W / 2, room = wide ? px - 64 - 90 : W - 128, K = cur().split("-");
    // العنوان فوق، وبعده الصورة وعليها شريط الاسم
    say(ed("title", `لاعب شهر ${MON[K[1]]}`), wide ? tx : W / 2, wide ? 150 : top + (story ? 90 : 72), wide ? 76 : 76, 900, wide ? room - 130 : W - 440, c.K.hot);
    c.save(); c.shadowColor = "rgba(60,40,20,.3)"; c.shadowBlur = 40; c.shadowOffsetY = 14; U.rr(c, px, py, pw, ph, 56); c.fillStyle = "#D9CBB8"; c.fill(); c.restore(); c.save(); U.rr(c, px, py, pw, ph, 56); c.clip();
    let g = c.createLinearGradient(0, py, 0, py + ph); g.addColorStop(0, "#F7B36A"); g.addColorStop(1, "#E8741A"); c.fillStyle = g; c.fillRect(px, py, pw, ph);
    if (pic) U.cover(c, pic, px, py, pw, ph, wide || story ? .05 : 0); else say(String((q.p && q.p.num) || ""), px + pw / 2, py + ph * .6, 300, 900, pw, "#17130F");
    g = c.createLinearGradient(0, py + ph * .6, 0, py + ph); g.addColorStop(0, "rgba(23,19,15,0)"); g.addColorStop(1, "rgba(23,19,15,.75)"); c.fillStyle = g; c.fillRect(px, py, pw, ph); c.restore(); U.rr(c, px, py, pw, ph, 56); c.lineWidth = 8; c.strokeStyle = HOME; c.stroke();
    let y = wide ? 250 : py + ph + (story ? 92 : 78); say(ed("name", q.name), tx, y, wide ? 72 : story ? 84 : 74, 900, room, c.K.ink); say(ed("sub", subP(q)), tx, y + (story ? 72 : 62), story ? 34 : 30, 700, room, c.K.soft); y += story ? 104 : 88;
    const n = keys.length, cols = n <= 4 && n !== 3 ? 2 : 3, rn = Math.max(1, Math.ceil(n / cols)), x0 = wide ? 64 : 64, tw = wide ? px - 64 - 50 : W - 128, gap = 16, bw = (tw - gap * (cols - 1)) / cols, bh = Math.min(story ? 190 : 180, (bottom - y - gap * (rn - 1)) / rn);
    keys.forEach((k, i) => { const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), off = (tw - inRow * bw - (inRow - 1) * gap) / 2, bx = x0 + tw - off - (i % cols) * (bw + gap) - bw, by = y + row * (bh + gap), v = ed(`v-${k}`, M[k][2](q.a)); U.glass(c, bx, by, bw, bh, 26); c.direction = "ltr"; say(v, bx + bw / 2, by + bh * .55, Math.min(66, bh * .46), 900, bw - 26, i ? c.K.ink : c.K.hot); c.direction = "rtl"; say(ed(`k-${k}`, M[k][1]), bx + bw / 2, by + bh * .84, Math.min(27, bh * .2), 700, bw - 20, c.K.soft); });
    U.foot(c, W, H, size);
  }

  // ---------- تفاصيل الشهر: الملعوب حصاد بالأرقام، والقادم برنامج الشهر ومراكز الخصوم
  function facts(k) {
    const L = inMonth(k), G = games().filter(g => key(g) === k), left = G.filter(g => !g.res), r = U.rec(L), lg = L.filter(x => !x.cup), pts = lg.reduce((t, x) => t + (x.res === "w" ? 3 : x.res === "d" ? 1 : 0), 0), top = f => { const l = U.squadTop(L, f); return l.length ? { v: l[0][1], n: l.filter(q => q[1] === l[0][1]).map(q => q[0]) } : null; };
    return { L, G, left, r, pts, max: lg.length * 3, clean: L.filter(x => !x.ga).length, goals: top(a => a.get("goals")), assists: top(a => a.get("assists")), star: L.length ? cands(k)[0] : null };
  }
  const posOf = o => ((APP_DATA.standings || []).find(t => t.club === o) || {}).pos, two = l => l[0] + (l.length === 2 ? " وآخر" : l.length > 2 ? ` و${l.length - 1} آخرين` : "");
  const wdl = r => [r.w && U.count(r.w, "فوز واحد", "فوزان", "انتصارات", "انتصارًا"), r.d && U.count(r.d, "تعادل واحد", "تعادلان", "تعادلات", "تعادلًا"), r.l && U.count(r.l, "خسارة واحدة", "خسارتان", "خسائر", "خسارة")].filter(Boolean).join(" و");
  const titleD = f => f.L.length ? (f.left.length ? `الزلفي في ${label(cur())}` : `حصاد الزلفي في ${label(cur())}`) : `برنامج الزلفي في ${label(cur())}`;
  const people = f => [f.star && ["الأفضل", f.star.name, rate(f.star.a)], f.goals && ["الهداف", two(f.goals.n), U.nG(f.goals.v)], f.assists && ["الأكثر صناعة", two(f.assists.n), asst(f.assists.v)]].filter(Boolean);
  function textD() {
    const k = cur(); if (!k) return ""; const f = facts(k), h = f.G.filter(g => g.home).length, head = `🗓️ | ${titleD(f).replace("الزلفي", "#الزلفي")}`, rows = l => l.map(g => `${g.home ? "🏟️" : "🚌"} ${g.d} ${MON[g.m]}: ${g.opp}${g.res ? ` (${scoreOf(g)})` : posOf(g.opp) ? `، المركز ${posOf(g.opp)}` : ""}`).join("\n");
    if (!f.L.length) return [head, rows(f.G), `${nM(f.G.length)}، منها ${h} على أرضنا`, TAG].join("\n\n");
    const make = P => [head, [`${nM(f.L.length)}: ${wdl(f.r)}`, f.max && `النقاط: ${f.pts} من ${f.max}`, `الأهداف: سجلنا ${f.r.gf} واستقبلنا ${f.r.ga}`, f.clean && `الشباك النظيفة: ${f.clean}`].filter(Boolean).map(t => `▪️ ${t}`).join("\n"), P.map(p => `⭐️ ${p[0]}: ${p[1]} (${p[2]})`).join("\n"), f.left.length && `المتبقي:\n${rows(f.left)}`, TAG].filter(Boolean).join("\n\n");
    const P = people(f); while (P.length && U.tweetLen(make(P)) > 280) P.pop(); return make(P); // التغريدة 280 حرف
  }
  function viewD() {
    const { chip, lab } = U, N = next(), k = cur(), a = last(), b = N.find(q => q !== a) || N[0]; if (!k) return none("ما فيه مباريات مسجلة للحين."); const f = facts(k);
    return page(`<div>${lab("الشهر")}<div class="flex flex-wrap gap-2 mb-2">${a ? chip(k === a, `nzMonth.set('moD','${a}')`, `${N.includes(a) ? "الشهر الحالي" : "الشهر الماضي"}: ${label(a)}`) : ""}${b && b !== a ? chip(k === b, `nzMonth.set('moD','${b}')`, `الشهر الجديد: ${label(b)}`) : ""}</div>${pickMonth("moD", [...new Set([...[...N].reverse(), ...back()])])}</div>`,
      `<p class="text-xs text-[#A9A9B2] leading-relaxed">${f.L.length ? "الأرقام من مباريات الشهر الرسمية، والنقاط من الدوري فقط." : "مراكز الخصوم من ترتيب الدوري الحالي، وتتحدث مع كل جولة."}</p>`,
      editor(field("العنوان", "title", ed("title", titleD(f))) + field("السطر تحت العنوان", "sub", ed("sub", subD(f)))));
  }
  const subD = f => f.L.length ? `${nM(f.L.length)}: ${wdl(f.r)}` : nM(f.G.length);
  async function drawD(cv) {
    const k = cur(), f = facts(k), size = st().size, story = size === "story", wide = size === "wide", { c, W, H } = await U.base(cv, size, st().photo, U.SIZES[size][1]), say = sayer(c), X = W - 64, top = story ? 350 : wide ? 104 : 132, bottom = H - (story ? 250 : 112), pics = await Promise.all(f.G.map(g => U.img(g.logo)));
    if (c.dim) { c.fillStyle = "rgba(11,11,14,.45)"; c.fillRect(0, 0, W, H); }
    await U.club(c, X - 46, top + (wide ? -6 : -14), wide ? 100 : 112, c.dim ? "#fff" : "#17130F"); say(ed("title", titleD(f)), X - 112, top, wide ? 52 : 58, 900, W - 412, c.K.ink, "right"); say(ed("sub", subD(f)), X - 112, top + 52, 32, 800, W - 412, c.K.hot, "right");
    const h = f.G.filter(g => g.home).length, tiles = f.L.length ? [[`${f.pts}/${f.max}`, "نقاط الدوري"], [f.r.gf, "أهداف سجلناها"], [f.r.ga, "أهداف استقبلناها"], [f.clean, "شباك نظيفة"]] : [[f.G.length, "المباريات"], [h, spot(true)], [f.G.length - h, spot(false)], [f.G.filter(g => !g.cup).length * 3, "نقاط متاحة"]];
    let y = top + 92; const tw = (W - 128 - 48) / 4, th = wide ? 130 : 150; tiles.forEach(([v, t], i) => { const x = X - tw - i * (tw + 16); U.glass(c, x, y, tw, th, 26); c.direction = "ltr"; say(String(v), x + tw / 2, y + th * .56, 60, 900, tw - 20, i ? c.K.ink : c.K.hot); c.direction = "rtl"; say(t, x + tw / 2, y + th * .84, 25, 700, tw - 18, c.K.soft); }); y += th + 22;
    const P = people(f), phh = P.length ? (wide ? 120 : story ? 236 : 224) : 0, end = bottom - (phh ? phh + 22 : 0) - 64, cols = wide && f.G.length > 3 ? 2 : 1, rn = Math.ceil(f.G.length / cols), rw = (W - 128 - 20 * (cols - 1)) / cols, rh = Math.min(rn < 4 ? 180 : story ? 160 : 132, (end - y) / rn);
    f.G.forEach((g, i) => { // صف المباراة: لون الملعب وعلامته، ثم الشعار والاسم، والنتيجة أو مركز الخصم في الطرف
      const x = X - rw - Math.floor(i / rn) * (rw + 20), yy = y + (i % rn) * rh, hh = rh - 12, m = yy + hh / 2, k2 = Math.min(1.25, hh / 104); U.glass(c, x, yy, rw, hh, 24); const s = hh * .62; U.rr(c, x + rw - 18 - s, m - s / 2, s, s, 14); c.fillStyle = ink(g.home); c.fill(); icon(c, g.home, x + rw - 18 - s * .8, m - s * .3, s * .6);
      crest(c, pics[i], x + rw - s - 40 - hh * .4, m, hh * .78); const tx = x + rw - s - 62 - hh * .8, room = rw - (rw - (tx - x)) - 230; say(g.opp, tx, m - 2 * k2, 40 * k2, 900, room, c.K.ink, "right"); say(`${g.wd} ${g.d} ${MON[g.m]}${g.cup ? "، كأس الملك" : g.rd ? `، الجولة ${g.rd}` : ""}`, tx, m + 34 * k2, 25 * k2, 700, room, c.K.soft, "right");
      const pos = posOf(g.opp), px = x + 130; if (g.res) { c.direction = "ltr"; say(`${g.ga} - ${g.gf}`, px, m + 4 * k2, 46 * k2, 900, 190, g.res === "w" ? "#1E8A4E" : g.res === "l" ? (c.dim ? "#FF8A7A" : "#B3261E") : c.K.ink); c.direction = "rtl"; say(g.res === "w" ? "فوز" : g.res === "l" ? "خسارة" : "تعادل", px, m + 36 * k2, 24 * k2, 800, 190, c.K.soft); }
      else { say(ed(`t${g.d}`, g.time) || "لم يحدد", px, m + 2 * k2, 36 * k2, 900, 200, c.K.hot); if (pos && !g.cup) say(`الخصم في المركز ${pos}`, px, m + 34 * k2, 22 * k2, 700, 200, c.K.soft); }
    });
    if (P.length) { // نجوم الشهر بصورهم
      const py = bottom - phh, pw = (W - 128 - 16 * (P.length - 1)) / P.length, faces = await Promise.all([f.star && f.star.name, f.goals && f.goals.n[0], f.assists && f.assists.n[0]].filter(Boolean).map(n => U.img(U.faceByName(n, Z))));
      P.forEach((p, i) => { const x = X - pw - i * (pw + 16), s = wide ? 84 : 96, side = wide, fx = side ? x + pw - 18 - s : x + pw / 2 - s / 2, fy = side ? py + (phh - s) / 2 : py + 14; U.glass(c, x, py, pw, phh, 26); c.save(); c.beginPath(); c.arc(fx + s / 2, fy + s / 2, s / 2, 0, 7); c.fillStyle = "#D9CBB8"; c.fill(); c.clip(); if (faces[i]) U.cover(c, faces[i], fx, fy, s, s, 0); c.restore();
        if (side) { const t = fx - 18, w = pw - s - 52; say(p[0], t, py + 36, 23, 800, w, c.K.hot, "right"); say(p[1], t, py + 70, 30, 900, w, c.K.ink, "right"); say(p[2], t, py + 102, 23, 700, w, c.K.soft, "right"); } else { const t = x + pw / 2, w = pw - 20, b = fy + s; say(p[0], t, b + 30, 23, 800, w, c.K.hot); say(p[1], t, b + 62, 29, 900, w, c.K.ink); say(p[2], t, b + 90, 23, 700, w, c.K.soft); } });
    }
    legend(c, 64, bottom - (phh ? phh + 22 : 0) - 28, [true, false].filter(q => f.G.some(g => g.home === q))); U.foot(c, W, H, size);
  }
  const ready = () => Boolean(U && (tab() === "month" ? list().length : tab() === "moplayer" ? best() : cur()));
  window.nzMonth = { view, text, set, typed, edit, ink: setInk, undo, pick, toggle, draw, art: ready, who: () => null, name: () => ({ month: "مباريات الشهر", moplayer: "لاعب الشهر", mosum: "تفاصيل الشهر" })[tab()], _test: { games, months, list, cands, facts } };
})();
