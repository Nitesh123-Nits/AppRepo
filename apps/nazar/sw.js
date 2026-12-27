// App files: network first, cache as the offline fallback. Index, fonts and the model runtime: cache first, they are
// large and only change with a release. Bump CACHE whenever index/ or js/vendor/ changes. (The model has its own cache.)
const CACHE = "nazar-v1";
const FILES = ["./", "index.html", "css/app.css", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "js/core.js", "js/app.js", "js/worker.js", "js/vendor/transformers.min.js", "index/catalog.json", "index/vectors.bin", "fonts/familjen-grotesk.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("nazar-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const cached = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  if (/\/(index|vendor|fonts)\//.test(u.pathname)) { e.respondWith(cached().then(r => r || fetch(e.request))); return; }
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); } return r; }).catch(cached));
});
