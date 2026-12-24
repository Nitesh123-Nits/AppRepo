// App shell and content: network first so new notes arrive, cache as fallback so everything works offline.
const CACHE = 'bookshelf-v1';
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(['./', 'manifest.webmanifest', 'icon.svg', 'content/library.json']);
  const lib = await (await cache.match('content/library.json')).json();
  await cache.addAll(lib.books.map(b => `content/books/${b.id}.json`));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('bookshelf-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) ?? (e.request.mode === 'navigate' ? cache.match('./') : Response.error());
    }
  })());
});
