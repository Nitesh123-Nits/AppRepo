// Tiny DOM helpers: element builder, sheets, dialogs, toasts. No framework.

import { t } from './i18n.js';

/**
 * h('div', {class: 'x', onclick: fn}, 'text', child)
 * Props starting with "on" become listeners; `html` sets innerHTML (only for trusted strings
 * such as icons); everything else is an attribute. Strings are inserted as text, never HTML.
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function mount(el, ...children) {
  el.replaceChildren();
  append(el, children);
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

export function debounce(fn, ms = 150) {
  let id;
  return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); };
}

let toastTimer;
export function toast(message, kind = '') {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const el = h('div', { class: `toast ${kind}`, role: 'status' }, message);
  document.body.append(el);
  toastTimer = setTimeout(() => el.remove(), kind === 'error' ? 4000 : 2400);
}

export function showError(err) {
  console.error(err);
  toast(err?.message || String(err), 'error');
}

const openSheets = [];
// history.back() is asynchronous. If a sheet opens while a back is still pending, its pushState
// would race the traversal and a later close could walk off the page. So pushes wait until
// every pending back has produced its popstate.
let pendingBacks = 0;
let waiters = [];
function flushWaiters() {
  const w = waiters;
  waiters = [];
  w.forEach((fn) => fn());
}
let lastBackAt = 0;
function goBack(n = 1) {
  pendingBacks++;
  lastBackAt = Date.now();
  if (n === 1) history.back(); else history.go(-n);
  // Safety net in case the browser never fires popstate (e.g. no history to go back to).
  setTimeout(() => {
    if (pendingBacks > 0 && Date.now() - lastBackAt >= 1500) { pendingBacks = 0; flushWaiters(); }
  }, 1500);
}
/** Run fn once every pending history.back() from closing sheets has landed. */
export function whenSettled(fn) {
  if (pendingBacks > 0) waiters.push(fn); else fn();
}

/**
 * Bottom sheet. `build(close)` returns the content; close(value) resolves the promise.
 * The Android back button and a backdrop tap close it with null.
 */
export function sheet(build, { dismissible = true } = {}) {
  return new Promise((resolve) => {
    let done = false;
    let pushed = false;
    const finish = (value, fromPop) => {
      if (done) return;
      done = true;
      backdrop.remove();
      const i = openSheets.indexOf(entry);
      if (i >= 0) openSheets.splice(i, 1);
      if (!fromPop && pushed) goBack();
      resolve(value);
    };
    const close = (value = null) => finish(value, false);
    const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'grab' }));
    const backdrop = h('div', { class: 'backdrop' }, panel);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop && dismissible) close(null); });
    const entry = { finish, dismissible, isPushed: () => pushed };
    openSheets.push(entry);
    whenSettled(() => {
      if (done) return;
      history.pushState({ sheet: true }, '');
      pushed = true;
    });
    append(panel, [build(close)]);
    document.body.append(backdrop);
    panel.querySelector('[autofocus]')?.focus();
  });
}

/** Android back button closes the top sheet instead of leaving the screen. */
window.addEventListener('popstate', (e) => {
  if (pendingBacks > 0) {
    pendingBacks--;
    e.stopImmediatePropagation();
    if (pendingBacks === 0) flushWaiters();
    return;
  }
  const top = openSheets.at(-1);
  if (!top) return;
  e.stopImmediatePropagation();
  if (top.dismissible) top.finish(null, true);
  else history.pushState({ sheet: true }, '');
});

export const hasOpenSheet = () => openSheets.length > 0;

export function closeAllSheets() {
  const n = openSheets.filter((s) => s.isPushed()).length;
  while (openSheets.length) openSheets.at(-1).finish(null, true);
  if (n) goBack(n);
}

export function confirmDialog({ title, message, okText = t('yes'), cancelText = t('cancel'), danger = false }) {
  return sheet((close) => h('div', {},
    h('h3', {}, title),
    message ? h('p', { class: 'muted', style: 'white-space:pre-line' }, message) : null,
    h('div', { class: 'actions' },
      h('button', { class: 'btn soft', onclick: () => close(false) }, cancelText),
      h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onclick: () => close(true) }, okText)),
  )).then((v) => v === true);
}

/**
 * Live "= ₹4.50/pcs" line under a money input, so a misread number (comma vs point) is seen at once.
 * suffix: () => string such as "/pcs"; parse: text -> paise (NaN when invalid).
 */
export function moneyHint(input, { parse, format, suffix = () => '', invalidText }) {
  const el = h('div', { class: 'hint bold', 'aria-live': 'polite' });
  const update = () => {
    const v = input.value.trim();
    if (!v) { el.textContent = ''; return; }
    const p = parse(v);
    el.textContent = Number.isFinite(p) ? `= ${format(p)}${suffix()}` : `⚠ ${invalidText}`;
    el.classList.toggle('neg', !Number.isFinite(p));
  };
  input.addEventListener('input', update);
  update();
  el.refresh = update;
  return el;
}

export function field(label, input, { error, hint } = {}) {
  return h('label', { class: 'field' }, h('span', {}, label), input,
    error ? h('div', { class: 'err' }, error) : null,
    hint ? (hint instanceof Node ? hint : h('div', { class: 'hint' }, hint)) : null);
}

export function seg(options, value, onChange) {
  const wrap = h('div', { class: 'seg', role: 'group' });
  const render = (v) => {
    wrap.replaceChildren(...options.map(([val, label]) => h('button', {
      type: 'button', 'aria-pressed': String(val === v), onclick: () => { render(val); onChange(val); },
    }, label)));
  };
  render(value);
  return wrap;
}

export function chips(options, value, onChange) {
  const wrap = h('div', { class: 'chips', role: 'group' });
  const render = (v) => {
    wrap.replaceChildren(...options.map(([val, label, count]) => h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(val === v), onclick: () => { render(val); onChange(val); },
    }, label, count != null ? h('span', { class: 'count' }, count) : null)));
  };
  render(value);
  return wrap;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** True inside the Android app built from AppRepo (Capacitor adds "nkApp" to the user agent). */
export const IS_NATIVE = /nkApp/.test(navigator.userAgent);

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/** Share a file through the Android share sheet, or download it if sharing isn't available. */
export async function shareOrDownload(blob, filename, title) {
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem && cap.Plugins?.Share) {
    // Native app: the WebView can't download, so write to the cache and open the share sheet.
    const { uri } = await cap.Plugins.Filesystem.writeFile({ path: filename, data: await blobToBase64(blob), directory: 'CACHE' });
    try {
      await cap.Plugins.Share.share({ title, url: uri, dialogTitle: title });
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
    }
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}

export function pickFile(accept) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, class: 'hidden' });
    input.addEventListener('change', () => { resolve(input.files[0] ?? null); input.remove(); });
    document.body.append(input);
    input.click();
  });
}
