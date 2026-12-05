// Reports: sales, cost, profit, money in, top/slow products, purchases, wastage, stock value.

import { h, mount, toast, showError } from '../dom.js';
import { t, getLang } from '../i18n.js';
import { store } from '../store.js';
import { inr, pct, qtyOf } from '../format.js';
import { dualBarChart, rankList } from '../charts.js';
import { loadReport } from '../../app/reports.js';
import { rangeFor, dayKey, formatDate } from '../../core/dates.js';

const PRESETS = [['today', 'today'], ['yesterday', 'yesterday'], ['week', 'thisWeek'], ['month', 'thisMonth'], ['custom', 'custom']];

export async function render(root) {
  let preset = 'today';
  let custom = { from: dayKey(Date.now() - 6 * 86400000), to: dayKey(Date.now()) };
  const body = h('div');
  const customBox = h('div');
  const chipBox = h('div', { class: 'chips' });

  const kv = (k, v, cls = '') => h('div', { class: 'kv' }, h('span', {}, k), h('span', { class: `v ${cls}` }, v));
  const pname = (row) => {
    const p = store.byId.get(row.productId);
    return p?.hindiName && getLang() === 'hi' ? p.hindiName : row.name;
  };

  async function load() {
    let range;
    try { range = rangeFor(preset, Date.now(), custom); } catch (e) { toast(e.message, 'error'); return; }
    mount(body, h('div', { class: 'empty' }, t('loading')));
    let r;
    try { r = await loadReport(range); } catch (e) { showError(e); return; }
    const s = r.summary;
    const days = r.series?.length ?? 0;
    mount(body,
      h('div', { class: 'tiny muted', style: 'margin:0 4px 8px' }, `${formatDate(range.from)} – ${formatDate(range.to - 1)}`),
      h('div', { class: 'stats' },
        h('div', { class: 'stat' }, h('div', { class: 'label' }, t('sales')), h('div', { class: 'value' }, inr(s.netRevenue))),
        h('div', { class: 'stat' }, h('div', { class: 'label' }, t('grossProfit')), h('div', { class: `value ${s.profit < 0 ? 'neg' : 'pos'}` }, inr(s.profit))),
        h('div', { class: 'stat' }, h('div', { class: 'label' }, r.expenses.total ? t('netProfit').split(' (')[0] : t('margin')), h('div', { class: `value ${r.expenses.total && r.netProfit < 0 ? 'neg' : ''}` }, r.expenses.total ? inr(r.netProfit) : pct(s.marginPct)))),
      h('div', { class: 'card' },
        h('h2', {}, t('salesAndProfit')),
        kv(t('bills'), String(s.billCount)),
        kv(t('grossSales'), inr(s.gross)),
        kv(t('discounts'), `−${inr(s.discounts)}`),
        kv(t('roundOff'), inr(s.roundOff)),
        s.returnsAmount ? kv(t('customerReturns'), `−${inr(s.returnsAmount)}`) : null,
        kv(t('netSales'), inr(s.netRevenue), 'bold'),
        kv(t('costOfGoods'), inr(s.cogs)),
        kv(t('grossProfit'), inr(s.profit), s.profit < 0 ? 'neg' : 'pos'),
        kv(`− ${t('expenses')}`, inr(r.expenses.total), r.expenses.total ? 'neg' : ''),
        kv(t('netProfit'), inr(r.netProfit), `bold ${r.netProfit < 0 ? 'neg' : 'pos'}`),
        kv(t('avgBill'), inr(s.avgBill))),
      days > 1 ? h('div', { class: 'card' }, h('h2', {}, t('dailyTrend')),
        dualBarChart(r.series.map((d) => ({ label: d.day.slice(8), a: d.sales, b: d.profit })), { aLabel: t('sales'), bLabel: t('profit') })) : null,
      h('div', { class: 'card' },
        h('h2', {}, t('moneyIn')),
        kv(t('cashSales'), inr(s.byMode.CASH)),
        kv(t('upiSales'), inr(s.byMode.UPI)),
        kv(t('udhaarGiven'), inr(s.byMode.UDHAAR), 'neg'),
        kv(t('udhaarCollectedCash'), inr(r.collected.CASH)),
        kv(t('udhaarCollectedUpi'), inr(r.collected.UPI)),
        kv(t('cashInHand'), inr(r.money.cash), 'bold'),
        r.expenses.byMode.CASH ? kv(t('cashAfterExpenses'), inr(r.money.cash - r.expenses.byMode.CASH), 'bold') : null,
        kv(t('upiReceived'), inr(r.money.upi), 'bold')),
      h('div', { class: 'card' }, h('h2', {}, t('topSelling')),
        rankList(r.top.map((p) => ({ label: pname(p), value: p.revenue, note: `${t('sold')} ${qtyOf(store.byId.get(p.productId) ?? { unitType: 'piece' }, p.qty)} · ${p.bills} ${t('bills')}` })))),
      h('div', { class: 'card' }, h('h2', {}, t('mostProfitable')),
        rankList(r.profitable.map((p) => ({ label: pname(p), value: p.profit, note: `${t('margin')} ${pct(p.marginPct)}` })))),
      h('div', { class: 'card' }, h('h2', {}, t('slowMovers')),
        r.slow.length ? r.slow.map((p) => kv(pname(p), `${inr(p.revenue)} · ${t('stock')} ${qtyOf(store.byId.get(p.productId), p.stock)}`)) : h('div', { class: 'empty' }, '—')),
      h('div', { class: 'card' }, h('h2', {}, t('purchasesBySupplier')),
        r.bySupplier.length ? r.bySupplier.map((x) => kv(`${x.name} (${x.count})`, `${inr(x.total)}${x.total > x.paid ? ` · ${t('due')} ${inr(x.total - x.paid)}` : ''}`)) : h('div', { class: 'empty' }, '—'),
        r.bySupplier.length ? kv(t('total'), inr(r.purchaseTotal), 'bold') : null),
      h('div', { class: 'card' }, h('h2', {}, t('lossAndReturns')),
        kv(t('damageLoss'), inr(r.wastage.DAMAGE), r.wastage.DAMAGE ? 'neg' : ''),
        kv(t('expiryWastageLoss'), inr(r.wastage.WASTAGE), r.wastage.WASTAGE ? 'neg' : ''),
        kv(t('customerReturns'), inr(r.returns.customer)),
        kv(t('returnedToSupplier'), inr(r.returns.supplier))),
      h('div', { class: 'card' }, h('h2', {}, t('stockValueNow')),
        kv(t('atCost'), inr(r.stockValue.cost), 'bold'),
        kv(t('atSalePrice'), inr(r.stockValue.sale)),
        kv(t('potentialProfit'), inr(r.stockValue.sale - r.stockValue.cost), 'pos')));
  }

  function drawChips() {
    mount(chipBox, PRESETS.map(([v, label]) => h('button', { class: 'chip', 'aria-pressed': String(v === preset), onclick: () => { preset = v; drawChips(); drawCustom(); load(); } }, t(label))));
  }
  function drawCustom() {
    if (preset !== 'custom') { mount(customBox); return; }
    const from = h('input', { class: 'input', type: 'date', value: custom.from, max: dayKey(Date.now()) });
    const to = h('input', { class: 'input', type: 'date', value: custom.to, max: dayKey(Date.now()) });
    const apply = () => { custom = { from: from.value, to: to.value }; if (custom.from && custom.to) load(); };
    from.addEventListener('change', apply);
    to.addEventListener('change', apply);
    mount(customBox, h('div', { class: 'grid2' }, h('label', { class: 'field' }, h('span', {}, t('from')), from), h('label', { class: 'field' }, h('span', {}, t('to')), to)));
  }

  mount(root, chipBox, customBox, body);
  drawChips();
  drawCustom();
  await load();
}
