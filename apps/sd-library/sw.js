/* System Design Library service worker — books and reader cached for offline reading */
const PREFIX = 'sd-library-';
const CACHE = PREFIX + 'v2';
const ASSETS = ["./", "index.html", "app.js", "core.css", "core.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "lib/pdf.min.js", "lib/pdf.worker.min.js",
  "books/covers/masterbook.jpg", "books/covers/playbook.jpg", "books/covers/a-vs-b.jpg", "books/covers/architecture.jpg", "books/covers/papers.jpg", "books/covers/database-notes.jpg", "books/covers/java-interview-notes.jpg", "books/covers/java-cheatsheet.jpg", "books/covers/dsa-patterns.jpg", "books/covers/ai-glossary.jpg", "books/covers/behavioral.jpg"];
// PDFs are cached the first time each book is opened, then read offline.
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(x => x.startsWith(PREFIX) && x !== CACHE).map(x => caches.delete(x)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Books and pdf.js: cache-first (large, rarely change). Everything else: network-first.
  if (/\/(books|lib)\//.test(url.pathname)) {
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return res; })));
    return;
  }
  e.respondWith(
    fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
