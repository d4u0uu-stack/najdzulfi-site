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

// ---- أحداث المباراة: نقارن اللقطة الجديدة بآخر حالة أرسلنا عنها
const Z = "الزلفي";
export function liveEvents(old, snap, plan) {
  const home = plan.home === Z, mine = home ? snap.hs : snap.as, side = home ? "home" : "away", out = [];
  const score = `${plan.home} ${snap.hs} - ${snap.as} ${plan.away}`, opp = home ? plan.away : plan.home, on = ["1H", "HT", "2H"].includes(snap.phase);
  if (snap.phase === "off") return { st: old, out };
  // أول قراءة للمباراة وهي شغالة أو منتهية: نبدأ من وضعها الحالي بدون إشعارات عن اللي فات
  if (!old || old.match !== plan.id) return { st: { match: plan.id, z: snap.phase === "pre" ? 0 : mine, low: 0, start: snap.phase !== "pre", end: snap.phase === "FT" }, out };
  const st = { ...old };
  if (!st.start && snap.phase !== "pre") {
    st.start = true;
    if (snap.phase === "1H" && snap.min <= 15) out.push({ topic: "match", title: "بدأت المباراة", body: `${plan.home} ضد ${plan.away}، تابعها في الموقع.`, tag: "match" });
  }
  if (mine > st.z && snap.phase !== "pre") {
    const goals = (snap.events || []).filter(e => e.type === "goal" && e.side === side), last = goals.length === mine ? goals[goals.length - 1] : null;
    const who = last && last.note !== "own" && (plan.who || {})[last.id], min = last && /^\d+(\+\d+)?$/.test(last.min) ? `الدقيقة ${last.min}` : "";
    out.push({ topic: "goals", title: "هدف للزلفي ⚽️", body: [score, [who, min].filter(Boolean).join("، ")].filter(Boolean).join("\n"), tag: "goal" });
    st.z = mine; st.low = 0;
  } else if (mine < st.z) {
    // نتيجة أقل: إما هدف ملغي أو قراءة قديمة من المصدر، فننتظر ثلاث قراءات قبل التصحيح
    st.low = (st.low || 0) + 1;
    if (st.low >= 3) { st.z = mine; st.low = 0; if (on) out.push({ topic: "goals", title: "ألغي هدف الزلفي", body: `النتيجة الآن: ${score}`, tag: "goal" }); }
  } else st.low = 0;
  if (snap.phase === "FT" && !st.end) {
    st.end = true;
    const theirs = home ? snap.as : snap.hs;
    out.push({ topic: "match", title: mine > theirs ? "فاز الزلفي" : mine < theirs ? `انتهت المباراة بفوز ${opp}` : "انتهت المباراة بالتعادل", body: score, tag: "match" });
  }
  return { st, out };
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
