// Udhaar: customers, balances, statements, payments and WhatsApp reminders.

import { h, mount, sheet, toast, showError, field, debounce } from '../dom.js';
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { store } from '../store.js';
import { inr } from '../format.js';
import { amountKeypad } from '../keypad.js';
import { addCustomer, receivePayment, customersWithBalance, customerStatement } from '../../app/credit.js';
import { reminderText, whatsappLink, normalizeIndianPhone } from '../../core/ledgers.js';
import { formatDateTime, formatDate } from '../../core/dates.js';
import { toPaise } from '../../core/money.js';
import { normalize } from '../../core/search.js';

const TXN_LABEL = () => ({
  OPENING: t('openingEntry'), CREDIT_SALE: t('creditSale'), PAYMENT: t('paymentReceived'),
  RETURN_CREDIT: t('returnCredit'), SALE_UNDO: t('saleUndone'),
});

export function customerForm(initial = {}) {
  return sheet((close) => {
    const name = h('input', { class: 'input', value: initial.name ?? '', autocomplete: 'off', autofocus: true });
    const phone = h('input', { class: 'input', type: 'tel', inputmode: 'tel', value: initial.phone ?? '' });
    const opening = h('input', { class: 'input', inputmode: 'decimal', placeholder: '0' });
    const err = h('div', { class: 'err' });
    return h('form', { onsubmit: async (e) => {
      e.preventDefault();
      const ob = opening.value.trim() ? toPaise(opening.value) : 0;
      if (!name.value.trim()) { err.textContent = t('nameRequired'); return; }
      if (phone.value.trim() && !normalizeIndianPhone(phone.value)) { err.textContent = t('phoneInvalid'); return; }
      if (Number.isNaN(ob)) { err.textContent = t('amountInvalid'); return; }
      try {
        const id = await addCustomer({ name: name.value, phone: phone.value, openingBalance: ob });
        close({ id, name: name.value.trim(), phone: phone.value.trim() });
      } catch (ex) { err.textContent = ex.message; }
    } },
    h('h3', {}, t('addCustomer')),
    field(t('name'), name),
    field(t('phone'), phone, { hint: t('phoneHint') }),
    field(t('openingBalance'), opening, { hint: t('openingBalanceHint') }),
    err,
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn soft', onclick: () => close(null) }, t('cancel')), h('button', { class: 'btn primary', type: 'submit' }, t('save'))));
  });
}

/** Customer picker used by Udhaar checkout and returns. Resolves with a customer or null. */
export async function pickCustomer() {
  const list = (await customersWithBalance()).sort((a, b) => b.lastActivity - a.lastActivity);
  const chosen = await sheet((close) => {
    const q = h('input', { class: 'input', type: 'search', placeholder: t('searchCustomer'), autocomplete: 'off' });
    const box = h('div', { class: 'list' });
    const render = () => {
      const s = normalize(q.value);
      const rows = list.filter((c) => !s || normalize(c.name).includes(s) || (c.phone ?? '').includes(s)).slice(0, 30);
      mount(box, rows.length ? rows.map((c) => h('button', { class: 'item', onclick: () => close(c) },
        h('div', { class: 'grow' }, h('div', { class: 'title' }, c.name), h('div', { class: 'sub' }, c.phone || '—')),
        h('div', { class: `end bold ${c.balance > 0 ? 'neg' : ''}` }, inr(c.balance)))) : h('div', { class: 'empty' }, t('noCustomers')));
    };
    q.addEventListener('input', debounce(render, 80));
    render();
    return h('div', {},
      h('h3', {}, t('chooseCustomer')),
      h('button', { class: 'btn primary block', style: 'margin-bottom:10px', onclick: () => close('new') }, `+ ${t('addCustomer')}`),
      q, h('div', { style: 'height:8px' }), box);
  });
  if (chosen === 'new') return customerForm();
  return chosen;
}

async function paymentFlow(customer, balance) {
  const amount = await amountKeypad(`${t('receivePayment')} · ${customer.name}`, { initial: balance > 0 ? balance : null, hint: `${t('due')}: ${inr(balance)}` });
  if (amount == null) return false;
  const mode = await sheet((close) => h('div', {},
    h('h3', {}, `${inr(amount)} — ${t('paidBy')}`),
    h('div', { class: 'grid2' },
      h('button', { class: 'btn primary', onclick: () => close('CASH') }, t('cash')),
      h('button', { class: 'btn upi', onclick: () => close('UPI') }, 'UPI'))));
  if (!mode) return false;
  try {
    await receivePayment({ customerId: customer.id, amount, mode });
    toast(`${t('paymentSaved')} ${inr(amount)}`, 'ok');
    return true;
  } catch (e) { showError(e); return false; }
}

function remind(customer, balance) {
  const s = store.settings;
  const text = reminderText({ shopName: s.shopName || t('appName'), customerName: customer.name, balance, upiId: s.upiId, lang: getLang() });
  window.open(whatsappLink(customer.phone, text), '_blank', 'noopener');
}

async function statement(customerId, refreshList) {
  let data = await customerStatement(customerId);
  await sheet((close) => {
    const body = h('div');
    const draw = () => {
      const { customer, balance, rows } = data;
      const labels = TXN_LABEL();
      mount(body,
        h('h3', {}, customer.name),
        h('div', { class: 'card' },
          h('div', { class: 'muted small' }, t('outstanding')),
          h('div', { class: `big-number ${balance > 0 ? 'neg' : 'pos'}` }, inr(balance)),
          customer.phone ? h('a', { href: `tel:${customer.phone}`, class: 'small' }, customer.phone) : null),
        h('div', { class: 'grid2' },
          h('button', { class: 'btn primary', onclick: async () => { if (await paymentFlow(customer, balance)) { data = await customerStatement(customerId); draw(); refreshList(); } } }, t('receivePayment')),
          h('button', { class: 'btn', html: icon.whatsapp, disabled: balance <= 0, onclick: () => remind(customer, balance) }, h('span', {}, t('remind')))),
        h('div', { class: 'section-title' }, t('history')),
        h('div', { class: 'list' }, rows.length ? rows.map((r) => h('div', { class: 'item' },
          h('div', { class: 'grow' },
            h('div', { class: 'title' }, labels[r.type] ?? r.type, r.mode ? h('span', { class: 'badge', style: 'margin-left:6px' }, r.mode) : null),
            h('div', { class: 'sub' }, [formatDateTime(r.at), r.note].filter(Boolean).join(' · '))),
          h('div', { class: 'end' },
            h('div', { class: `bold num ${r.signedAmount > 0 ? 'neg' : 'pos'}` }, `${r.signedAmount > 0 ? '+' : '−'}${inr(Math.abs(r.signedAmount))}`),
            h('div', { class: 'tiny muted num' }, `${t('bal')} ${inr(r.balance)}`)))) : h('div', { class: 'empty' }, t('noEntries'))),
        h('button', { class: 'btn soft block', onclick: () => close() }, t('close')));
    };
    draw();
    return body;
  });
}

export async function render(root) {
  let sort = 'due';
  const listBox = h('div');
  const totalBox = h('div', { class: 'card' });
  const q = h('input', { class: 'input', type: 'search', placeholder: t('searchCustomer'), autocomplete: 'off' });
  let all = [];

  async function load() {
    all = await customersWithBalance();
    draw();
  }
  function draw() {
    const outstanding = all.reduce((s, c) => s + Math.max(0, c.balance), 0);
    const owing = all.filter((c) => c.balance > 0).length;
    mount(totalBox,
      h('div', { class: 'muted small' }, t('totalOutstanding')),
      h('div', { class: 'big-number neg' }, inr(outstanding)),
      h('div', { class: 'small muted' }, `${owing} ${t('customersOwe')}`));
    const s = normalize(q.value);
    let rows = all.filter((c) => !s || normalize(c.name).includes(s) || (c.phone ?? '').includes(s));
    rows = rows.sort(sort === 'due' ? (a, b) => b.balance - a.balance : sort === 'recent' ? (a, b) => b.lastActivity - a.lastActivity : (a, b) => a.name.localeCompare(b.name));
    mount(listBox, rows.length ? h('div', { class: 'list' }, rows.map((c) => h('div', { class: 'item' },
      h('button', { class: 'grow', style: 'border:0;background:none;text-align:left;padding:0;min-height:48px', onclick: () => statement(c.id, load) },
        h('div', { class: 'title' }, c.name),
        h('div', { class: 'sub' }, [c.phone, c.lastActivity ? formatDate(c.lastActivity) : ''].filter(Boolean).join(' · '))),
      h('div', { class: `end bold num ${c.balance > 0 ? 'neg' : c.balance < 0 ? 'pos' : 'muted'}` }, inr(c.balance)),
      c.balance > 0 && c.phone ? h('button', { class: 'iconbtn', 'aria-label': t('remind'), html: icon.whatsapp, onclick: () => remind(c, c.balance) }) : null)))
      : h('div', { class: 'card empty' }, t('noCustomers')));
  }
  q.addEventListener('input', debounce(draw, 80));

  mount(root,
    totalBox,
    h('div', { class: 'row', style: 'margin-bottom:10px' }, h('div', { class: 'grow' }, q),
      h('button', { class: 'btn primary', 'aria-label': t('addCustomer'), html: icon.plus, onclick: async () => { if (await customerForm()) load(); } })),
    h('div', { class: 'chips' }, [['due', t('sortDue')], ['recent', t('sortRecent')], ['name', t('sortName')]].map(([v, l]) =>
      h('button', { class: 'chip', 'aria-pressed': String(v === sort), onclick: (e) => {
        sort = v;
        e.currentTarget.parentElement.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
        e.currentTarget.setAttribute('aria-pressed', 'true');
        draw();
      } }, l))),
    listBox);
  await load();
}
