// App shell: header, bottom navigation, hash router, onboarding, service worker.

import { h, mount, toast, showError, sheet, confirmDialog, IS_NATIVE, hasOpenSheet, whenSettled } from './dom.js';
import { t, setLang, getLang } from './i18n.js';
import { icon } from './icons.js';
import { store, loadSettings, setSetting, refresh } from './store.js';
import { requirePin, pinEnabled, startAppLock, isLocked, whenUnlocked } from './pin.js';
import { db } from '../data/db.js';
import { seedDemo } from '../app/seed.js';
import { shopDetailsSheet } from './shop-details.js';
import { startAutoBackup } from './auto-backup.js';

const routes = {
  sale: { tab: 'sale', load: () => import('./screens/sale.js'), title: 'quickSale' },
  stockin: { tab: 'stockin', load: () => import('./screens/stockin.js'), title: 'stockIn' },
  inventory: { tab: 'inventory', load: () => import('./screens/inventory.js'), title: 'inventory' },
  count: { tab: 'inventory', load: () => import('./screens/count.js'), title: 'stockCount' },
  udhaar: { tab: 'udhaar', load: () => import('./screens/udhaar.js'), title: 'udhaar' },
  more: { tab: 'more', load: () => import('./screens/more.js'), title: 'more' },
  products: { tab: 'more', load: () => import('./screens/products.js'), title: 'products' },
  reports: { tab: 'more', load: () => import('./screens/reports.js'), title: 'reports', pin: true },
  returns: { tab: 'more', load: () => import('./screens/returns.js'), title: 'returns' },
  suppliers: { tab: 'more', load: () => import('./screens/suppliers.js'), title: 'suppliers' },
  bills: { tab: 'more', load: () => import('./screens/bills.js'), title: 'bills' },
  expenses: { tab: 'more', load: () => import('./screens/expenses.js'), title: 'expenses' },
  reorder: { tab: 'more', load: () => import('./screens/reorder.js'), title: 'orderList' },
  backup: { tab: 'more', load: () => import('./screens/backup.js'), title: 'backup' },
  settings: { tab: 'more', load: () => import('./screens/settings.js'), title: 'settings', pin: true },
};

const tabs = [
  ['sale', 'sale', 'navSale'],
  ['stockin', 'stockin', 'navStockIn'],
  ['inventory', 'stock', 'navStock'],
  ['udhaar', 'udhaar', 'navUdhaar'],
  ['more', 'more', 'navMore'],
];

const view = h('main', { id: 'view' });
const titleEl = h('h1');
const nav = h('nav', { class: 'bottomnav', 'aria-label': 'Main' });
let cleanup = null;
let renderToken = 0;

export function go(route, params = '') {
  const target = `#/${route}${params ? `?${params}` : ''}`;
  // A sheet that just closed may still have a history.back() in flight; navigating before it lands
  // would let that back undo the navigation (the "Edit does nothing" bug). Wait for it first.
  whenSettled(() => {
    if (location.hash === target) render();
    else location.hash = target;
  });
}

export function currentParams() {
  const q = location.hash.split('?')[1] ?? '';
  return Object.fromEntries(new URLSearchParams(q));
}

function applyTheme() {
  const pref = store.settings.theme ?? 'system';
  const dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1c1f1c' : '#0e7a4b');
}

function header() {
  const themeBtn = h('button', { class: 'iconbtn', 'aria-label': t('theme'), onclick: async () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    await setSetting('theme', next);
    applyTheme();
    themeBtn.innerHTML = next === 'dark' ? icon.sun : icon.moon;
  }, html: document.documentElement.dataset.theme === 'dark' ? icon.sun : icon.moon });
  const langBtn = h('button', { class: 'iconbtn langbtn', 'aria-label': t('language'), onclick: async () => {
    const next = getLang() === 'hi' ? 'en' : 'hi';
    setLang(next);
    await setSetting('lang', next);
    langBtn.textContent = next === 'hi' ? 'EN' : 'हि';
    renderNav();
    render();
  } }, getLang() === 'hi' ? 'EN' : 'हि');
  return h('header', { class: 'topbar' }, titleEl, langBtn, themeBtn);
}

function renderNav(active) {
  const current = active ?? nav.dataset.active;
  nav.dataset.active = current;
  mount(nav, tabs.map(([route, ic, label]) => h('a', {
    class: 'navbtn', href: `#/${route}`, 'aria-current': route === current ? 'page' : null, html: icon[ic],
  }, h('span', {}, t(label)))));
}

async function render() {
  const token = ++renderToken;
  const [name] = (location.hash.replace(/^#\/?/, '') || 'sale').split('?');
  const route = routes[name] ?? routes.sale;
  await whenUnlocked(); // the lock screen already asked for the PIN
  if (token !== renderToken) return;
  if (route.pin && pinEnabled() && !(await requirePin())) {
    if (token === renderToken) go('more');
    return;
  }
  try {
    const mod = await route.load();
    if (token !== renderToken) return;
    if (typeof cleanup === 'function') cleanup();
    cleanup = null;
    titleEl.textContent = t(route.title);
    document.title = `${t(route.title)} · ${store.settings.shopName || t('appName')}`;
    renderNav(route.tab);
    view.className = '';
    view.replaceChildren();
    window.scrollTo(0, 0);
    cleanup = await mod.render(view, { params: currentParams(), go, setTitle: (s) => { titleEl.textContent = s; } });
  } catch (e) {
    // A screen module that fails to load means mixed app versions in the cache: repair, don't just toast.
    if (isModuleLoadError(e) && window.__kkRepair) window.__kkRepair(e);
    else showError(e);
  }
}

function isModuleLoadError(e) {
  return e instanceof SyntaxError || /dynamically imported module|does not provide an export|Importing a module script failed|error loading dynamically/i.test(String(e?.message ?? e));
}

async function onboarding() {
  const choice = await sheet((close) => h('div', {},
    h('h3', {}, t('welcome')),
    h('p', { class: 'muted' }, t('welcomeText')),
    h('div', { class: 'stack' },
      h('button', { class: 'btn primary block', onclick: () => close('demo') }, t('tryDemo')),
      h('button', { class: 'btn soft block', onclick: () => close('fresh') }, t('startFresh')))), { dismissible: false });
  if (choice === 'demo') {
    const progress = h('div', { class: 'big-number', style: 'text-align:center' }, '0%');
    let closeProgress;
    const done = sheet((close) => { closeProgress = close; return h('div', { style: 'text-align:center' }, h('h3', {}, t('loadingDemo')), progress); }, { dismissible: false });
    try {
      await seedDemo({ onProgress: (p) => { progress.textContent = `${p}%`; } });
      await loadSettings();
    } catch (e) { showError(e); }
    closeProgress();
    await done;
  }
  if (choice === 'fresh') await shopDetailsSheet();
  await setSetting('onboarded', true);
}

async function registerSW() {
  if (IS_NATIVE || !('serviceWorker' in navigator) || location.protocol === 'file:') return; // native app bundles its files
  try {
    // Reload only when a new version replaces a running one. On the very first visit the worker
    // claims the page too, and reloading then would wipe whatever the user is typing.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    const reg = await navigator.serviceWorker.register('./sw.js');
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', async () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          if (await confirmDialog({ title: t('updateReady'), message: t('updateReadyText'), okText: t('reload') })) {
            nw.postMessage('skipWaiting');
          }
        }
        if (nw.state === 'activated' && hadController && !reloaded) { reloaded = true; location.reload(); }
      });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  } catch (e) {
    console.warn('SW registration failed', e);
  }
}

async function requestPersistence() {
  // Ask the browser not to evict our IndexedDB under storage pressure.
  try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch { /* ignore */ }
}

export async function start() {
  try {
    await db.open();
  } catch (e) {
    document.body.textContent = `Storage is not available: ${e.message}`;
    return;
  }
  await loadSettings();
  setLang(store.settings.lang ?? 'en');
  applyTheme();
  // With the app lock on, start on Quick Sale rather than a PIN-protected screen (no double PIN).
  if (pinEnabled() && store.settings.appLock !== false) {
    const [r] = location.hash.replace(/^#\/?/, '').split('?');
    if (routes[r]?.pin) history.replaceState(history.state, '', `${location.pathname}${location.search}#/sale`);
  }
  startAppLock(); // covers the screen right away when the app lock is on
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  document.body.prepend(header(), view, nav);
  renderNav('sale');
  window.addEventListener('hashchange', render);
  // Android app: hardware back closes a sheet, then goes back a screen, then exits from Quick Sale.
  window.Capacitor?.Plugins?.App?.addListener('backButton', ({ canGoBack }) => {
    const A = window.Capacitor.Plugins.App;
    if (isLocked()) { (A.minimizeApp ?? A.exitApp).call(A); return; }
    if (hasOpenSheet() || (canGoBack && !/^#\/?(sale)?$/.test(location.hash))) history.back();
    else window.Capacitor.Plugins.App.exitApp();
  });
  if (!store.settings.onboarded && (await db.products.count()) === 0) await onboarding();
  await refresh();
  await render();
  if (/[?&]repaired=/.test(location.search)) history.replaceState(history.state, '', location.pathname + location.hash);
  registerSW();
  requestPersistence();
  startAutoBackup();
  window.addEventListener('unhandledrejection', (e) => showError(e.reason));
}

export { toast };
