/* صورة التشكيلة بأسلوب صور الحساب: خلفية فاتحة وملعب أخضر وشعار الطواحين. تُحمَّل عند الضغط على «حفظ التشكيلة كصورة» فقط */
(function () {
  const INK = "#17130F", CREAM = "#F8F1E7", GREEN = "#1E8A4E", ORANGE = "#F28C28", W = 1080, H = 1350, Z = "الزلفي", cache = {};
  const img = src => !src ? Promise.resolve(null) : cache[src] || (cache[src] = new Promise(ok => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => { delete cache[src]; ok(null); }; i.src = src; }));
  const font = (c, px, w) => { c.font = `${w} ${px}px Cairo, sans-serif`; };
  const fit = (c, t, px, w, room, min = 14) => { do font(c, px, w); while (c.measureText(t).width > room && --px > min); return px; };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const inside = (c, g, cx, cy, s) => { if (!g) return; const k = Math.min(s / g.width, s / g.height); c.drawImage(g, cx - g.width * k / 2, cy - g.height * k / 2, g.width * k, g.height * k); };
  const clean = n => String(n || "").replace(/\s*\((كابتن|C)\)$/, "").trim();
  function tint(g, color) { const q = document.createElement("canvas"); q.width = g.width; q.height = g.height; const x = q.getContext("2d"); x.drawImage(g, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = color; x.fillRect(0, 0, q.width, q.height); return q; }
  async function faceOf(pl, own) {
    if (own) { const p = (APP_DATA.players || []).find(x => !isCoachRecord(x) && ((pl.id && String(x.fotmobId || "") === String(pl.id)) || [clean(pl.name), NAMES_AR[clean(pl.name)]].includes(playerFullName(x)))); if (p && p.photo) return { g: await img(p.photo), zoom: 1.5 }; }
    for (let i = 0; pl.id && i < 30 && !Object.keys(leagueFaces()).length; i++) await new Promise(r => setTimeout(r, 100)); // وجوه لاعبي الدوري تتحمل أول مرة
    return pl.id && (leagueFaces()[pl.id] || {}).ph ? { g: await img(`/assets/ext/f-${pl.id}.webp`), zoom: 1 } : {};
  }
  async function draw(m, side) {
    const lu = shownLineups(m) || {}, own = m[side] === Z, start = lu[side] || [], subs = lu[side + "Subs"] || [], form = lu[side + "Formation"] || "", coach = lu[side + "Coach"], opp = side === "home" ? "away" : "home";
    try { await Promise.all([700, 800, 900].map(w => document.fonts.load(`${w} 40px Cairo`, "طواحين 123"))); } catch (e) {}
    const cv = document.createElement("canvas"), c = cv.getContext("2d"); cv.width = W; cv.height = H; c.direction = "rtl"; c.textBaseline = "alphabetic"; c.imageSmoothingQuality = "high";
    const [logo, crest, other, faces] = await Promise.all([img((APP_DATA.siteConfig || {}).customLogo), img(own ? "./assets/zulfi-crest-line.png" : m[side + "Logo"]), img(m[opp + "Logo"]), Promise.all(start.map(p => faceOf(p, own)))]);
    c.fillStyle = "#EEE4D9"; c.fillRect(0, 0, W, H); const g = c.createRadialGradient(W, 0, 0, W, 0, W); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // الرأس
    inside(c, own && crest ? tint(crest, INK) : crest, W - 112, 108, 132); c.textAlign = "right"; c.fillStyle = INK; const exp = (lu.exp || {})[side], title = exp ? tr(`تشكيلة ${trClub(m[side])} المتوقعة`, `${trClub(m[side])} expected lineup`) : tr(`تشكيلة ${trClub(m[side])}`, `${trClub(m[side])} lineup`); fit(c, title, 56, 900, 640); c.fillText(title, W - 196, 102);
    const d = String(m.date || m.dateText || "").split("|")[0].trim(), sub = `${tr("أمام", "vs")} ${trClub(m[opp])}${d ? `، ${trDate(d)}` : ""}${{ age: tr("، الأعمار", ", ages"), ht: tr("، الطول بالسنتيمتر", ", height in cm"), mv: tr("، القيمة السوقية", ", market value") }[state.lineupBy] || ""}`; c.fillStyle = "#C2560A"; fit(c, sub, 30, 800, 640); c.fillText(sub, W - 196, 150);
    if (logo) inside(c, tint(logo, INK), 128, 106, 148);
    // الملعب
    const px = 48, py = 200, pw = W - 96, foot = 92, subH = subs.length ? (subs.length > 9 ? 158 : 122) : coach ? 74 : 0, ph = H - py - foot - subH; c.save(); rr(c, px, py, pw, ph, 34); c.clip(); for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? "#1A7A45" : GREEN; c.fillRect(px, py + ph / 10 * i, pw, ph / 10 + 1); }
    c.strokeStyle = "rgba(255,255,255,.38)"; c.lineWidth = 3; c.strokeRect(px + 18, py + 18, pw - 36, ph - 36); c.beginPath(); c.moveTo(px + 18, py + ph / 2); c.lineTo(px + pw - 18, py + ph / 2); c.stroke(); c.beginPath(); c.arc(W / 2, py + ph / 2, 92, 0, 7); c.stroke(); [[py + 18, 1], [py + ph - 18, -1]].forEach(([y, s]) => { c.strokeRect(W / 2 - 200, Math.min(y, y + s * 118), 400, 118); c.strokeRect(W / 2 - 92, Math.min(y, y + s * 48), 184, 48); }); c.restore();
    if (form) { c.direction = "ltr"; font(c, 28, 900); const w = c.measureText(form).width + 40; rr(c, px + 34, py + 34, w, 48, 24); c.fillStyle = CREAM; c.fill(); c.fillStyle = INK; c.textAlign = "center"; c.fillText(form, px + 34 + w / 2, py + 68); c.direction = "rtl"; }
    const lines = form.split("-").map(Number); let i = 1, rows = start.length === 11 && lines.length > 1 && lines.reduce((a, b) => a + b, 0) === 10 ? [[0], ...lines.map(n => Array.from({ length: n }, () => i++))] : [[0], ...[4, 3, 3].map(n => Array.from({ length: n }, () => i++).filter(k => k < start.length))]; rows = rows.filter(r => r.length).reverse();
    const rh = (ph - 60) / rows.length, R = Math.min(58, rh * .29);
    rows.forEach((row, ri) => row.forEach((k, j) => {
      const pl = start[k], n = row.length, span = pw - (n === 1 ? 0 : n === 2 ? 380 : n === 3 ? 170 : n === 4 ? 60 : 10), cx = px + pw / 2 + span / 2 - span / n * (j + .5), cy = py + 30 + rh * (ri + .5) - R * .32, f = faces[k] || {}, room = Math.min(span / n - 8, 230);
      c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fillStyle = "#D9CBB8"; c.fill();
      if (f.g) { c.save(); c.clip(); const s = Math.max(2 * R / f.g.width, 2 * R / f.g.height) * f.zoom; c.drawImage(f.g, cx - f.g.width * s / 2, cy - R - (f.zoom > 1 ? f.g.height * s * .02 : 0), f.g.width * s, f.g.height * s); c.restore(); } else { c.textAlign = "center"; c.fillStyle = INK; font(c, R * .85, 900); c.fillText(pl.num || "", cx, cy + R * .3); }
      c.beginPath(); c.arc(cx, cy, R, 0, 7); c.lineWidth = 5; c.strokeStyle = own ? ORANGE : CREAM; c.stroke();
      const chip = (t, x, bg) => { c.direction = "ltr"; font(c, 22, 900); const w = Math.max(40, c.measureText(t).width + 16); rr(c, x - w / 2, cy - R - 6, w, 34, 10); c.fillStyle = bg; c.fill(); c.fillStyle = INK; c.textAlign = "center"; c.fillText(t, x, cy - R + 19); c.direction = "rtl"; };
      if (f.g && pl.num) chip(String(pl.num), cx + R * .92, own ? ORANGE : CREAM); const by = state.lineupBy || "rate", v = by === "rate" ? 0 : luValue(m, pl, own, by), r = by !== "rate" || (lu.exp || {})[side] ? "" : lineupRating(m, side, pl); if (v) chip(by === "mv" ? euro(v) : String(v), cx - R * .92, "#fff"); if (r) chip(r, cx - R * .92, r >= 7 ? "#7BE3A0" : r < 6 ? "#F6A5A5" : "#fff");
      const name = shortName(trPerson(pl.name)) + (/\((كابتن|C)\)/.test(pl.name) ? " ©" : ""); const fs = fit(c, name, 28, 900, room - 24, 15), w = c.measureText(name).width + 26; rr(c, cx - w / 2, cy + R + 8, w, fs + 18, 13); c.fillStyle = CREAM; c.fill(); c.fillStyle = INK; c.textAlign = "center"; c.fillText(name, cx, cy + R + 11 + fs);
    }));
    // البدلاء والمدرب
    let y = py + ph + 40; c.textAlign = "right"; const X = W - 60;
    if (coach) { font(c, 25, 900); c.fillStyle = INK; const t = `${tr("المدرب:", "Coach:")} ${trPerson(coach)}`; c.fillText(t, X, y); y += 38; }
    if (subs.length) { const list = `${tr("البدلاء:", "Subs:")} ${subs.map(p => shortName(trPerson(p.name))).join(tr("، ", ", "))}`; let fs = 25, L; do { font(c, fs, 700); L = []; let cur = ""; list.split(" ").forEach(w => { const t = cur ? cur + " " + w : w; if (c.measureText(t).width > W - 120 && cur) { L.push(cur); cur = w; } else cur = t; }); L.push(cur); } while (L.length > 3 && --fs > 15); c.fillStyle = "#4A3F35"; L.forEach(l => { c.fillText(l, X, y); y += fs * 1.45; }); }
    c.fillStyle = INK; c.fillRect(0, H - 66, W, 66); c.fillStyle = ORANGE; c.fillRect(0, H - 72, W, 6); if (logo) inside(c, tint(logo, "#ffffff"), W - 84, H - 33, 54); c.fillStyle = "#fff"; c.textAlign = "right"; c.direction = "ltr"; font(c, 30, 800); c.fillText("@najdzulfi", W - 124, H - 23); c.direction = "rtl"; c.textAlign = "left"; font(c, 26, 800); c.fillText(tr("طواحين نجد", "Najd Zulfi"), 60, H - 24);
    return cv;
  }
  async function save(m, side) {
    try {
      const cv = await draw(m, side), b = await new Promise(ok => cv.toBlob(ok, "image/png")); if (!b) throw 0;
      const name = `najdzulfi-lineup-${pmId(m) || m.id}-${side}.png`, file = new File([b], name, { type: "image/png" });
      if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; } } // الجوال: حفظ في الصور من نافذة المشاركة
      const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); showToast(tr("نزلت الصورة", "Image saved"));
    } catch (e) { showToast(tr("تعذر تجهيز الصورة", "Could not prepare the image")); }
  }
  window.nzLineupImage = { draw, save };
})();
