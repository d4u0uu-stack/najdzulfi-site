// يخلي الموقع ينفتح كتطبيق وبدون نت.
// القاعدة: الصفحات والبيانات والأكواد من الشبكة أولاً دائماً، والنسخة المحفوظة تُستخدم إذا انقطع النت فقط.
const PAGES = "nz-pages-v1", IMAGES = "nz-images-v1", KEEP = [PAGES, IMAGES], MAX_IMAGES = 200;
const SHELL = "/", CORE = [SHELL, "/data.json", "/names.json", "/assets/js/seo.js", "/assets/vendor/tailwind-3.4.17.js", "/assets/vendor/lucide-0.460.0.js"];
const FONTS = ["https://fonts.googleapis.com", "https://fonts.gstatic.com"];

self.addEventListener("install", e => e.waitUntil((async () => {
  const cache = await caches.open(PAGES);
  await Promise.all(CORE.map(async u => { try { const r = await fetch(u, { cache: "no-cache" }); if (r.ok) await cache.put(u, r); } catch (err) {} }));
  await self.skipWaiting();
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("nz-") && !KEEP.includes(k)) await caches.delete(k);
  if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
  await self.clients.claim();
})()));

const save = async (name, key, res) => { try { await (await caches.open(name)).put(key, res); } catch (err) {} }; // الذاكرة ممتلئة: الموقع يكمل عادي

async function page(e, url) {
  try {
    const res = (await e.preloadResponse) || await fetch(e.request);
    if (res.ok && url.pathname === SHELL) e.waitUntil(save(PAGES, SHELL, res.clone()));
    return res;
  } catch (err) {
    // الموقع صفحة واحدة، فأي رابط ينفتح من نسخة الرئيسية
    return (await caches.match(SHELL)) || Response.error();
  }
}

async function networkFirst(e, key) {
  try {
    const res = await fetch(e.request);
    if (res.ok) e.waitUntil(save(PAGES, key, res.clone()));
    return res;
  } catch (err) {
    return (await caches.match(key)) || Response.error();
  }
}

// الصور والخطوط: المحفوظ فوراً، ويتجدد في الخلفية
async function image(e) {
  const cache = await caches.open(IMAGES), old = await cache.match(e.request);
  const fresh = fetch(e.request).then(async res => {
    if (res.status !== 200) return res;
    const copy = res.clone();
    try {
      await cache.put(e.request, copy);
      const keys = await cache.keys();
      for (const k of keys.slice(0, Math.max(0, keys.length - MAX_IMAGES))) await cache.delete(k);
    } catch (err) {}
    return res;
  });
  if (!old) return fresh;
  e.waitUntil(fresh.catch(() => {}));
  return old;
}

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || req.headers.has("range")) return;
  if (FONTS.includes(url.origin)) return e.respondWith(image(e));
  if (url.origin !== location.origin) return;
  // اللوحة والتوقعات وفحص النسخة الجديدة من الخادم دائماً
  if (url.pathname.startsWith("/api/") || url.pathname === "/version.txt" || url.pathname === "/sw.js") return;
  if (req.mode === "navigate") return e.respondWith(page(e, url));
  if (req.destination === "image") return e.respondWith(image(e));
  if (/\.(js|json)$/.test(url.pathname)) e.respondWith(networkFirst(e, url.pathname));
});

// ---- الإشعارات
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch (err) {}
  e.waitUntil(self.registration.showNotification(d.title || "طواحين نجد", {
    body: d.body || "", tag: d.tag || "nz", renotify: true, dir: "rtl", lang: "ar", icon: /^\/(assets|api\/push\/face)\/[\w./-]+$/.test(d.icon || "") ? d.icon : "/assets/icons/icon-192.png?v=3", badge: "/assets/icons/badge-96.png",
    ...(d.img ? { image: d.img } : {}), data: { url: d.url || "/" }
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data || {}).url || "/", location.origin);
  if (url.origin !== location.origin) return;
  e.waitUntil((async () => {
    // نفتح في صفحة الموقع المفتوحة، ولا نلمس اللوحة أو الصفحة الخاصة لأن فيها شغل ما انحفظ
    const open = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).find(c => !/^\/(admin|db)\b|^\/#\/(admin|db)\b/.test(c.url.slice(location.origin.length)));
    if (open) { try { await open.focus(); await open.navigate(url.href); return; } catch (err) {} }
    await self.clients.openWindow(url.href);
  })());
});

// المتصفح بدّل عنوان الجهاز: نسجل الجديد بنفس الاختيارات
self.addEventListener("pushsubscriptionchange", e => e.waitUntil((async () => {
  const old = e.oldSubscription, key = (await (await fetch("/api/push")).json()).key, sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sub, old: old ? old.endpoint : "" }) });
})().catch(() => {})));
