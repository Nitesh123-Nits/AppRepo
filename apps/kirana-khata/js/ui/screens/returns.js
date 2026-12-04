// Returns: customer return (stock back in, refund or credit) and return to supplier.

import { h, mount, sheet, toast, showError, field, seg } from '../dom.js';
import { t } from '../i18n.js';
import { store, refresh } from '../store.js';
import { inr, pname, qtyOf } from '../format.js';
import { qtyKeypad, amountKeypad } from '../keypad.js';
import { pickProduct } from './stockin.js';
import { pickCustomer } from './udhaar.js';
import { customerReturn, supplierReturn } from '../../app/credit.js';
import { suppliersWithDues } from '../../app/purchases.js';
import { returns as returnsRepo } from '../../data/repos.js';
import { amountFor, unitFactor } from '../../core/units.js';
import { formatDateTime } from '../../core/dates.js';

async function customerFlow() {
  const p = await pickProduct(t('whatIsReturned'));
  if (!p) return;
  const q = await qtyKeypad(p);
  if (!q) return;
  const suggested = q.amountOverride ?? amountFor(q.qty, p.salePrice, unitFactor(p.sellUnit));
  const amount = await amountKeypad(t('refundAmount'), { initial: suggested, allowZero: true, hint: `${qtyOf(p, q.qty)} × ${inr(p.salePrice)}` });
  if (amount == null) return;
  const mode = await sheet((close) => h('div', {},
    h('h3', {}, `${t('refund')} ${inr(amount)}`),
    h('div', { class: 'stack' },
      h('button', { class: 'btn primary block', onclick: () => close('CASH') }, t('cashRefund')),
      h('button', { class: 'btn upi block', onclick: () => close('UPI') }, t('upiRefund')),
      h('button', { class: 'btn accent block', onclick: () => close('CREDIT') }, t('creditToUdhaar')))));
  if (!mode) return;
  let customerId = null;
  if (mode === 'CREDIT') {
    const c = await pickCustomer();
    if (!c) return;
    customerId = c.id;
  }
  try {
    await customerReturn({ productId: p.id, qty: q.qty, amount, refundMode: mode, customerId });
    await refresh();
    toast(t('returnSaved'), 'ok');
  } catch (e) { showError(e); }
}

async function supplierFlow() {
  const suppliers = await suppliersWithDues();
  if (!suppliers.length) { toast(t('noSuppliers'), 'error'); return; }
  const supplierId = await sheet((close) => h('div', {}, h('h3', {}, t('chooseSupplier')),
    h('div', { class: 'list' }, suppliers.map((s) => h('button', { class: 'item', onclick: () => close(s.id) }, h('div', { class: 'grow title' }, s.name), h('div', { class: 'end small' }, inr(s.payable)))))));
  if (!supplierId) return;
  const p = await pickProduct(t('whatIsReturned'));
  if (!p) return;
  const stock = store.stock.get(p.id) ?? 0;
  const q = await qtyKeypad(p, { stock });
  if (!q) return;
  if (q.qty > stock) { toast(`${t('onlyInStock')} ${qtyOf(p, Math.max(0, stock))}`, 'error'); return; }
  const cost = store.cost.get(p.id) ?? 0;
  const amount = await amountKeypad(t('creditFromSupplier'), { initial: amountFor(q.qty, cost, unitFactor(p.sellUnit)), allowZero: true });
  if (amount == null) return;
  try {
    await supplierReturn({ supplierId, productId: p.id, qty: q.qty, amount });
    await refresh();
    toast(t('returnSaved'), 'ok');
  } catch (e) { showError(e); }
}

export async function render(root) {
  const recent = h('div');
  async function load() {
    const list = await returnsRepo.recent(25);
    mount(recent, list.length ? h('div', { class: 'list' }, list.map((r) => {
      const p = store.byId.get(r.productId);
      return h('div', { class: 'item' },
        h('div', { class: 'grow' },
          h('div', { class: 'title' }, `${pname(p)} · ${qtyOf(p, r.qty)}`),
          h('div', { class: 'sub' }, `${r.kind === 'CUSTOMER' ? `${t('fromCustomer')} · ${r.refundMode}` : t('toSupplier')} · ${formatDateTime(r.at)}`)),
        h('div', { class: 'end bold num' }, inr(r.amount)));
    })) : h('div', { class: 'card empty' }, t('noReturns')));
  }
  mount(root,
    h('div', { class: 'stack' },
      h('button', { class: 'btn primary block', onclick: async () => { await customerFlow(); load(); } }, t('customerReturn')),
      h('button', { class: 'btn block', onclick: async () => { await supplierFlow(); load(); } }, t('returnToSupplier'))),
    h('div', { class: 'section-title' }, t('recentReturns')),
    recent);
  await load();
}
