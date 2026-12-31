// «مباريات الشهر»: كل مباريات الزلفي في أي شهر، بتصميم «طريق الطواحين» أو تقويم. يُحمَّل في الصفحة الخاصة فقط
// المواعيد من جدول المباريات، واللي انتهت تظهر نتيجتها بدل وقتها، فالصورة تتحدث لحالها
(function () {
  const Z = "الزلفي", TAG = "#طواحين_نجد", MON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"], WD = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const KINDS = [["road", "طريق الطواحين"], ["cal", "تقويم الشهر"]], HOME = "#FF9A3C", AWAY = "#3FC47F";
  let U = null; const st = () => U.S();
  // ---------- المباريات
  function games() {
    const out = new Map(), when = d => { const [a, b, y] = String(d || "").trim().split(/\s+/), m = MON.indexOf(b); return m < 0 || !+a || !+y ? null : { d: +a, m, y: +y, wd: WD[new Date(Date.UTC(+y, m, +a)).getUTCDay()] }; };
    const add = (f, x) => { const q = when(f.date); if (!q || ![f.home, f.away].includes(Z)) return; const home = f.home === Z, k = `${q.y}-${q.m}-${q.d}`; if (out.has(k)) return;
      out.set(k, { ...q, home, opp: home ? f.away : f.home, logo: home ? f.awayLogo : f.homeLogo, mine: home ? f.homeLogo : f.awayLogo, rd: (/الجولة\s*(\d+)/.exec(`${f.stadium || ""} ${f.round || ""}`) || [])[1] || (x && x.round) || "", cup: x && x.cup, time: (/(\d{1,2}:\d{2})\s*([مص])/.exec(f.time || "") || []).slice(1).join(" ").replace(/^0/, ""), res: x && x.res, gf: x && x.gf, ga: x && x.ga }); };
    U.appearances().matches.forEach(x => add(x.m, x)); (APP_DATA.fixtures || []).forEach(f => add(f)); return [...out.values()].sort((a, b) => a.y - b.y || a.m - b.m || a.d - b.d);
  }
  const key = g => `${g.y}-${g.m}`, now = () => { const t = new Date(Date.now() + 3 * 36e5); return `${t.getUTCFullYear()}-${t.getUTCMonth()}`; };
  const months = () => { const [y, m] = now().split("-").map(Number); return [...new Set(games().filter(g => (g.y - y) * 12 + g.m - m >= -1).map(key))]; };
  const cur = () => { const l = months(); return l.includes(st().mo) ? st().mo : l.includes(now()) ? now() : l.find(k => { const [a, b] = k.split("-").map(Number), [y, m] = now().split("-").map(Number); return (a - y) * 12 + b - m >= 0; }) || l[l.length - 1]; };
  const list = () => games().filter(g => key(g) === cur()), label = k => { const [y, m] = k.split("-"); return `${MON[m]} ${y}`; }, kind = () => st().moKind || "road";
  const nM = n => U.count(n, "مباراة واحدة", "مباراتان", "مباريات", "مباراة"), scoreOf = g => `${g.gf}-${g.ga}`;
  function text() {
    if (st().moText != null) return st().moText; const l = list(); if (!l.length) return "";
    const h = l.filter(g => g.home).length, line = g => `${g.home ? "🏟️" : "🚌"} ${g.wd} ${g.d}: ${g.opp}${g.res ? ` (${scoreOf(g)})` : g.time ? `، ${g.time}` : ""}`;
    return [`🗓️ | مباريات #الزلفي في ${label(cur())}`, l.map(line).join("\n"), `${nM(l.length)}: ${h ? `${h} على أرضنا` : "كلها خارج أرضنا"}${h && l.length - h ? ` و${l.length - h} خارجها` : ""}`, TAG].join("\n\n");
  }
  function set(k, v) { const s = st(); s.moText = null; s[k] = v; render(); }
  function typed(v) { st().moText = v; const l = document.getElementById("moLen"); if (l) l.textContent = U.tweetLen(v) + " من 280"; }
  function view(u) {
    U = u; const { chip, lab, esc } = u, M = months(); if (!M.length) return `<div class="ittihad-card p-8 text-center text-sm text-[#A9A9B2]">ما فيه مباريات مجدولة حاليًا. أول ما ينزل الجدول تظهر هنا.</div>`;
    const t = text(), n = u.tweetLen(t);
    return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"><div class="ittihad-card p-4 sm:p-5 space-y-5 min-w-0">
      <div>${lab("الشهر")}<div class="flex flex-wrap gap-2">${M.map(k => chip(k === cur(), `nzMonth.set('mo','${k}')`, label(k))).join("")}</div></div>
      <div>${lab("التصميم")}<div class="flex flex-wrap gap-2">${KINDS.map(([k, q]) => chip(k === kind(), `nzMonth.set('moKind','${k}')`, q)).join("")}</div></div>
      <p class="text-xs text-[#A9A9B2] leading-relaxed">المواعيد من جدول الدوري وتتحدث لحالها، وأي مباراة تنتهي تظهر نتيجتها بدل وقتها.</p>
      <div>${lab("النص، وتقدر تعدل عليه")}<textarea id="studioText" rows="${t.split("\n").length + 2}" oninput="nzMonth.typed(this.value)" class="w-full bg-[#0B0B0B] border border-[#34343D] rounded-xl p-3 text-sm text-white leading-relaxed">${esc(t)}</textarea>
        <div class="flex items-center justify-between text-xs text-[#A9A9B2] mt-1"><span id="moLen">${n} من 280</span>${st().moText != null ? `<button type="button" onclick="nzMonth.set('moText', null)" class="font-bold text-[#FF8A45] underline">رجّع النص الأصلي</button>` : ""}</div>
        <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" onclick="nzStudio.copy()" class="min-h-[46px] btn-nz-solid text-sm">نسخ النص</button><button type="button" onclick="nzStudio.post()" class="min-h-[46px] btn-nz-outline text-sm">فتحها في تويتر</button></div></div></div>${u.preview()}</div>`;
  }

  // ---------- الرسم
  const tint = (g, col) => { const q = document.createElement("canvas"); q.width = g.width; q.height = g.height; const x = q.getContext("2d"); x.drawImage(g, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, q.width, q.height); return q; };
  const rand = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  async function draw(cv) {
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
    if (wide) U.inside(c, mine, W / 2 + 60, 150, 150); else U.inside(c, mine, sx, story ? 200 : 78, story ? 130 : 0.01);
    l.forEach((m, i) => {
      const [x, y] = P[i], col = m.home ? HOME : AWAY, right = i % 2 === 0; let bx, by, bw, bh;
      if (wide) { bw = Math.min(cw - 26, 420); bh = 232; bx = x - bw / 2; by = end - bh - 10; } else { bh = Math.min(story ? 236 : 208, row - 22); bw = W - 128 - R * 1.5; bx = right ? 64 : W - 64 - bw; by = y - bh / 2; }
      let q = c.createRadialGradient(x, y, R * .7, x, y, R * 1.75); q.addColorStop(0, m.home ? "rgba(255,154,60,.75)" : "rgba(63,196,127,.7)"); q.addColorStop(1, m.home ? "rgba(255,154,60,0)" : "rgba(63,196,127,0)"); c.fillStyle = q; c.beginPath(); c.arc(x, y, R * 1.75, 0, 7); c.fill();
      U.rr(c, bx, by, bw, bh, 30); c.fillStyle = "rgba(18,8,14,.86)"; c.fill(); c.lineWidth = 3; c.strokeStyle = col; c.stroke();
      const place = m.home ? "على أرضنا" : "خارج أرضنا", info = m.res ? `انتهت ${m.res === "w" ? "بفوز الزلفي" : m.res === "l" ? "بخسارة الزلفي" : "بالتعادل"}` : m.time || "الوقت لم يحدد", rd = m.cup ? "كأس الملك" : m.rd ? `الجولة ${m.rd}` : "";
      if (wide && cw < 340) { // شهر مزدحم: كل شي في النص تحت بعض
        const mx = bx + bw / 2, u = bw - 24; say(m.opp, mx, by + 84, 38, 900, u, "#fff"); say(`${m.wd} ${m.d}`, mx, by + 128, 33, 900, u, col); say(m.res ? `${m.gf} مقابل ${m.ga}` : info, mx, by + 170, 30, 800, u, "#FFD9AE"); say(`${place}${rd ? `، ${rd}` : ""}`, mx, by + 208, 23, 700, u, "#fff");
      } else if (wide) {
        say(String(m.d), bx + 26, by + 96, 92, 900, 130, col, "left"); say(m.opp, bx + bw - 26, by + 84, 46, 900, bw - 190, "#fff", "right"); say(m.wd, bx + bw - 26, by + 128, 30, 700, bw - 190, "#FFD9AE", "right");
        say(m.res ? scoreOf(m).split("-").reverse().join(" - ") : info, bx + bw - 26, by + 196, 38, 900, bw * .5, "#fff", "right"); say(`${place}${rd ? `، ${rd}` : ""}`, bx + 26, by + 194, 25, 800, bw * .46, col, "left");
      } else if (bh < 150) { // شهر مزدحم: سطرين بخط أوضح
        const tx = right ? bx + bw - R * .62 - 12 : bx + bw - 30, dx = right ? bx + 28 : bx + R * .62 + 12, k = bh / 110; say(String(m.d), dx, by + bh * .5 + 27 * k, 76 * k, 900, 110, col, "left");
        say(m.opp, tx, by + 50 * k, 42 * k, 900, 330, "#fff", "right"); say([m.wd, rd, place].filter(Boolean).join("، "), tx, by + 91 * k, 27 * k, 700, 400, "#FFD9AE", "right");
        const px = right ? dx + 210 : dx + 200; U.rr(c, px - 72, by + bh / 2 - 27, 144, 54, 16); c.fillStyle = col; c.fill(); c.direction = m.res ? "ltr" : "rtl"; say(m.res ? `${m.ga} - ${m.gf}` : m.time || "لم يحدد", px, by + bh / 2 + 12, 32, 900, 130, "#190B10"); c.direction = "rtl";
      } else {
        const k = bh / 208, tx = right ? bx + bw - R * .62 : bx + bw - 34, dx = right ? bx + 34 : bx + R * .62, room = bw - R * .62 - 34 - 170; // رقم اليوم في طرف، والكلام في الطرف الثاني
        say(String(m.d), dx, by + bh * .5 + 26 * k, 128 * k, 900, 150, col, "left"); say(name, dx, by + bh * .5 + 74 * k, 32 * k, 800, 150, "#FFD9AE", "left");
        say(`${m.wd}${rd ? ` | ${rd}` : ""}`, tx, by + 52 * k, 31 * k, 700, room, "#FFD9AE", "right"); say(m.opp, tx, by + 114 * k, 60 * k, 900, room, "#fff", "right");
        const t = m.res ? `${m.ga} - ${m.gf}` : info; c.direction = m.res ? "ltr" : "rtl"; const s = U.fit(c, t, Math.round(34 * k), 900, room * .5, 14), w = c.measureText(t).width + 34 * k; U.rr(c, tx - w, by + 138 * k, w, 52 * k, 16 * k); c.fillStyle = col; c.fill(); say(t, tx - w / 2, by + 138 * k + 26 * k + s * .36, s, 900, w, "#190B10"); c.direction = "rtl";
        say(place, tx - w - 20 * k, by + 175 * k, 30 * k, 800, room - w - 20, "#fff", "right");
      }
      // المحطة: كرة مضيئة فيها شعار الخصم
      q = c.createRadialGradient(x - R * .35, y - R * .4, R * .1, x, y, R); q.addColorStop(0, "#FFFFFF"); q.addColorStop(1, "#F6E3C8"); c.fillStyle = q; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.lineWidth = 7; c.strokeStyle = col; c.stroke(); U.inside(c, pics[i], x, y, R * 1.24);
    });
    const fy = H - (story ? 120 : wide ? 28 : 38); say("طواحين نجد", X, fy, 28, 800, 300, "#FFF6E8", "right"); c.direction = "ltr"; say("@najdzulfi", 64, fy, 26, 700, 300, "#FFD9AE", "left"); c.direction = "rtl"; c.textAlign = "right";
  }
  // تقويم الشهر كامل بألوان صور الإحصائيات، وأيام المباريات فيها شعار الخصم
  async function calendar(cv, size, l, pics) {
    const { c, W, H } = await U.base(cv, size, "", U.SIZES[size][1]), say = sayer(c), wide = size === "wide", story = size === "story", X = W - 64, top = story ? 340 : wide ? 96 : 240, bottom = H - (story ? 250 : 116), { y, m } = l[0], first = new Date(Date.UTC(y, m, 1)).getUTCDay(), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), rows = Math.ceil((first + days) / 7);
    say(`مباريات ${MON[m]} ${y}`, X, top - 20, wide ? 46 : 60, 900, W - 290, c.K.ink, "right"); say(`${nM(l.length)}، البرتقالي على أرضنا والأخضر خارجها`, X, top + 28, 27, 700, W - 290, c.K.soft, "right");
    const y0 = top + 62, cw = (W - 128) / 7, hh = 48, ch = Math.min(cw * 1.35, (bottom - y0 - hh - 8) / rows); WD.forEach((d, i) => say(d, X - cw * (i + .5), y0 + 34, 25, 800, cw - 10, c.K.soft));
    for (let d = 1; d <= days; d++) {
      const p = first + d - 1, x = X - cw * (p % 7 + 1) + 5, yy = y0 + hh + 8 + ch * Math.floor(p / 7), w = cw - 10, h = ch - 10, i = l.findIndex(g => g.d === d), g = l[i]; U.rr(c, x, yy, w, h, 18); c.fillStyle = !g ? "rgba(255,255,255,.5)" : g.home ? "#F28C28" : "#1E8A4E"; c.fill();
      if (!g) { say(String(d), x + w / 2, yy + h / 2 + 11, 32, 800, w, c.K.soft); continue; }
      const ink = g.home ? "#17130F" : "#fff", s = Math.min(w * .6, h * .46); say(String(d), x + w - 12, yy + 32, 28, 900, w * .5, ink, "right"); c.fillStyle = "#FFF9F0"; c.beginPath(); c.arc(x + w / 2, yy + h * .48, s * .62, 0, 7); c.fill(); U.inside(c, pics[i], x + w / 2, yy + h * .48, s * .92);
      c.direction = g.res ? "ltr" : "rtl"; say(g.res ? `${g.ga}-${g.gf}` : g.time || g.opp, x + w / 2, yy + h - 14, 25, 900, w - 12, ink); c.direction = "rtl";
    }
    U.foot(c, W, H, size);
  }
  window.nzMonth = { view, text, set, typed, draw, art: () => Boolean(U && list().length), who: () => null, name: () => "مباريات الشهر", _test: { games, months, list } };
})();
