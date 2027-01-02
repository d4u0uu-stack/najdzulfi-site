// إشعارات التطبيق (Web Push): المفاتيح والتشفير حسب RFC 8291 و8292، وأحداث المباراة اللي تستاهل إشعار
const enc = new TextEncoder();
export const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

// ما نرسل إلا لخدمات الإشعارات المعروفة، حتى ما يستخدم أحد الخادم لإرسال طلبات لعناوين ثانية
const HOSTS = [/^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.services\.mozilla\.com$/, /^([\w-]+\.)*push\.apple\.com$/, /^([\w-]+\.)*notify\.windows\.com$/];
export function goodSub(sub) {
  const k = (sub && sub.keys) || {};
  if (!sub || typeof sub.endpoint !== "string" || sub.endpoint.length > 1000 || !/^[\w-]{86,88}=*$/.test(k.p256dh || "") || !/^[\w-]{22}=*$/.test(k.auth || "")) return null;
  try {
    const u = new URL(sub.endpoint);
    if (u.protocol !== "https:" || u.port || u.username || u.password || !HOSTS.some(h => h.test(u.hostname))) return null;
    if (unb64(k.p256dh.replace(/=+$/, "")).length !== 65) return null;
    return { endpoint: u.href, p256dh: k.p256dh.replace(/=+$/, ""), auth: k.auth.replace(/=+$/, "") };
  } catch { return null; }
}

export async function newVapid() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return { pub: b64(await crypto.subtle.exportKey("raw", pair.publicKey)), jwk: await crypto.subtle.exportKey("jwk", pair.privateKey) };
}

export async function vapidHeader(endpoint, vapid, site, now = Date.now()) {
  const key = await crypto.subtle.importKey("jwk", vapid.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const part = (o) => b64(enc.encode(JSON.stringify(o)));
  const body = part({ typ: "JWT", alg: "ES256" }) + "." + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: site });
  return `vapid t=${body}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(body)))}, k=${vapid.pub}`;
}

async function hkdf(salt, secret, info, length) {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

// النص يتشفر لكل جهاز بمفتاحه، فخدمة الإشعارات ما تقراه
export async function encrypt(sub, text) {
  const theirs = unb64(sub.p256dh), pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const ours = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)), salt = crypto.getRandomValues(new Uint8Array(16));
  const peer = await crypto.subtle.importKey("raw", theirs, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: peer }, pair.privateKey, 256));
  const ikm = await hkdf(unb64(sub.auth), shared, join(enc.encode("WebPush: info\0"), theirs, ours), 32);
  const aes = await crypto.subtle.importKey("raw", await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, sealed);
}

// يرجع "ok" أو "gone" (الجهاز ألغى الإشعارات) أو "fail"
export async function sendPush(sub, auth, text, { ttl, urgent, topic }) {
  try {
    const res = await fetch(sub.endpoint, {
      method: "POST", body: await encrypt(sub, text), redirect: "manual", signal: AbortSignal.timeout(10_000),
      headers: { "Authorization": auth, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", "TTL": String(ttl), "Urgency": urgent ? "high" : "normal", ...(topic ? { "Topic": topic } : {}) }
    });
    if (res.body) await res.body.cancel();
    return res.ok ? "ok" : res.status === 404 || res.status === 410 ? "gone" : "fail";
  } catch { return "fail"; }
}

// ---- أنواع الإشعارات: كل شخص يختار اللي يبيه
export const TOPICS = { news: 1, goals: 2, match: 4 };
export const maskOf = (list) => Array.isArray(list) ? list.reduce((m, t) => m | (TOPICS[t] || 0), 0) : 0;

// شكل الإشعار في كل الجوالات: اسم الحساب فوق، وتحته العنوان ثم بقية الكلام، كل معلومة في سطر
export const BRAND = "طواحين نجد";
const words = (t) => new Set(String(t).replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).map(w => w.replace(/^(وال|بال|لل|ال|و|ب|ل)/, "")).filter(w => w.length > 2));
export function say(msg) {
  const title = String(msg.title || "").trim(), lines = String(msg.body || "").split("\n").map(l => l.trim()).filter(Boolean);
  let rest = lines;
  if (msg.topic === "news" && !String(msg.tag || "").startsWith("say-") && lines.length === 1) {
    // مقدمة الخبر إذا كانت تعيد العنوان ما نكررها، وإذا طالت نقصها عند آخر كلمة
    const a = words(title), b = [...words(lines[0])], same = b.filter(w => a.has(w)).length;
    rest = b.length && same / b.length >= .6 ? [] : [lines[0].length > 110 ? lines[0].slice(0, 110).replace(/\s+\S*$/, "") + "…" : lines[0]];
  }
  return { title: BRAND, body: [title, ...rest].filter(Boolean).map(l => "\u200F" + l).join("\n") };
}

// يوم المباراة: رسالة وحدة لكل من فعّل الإشعارات، 11 الصباح أو قبل المباراة بثلاث ساعات، أيهم أبكر، وتفتح صفحة اللقاء
const KSA = 3 * 3_600_000, ksaDay = (t) => Math.floor((t + KSA) / 86_400_000);
export function dayEvent(m, said, now = Date.now()) {
  if (!m || !m.ko || ![m.home, m.away].includes(Z) || ksaDay(now) !== ksaDay(m.ko)) return null;
  const key = `${m.home}|${m.away}|${ksaDay(m.ko)}`, at = Math.max(Math.min(ksaDay(m.ko) * 86_400_000 - KSA + 11 * 3_600_000, m.ko - 3 * 3_600_000), ksaDay(m.ko) * 86_400_000 - KSA + 8 * 3_600_000);
  if (said === key || now < at || now > m.ko - 15 * 60_000) return null;
  const d = new Date(m.ko + KSA), h = d.getUTCHours(), time = `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "صباحًا" : "مساءً"}`;
  return { key, msg: { topic: "match", all: 1, ttl: Math.round((m.ko - now) / 1000), title: "الزلفي يلعب اليوم", body: `${m.home} × ${m.away}\nالساعة ${time}`, url: m.page ? "/match/" + encodeURIComponent(m.page) : "/matches", tag: "match-day" } };
}

// ---- أحداث المباراة: من مصدرين، قراءة المصدر كل دقيقة، وضغطة المشرف من اللوحة. والحالة وحدة، فالحدث ينرسل مرة
// z أهداف الزلفي، o أهداف الخصم، zs وos آخر رقم أكده المصدر، tz وto آخر رقم أعلناه، said الأحداث اللي انرسلت
const Z = "الزلفي";
const LAG = 6 * 60_000, AGAIN = 4 * 60_000;
const sides = (plan, z, o) => plan.home === Z ? [z, o] : [o, z];
// hot: الفريق اللي سجل، ونتيجته بين قوسين
const scoreOf = (plan, st, hot) => { const [h, a] = sides(plan, hot === "z" ? `[${st.z}]` : st.z, hot === "o" ? `[${st.o}]` : st.o); return `${plan.home} ${h} - ${a} ${plan.away}`; };
const rival = (plan) => plan.home === Z ? plan.away : plan.home;
// سطر الحدث: الدقيقة ثم الاسم. والدقيقة معزولة الاتجاه حتى ما تنقلب في النص العربي
const minOf = (e) => /^\d+(\+\d+)?$/.test(e.min) ? `\u2066${e.min}'\u2069` : "";
// names: {الاسم بالإنجليزي: بالعربي}، people: من له صورة وجه، pics: صور لاعبينا من الموقع
const nameOf = (plan, e) => (plan.who || {})[e.id] || (plan.names || {})[e.name] || e.name || "";
const lineOf = (plan, e) => [minOf(e), nameOf(plan, e), e.note === "own" ? "(هدف عكسي)" : e.note === "pen" ? "(ضربة جزاء)" : ""].filter(Boolean).join(" ");
// plan.face: اختيار المشرف. off بدون صور، وby: {رقم اللاعب: "none" أو رابط صورته}
const faceOf = (plan, id) => { const f = plan.face || {}, own = (f.by || {})[id]; if (f.off || own === "none") return {}; if (own) return { icon: own }; const u = ((plan.people || {})[id] || {}).ph ? `/assets/ext/f-${id}.webp` : (plan.pics || {})[id]; return u ? { icon: u } : {}; };
const byName = (plan, name) => name ? Object.keys(plan.who || {}).find(id => plan.who[id] === name) : "";
const startMsg = (plan) => ({ mark: "start", topic: "match", title: "بدأت المباراة", body: `${plan.home} - ${plan.away}`, tag: "match-start" });
const goalMsg = (plan, st, more, id) => ({ mark: "goal", topic: "goals", title: "هدف للزلفي ⚽️", body: [more, scoreOf(plan, st, "z")].filter(Boolean).join("\n"), tag: `goal-z-${st.z}`, ...faceOf(plan, id) });
const voidMsg = (plan, st) => ({ mark: "void", topic: "goals", title: "ألغي هدف الزلفي", body: scoreOf(plan, st), tag: `goal-z-${st.z + 1}` });
const endMsg = (plan, st) => ({ mark: "end", topic: "match", title: st.z > st.o ? "انتهت المباراة بفوز الزلفي" : st.z < st.o ? `انتهت المباراة بفوز ${rival(plan)}` : "انتهت المباراة بالتعادل", body: scoreOf(plan, st), tag: "match-end" });
const oppMsg = (plan, st, more, id) => ({ mark: "opp", topic: "goals", title: `هدف لفريق ${rival(plan)}`, body: [more, scoreOf(plan, st, "o")].filter(Boolean).join("\n"), tag: `goal-o-${st.o}`, ...faceOf(plan, id) });
const voidoMsg = (plan, st) => ({ mark: "voido", topic: "goals", title: `ألغي هدف ${rival(plan)}`, body: scoreOf(plan, st), tag: `goal-o-${st.o + 1}` });
const halfMsg = (plan, st, mark) => ({ mark, topic: "match", title: mark === "ht" ? "نهاية الشوط الأول" : "بداية الشوط الثاني", body: scoreOf(plan, st), tag: "match-" + mark });
// البطاقات: yz صفراء للزلفي، yo صفراء للخصم، rz وro الحمراء
const CARDS = { yz: ["yellow", 1], yo: ["yellow", 0], rz: ["red", 1], ro: ["red", 0] };
const cardMsg = (plan, st, k, who, id) => { const [type, mine] = CARDS[k]; return { card: k, topic: "match", title: `${type === "red" ? "🟥 بطاقة حمراء" : "🟨 بطاقة صفراء"} ${mine ? "للزلفي" : `لفريق ${rival(plan)}`}`, body: [who, scoreOf(plan, st)].filter(Boolean).join("\n"), tag: `card-${k}-${st.c[k].n}`, ...faceOf(plan, id) }; };
const countCards = (snap, plan) => { const zs = plan.home === Z ? "home" : "away", out = {}; for (const [k, [type, mine]] of Object.entries(CARDS)) out[k] = (snap.events || []).filter(e => e.type === type && (e.side === zs) === Boolean(mine)); return out; };
const CARD_LAG = 12 * 60_000;
const fill = (st) => ({ ...st, o: st.o ?? 0, zs: st.zs ?? st.z, os: st.os ?? st.o ?? 0, tz: st.tz ?? st.z, to: st.to ?? st.o ?? 0, said: { ...(st.said || {}) }, c: Object.fromEntries(Object.keys(CARDS).map(k => [k, { n: 0, ...((st.c || {})[k] || {}) }])) });

// نكتب في الحالة وش انرسل فعلًا، لأن التلقائي ممكن يكون مقفول
export function markSaid(st, m, now) {
  if (m.mark === "goal" || m.mark === "void") { st.tz = st.z; st.zAgo = m.mark === "goal" ? now : 0; }
  else if (m.mark === "opp" || m.mark === "voido") { st.to = st.o; st.oAgo = m.mark === "opp" ? now : 0; }
  else if (m.card) st.c[m.card] = { ...st.c[m.card], ago: now };
  else if (m.mark) st.said = { ...st.said, [m.mark]: 1 };
  return st;
}

export function liveEvents(old, snap, plan, now = Date.now()) {
  const home = plan.home === Z, mine = home ? snap.hs : snap.as, theirs = home ? snap.as : snap.hs, out = [], on = ["1H", "HT", "2H"].includes(snap.phase);
  if (snap.phase === "off") return { st: old, out };
  // أول قراءة للمباراة وهي شغالة أو منتهية: نبدأ من وضعها الحالي بدون إشعارات عن اللي فات
  if (!old || old.match !== plan.id) { const z = snap.phase === "pre" ? 0 : mine, o = snap.phase === "pre" ? 0 : theirs; const st = fill({ match: plan.id, z, o, low: 0, start: snap.phase !== "pre", ht: ["HT", "2H", "FT"].includes(snap.phase), sh: ["2H", "FT"].includes(snap.phase), end: snap.phase === "FT", xi: snap.phase !== "pre", c: Object.fromEntries(Object.entries(countCards(snap, plan)).map(([k, l]) => [k, { n: l.length }])) }); return snap.phase === "pre" ? liveEvents(st, snap, plan, now) : { st, out }; }
  const st = fill({ ...old, o: old.o ?? (snap.phase === "pre" ? 0 : theirs) });
  // التشكيلة الرسمية قبل المباراة: 11 للزلفي
  if (!st.xi && snap.phase === "pre" && plan.ko - now < 100 * 60_000 && (((snap.xi || {})[home ? "home" : "away"]) || []).length === 11) { st.xi = true; out.push({ mark: "xi", topic: "match", title: "تشكيلة الزلفي", body: `${plan.home} - ${plan.away}`, tag: "match-xi" }); }
  if (!st.start && snap.phase !== "pre") {
    st.start = true;
    if (snap.phase === "1H" && snap.min <= 15) out.push(startMsg(plan));
  }
  // المسجل والدقيقة وصورته، إذا كانت أحداث المصدر مطابقة للنتيجة
  const detail = (k, n) => {
    const goals = (snap.events || []).filter(e => e.type === "goal" && (e.side === (home ? "home" : "away")) === (k === "z")), last = goals.length === n ? goals[n - 1] : null;
    return last ? [lineOf(plan, last), last.note === "own" ? "" : last.id] : [""];
  };
  // هدف ألغاه المشرف والمصدر لسا يعرضه: ما نعلنه من جديد
  if (st.no && ((!st.no.until && mine <= st.z) || (st.no.until && now > st.no.until) || mine > st.no.v)) delete st.no;
  if (snap.phase !== "pre") {
    if (theirs > st.o && !(st.noo && theirs <= st.noo.v && (!st.noo.until || now < st.noo.until))) { st.o = theirs; st.os = theirs; st.oAt = now; delete st.noo; out.push(oppMsg(plan, st, ...detail("o", theirs))); }
    else if (theirs === st.o) { st.os = theirs; st.olow = 0; if (st.noo && !st.noo.until) delete st.noo; }
    else if (theirs < st.o && st.os >= st.o) { st.olow = (st.olow || 0) + 1; if (st.olow >= 3) { const told = st.to > theirs; st.o = st.os = theirs; st.olow = 0; if (on && told) out.push(voidoMsg(plan, st)); } }
  }
  if (mine > st.z && snap.phase !== "pre" && !st.no) {
    st.z = st.zs = mine; st.zAt = now; st.low = 0;
    out.push(goalMsg(plan, st, ...detail("z", mine)));
  } else if (mine === st.z) { st.zs = mine; st.low = 0; }
  else if (mine < st.z && st.zs >= st.z) {
    // نتيجة أقل: إما هدف ملغي أو قراءة قديمة من المصدر، فننتظر ثلاث قراءات قبل التصحيح.
    // ولو المصدر ما وصله الهدف أصلًا (أعلنه المشرف قبله) ما نلغي شي
    st.low = (st.low || 0) + 1;
    if (st.low >= 3) { const told = st.tz > mine; st.z = st.zs = mine; st.low = 0; if (on && told) out.push(voidMsg(plan, st)); }
  }
  // البطاقات: نعد اللي في المصدر، والزايد عن اللي أعلناه جديد
  if (snap.phase !== "pre") for (const [k, list] of Object.entries(countCards(snap, plan))) {
    const c = st.c[k];
    if (list.length > c.n) for (const e of list.slice(c.n)) { c.n++; c.at = now; out.push(cardMsg(plan, st, k, lineOf(plan, e), e.id)); }
    else if (list.length < c.n && now - (c.ago || c.at || 0) > CARD_LAG) c.n = list.length; // ضغطة بالغلط أو بطاقة ألغيت
  }
  if (snap.phase === "HT" && !st.ht) { st.ht = true; out.push(halfMsg(plan, st, "ht")); }
  if (snap.phase === "2H" && !st.sh) { st.ht = st.sh = true; if (snap.min <= 60) out.push(halfMsg(plan, st, "sh")); }
  if (snap.phase === "FT" && !st.end) {
    st.end = true; st.z = mine; st.o = theirs;
    out.push(endMsg(plan, st));
  }
  return { st, out };
}

// ضغطة المشرف: الإشعار يطلع فورًا، والمصدر إذا وصله الحدث بعدها ما يعيده
export const HAND = ["start", "goal", "opp", "void", "voido", "ht", "sh", "yz", "yo", "rz", "ro", "pen", "peno", "miss", "misso", "end"];
export function handEvent(old, plan, kind, { who = "", force = false, pic = true } = {}, now = Date.now()) {
  const st = fill(old && old.match === plan.id ? { ...old } : { match: plan.id, z: 0, o: 0, low: 0, start: false, end: false }), opp = rival(plan), body = () => [who, scoreOf(plan, st)].filter(Boolean).join("\n");
  const done = (m) => { st.hand = 1; if (!pic) delete m.icon; markSaid(st, m, now); return { st, out: [m] }; };
  if (kind === "goal") {
    if (!force && st.zAgo && now - st.zAgo < AGAIN) return { error: "recent", ago: now - st.zAgo };
    // المصدر سبقنا بنفس الهدف وما انرسل عنه إشعار: نعلنه بدون ما نزيد النتيجة
    if (!(st.tz < st.z && now - (st.zAt || 0) < LAG)) st.z++;
    st.low = 0; st.start = true; delete st.no;
    return done(goalMsg(plan, st, who, byName(plan, who)));
  }
  if (kind === "opp") {
    if (!force && st.oAgo && now - st.oAgo < AGAIN) return { error: "recent", ago: now - st.oAgo };
    if (!(st.to < st.o && now - (st.oAt || 0) < LAG)) st.o++;
    st.start = true; delete st.noo;
    return done(oppMsg(plan, st));
  }
  if (kind === "void" || kind === "voido") {
    const mine = kind === "void", k = mine ? "z" : "o", src = mine ? "zs" : "os";
    if (!st[k]) return { error: "none" };
    st[mine ? "no" : "noo"] = { v: st[k], ...(st[src] >= st[k] ? {} : { until: now + LAG }) };
    st[k]--; st[src] = Math.min(st[src], st[k]); st.low = 0;
    return done(mine ? voidMsg(plan, st) : voidoMsg(plan, st));
  }
  if (CARDS[kind]) {
    const c = st.c[kind];
    if (!force && c.ago && now - c.ago < AGAIN) return { error: "recent", ago: now - c.ago };
    // المصدر سبقنا بنفس البطاقة وما انرسلت
    if (!(c.at && now - c.at < LAG && (c.ago || 0) < c.at)) c.n++;
    return done(cardMsg(plan, st, kind, CARDS[kind][1] ? who : "", CARDS[kind][1] ? byName(plan, who) : ""));
  }
  if (["pen", "peno", "miss", "misso"].includes(kind)) {
    const mine = kind === "pen" || kind === "miss", lost = kind.startsWith("miss");
    return done({ topic: "match", title: lost ? (mine ? "ضاعت ضربة جزاء الزلفي" : `ضاعت ضربة جزاء ${opp}`) : mine ? "ضربة جزاء للزلفي" : `ضربة جزاء لفريق ${opp}`, body: mine && lost ? body() : scoreOf(plan, st), tag: "pen" });
  }
  if (!["start", "ht", "sh", "end"].includes(kind)) return { error: "invalid" };
  if (st.said[kind]) return { error: "said" };
  st.start = true;
  if (kind === "start") return done(startMsg(plan));
  if (kind === "ht" || kind === "sh") st.ht = true;
  if (kind === "sh") st.sh = true;
  if (kind === "end") { st.end = true; return done(endMsg(plan, st)); }
  return done(halfMsg(plan, st, kind));
}

// ---- الأخبار الجديدة: أي خبر ما شفناه من قبل
export function freshNews(seen, list) {
  const ids = list.map(n => n.id);
  if (!Array.isArray(seen)) return { seen: ids, out: [] }; // أول مرة: الأخبار الموجودة ما ينرسل عنها شي
  const news = list.filter(n => !seen.includes(n.id));
  if (!news.length) return { seen, out: [] };
  const all = [...new Set([...ids, ...seen])].slice(0, 300), one = news[0];
  return { seen: all, out: [news.length === 1 ? { topic: "news", title: one.title, body: one.text || "", url: one.url, img: one.img, tag: "news-" + one.id }
    : { topic: "news", title: `${news.length === 2 ? "خبران جديدان" : news.length <= 10 ? `${news.length} أخبار جديدة` : `${news.length} خبرًا جديدًا`} في طواحين نجد`, body: news.slice(0, 3).map(n => n.title).join("\n"), url: "/news", tag: "news" }] };
}
