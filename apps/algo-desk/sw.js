// AlgoDesk service worker: app shell cache-first (works offline), candle data always from the network.
const V = 'algodesk-v2';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/inter.woff2', 'js/universe.js', 'js/engine.js', 'js/data.js', 'js/runtime.js', 'js/chart.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // market data: straight to network
  // network-first for the shell so updates land quickly; cache as offline fallback
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});
