// PIN security: app lock, PIN for Reports/Settings, and a fresh PIN for every critical action.
// The PIN is a salted SHA-256 hash, kept on this phone only (never in backups).
// Wrong PINs slow down: after 5 misses the pad waits 30 s, doubling up to 15 min.

import { h, sheet } from './dom.js';
import { t } from './i18n.js';
import { store, setSetting } from './store.js';
import { penaltyMs } from '../core/pin-policy.js';

let unlockedUntil = 0;
const SESSION_MS = 10 * 60 * 1000;

async function hash(pin, salt) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const pinEnabled = () => !!store.settings.pinHash;
export const isUnlocked = () => !pinEnabled() || Date.now() < unlockedUntil;
export const appLockOn = () => pinEnabled() && store.settings.appLock !== false;
export const actionsProtected = () => pinEnabled() && store.settings.protectActions !== false;
export const lockAfterMs = () => (store.settings.lockAfterMin ?? 1) * 60 * 1000;

/** Milliseconds until the next try is allowed (0 = now). */
export function waitMs(now = Date.now()) {
  return Math.max(0, (store.settings.pinLockedUntil ?? 0) - now);
}

/** Check a PIN, counting misses. Returns true / false. */
async function checkPin(pin, { session = true } = {}) {
  if ((await hash(pin, store.settings.pinSalt)) === store.settings.pinHash) {
    if (store.settings.pinFails) await setSetting('pinFails', 0);
    // Opening the app does not open Reports/Settings: the owner can unlock and hand the phone
    // to a helper for billing without showing profit.
    if (session) unlockedUntil = Date.now() + SESSION_MS;
    return true;
  }
  const fails = (store.settings.pinFails ?? 0) + 1;
  await setSetting('pinFails', fails);
  const p = penaltyMs(fails);
  if (p) await setSetting('pinLockedUntil', Date.now() + p);
  return false;
}

const fmtWait = (ms) => {
  const s = Math.ceil(ms / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`;
};

/** Dots + keypad. onPin(pin) is called with 4 digits; returns a Promise<string|null> message to show. */
function padView({ title, subtitle, onPin, onCancel, extra, note = '' }) {
  let pin = '';
  let busy = false;
  const dots = h('div', { class: 'pin-dots' });
  const msg = h('p', { class: 'small neg', style: 'text-align:center;min-height:20px;margin:0' }, note);
  const keys = h('div', { class: 'keypad' });
  let timer = null;
  const renderDots = () => dots.replaceChildren(...[0, 1, 2, 3].map((i) => h('i', { class: i < pin.length ? 'on' : '' })));
  const tick = () => {
    const w = waitMs();
    keys.classList.toggle('disabled', w > 0);
    if (w > 0) { msg.textContent = `${t('tooManyTries')} ${fmtWait(w)}`; timer = setTimeout(tick, 500); } else if (timer) { msg.textContent = ''; timer = null; }
  };
  const key = async (k) => {
    if (busy || waitMs() > 0) return;
    if (k === '⌫') pin = pin.slice(0, -1);
    else if (pin.length < 4) pin += k;
    renderDots();
    if (pin.length === 4) {
      busy = true;
      const entered = pin;
      await new Promise((r) => setTimeout(r, 120));
      const problem = await onPin(entered);
      pin = ''; busy = false; renderDots();
      if (problem) { msg.textContent = problem; dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake'); navigator.vibrate?.(80); }
      tick();
    }
  };
  keys.append(...['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k) =>
    k ? h('button', { type: 'button', 'aria-label': k === '⌫' ? 'Delete' : k, onclick: () => key(k) }, k) : h('span')));
  renderDots();
  tick();
  return h('div', {},
    h('h3', { style: 'text-align:center' }, title),
    subtitle ? h('p', { class: 'muted small', style: 'text-align:center;margin:0 0 4px' }, subtitle) : null,
    dots, msg, keys,
    extra ?? null,
    onCancel ? h('div', { class: 'actions' }, h('button', { class: 'btn soft', onclick: onCancel }, t('cancel'))) : null);
}

/** Bottom-sheet PIN check. Resolves true when the right PIN is entered. */
function askPin(title, subtitle) {
  return sheet((close) => padView({
    title, subtitle,
    onPin: async (p) => ((await checkPin(p)) ? (close(true), null) : t('wrongPin')),
    onCancel: () => close(false),
  })).then(Boolean);
}

/** For Reports, Settings and profit: asks once, then stays open for 10 minutes. */
export async function requirePin() {
  if (isUnlocked()) return true;
  return askPin(t('enterPin'), '');
}

/**
 * For critical actions (erase data, restore, undo a bill, stock changes, deletions):
 * asks every time when a PIN is set, even if the app was just unlocked.
 */
export async function confirmCritical(what) {
  if (!actionsProtected()) return true;
  return askPin(t('pinForAction'), what);
}

// ---------- full-screen app lock ----------

let lockEl = null;
let lockPromise = Promise.resolve();
let hiddenAt = null;
export const isLocked = () => !!lockEl;
/** Resolves once the lock screen (if any) is gone. */
export const whenUnlocked = () => lockPromise;

/** Cover the app until the right PIN is entered. No cancel. */
export function lockNow() {
  if (!appLockOn() || lockEl) return Promise.resolve();
  unlockedUntil = 0;
  lockPromise = new Promise((resolve) => {
    // everything else on the page, including screens added while locked, can't be reached
    const block = () => [...document.body.children].forEach((el) => { if (el !== lockEl) el.setAttribute('inert', ''); });
    const watcher = new MutationObserver(block);
    const box = h('div', { class: 'lock-box' });
    lockEl = h('div', { class: 'lock-screen', role: 'dialog', 'aria-modal': 'true' }, box);
    const done = () => {
      watcher.disconnect();
      lockEl.remove(); lockEl = null;
      document.querySelectorAll('body > [inert]').forEach((el) => el.removeAttribute('inert'));
      resolve();
    };
    const showPad = () => box.replaceChildren(
      h('div', { class: 'lock-logo' }, '🔒'),
      h('div', { class: 'lock-shop' }, store.settings.shopName || t('appName')),
      padView({
        title: t('enterPinToOpen'),
        onPin: async (p) => ((await checkPin(p, { session: false })) ? (done(), null) : t('wrongPin')),
        extra: h('button', { class: 'btn ghost block', style: 'margin-top:8px', onclick: showForgot }, t('forgotPin')),
      }));
    const showForgot = () => {
      const input = h('input', { class: 'input', autocapitalize: 'characters', autocomplete: 'off', placeholder: 'ERASE' });
      const err = h('div', { class: 'err' });
      box.replaceChildren(
        h('h3', {}, t('forgotPinTitle')),
        h('p', { class: 'small' }, t('forgotPinText')),
        h('label', { class: 'field' }, h('span', {}, t('typeEraseToConfirm')), input),
        err,
        h('div', { class: 'actions' },
          h('button', { class: 'btn soft', onclick: showPad }, t('back')),
          h('button', { class: 'btn danger', onclick: async () => {
            if (input.value.trim().toUpperCase() !== 'ERASE') { err.textContent = t('typeEraseToConfirm'); return; }
            const { resetBusinessData } = await import('../app/backup.js');
            await resetBusinessData();
            for (const k of ['pinHash', 'pinSalt', 'pinFails', 'pinLockedUntil']) await setSetting(k, null);
            location.reload();
          } }, t('eraseAndStart'))));
    };
    showPad();
    document.body.append(lockEl);
    block();
    watcher.observe(document.body, { childList: true });
  });
  return lockPromise;
}

/** Lock on open, and again when the app comes back after `lockAfterMin`. */
export function startAppLock() {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt != null && Date.now() - hiddenAt >= lockAfterMs()) lockNow();
    hiddenAt = null;
  });
  return lockNow();
}

// ---------- set / change / remove ----------

function newPinTwice() {
  return sheet((close) => {
    let first = null;
    const body = h('div');
    const step = (note = '') => body.replaceChildren(padView({
      title: first ? t('confirmPin') : t('newPin'),
      subtitle: first ? '' : t('newPinHint'),
      note,
      onPin: async (p) => {
        if (!first) { first = p; step(); return null; }
        if (p !== first) { first = null; step(t('pinMismatch')); return null; }
        close(p); return null;
      },
      onCancel: () => close(null),
    }));
    step();
    return body;
  });
}

async function savePin(pin) {
  const salt = crypto.getRandomValues(new Uint32Array(2)).join('-');
  await setSetting('pinSalt', salt);
  await setSetting('pinHash', await hash(pin, salt));
  await setSetting('pinFails', 0);
  unlockedUntil = Date.now() + SESSION_MS;
}

export async function setNewPin() {
  const pin = await newPinTwice();
  if (!pin) return false;
  await savePin(pin);
  return true;
}

export async function changePin() {
  if (!(await askPin(t('enterCurrentPin'), ''))) return false;
  const pin = await newPinTwice();
  if (!pin) return false;
  await savePin(pin);
  return true;
}

export async function removePin() {
  if (!(await askPin(t('enterCurrentPin'), t('removePin')))) return false;
  await setSetting('pinHash', null);
  await setSetting('pinSalt', null);
  return true;
}
