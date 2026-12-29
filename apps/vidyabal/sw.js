// Network first so updates arrive; cache as the offline fallback.
const CACHE = "vidyabal-v4";
const FILES = ["./", "index.html", "css/app.css", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "js/books/power-1.js", "js/books/power-2.js", "js/figs.js", "js/books/war.js", "js/books/charm.js", "js/books/friends.js", "js/books/calm.js", "js/books/niti.js", "js/books/prince.js", "js/situations.js", "js/hi/law.js", "js/hi/war-niti.js", "js/hi/charm.js", "js/hi/carnegie.js", "js/hi/prince.js", "js/hi/ui.js", "js/core.js", "js/app.js",
  "fonts/faculty-glyphic-latin-400-normal.woff2", "fonts/alegreya-sans-latin-400-normal.woff2", "fonts/alegreya-sans-latin-700-normal.woff2",
  "fonts/mukta-devanagari-400-normal.woff2", "fonts/mukta-devanagari-700-normal.woff2", "fonts/tiro-devanagari-hindi-devanagari-400-normal.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("vidyabal-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
