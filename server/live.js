// قراءة صفحة المباراة العامة من المصدر وتحويلها إلى لقطة صغيرة: النتيجة، أرقام الفريقين، الأحداث، وأرقام كل لاعب.
// الأرقام تراكمية من بداية المباراة، فاللقطة المحفوظة في الاستراحة هي أرقام الشوط الأول.
export const MARKS = [["15", "1H"], ["30", "1H"], ["60", "2H"], ["75", "2H"]];
const LATE = 6; // لا نحفظ لقطة الدقيقة 15 بعد الدقيقة 21

// الصفحة 2-8 ميقا، والمفيد منها أول جزء فقط، فنوقف التحميل عنده
export async function readMatch(id) {
  // شبكة المصدر تحفظ الصفحة 10 دقائق، فنطلب نسخة الدقيقة الحالية. والرابط بدون /ar/ أخف 4 مرات وفيه نفس الأرقام
  const res = await fetch(`https://www.fotmob.com/match/${id}?t=${Math.floor(Date.now() / 60_000)}`, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; najdzulfi-site)", "Accept": "text/html", "Accept-Language": "ar,en;q=0.8" },
    signal: AbortSignal.timeout(25_000)
  });
  if (!res.ok) { if (res.body) await res.body.cancel(); throw Object.assign(new Error("source " + res.status), { status: res.status }); }
  const reader = res.body.getReader(), dec = new TextDecoder();
  let text = "", start = -1, end = -1;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const from = Math.max(0, text.length - 40);
    text += dec.decode(value, { stream: true });
    if (start < 0) start = text.indexOf('"pageProps":{');
    if (start >= 0 && (end = text.indexOf(',"appFallback":', from)) > 0) { await reader.cancel(); break; }
    if (text.length > 4_000_000) { await reader.cancel(); break; }
  }
  if (start < 0 || end < 0) throw new Error("page shape");
  const page = JSON.parse(text.slice(start + 12, end) + "}");
  if (String((page.general || {}).matchId) !== String(id)) throw new Error("other match");
  return page;
}

const clock = (t) => { const m = /^(\d+)\.(\d+)\.(\d+) (\d+):(\d+):(\d+)$/.exec(t || ""); return m ? Date.UTC(m[3], m[2] - 1, m[1], m[4], m[5], m[6]) : 0; };

// الشوط والدقيقة. أوقات الأشواط بتوقيت المصدر، فنعرف فرق الساعات من موعد المباراة
export function phaseOf(status, now) {
  const st = status || {}, h = st.halfs || {}, live = st.liveTime || {}, short = String(live.short || (st.reason || {}).short || "");
  if (st.cancelled) return { phase: "off", min: 0 };
  if (st.finished) return { phase: "FT", min: 90 };
  if (!st.started) return { phase: "pre", min: 0 };
  const phase = h.secondHalfStarted ? "2H" : h.firstHalfEnded || /^HT$/i.test(short) ? "HT" : "1H";
  if (phase === "HT") return { phase, min: 45 };
  // الثواني من لحظة صافرة الشوط، لأن وقت الصفحة نفسه قد يكون قديم دقيقة. وإذا اختلفا كثير نصدق وقت الصفحة
  const first = clock(h.firstHalfStarted), shift = first ? Math.round((first - Date.parse(st.utcTime)) / 3_600_000) * 3_600_000 : 0, from = clock(phase === "2H" ? h.secondHalfStarted : h.firstHalfStarted) - shift;
  const run = first && from ? Math.max(0, Math.floor((now - from) / 1000) + (phase === "2H" ? 2700 : 0)) : -1;
  const mark = /^(\d+):(\d\d)/.exec(String(live.long || "")), shown = mark ? Number(mark[1]) * 60 + Number(mark[2]) : -1;
  let min = parseInt(live.long || short, 10);
  if (isNaN(min)) min = run >= 0 ? Math.max(1, Math.floor(run / 60)) : 0;
  const sec = run >= 0 && Math.abs(run - (shown >= 0 ? shown : min * 60)) < 240 ? run : shown;
  return { phase, min, ...(sec >= 0 ? { sec } : {}) };
}

function teamStats(period) {
  const out = [], seen = new Set();
  for (const group of (period || {}).stats || []) for (const it of (group && group.stats) || []) {
    const v = it && it.stats, t = String((it && it.title) || "").trim();
    if (!t || it.type === "title" || !Array.isArray(v) || v.length < 2 || seen.has(t)) continue;
    seen.add(t);
    const p = t === "Ball possession" || it.format === "percentage" ? "%" : "", f = (x) => { const s = String(x ?? 0).trim(); return s.endsWith("%") ? s : s + p; };
    out.push({ name: t, home: f(v[0]), away: f(v[1]) });
  }
  return out;
}

// lite: من لعب ودقائقه من التشكيلة والأحداث، لأن المصدر ما يرسل الدقائق إلا بعد النهاية
function playerStats(content, homeId, lite) {
  const out = {};
  for (const pl of Object.values(content.playerStats || {})) {
    const s = {};
    for (const g of pl.stats || []) for (const it of Object.values(g.stats || {})) {
      const st = it.stat || {}, key = String(it.key || "").split(".").pop();
      if (!key || key in s || typeof st.value !== "number") continue;
      s[key] = st.total != null ? [st.value, st.total] : st.value;
    }
    const at = (String(pl.teamId) === homeId ? "h" : "a") + pl.shirtNumber;
    if (pl.shirtNumber == null || pl.shirtNumber === "" || !Object.keys(s).length) continue;
    if (!s.minutes_played) s.minutes_played = ((lite[at] || {}).s || {}).minutes_played;
    if (!s.minutes_played) continue;
    out[at] = { id: String(pl.id), name: pl.name || "", s, ...(pl.isGoalkeeper ? { gk: 1 } : {}) };
  }
  return out;
}

// المصدر ما ينزّل أرقام اللاعبين التفصيلية لبعض المباريات وقت اللعب، لكن التقييم مع التشكيلة.
// الدقائق والأهداف والصناعة نحسبها من الأحداث
function litePlayers(content, events, min) {
  const out = {}, num = (e, k) => events.filter((x) => x.type === "goal" && x.note !== "own" && x[k] && x[k] === e).length;
  for (const [t, side] of [["homeTeam", "h"], ["awayTeam", "a"]]) for (const k of ["starters", "subs"]) for (const p of ((content.lineup || {})[t] || {})[k] || []) {
    const id = String(p.id || ""), rating = Number((p.performance || {}).rating), at = (x) => parseInt(x.min, 10) || 0;
    const on = events.find((x) => x.type === "sub" && id && x.id === id), off = events.find((x) => x.type === "sub" && id && x.outId === id), red = events.find((x) => x.type === "red" && id && x.id === id);
    if ((k === "subs" && !on) || !min || p.shirtNumber == null) continue;
    const to = Math.min(min, off ? at(off) : min, red ? at(red) : min), s = { minutes_played: Math.max(1, to - (on ? at(on) : 0)), goals: num(id, "id"), assists: num(id, "assistId") };
    if (rating > 0) s.rating_title = rating;
    out[side + p.shirtNumber] = { id, name: p.name || "", s, ...(p.usualPlayingPositionId === 0 ? { gk: 1 } : {}) };
  }
  return out;
}

function eventsOf(content) {
  const out = [];
  for (const e of (((content.matchFacts || {}).events || {}).events) || []) {
    const row = { min: String(e.time || "") + (e.overloadTime ? "+" + e.overloadTime : ""), side: e.isHome ? "home" : "away" };
    if (e.type === "Goal" && !e.isPenaltyShootoutEvent) {
      Object.assign(row, { type: "goal", id: String(e.playerId || ""), name: e.nameStr || "" });
      if (e.assistInput) Object.assign(row, { assist: e.assistInput, assistId: String(e.assistPlayerId || "") });
      if (e.ownGoal) row.note = "own"; else if (e.goalDescriptionKey === "penalty") row.note = "pen";
    } else if (e.type === "Card") Object.assign(row, { type: /red/i.test(e.card || "") ? "red" : "yellow", id: String(e.playerId || ""), name: e.nameStr || "" });
    else if (e.type === "Substitution" && (e.swap || []).length === 2) Object.assign(row, { type: "sub", id: String(e.swap[0].id || ""), name: e.swap[0].name || "", out: e.swap[1].name || "", outId: String(e.swap[1].id || ""), ...(e.injuredPlayerOut ? { inj: 1 } : {}) });
    else continue;
    if (row.name) out.push(row);
  }
  // المصدر يرتبها أحيانًا بغير وقتها
  const at = (e) => { const [m, x] = e.min.split("+"); return Number(m) + (Number(x) || 0) / 100; };
  return out.sort((a, b) => at(a) - at(b));
}

export function snapshot(page, now) {
  const content = page.content || {}, head = page.header || {}, g = page.general || {}, teams = head.teams || [], per = (content.stats || {}).Periods || {}, homeId = String((g.homeTeam || {}).id || "");
  // قبل نزول التشكيلة الرسمية يعرض المصدر تشكيلة آخر مباراة أو المتوقعة، فما نأخذها
  const old = /last|predict/i.test(String((content.lineup || {}).lineupType || "")), line = (t) => (old ? {} : (content.lineup || {})[t] || {});
  const list = (t, k) => (line(t)[k] || []).map((p) => ({ id: String(p.id || ""), num: String(p.shirtNumber ?? ""), name: p.name || "", ...(Number((p.performance || {}).rating) > 0 ? { r: Number(p.performance.rating) } : {}) }));
  const time = phaseOf(head.status, now), events = eventsOf(content), few = litePlayers(content, events, Math.min(time.min, 90)), full = playerStats(content, homeId, few), lite = !Object.keys(full).length, players = !lite ? full : Object.values(few).some((p) => p.s.rating_title) ? few : {};
  return {
    at: now, ...time, hs: Number((teams[0] || {}).score) || 0, as: Number((teams[1] || {}).score) || 0,
    stats: teamStats(per.All), first: teamStats(per.FirstHalf), second: teamStats(per.SecondHalf),
    events, players, ...(lite && Object.keys(players).length ? { lite: 1 } : {}),
    xi: { home: list("homeTeam", "starters"), away: list("awayTeam", "starters") }, bench: { home: list("homeTeam", "subs"), away: list("awayTeam", "subs") }, form: { home: String(line("homeTeam").formation || ""), away: String(line("awayTeam").formation || "") }
  };
}

const rich = (s) => (s ? s.stats.length + Object.keys(s.players).length : -1);
// أسماء اللقطات التي تُحفظ الآن. saved: المحفوظ من قبل بالاسم
export function marksFor(snap, saved) {
  if (snap.phase === "pre" || snap.phase === "off") return [];
  const out = [];
  if (snap.phase === "HT" && rich(snap) >= rich(saved.HT)) out.push("HT");
  // فاتتنا الاستراحة كلها: أول دقيقتين من الشوط الثاني أقرب شي لها، ونكتب أنها متأخرة
  if (snap.phase === "2H" && (!saved.HT || (saved.HT.lite && !snap.lite)) && snap.min <= 48) out.push("HT");
  if (snap.phase === "FT" && rich(snap) >= rich(saved.FT)) out.push("FT");
  for (const [m, ph] of MARKS) if (snap.phase === ph && !saved[m] && snap.min >= Number(m) && snap.min < Number(m) + LATE && rich(snap) > 0) out.push(m);
  return out;
}

// كم دقيقة بين كل قراءة والثانية حسب وقت المباراة. 0 يعني لا نقرأ
export function everyMin(plan, now) {
  const m = (now - plan.ko) / 60_000;
  if (plan.done || m < -60 || m > 330) return 0;
  if (plan.ended) return now - plan.ended > 150 * 60_000 ? 0 : 15; // المصدر يصحح الأرقام بعد الصافرة
  return m < -2 ? 10 : 1;
}
