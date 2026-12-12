// Design Codex service worker: the whole handbook works offline.
// Bump VERSION when shipping changes so phones pick up the new content.
const VERSION = "dc-v3";
const FONTS = "dc-fonts-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./css/app.css", "./js/content.js", "./js/app.js", "./js/scenes.js", "./js/listen.js", "./js/video.js", "./css/listen.css", "./css/video.css", "./js/vendor/mermaid.min.js",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"];

self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => ![VERSION, FONTS].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FONTS).then(async c => (await c.match(req)) || fetch(req).then(r => { c.put(req, r.clone()); return r; }).catch(() => Response.error())));
    return;
  }
  if (url.origin !== location.origin) return;
  // The big Mermaid bundle never changes between releases: cache-first. Everything else: network-first.
  if (url.pathname.endsWith("/mermaid.min.js")) {
    e.respondWith(caches.match(req).then(r => r || fetch(req)));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
