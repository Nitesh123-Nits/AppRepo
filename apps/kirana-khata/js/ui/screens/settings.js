// Settings: shop details on bills, language, theme, PIN, default markup.
import { h, mount, toast, field, seg } from '../dom.js';
import { t, setLang, getLang } from '../i18n.js';
import { store, setSetting } from '../store.js';
import { pinEnabled, setNewPin, removePin } from '../pin.js';

export async function render(root, { go }) {
  const s = store.settings;
  const shopName = h('input', { class: 'input', value: s.shopName ?? '', placeholder: 'Sharma Kirana Store' });
  const shopPhone = h('input', { class: 'input', type: 'tel', value: s.shopPhone ?? '' });
  const shopAddress = h('input', { class: 'input', value: s.shopAddress ?? '' });
  const upiId = h('input', { class: 'input', value: s.upiId ?? '', placeholder: 'shop@upi', autocapitalize: 'off' });
  const gstin = h('input', { class: 'input', value: s.gstin ?? '', placeholder: '22AAAAA0000A1Z5', autocapitalize: 'characters', maxlength: 15 });
  const markup = h('input', { class: 'input', inputmode: 'decimal', value: s.defaultMarkupPct ?? 10 });
  const pinBox = h('div');

  const drawPin = () => mount(pinBox, pinEnabled()
    ? h('button', { class: 'btn block', onclick: async () => { if (await removePin()) { toast(t('pinRemoved'), 'ok'); drawPin(); } } }, t('removePin'))
    : h('button', { class: 'btn block', onclick: async () => {
      const r = await setNewPin();
      if (r === null) toast(t('pinMismatch'), 'error');
      else if (r) { toast(t('pinSet'), 'ok'); drawPin(); }
    } }, t('setPin')));
  drawPin();

  async function save() {
    const m = Number(markup.value);
    if (!(m >= 0 && m <= 200)) { toast(t('markupInvalid'), 'error'); return; }
    const g = gstin.value.trim().toUpperCase();
    if (g && !/^[0-9]{2}[A-Z0-9]{13}$/.test(g)) { toast(t('gstinInvalid'), 'error'); return; }
    await setSetting('gstin', g);
    await setSetting('shopName', shopName.value.trim());
    await setSetting('shopPhone', shopPhone.value.trim());
    await setSetting('shopAddress', shopAddress.value.trim());
    await setSetting('upiId', upiId.value.trim());
    await setSetting('defaultMarkupPct', m);
    toast(t('saved'), 'ok');
  }

  mount(root,
    h('div', { class: 'card' },
      h('h2', {}, t('shopDetails')),
      field(t('shopName'), shopName),
      field(t('phone'), shopPhone),
      field(t('address'), shopAddress),
      field(t('upiId'), upiId, { hint: t('upiHint') }),
      field(t('gstinOptional'), gstin, { hint: t('gstinHint') }),
      field(t('defaultMarkup'), markup, { hint: t('defaultMarkupHint') }),
      h('button', { class: 'btn primary block', onclick: save }, t('save'))),
    h('div', { class: 'card' },
      h('h2', {}, t('appearance')),
      h('div', { class: 'field' }, h('span', {}, t('language')), seg([['en', 'English'], ['hi', 'हिन्दी']], getLang(), async (v) => { setLang(v); await setSetting('lang', v); location.reload(); })),
      h('div', { class: 'field' }, h('span', {}, t('theme')), seg([['system', t('system')], ['light', t('light')], ['dark', t('dark')]], s.theme ?? 'system', async (v) => { await setSetting('theme', v); location.reload(); }))),
    h('div', { class: 'card' },
      h('h2', {}, t('security')),
      h('p', { class: 'small muted' }, t('pinHelp')),
      pinBox));
}
