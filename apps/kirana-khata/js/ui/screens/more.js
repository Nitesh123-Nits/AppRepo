// "More" menu.
import { h, mount } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { pinEnabled, appLockOn, lockNow } from '../pin.js';

export function render(root, { go }) {
  const item = (route, ic, label, sub, locked) => h('button', { onclick: () => go(route) },
    h('span', { html: icon[ic] }),
    h('span', {}, t(label), locked && pinEnabled() ? h('span', { html: icon.lock, style: 'display:inline-block;width:14px;margin-left:6px;vertical-align:middle;color:var(--muted)' }) : null,
      h('div', { class: 'sub' }, t(sub))));
  mount(root, h('div', { class: 'menu' },
    item('reports', 'chart', 'reports', 'reportsSub', true),
    item('products', 'tag', 'products', 'productsSub'),
    item('bills', 'receipt', 'bills', 'billsSub'),
    item('expenses', 'wallet', 'expenses', 'expensesSub'),
    item('reorder', 'list', 'orderList', 'orderListSub'),
    item('returns', 'returns', 'returns', 'returnsSub'),
    item('suppliers', 'truck', 'suppliers', 'suppliersSub'),
    item('count', 'count', 'stockCount', 'stockCountSub'),
    item('backup', 'backup', 'backup', 'backupSub'),
    item('settings', 'settings', 'settings', 'settingsSub', true)),
  appLockOn() ? h('button', { class: 'btn soft block', style: 'margin-top:14px', html: icon.lock, onclick: () => lockNow() }, h('span', {}, t('lockNow'))) : null,
  h('p', { class: 'tiny muted', style: 'text-align:center;margin-top:24px' }, `${t('appName')} · ${t('offlineNote')}`));
}
