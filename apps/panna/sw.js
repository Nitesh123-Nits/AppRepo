// App files: network first, cache as the offline fallback. Fonts and libraries: cache first, stored the first time a job uses them.
// Bump CACHE whenever fonts/ or the library versions change.
const CACHE = "panna-v2";
const FILES = ["./", "css/app.css", "css/doc.css", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "sample.md", ...["app", "ui", "icons", "tools", "core", "lib", "dompdf", "render", "convert", "pdfops", "files", "editor", "photo", "slugs", "textools"].map(f => `js/${f}.js`), ...["sans", "sans-b", "sans-i", "sans-bi", "mono", "mono-b", "mono-i", "mono-bi", "serif", "serif-b", "serif-i", "serif-bi", "office", "office-b", "office-i", "office-bi", "deva", "deva-b"].map(f => `fonts/${f}.ttf`), "fonts/anek.woff2", "js/vendor/markdown.js", "js/vendor/purify.js", "js/vendor/pdflib.js", "js/vendor/pdfjs/compat.js", "js/vendor/pdfjs/pdf.min.js", "js/vendor/pdfjs/pdf.worker.min.js", "js/vendor/docx.js", "js/vendor/office.js", "js/vendor/zip.js", "js/vendor/qpdf.js", "js/vendor/qpdf.wasm"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("panna-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const cached = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  const fresh = () => fetch(e.request).then(r => { if (r.ok && r.status === 200) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {})); } return r; });
  e.respondWith((/\/(vendor|fonts)\//.test(u.pathname) ? cached().then(r => r || fresh()) : fresh().catch(cached)).then(r => r || (e.request.mode === "navigate" ? Response.redirect(`${registration.scope}#/page/${u.pathname.replace(/\/$/, "").split("/").pop()}`) : Response.error())));
});
