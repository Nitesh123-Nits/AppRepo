// App files: network first, cache as the offline fallback. Model, fonts and runtime: cache first, they only change with a release.
// Bump CACHE whenever models/, fonts/ or the runtime version changes. The runtime is large, so it is cached on first use.
// Every response also gets the two headers that let the page use several processor threads (GitHub Pages can't send them).
const CACHE = "nikhar-v1";
const FILES = ["./", "css/app.css", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "js/core.js", "js/engine.js", "js/viewer.js", "js/app.js", "js/worker.js", "models/natural.onnx", "models/strong.onnx", "fonts/anybody.woff2", "fonts/albert-sans.woff2", "sample.jpg", "sample-after.webp"];
const isolate = r => { if (!r || r.type === "opaque" || r.type === "opaqueredirect") return r; const h = new Headers(r.headers); h.set("Cross-Origin-Opener-Policy", "same-origin"); h.set("Cross-Origin-Embedder-Policy", "require-corp"); h.set("Cross-Origin-Resource-Policy", "same-origin"); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("nikhar-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const cached = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  const fresh = () => fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {})); } return r; });
  const answer = /\/(models|vendor|fonts)\//.test(u.pathname) ? cached().then(r => r || fresh()) : fresh().catch(cached);
  e.respondWith(answer.then(r => isolate(r) || Response.error()));
});
