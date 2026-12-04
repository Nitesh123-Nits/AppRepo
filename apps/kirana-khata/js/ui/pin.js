// Optional PIN for reports and settings. Stored as a salted SHA-256 hash.
import { h, sheet } from './dom.js';
import { t } from './i18n.js';
import { store, setSetting } from './store.js';

let unlockedUntil = 0;
const SESSION_MS = 10 * 60 * 1000;

async function hash(pin, salt) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const pinEnabled = () => !!store.settings.pinHash;
export const isUnlocked = () => !pinEnabled() || Date.now() < unlockedUntil;

function pinPad(title, subtitle) {
  return sheet((close) => {
    let pin = '';
    const dots = h('div', { class: 'pin-dots' });
    const render = () => dots.replaceChildren(...[0, 1, 2, 3].map((i) => h('i', { class: i < pin.length ? 'on' : '' })));
    const key = (k) => {
      if (k === '⌫') pin = pin.slice(0, -1);
      else if (pin.length < 4) pin += k;
      render();
      if (pin.length === 4) setTimeout(() => close(pin), 120);
    };
    render();
    return h('div', {},
      h('h3', { style: 'text-align:center' }, title),
      subtitle ? h('p', { class: 'muted small', style: 'text-align:center' }, subtitle) : null,
      dots,
      h('div', { class: 'keypad' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k) =>
        k ? h('button', { type: 'button', onclick: () => key(k) }, k) : h('span'))),
      h('div', { class: 'actions' }, h('button', { class: 'btn soft', onclick: () => close(null) }, t('cancel'))));
  });
}

/** Ask for the PIN if one is set. Resolves true when access is allowed. */
export async function requirePin() {
  if (isUnlocked()) return true;
  for (let attempt = 0; attempt < 3; attempt++) {
    const pin = await pinPad(t('enterPin'), attempt ? t('wrongPin') : '');
    if (pin == null) return false;
    if ((await hash(pin, store.settings.pinSalt)) === store.settings.pinHash) {
      unlockedUntil = Date.now() + SESSION_MS;
      return true;
    }
  }
  return false;
}

export async function setNewPin() {
  const a = await pinPad(t('newPin'));
  if (!a) return false;
  const b = await pinPad(t('confirmPin'));
  if (a !== b) return null;
  const salt = crypto.getRandomValues(new Uint32Array(2)).join('-');
  await setSetting('pinSalt', salt);
  await setSetting('pinHash', await hash(a, salt));
  unlockedUntil = Date.now() + SESSION_MS;
  return true;
}

export async function removePin() {
  if (!(await requirePin())) return false;
  await setSetting('pinHash', null);
  await setSetting('pinSalt', null);
  return true;
}
