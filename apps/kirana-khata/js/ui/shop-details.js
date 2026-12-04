// Shop name, phone and address: printed on every bill, invoice and statement.
// UPI IDs and QR codes are separate (Settings → Payment details) and shared only when chosen.
import { h, sheet, field, toast } from './dom.js';
import { t } from './i18n.js';
import { store, setSetting } from './store.js';
import { normalizeIndianPhone } from '../core/ledgers.js';

export const hasShopName = () => !!store.settings.shopName?.trim();

/** Resolves true when saved. */
export function shopDetailsSheet({ intro = true } = {}) {
  const s = store.settings;
  return sheet((close) => {
    const name = h('input', { class: 'input', value: s.shopName ?? '', placeholder: 'Sharma Kirana Store', autocomplete: 'organization', autofocus: true });
    const phone = h('input', { class: 'input', type: 'tel', inputmode: 'tel', value: s.shopPhone ?? '' });
    const address = h('input', { class: 'input', value: s.shopAddress ?? '', placeholder: t('addressPlaceholder') });
    const err = h('div', { class: 'err' });
    return h('form', { onsubmit: async (e) => {
      e.preventDefault();
      if (!name.value.trim()) { err.textContent = t('shopNameRequired'); name.focus(); return; }
      if (phone.value.trim() && !normalizeIndianPhone(phone.value)) { err.textContent = t('phoneInvalid'); return; }
      await setSetting('shopName', name.value.trim());
      await setSetting('shopPhone', phone.value.trim());
      await setSetting('shopAddress', address.value.trim());
      toast(t('saved'), 'ok');
      close(true);
    } },
    h('h3', {}, t('shopDetailsTitle')),
    intro ? h('p', { class: 'muted small' }, t('shopDetailsIntro')) : null,
    field(t('shopName'), name),
    field(t('phone'), phone),
    field(t('address'), address),
    h('p', { class: 'small muted' }, t('upiLaterHint')),
    err,
    h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'btn soft', onclick: () => close(false) }, t('later')),
      h('button', { type: 'submit', class: 'btn primary' }, t('save'))));
  }).then((v) => v === true);
}
