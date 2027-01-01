// Offer Ready service worker: the whole app works offline after the first visit.
// Bump VERSION when shipping changes so installed copies pick up new content.
const VERSION = "or-v9";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./css/app.css", "./js/content.js", "./js/sheets.js", "./js/store.js", "./js/app.js",
  "./fonts/figtree-latin-wght-normal.woff2", "./fonts/figtree-latin-wght-italic.woff2", "./fonts/bricolage-grotesque-latin-wght-normal.woff2", "./fonts/newsreader-latin-wght-normal.woff2", "./fonts/newsreader-latin-wght-italic.woff2", "./fonts/jetbrains-mono-latin-wght-normal.woff2", "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // sync server calls go straight to the network
  if (url.pathname.endsWith("/mermaid.min.js") || url.pathname.includes("/fonts/")) {
    e.respondWith(caches.open(VERSION).then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
