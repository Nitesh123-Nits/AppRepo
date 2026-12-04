// Suppliers and what we owe them.
import { h, mount, sheet, toast, showError } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { inr } from '../format.js';
import { amountKeypad } from '../keypad.js';
import { supplierForm } from './stockin.js';
import { suppliersWithDues, supplierStatement, paySupplier } from '../../app/purchases.js';
import { formatDateTime } from '../../core/dates.js';

const LABEL = () => ({ OPENING: t('openingEntry'), PURCHASE: t('purchase'), PAYMENT: t('paid'), RETURN: t('returnCredit') });

async function statement(s, reload) {
  let data = await supplierStatement(s.id);
  await sheet((close) => {
    const body = h('div');
    const draw = () => mount(body,
      h('h3', {}, s.name),
      h('div', { class: 'card' }, h('div', { class: 'muted small' }, t('payable')), h('div', { class: `big-number ${data.payable > 0 ? 'neg' : ''}` }, inr(data.payable)),
        s.phone ? h('a', { href: `tel:${s.phone}`, class: 'small' }, s.phone) : null, s.notes ? h('div', { class: 'small muted' }, s.notes) : null),
      h('button', { class: 'btn primary block', onclick: async () => {
        const amount = await amountKeypad(`${t('paySupplier')} · ${s.name}`, { initial: data.payable > 0 ? data.payable : null });
        if (!amount) return;
        const mode = await sheet((c) => h('div', {}, h('h3', {}, inr(amount)), h('div', { class: 'grid2' },
          h('button', { class: 'btn primary', onclick: () => c('CASH') }, t('cash')), h('button', { class: 'btn upi', onclick: () => c('UPI') }, 'UPI'))));
        if (!mode) return;
        try { await paySupplier({ supplierId: s.id, amount, mode }); toast(t('paymentSaved'), 'ok'); data = await supplierStatement(s.id); draw(); reload(); } catch (e) { showError(e); }
      } }, t('recordPayment')),
      h('div', { class: 'section-title' }, t('history')),
      h('div', { class: 'list' }, data.txns.map((x) => h('div', { class: 'item' },
        h('div', { class: 'grow' }, h('div', { class: 'title' }, LABEL()[x.type] ?? x.type), h('div', { class: 'sub' }, [formatDateTime(x.at), x.note, x.mode].filter(Boolean).join(' · '))),
        h('div', { class: `end bold num ${['PURCHASE', 'OPENING'].includes(x.type) ? 'neg' : 'pos'}` }, inr(x.amount))))),
      h('button', { class: 'btn soft block', style: 'margin-top:12px', onclick: () => close() }, t('close')));
    draw();
    return body;
  });
}

export async function render(root) {
  const box = h('div');
  const total = h('div', { class: 'card' });
  async function load() {
    const list = await suppliersWithDues();
    mount(total, h('div', { class: 'muted small' }, t('totalPayable')), h('div', { class: 'big-number neg' }, inr(list.reduce((s, x) => s + Math.max(0, x.payable), 0))));
    mount(box, list.length ? h('div', { class: 'list' }, list.sort((a, b) => b.payable - a.payable).map((s) => h('button', { class: 'item', onclick: () => statement(s, load) },
      h('div', { class: 'grow' }, h('div', { class: 'title' }, s.name), h('div', { class: 'sub' }, s.notes || s.phone || '')),
      h('div', { class: `end bold num ${s.payable > 0 ? 'neg' : ''}` }, inr(s.payable))))) : h('div', { class: 'card empty' }, t('noSuppliers')));
  }
  mount(root, total, h('button', { class: 'btn block', html: icon.plus, style: 'margin-bottom:12px', onclick: async () => { if (await supplierForm()) load(); } }, h('span', {}, t('addSupplier'))), box);
  await load();
}
