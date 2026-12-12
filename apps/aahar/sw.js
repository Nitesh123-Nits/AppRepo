// Offline support. Bump VERSION when shipping changes.
const VERSION = "aahar-v5";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./css/app.css", "./fonts/fraunces.woff2", "./fonts/jakarta.woff2", "./fonts/devanagari.woff2",
  ...["diets", "conditions", "goals", "cuisines", "skin", "methods", "videos", "ayurveda", "ingredients", "recipes-breakfast", "recipes-mains", "recipes-small", "recipes-special", "recipes-regional", "model", "rules", "engine", "hi-data", "hi-ui", "i18n", "app"].map(f => `./js/${f}.js`), "./icons/icon.svg", "./icons/icon-192.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("aahar-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return res; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
