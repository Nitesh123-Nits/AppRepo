// Production Mastery service worker: the whole app (fonts, content, labs) works offline.
// Bump VERSION when shipping changes so phones pick up the new shell.
const VERSION = "pm-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./css/app.css", "./fonts/inter-latin-wght-normal.woff2", "./fonts/jetbrains-mono-latin-wght-normal.woff2",
  "./js/icons.js", "./js/content.js", "./js/md.js", "./js/diagram.js", "./js/store.js", "./js/search.js", "./js/templates.js", "./js/app.js",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"];

self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // Network-first so updates land quickly; cached copy when offline.
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
