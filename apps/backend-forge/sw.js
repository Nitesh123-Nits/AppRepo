// Backend Forge service worker: the whole app (checklist, roadmaps, guide) works offline.
// Bump VERSION when shipping changes so phones pick up the new shell.
const VERSION = "bf-v3";
const FONTS = "bf-fonts-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./css/app.css", "./js/checklist.js", "./js/answers.js", "./js/roadmaps.js", "./js/guide.js", "./js/fde.js", "./js/store.js", "./js/app.js",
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
  // Network-first so updates land quickly; cached copy when offline.
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
