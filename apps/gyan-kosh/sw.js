// Gyan Kosh service worker.
// Shell + catalogue are precached. Book files are cached when read or when "Save offline" is used
// (the page writes them into gk-books-v1), so saved books open without a connection.
const SHELL_CACHE = "gk-shell-v2";
const BOOKS = "gk-books-v1";
const FONTS = "gk-fonts-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png", "./css/app.css",
  "./js/app.js", "./js/content.js", "./js/store.js", "./js/ui.js", "./js/reader.js", "./js/ask.js", "./js/audio.js",
  "./data/library.json", "./data/concepts.json", "./data/explore.json"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  const keep = [SHELL_CACHE, BOOKS, FONTS];
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => !keep.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Google Fonts: cache-first so typography works offline after the first visit
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FONTS).then(async c => (await c.match(req)) || fetch(req).then(r => { c.put(req, r.clone()); return r; })));
    return;
  }
  if (url.origin !== location.origin) return; // AI requests etc. go straight to the network
  const isBook = url.pathname.includes("/data/books/");
  // Network-first so content updates land immediately; fall back to cache offline.
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(isBook ? BOOKS : SHELL_CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? caches.match("./index.html") : Response.error()))
  );
});
