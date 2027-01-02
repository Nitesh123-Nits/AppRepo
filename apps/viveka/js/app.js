import { html, paint, toast } from './ui/html.js';
import { icon, logo } from './ui/art.js';
import { store } from './data/store.js';
import { content } from './data/content.js';
import { api } from './data/api.js';
import * as v from './ui/views.js';
import { playerView } from './ui/player.js';
import { coachView, arenaView, debateView } from './ui/talk.js';

const ROUTES = [
  ['', v.todayView], ['train', v.trainView], ['m/:id', v.moduleView], ['biases', v.biasesView], ['bias/:id', v.biasView], ['methods', v.methodsView], ['method/:id', v.methodView],
  ['decide', v.decideView], ['scenarios', v.scenariosView], ['scenarios/:id', v.scenariosView], ['creative', v.creativeView], ['systems', v.systemsView], ['model/:id', v.modelView],
  ['library', v.libraryView], ['article/:id', v.articleView], ['fallacies', v.fallaciesView], ['saved', v.savedView], ['search', v.searchView], ['path', v.pathView], ['level/:id', v.levelView], ['lesson/:id', v.lessonView],
  ['progress', v.progressView], ['reports', v.reportsView], ['patterns', v.patternsView], ['journal', v.journalView], ['entry/:id', v.entryView], ['note', v.noteView], ['note/:id', v.noteView], ['settings', v.settingsView],
  ['coach', coachView], ['arena', arenaView], ['debate/:id', debateView], ['play/:kind/:id', v.playLink], ['session', playerView],
].map(([path, view]) => [new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`), view]);
const TABS = [['today', '#/', 'Today'], ['train', '#/train', 'Practise'], ['coach', '#/coach', 'Coach'], ['path', '#/path', 'Path'], ['progress', '#/progress', 'Progress']];

const app = document.getElementById('app');
let view = null, previous = null;
const routeOf = () => decodeURIComponent(location.hash.replace(/^#\/?/, ''));

function render() {
  const route = routeOf(), same = route === previous, y = scrollY;
  view?.leave?.();
  const [match, make] = ROUTES.map(([re, f]) => [re.exec(route), f]).find(([m]) => m) ?? [null, null];
  view = make ? make(...match.slice(1)) : { title: 'Not found', body: html`<h1>This page does not exist</h1><p class="intro">The link may be old.</p><a class="btn" href="#/">Go to today</a>` };
  if (!route.startsWith('play/') && route !== 'session') { try { sessionStorage.setItem('viveka.from', `#/${route}`); } catch { /* private mode */ } }
  document.title = `${view.title} | Viveka`;
  app.className = view.focus ? 'focus' : '';
  paint(app, html`<main id="main" tabindex="-1"><div class="top"><a class="brand" href="#/">${logo()}Viveka</a><a class="iconbtn" href="#/search" aria-label="Search">${icon('search')}</a><a class="iconbtn" href="#/settings" aria-label="Settings">${icon('settings')}</a></div>${store.error ? html`<p class="note" role="alert">${store.error}</p>` : ''}<div id="view">${view.body}</div></main>
    <nav class="tabs" aria-label="Main"><a class="brand side" style="position:absolute;top:26px;left:22px;display:${matchMedia('(min-width: 900px)').matches ? 'flex' : 'none'};font-size:1.25rem;color:var(--ink);background:none" href="#/">${logo()}Viveka</a>${TABS.map(([id, href, name]) => html`<a href="${href}" ${view.tab === id ? html`aria-current="page"` : ''}>${icon(id)}${name}</a>`)}</nav>`);
  view.mounted?.(document.getElementById('view'));
  if (!same) { scrollTo(0, 0); if (previous !== null) document.getElementById('main').focus({ preventScroll: true }); } else if (route !== 'session') scrollTo(0, y);
  previous = route;
}
const root = () => document.getElementById('view');
const guard = work => Promise.resolve().then(work).catch(e => { console.error(e); toast('Something went wrong. Your saved work is safe. Try again.'); });
app.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && !el.disabled && view?.act?.[el.dataset.act]) { if (el.type !== 'checkbox') e.preventDefault(); guard(() => view.act[el.dataset.act](el, root())); } });
app.addEventListener('input', e => { if (e.target.dataset.input) view?.input?.(e.target, root()); });
app.addEventListener('change', e => { if (e.target.dataset.file !== undefined && e.target.files.length) guard(() => view?.file?.(e.target)); });
app.addEventListener('submit', e => { if (e.target.dataset.form) { e.preventDefault(); guard(() => view?.submit?.(e.target, e)); } });
app.addEventListener('keydown', e => view?.keydown?.(e));
addEventListener('hashchange', () => guard(render));
matchMedia('(min-width: 900px)').addEventListener('change', () => { if (routeOf() !== 'session') render(); });

/** Syncs quietly when the app opens, returns to the front or has new work to send. */
let syncing = false, timer;
async function syncQuietly() { if (syncing || !api.signedIn() || !navigator.onLine) return; syncing = true; try { await api.sync(); } catch (e) { console.info('Sync postponed:', e.message); } syncing = false; }
store.listeners.add(() => { if (!syncing) { clearTimeout(timer); timer = setTimeout(syncQuietly, 15000); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { syncQuietly(); if (routeOf() === '') render(); } });

async function boot() {
  try { await Promise.all([store.load(), content.load()]); }
  catch (e) { console.error(e); paint(document.getElementById('main'), html`<div class="loading"><h1>The exercises could not be loaded</h1><p class="intro" style="margin-inline:auto">Check your connection and try again.</p><button class="btn" id="retry">Try again</button></div>`); document.getElementById('retry').onclick = () => location.reload(); return; }
  v.setTheme(store.settings.theme); render();
  content.loadExtra().catch(e => console.info('No extra content:', e.message)); syncQuietly();
  globalThis.Capacitor?.Plugins?.App?.addListener?.('backButton', () => { const r = routeOf(); if (r === '') globalThis.Capacitor.Plugins.App.exitApp(); else if (r === 'session') document.querySelector('[data-act="close"]')?.click(); else history.back(); });
  if ('serviceWorker' in navigator && !globalThis.Capacitor?.isNativePlatform?.() && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(e => console.info('Offline mode unavailable:', e.message));
}
boot();
