// Network first so updates arrive; cache as the offline fallback.
const CACHE = "corner-office-v2";
const FILES = ["./", "index.html", "css/app.css", "css/listen.css", "manifest.webmanifest", "fonts/fraunces.woff2", "fonts/jakarta.woff2",
  "js/core.js", "js/listen.js", "js/app.js",
  ...["hr-1", "hr-2", "hr-3", "mgr-1", "mgr-2", "comm-1", "comm-2", "visibility", "politics", "salary", "email", "more"].map(n => `js/content/${n}.js`)];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("corner-office-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
