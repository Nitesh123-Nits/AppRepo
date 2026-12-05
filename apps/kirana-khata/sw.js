// Service worker: precache the whole app so it opens and works with no internet.
// Bump VERSION on every deploy so phones pick up the new files.
const VERSION = 'kirana-v1.9.0';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './vendor/dexie.mjs',
  './js/app/backup.js',
  './js/app/backups.js',
  './js/app/catalog.js',
  './js/app/expenses.js',
  './js/app/reorder.js',
  './js/app/credit.js',
  './js/app/drive.js',
  './js/app/inventory.js',
  './js/app/pricing.js',
  './js/app/purchases.js',
  './js/app/reports.js',
  './js/app/sales.js',
  './js/app/seed.js',
  './js/app/stockOps.js',
  './js/core/backup-plan.js',
  './js/core/billing.js',
  './js/core/csv.js',
  './js/core/dates.js',
  './js/core/expenses.js',
  './js/core/fifo.js',
  './js/core/ledgers.js',
  './js/core/money.js',
  './js/core/numtext.js',
  './js/core/payments.js',
  './js/core/pin-policy.js',
  './js/core/packs.js',
  './js/core/pricing.js',
  './js/core/pdf.js',
  './js/core/reorder.js',
  './js/core/reports.js',
  './js/core/search.js',
  './js/core/statement.js',
  './js/core/stock.js',
  './js/core/units.js',
  './js/core/validation.js',
  './js/core/variants.js',
  './js/config.js',
  './js/data/db.js',
  './js/data/repos.js',
  './js/ui/app.js',
  './js/ui/auto-backup.js',
  './js/ui/bill.js',
  './js/ui/charts.js',
  './js/ui/device-storage.js',
  './js/ui/dom.js',
  './js/ui/format.js',
  './js/ui/google-drive.js',
  './js/ui/i18n.js',
  './js/ui/icons.js',
  './js/ui/invoice.js',
  './js/ui/invoice-actions.js',
  './js/ui/keypad.js',
  './js/ui/packs-ui.js',
  './js/ui/payment-details.js',
  './js/ui/pin.js',
  './js/ui/sizes-ui.js',
  './js/ui/scanner.js',
  './js/ui/shop-details.js',
  './js/ui/statement-pdf.js',
  './js/ui/store.js',
  './js/ui/screens/backup.js',
  './js/ui/screens/bills.js',
  './js/ui/screens/count.js',
  './js/ui/screens/expenses.js',
  './js/ui/screens/inventory.js',
  './js/ui/screens/more.js',
  './js/ui/screens/products.js',
  './js/ui/screens/reorder.js',
  './js/ui/screens/reports.js',
  './js/ui/screens/returns.js',
  './js/ui/screens/sale.js',
  './js/ui/screens/settings.js',
  './js/ui/screens/stockin.js',
  './js/ui/screens/suppliers.js',
  './js/ui/screens/udhaar.js',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's HTTP cache. Without it, files fetched in the last few minutes
  // (GitHub Pages allows 10) come back stale, and the new version's cache mixes old and new modules.
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // App navigation: always serve the cached shell (offline-first single-page app).
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./index.html').then((r) => r || fetch(req)));
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
