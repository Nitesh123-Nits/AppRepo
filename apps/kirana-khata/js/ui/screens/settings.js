// Settings: shop details on bills, language, theme, PIN, default markup.
import { h, mount, toast, field, seg } from '../dom.js';
import { t, setLang, getLang } from '../i18n.js';
import { store, setSetting } from '../store.js';
import { pinEnabled, setNewPin, removePin, changePin, confirmCritical } from '../pin.js';
import { paymentMethodsCard } from '../payment-details.js';

export async function render(root, { go }) {
  const s = store.settings;
  const shopName = h('input', { class: 'input', value: s.shopName ?? '', placeholder: 'Sharma Kirana Store' });
  const shopPhone = h('input', { class: 'input', type: 'tel', value: s.shopPhone ?? '' });
  const shopAddress = h('input', { class: 'input', value: s.shopAddress ?? '' });
  const gstin = h('input', { class: 'input', value: s.gstin ?? '', placeholder: '22AAAAA0000A1Z5', autocapitalize: 'characters', maxlength: 15 });
  const markup = h('input', { class: 'input', inputmode: 'decimal', value: s.defaultMarkupPct ?? 10 });
  const pinBox = h('div');

  const toggle = (key, label, sub, { critical } = {}) => {
    const box = h('input', { type: 'checkbox', checked: store.settings[key] !== false, onchange: async (e) => {
      const on = e.target.checked;
      // switching a protection OFF is itself protected
      if (!on && critical && !(await confirmCritical(label))) { e.target.checked = true; return; }
      await setSetting(key, on);
      drawPin();
    } });
    return h('label', { class: 'row', style: 'min-height:52px;align-items:flex-start;gap:12px' }, box,
      h('span', { class: 'grow' }, h('b', {}, label), h('div', { class: 'small muted' }, sub)));
  };
  const drawPin = () => mount(pinBox, pinEnabled()
    ? h('div', {},
      h('div', { class: 'banner ok', style: 'margin-bottom:8px' }, `🔒 ${t('pinIsOn')}`),
      toggle('appLock', t('lockApp'), t('lockAppSub'), { critical: true }),
      store.settings.appLock !== false ? h('div', { class: 'field' }, h('span', {}, t('lockAgainAfter')),
        seg([[0, t('immediately')], [1, '1 min'], [5, '5 min'], [15, '15 min']], store.settings.lockAfterMin ?? 1, (v) => setSetting('lockAfterMin', v))) : null,
      toggle('protectActions', t('pinForCritical'), t('pinForCriticalSub'), { critical: true }),
      h('div', { class: 'grid2', style: 'margin-top:8px' },
        h('button', { class: 'btn', onclick: async () => { if (await changePin()) toast(t('pinChanged'), 'ok'); } }, t('changePin')),
        h('button', { class: 'btn', style: 'color:var(--danger)', onclick: async () => { if (await removePin()) { toast(t('pinRemoved'), 'ok'); drawPin(); } } }, t('removePin'))),
      h('p', { class: 'tiny muted' }, t('pinBackupNote')))
    : h('div', {},
      h('button', { class: 'btn primary block', onclick: async () => {
        if (await setNewPin()) {
          await setSetting('appLock', true); await setSetting('protectActions', true);
          toast(t('pinSet'), 'ok'); drawPin();
        }
      } }, `🔒 ${t('setPin')}`),
      h('p', { class: 'tiny muted' }, t('pinBackupNote'))));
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
    await setSetting('defaultMarkupPct', m);
    toast(t('saved'), 'ok');
  }

  mount(root,
    h('div', { class: 'card' },
      h('h2', {}, t('shopDetails')),
      field(t('shopName'), shopName),
      field(t('phone'), shopPhone),
      field(t('address'), shopAddress),
      field(t('gstinOptional'), gstin, { hint: t('gstinHint') }),
      field(t('defaultMarkup'), markup, { hint: t('defaultMarkupHint') }),
      h('button', { class: 'btn primary block', onclick: save }, t('save'))),
    paymentMethodsCard(),
    h('div', { class: 'card' },
      h('h2', {}, t('appearance')),
      h('div', { class: 'field' }, h('span', {}, t('language')), seg([['en', 'English'], ['hi', 'हिन्दी']], getLang(), async (v) => { setLang(v); await setSetting('lang', v); location.reload(); })),
      h('div', { class: 'field' }, h('span', {}, t('theme')), seg([['system', t('system')], ['light', t('light')], ['dark', t('dark')]], s.theme ?? 'system', async (v) => { await setSetting('theme', v); location.reload(); }))),
    h('div', { class: 'card' },
      h('h2', {}, t('security')),
      h('p', { class: 'small muted' }, t('pinHelp')),
      pinBox));
}
