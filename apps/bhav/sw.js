// Network first so updates arrive; cache as the offline fallback.
const CACHE = "bhav-v1";
const FILES = ["./", "index.html", "css/app.css", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "js/app.js", "js/core.js", "js/draw.js", "js/figs.js", "js/glossary.js", "js/rules.js", "js/screens.js", "js/tools.js", "js/content/1-basics.js", "js/content/2-fundamental.js", "js/content/3-technical.js", "js/content/4-indicators.js", "js/content/5-intraday.js", "js/content/6-futures.js", "js/content/7-options.js", "js/content/8-risk.js", "fonts/schibsted-grotesk-latin-500-normal.woff2", "fonts/schibsted-grotesk-latin-700-normal.woff2", "fonts/schibsted-grotesk-latin-800-normal.woff2", "fonts/schibsted-grotesk-latin-ext-500-normal.woff2", "fonts/schibsted-grotesk-latin-ext-700-normal.woff2", "fonts/source-serif-4-latin-400-normal.woff2", "fonts/source-serif-4-latin-600-normal.woff2", "fonts/source-serif-4-latin-ext-400-normal.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("bhav-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
