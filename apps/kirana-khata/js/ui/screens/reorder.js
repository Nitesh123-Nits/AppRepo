// Order list: items to buy again, how much, grouped by supplier — send each list on WhatsApp.

import { h, mount, toast, showError } from '../dom.js';
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { store } from '../store.js';
import { pname, qtyOf, inSellUnit } from '../format.js';
import { loadReorder } from '../../app/reorder.js';
import { orderText } from '../../core/reorder.js';
import { whatsappLink } from '../../core/ledgers.js';
import { parseQty, perUnitLabel } from '../../core/units.js';

const REASON = { OUT: ['out', 'danger'], LOW: ['lowStock', 'warn'], SOON: ['runsOutSoon', 'warn'] };

export async function render(root) {
  mount(root, h('div', { class: 'empty' }, t('loading')));
  let data;
  try { data = await loadReorder(); } catch (e) { showError(e); return; }
  const picked = new Map(data.rows.map((r) => [r.product.id, { on: true, qty: r.suggest }]));
  const supplierName = new Map(data.suppliers.map((s) => [s.id, s]));

  const groups = new Map();
  for (const r of data.rows) (groups.get(r.supplierId ?? 0) ?? groups.set(r.supplierId ?? 0, []).get(r.supplierId ?? 0)).push(r);

  function send(sid, rows, viaWhatsApp) {
    const items = rows.filter((r) => picked.get(r.product.id).on && picked.get(r.product.id).qty > 0).map((r) => ({ product: r.product, qty: picked.get(r.product.id).qty }));
    if (!items.length) { toast(t('nothingSelected'), 'error'); return; }
    const sup = supplierName.get(sid);
    const text = orderText({ shopName: store.settings.shopName, supplierName: sup?.name, items, lang: getLang() });
    if (viaWhatsApp) window.open(whatsappLink(sup?.phone, text), '_blank', 'noopener');
    else navigator.clipboard?.writeText(text).then(() => toast(t('copied'), 'ok'), () => toast(text));
  }

  mount(root,
    h('p', { class: 'muted small', style: 'margin:0 4px 10px' }, t('orderListHelp')),
    data.rows.length ? [...groups.entries()].map(([sid, rows]) => h('div', { class: 'card' },
      h('div', { class: 'row between' },
        h('h2', { style: 'margin:0' }, sid ? supplierName.get(sid)?.name ?? t('supplier') : t('noSupplierYet')),
        h('span', { class: 'badge' }, `${rows.length} ${t('items')}`)),
      h('div', { class: 'list' }, rows.map((r) => {
        const p = r.product, st = picked.get(p.id);
        const qty = h('input', { class: 'input qty-in', inputmode: 'decimal', value: inSellUnit(p, st.qty) });
        qty.addEventListener('input', () => { const v = parseQty(qty.value, p.sellUnit); st.qty = Number.isFinite(v) && v > 0 ? v : 0; });
        const chk = h('input', { type: 'checkbox', checked: st.on, onchange: () => { st.on = chk.checked; } });
        const [rk, rc] = REASON[r.reason];
        return h('div', { class: 'item reorder-row' }, chk,
          h('div', { class: 'grow' },
            h('div', { class: 'title' }, pname(p)),
            h('div', { class: 'sub' }, `${t('stock')} ${qtyOf(p, r.stock)} · ${r.perDay > 0 ? `${t('sells')} ${qtyOf(p, Math.round(r.perDay * 7))}/${t('week')}` : t('noRecentSales')}`),
            h('span', { class: `badge ${rc}` }, t(rk))),
          h('div', { class: 'end', style: 'display:flex;align-items:center;gap:4px' }, qty, h('span', { class: 'small muted' }, perUnitLabel(p.sellUnit))));
      })),
      h('div', { class: 'grid2', style: 'margin-top:10px' },
        h('button', { class: 'btn', html: icon.whatsapp, onclick: () => send(sid, rows, true) }, h('span', {}, 'WhatsApp')),
        h('button', { class: 'btn soft', onclick: () => send(sid, rows, false) }, t('copyList')))))
      : h('div', { class: 'card empty' }, `✅ ${t('nothingToOrder')}`));
}
