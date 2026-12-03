/* Shared helpers: storage, sheet modal, toast, tabs, backup, PWA */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const isoDate = d => { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const today = () => isoDate(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T00:00'); d.setDate(d.getDate() + n); return isoDate(d); };
const fmtDate = s => s ? new Date(s + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtShort = s => s ? new Date(s + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
const monthKey = s => (s || today()).slice(0, 7);
const monthLabel = k => new Date(k + '-01T00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
const inr = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');
const inrShort = n => { n = +n || 0; const a = Math.abs(n), s = n < 0 ? '-' : ''; return s + '₹' + (a >= 1e7 ? (a / 1e7).toFixed(2) + ' Cr' : a >= 1e5 ? (a / 1e5).toFixed(2) + ' L' : a >= 1e3 ? (a / 1e3).toFixed(1) + 'K' : Math.round(a)); };
const tagsOf = s => String(s || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
const opts = (list, sel) => list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(l)}</option>`; }).join('');

function makeStore(key, defaults) {
  return {
    key,
    load() { try { const raw = JSON.parse(localStorage.getItem(key)); return Object.assign(structuredClone(defaults), raw || {}); } catch (e) { return structuredClone(defaults); } },
    save(d) { try { localStorage.setItem(key, JSON.stringify(d)); } catch (e) { toast('Storage full — export a backup'); } }
  };
}
/* Read another app's data (all apps share the github.io origin) */
function peek(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }

function toast(m) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.append(t); }
  t.textContent = m; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1900);
}

function ensureSheet() {
  if ($('.sheet')) return;
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.onclick = closeSheet;
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog');
  document.body.append(bg, sh);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
}
/** Open a bottom sheet. With onSubmit it renders a form; returns the sheet element. */
function sheet(title, html, { onSubmit, onDelete, submitText = 'Save', closeText } = {}) {
  ensureSheet();
  const sh = $('.sheet');
  const actions = onSubmit
    ? `${onDelete ? '<button type="button" class="btn danger" data-del>Delete</button>' : ''}<button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">${esc(submitText)}</button>`
    : `<button type="button" class="btn" data-close>${esc(closeText || 'Close')}</button>`;
  sh.innerHTML = `<div class="grab"></div><h3>${esc(title)}</h3><form novalidate>${html}<div class="actions">${actions}</div></form>`;
  const form = $('form', sh);
  form.onsubmit = e => {
    e.preventDefault();
    if (!onSubmit) return closeSheet();
    const req = $$('[required]', form).find(i => !String(i.value).trim());
    if (req) { req.focus(); toast('Please fill the required field'); return; }
    const data = Object.fromEntries(new FormData(form));
    if (onSubmit(data, form) !== false) closeSheet();
  };
  $$('[data-close]', sh).forEach(b => b.onclick = closeSheet);
  const del = $('[data-del]', sh);
  if (del) del.onclick = () => { if (confirm('Delete this permanently?')) { onDelete(); closeSheet(); } };
  sh.scrollTop = 0;
  requestAnimationFrame(() => { $('.sheet-bg').classList.add('on'); sh.classList.add('on'); });
  return sh;
}
function closeSheet() { $('.sheet')?.classList.remove('on'); $('.sheet-bg')?.classList.remove('on'); }

function download(name, text, type = 'application/json') {
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem) { // native phone app: write to cache, then share sheet
    const b64 = btoa(unescape(encodeURIComponent(text)));
    cap.Plugins.Filesystem.writeFile({ path: name, data: b64, directory: 'CACHE' })
      .then(r => cap.Plugins.Share.share({ title: name, url: r.uri, dialogTitle: 'Save or send ' + name }))
      .catch(() => toast('Could not export file'));
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function pickFile(accept, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = accept;
  i.onchange = () => { const f = i.files[0]; if (f) f.text().then(cb); }; i.click();
}
function pickJSON(cb) { pickFile('.json,application/json', t => { try { cb(JSON.parse(t)); } catch (e) { toast('Invalid JSON file'); } }); }
async function copy(t) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  toast('Copied to clipboard');
}

/** Backup sheet: export / import / reset for a store */
function backupSheet(appName, store, getState, setState, extraHTML = '') {
  const sh = sheet('Data & backup', `
    <p class="muted small" style="margin-bottom:14px">Everything is stored only on this device (browser storage). Export a backup regularly — especially before clearing browser data or switching phones.</p>
    <div class="grid" style="gap:8px">
      <button type="button" class="btn primary" data-exp>⬇️ Export backup (.json)</button>
      <button type="button" class="btn" data-imp>⬆️ Import backup</button>
      ${extraHTML}
      <button type="button" class="btn danger" data-reset>Reset all data</button>
    </div>`);
  $('[data-exp]', sh).onclick = () => { download(`${appName}-backup-${today()}.json`, JSON.stringify(getState(), null, 2)); toast('Backup downloaded'); };
  $('[data-imp]', sh).onclick = () => pickJSON(d => { if (confirm('Replace current data with this backup?')) { setState(Object.assign(store.load(), d)); toast('Backup restored'); closeSheet(); } });
  $('[data-reset]', sh).onclick = () => { if (confirm('Erase ALL data in this app? This cannot be undone.')) { localStorage.removeItem(store.key); setState(store.load()); closeSheet(); toast('Reset done'); } };
  return sh;
}

/** Bottom tab router */
function tabs(onChange) {
  const go = t => {
    $$('nav.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'view-' + t));
    history.replaceState(null, '', '#' + t); window.scrollTo(0, 0); onChange && onChange(t);
  };
  $$('nav.tabs button').forEach(b => b.onclick = () => go(b.dataset.tab));
  const h = location.hash.slice(1);
  go($('#view-' + h) ? h : $('nav.tabs button').dataset.tab);
  return go;
}

/** SVG donut. parts: [{label, value, color}] */
function donut(parts, size = 150, stroke = 22, center = '') {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  let off = 0;
  const arcs = parts.filter(p => p.value > 0).map(p => {
    const len = p.value / total * c, a = `<circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${p.color}" stroke-width="${stroke}" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}"/>`;
    off += len; return a;
  }).join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex:none"><g transform="rotate(-90 ${size / 2} ${size / 2})"><circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="${stroke}"/>${arcs}</g><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="#e9ecf3" font-weight="800" font-size="15">${esc(center)}</text></svg>`;
}
/** SVG area/line chart. points: [{label, value}] */
function lineChart(points, h = 140, color = 'var(--acc2)') {
  if (points.length < 2) return '<div class="muted small" style="padding:20px 0;text-align:center">Not enough history yet — it builds up month by month.</div>';
  const w = 600, pad = 18, vals = points.map(p => p.value), min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const xy = points.map((p, i) => [pad + i * (w - 2 * pad) / (points.length - 1), h - pad - (p.value - min) / span * (h - 2 * pad)]);
  const d = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const gid = 'g' + uid();
  return `<svg viewBox="0 0 ${w} ${h + 18}" width="100%" style="display:block"><defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
  <path d="${d} L${xy.at(-1)[0]} ${h} L${xy[0][0]} ${h} Z" fill="url(#${gid})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
  ${xy.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${color}"/>${(points.length <= 8 || i % Math.ceil(points.length / 6) === 0 || i === points.length - 1) ? `<text x="${p[0]}" y="${h + 14}" fill="#8a92a6" font-size="11" text-anchor="middle">${esc(points[i].label)}</text>` : ''}`).join('')}</svg>`;
}
const PALETTE = ['#8b5cf6', '#22d3ee', '#f59e0b', '#10b981', '#ef4444', '#ec4899', '#3b82f6', '#84cc16', '#f97316', '#14b8a6', '#a855f7', '#eab308'];

/* Native shell (nk Suite on Android/iOS/Windows/macOS) — detected via user agent suffix */
const IS_SUITE = /nkSuite/.test(navigator.userAgent);
function suiteChrome() {
  if (!IS_SUITE) return;
  document.documentElement.classList.add('suite');
  const inToday = /\/today\//.test(location.pathname);
  const bar = $('header.top .in') || $('nav.nav');
  if (bar && !inToday) {
    const a = document.createElement('a'); a.className = 'icon-btn'; a.href = '../today/index.html'; a.title = 'Home'; a.textContent = '⌂'; a.style.color = 'inherit'; a.style.fontSize = '20px';
    bar.prepend(a);
  }
  const App = window.Capacitor?.Plugins?.App;
  if (App) App.addListener('backButton', ({ canGoBack }) => {
    if ($('.sheet.on')) return closeSheet();
    if (canGoBack) history.back();
    else if (!inToday) location.href = '../today/index.html';
    else App.exitApp();
  });
}
document.addEventListener('DOMContentLoaded', suiteChrome);

function registerSW() {
  if (IS_SUITE) return; // files are bundled inside the native app
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
}
