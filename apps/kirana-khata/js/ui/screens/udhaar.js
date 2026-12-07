// Udhaar: customers, balances, statements, payments and WhatsApp reminders.

import { confirmCritical } from '../pin.js';
import { h, mount, sheet, toast, showError, field, debounce } from '../dom.js';
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { store } from '../store.js';
import { inr, qtyOf, lineQty } from '../format.js';
import { amountKeypad } from '../keypad.js';
import { addCustomer, updateCustomer, receivePayment, customersWithBalance, customerStatement, customerStatementData } from '../../app/credit.js';
import { shareStatementPdf, downloadStatementPdf } from '../statement-pdf.js';
import { currentPayment, paymentChoiceRow, shareQr } from '../payment-details.js';
import { customerPriceList, setCustomerPrice, removeCustomerPrice } from '../../app/pricing.js';
import { pickProduct } from './stockin.js';
import { priceLabel, pname } from '../format.js';
import { perUnitLabel } from '../../core/units.js';
import { reminderText, whatsappLink, normalizeIndianPhone } from '../../core/ledgers.js';
import { formatDateTime, formatDate, rangeFor } from '../../core/dates.js';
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
  const text = reminderText({ shopName: s.shopName || t('appName'), customerName: customer.name, balance, upiId: currentPayment()?.upiId ?? null, lang: getLang() });
  window.open(whatsappLink(customer.phone, text), '_blank', 'noopener');
}

const PERIODS = [['month', 'thisMonth'], ['last3', 'last3Months'], ['all', 'allTime']];
function periodRange(p) {
  if (p === 'month') return rangeFor('month');
  if (p === 'last3') { const to = rangeFor('today').to; return { from: to - 90 * 86400000, to }; }
  return { from: 0, to: rangeFor('today').to };
}

/** Statement sheet: summary, every bill with its items, payments, running pending, PDF share/save. */
export async function statement(customerId, refreshList = () => {}) {
  let period = 'all';
  let data = await customerStatementData(customerId, periodRange(period));
  let full = await customerStatement(customerId); // current balance regardless of period
  await sheet((close) => {
    const body = h('div');
    const reload = async () => { data = await customerStatementData(customerId, periodRange(period)); full = await customerStatement(customerId); draw(); };
    const draw = () => {
      const { customer } = data;
      const balance = full.balance;
      const labels = TXN_LABEL();
      mount(body,
        h('h3', {}, customer.name),
        h('div', { class: 'card' },
          h('div', { class: 'muted small' }, balance >= 0 ? t('outstanding') : t('advanceWithShop')),
          h('div', { class: `big-number ${balance > 0 ? 'neg' : 'pos'}` }, inr(Math.abs(balance))),
          customer.phone ? h('a', { href: `tel:${customer.phone}`, class: 'small' }, customer.phone) : null),
        h('div', { class: 'grid2' },
          h('button', { class: 'btn primary', onclick: async () => { if (await paymentFlow(customer, balance)) { await reload(); refreshList(); } } }, t('receivePayment')),
          h('button', { class: 'btn', html: icon.whatsapp, disabled: balance <= 0, onclick: () => remind(customer, balance) }, h('span', {}, t('remind')))),
        h('div', { class: 'grid2', style: 'margin-top:8px' },
          h('button', { class: 'btn soft', onclick: async () => { await priceListSheet(customer); } }, `⭐ ${t('specialPrices')}`),
          h('button', { class: 'btn soft', onclick: async () => {
            const v = await amountKeypad(`${t('creditLimit')} · ${customer.name}`, { initial: customer.creditLimit || null, allowZero: true, hint: t('creditLimitHint') });
            if (v == null) return;
            await updateCustomer(customer.id, { creditLimit: v || null });
            customer.creditLimit = v || null;
            toast(v ? `${t('creditLimit')}: ${inr(v)}` : t('creditLimitRemoved'), 'ok');
            draw();
          } }, customer.creditLimit ? `🚦 ${t('limit')} ${inr(customer.creditLimit)}` : `🚦 ${t('setCreditLimit')}`)),
        customer.creditLimit && balance > customer.creditLimit ? h('div', { class: 'banner warn', style: 'display:block;margin-top:8px' }, `⚠ ${t('overCreditLimit')} (${inr(balance - customer.creditLimit)})`) : null,
        h('div', { class: 'section-title' }, t('statement')),
        h('div', { class: 'chips' }, PERIODS.map(([v, l]) => h('button', { class: 'chip', 'aria-pressed': String(v === period), onclick: async () => { period = v; await reload(); } }, t(l)))),
        h('div', { class: 'stats' },
          h('div', { class: 'stat' }, h('div', { class: 'label' }, t('totalPurchases')), h('div', { class: 'value' }, inr(data.totals.purchased)), h('div', { class: 'tiny muted' }, `${data.totals.bills} ${t('bills')}`)),
          h('div', { class: 'stat' }, h('div', { class: 'label' }, t('totalPaid')), h('div', { class: 'value pos' }, inr(data.totals.totalPaid))),
          h('div', { class: `stat ${data.closing > 0 ? 'alert' : ''}` }, h('div', { class: 'label' }, t('pendingAmount')), h('div', { class: 'value' }, inr(Math.max(0, data.closing))))),
        paymentChoiceRow(() => draw()),
        statementButtons(() => data),
        currentPayment()?.qr ? h('button', { class: 'btn soft block', style: 'margin-top:8px', onclick: () => shareQr(currentPayment()).catch(showError) }, `📷 ${t('shareQr')}`) : null,
        h('div', { class: 'list', style: 'margin-top:10px' },
          data.entries.length ? [...data.entries].reverse().map((e) => e.kind === 'BILL'
            ? h('div', { class: 'item', style: 'align-items:flex-start' },
              h('div', { class: 'grow' },
                h('div', { class: 'title' }, `${t('billNo')} #${e.sale.id}`, h('span', { class: `badge ${e.udhaar ? 'accent' : 'ok'}`, style: 'margin-left:6px' }, e.mode === 'UDHAAR' ? t('udhaar') : e.mode === 'CASH' ? t('cash') : e.mode === 'SPLIT' ? t('split') : 'UPI')),
                h('div', { class: 'sub' }, formatDateTime(e.at)),
                h('div', { class: 'small', style: 'margin-top:4px' }, e.sale.lines.map((l) => h('div', { class: 'muted' }, `• ${l.name} — ${lineQty(l)} · ${inr(l.net)}`)))),
              h('div', { class: 'end' },
                h('div', { class: 'bold num' }, inr(e.amount)),
                h('div', { class: `tiny ${e.udhaar ? 'neg' : 'pos'}` }, e.udhaar ? `${t('udhaar')} +${inr(e.udhaar)}` : `${t('paid')} ${inr(e.paid)}`),
                h('div', { class: 'tiny muted num' }, `${t('bal')} ${inr(e.balance)}`)))
            : h('div', { class: 'item' },
              h('div', { class: 'grow' },
                h('div', { class: 'title' }, labels[e.kind] ?? e.kind, e.mode ? h('span', { class: 'badge', style: 'margin-left:6px' }, e.mode) : null),
                h('div', { class: 'sub' }, [formatDateTime(e.at), e.kind === 'PAYMENT' ? '' : e.note].filter(Boolean).join(' · '))),
              h('div', { class: 'end' },
                h('div', { class: `bold num ${e.change > 0 ? 'neg' : 'pos'}` }, `${e.change > 0 ? '+' : '−'}${inr(Math.abs(e.change))}`),
                h('div', { class: 'tiny muted num' }, `${t('bal')} ${inr(e.balance)}`))))
            : h('div', { class: 'empty' }, t('noActivityInPeriod'))),
        h('button', { class: 'btn soft block', onclick: () => close() }, t('close')));
    };
    draw();
    return body;
  });
}

/** A customer's special prices: add, change, remove. */
export async function priceListSheet(customer) {
  let rows = await customerPriceList(customer.id);
  await sheet((close) => {
    const body = h('div');
    const reload = async () => { rows = await customerPriceList(customer.id); draw(); };
    const edit = async (product, current) => {
      const v = await amountKeypad(`${pname(product)} · ${customer.name}`, {
        initial: current ?? product.salePrice, allowZero: true,
        hint: `${t('normalPrice')}: ${priceLabel(product)} · ${t('pricePer')} ${perUnitLabel(product.sellUnit)}`,
      });
      if (v == null) return;
      try { await setCustomerPrice(customer.id, product.id, v); toast(t('specialPriceSaved'), 'ok'); await reload(); } catch (e) { showError(e); }
    };
    const rowActions = async (r) => {
      const a = await sheet((c) => h('div', {},
        h('h3', {}, pname(r.product)),
        h('p', { class: 'muted' }, `${customer.name}: ${priceLabel(r.product, r.price)} · ${t('normalPrice')} ${priceLabel(r.product)}`),
        h('div', { class: 'stack' },
          h('button', { class: 'btn block', onclick: () => c('edit') }, t('changePrice')),
          h('button', { class: 'btn danger block', onclick: () => c('remove') }, t('useNormalPrice')))));
      if (a === 'edit') await edit(r.product, r.price);
      if (a === 'remove' && await confirmCritical(t('useNormalPrice'))) { await removeCustomerPrice(customer.id, r.productId); toast(t('normalPricesRestored'), 'ok'); await reload(); }
    };
    const draw = () => mount(body,
      h('h3', {}, `⭐ ${t('specialPrices')} · ${customer.name}`),
      h('p', { class: 'muted small' }, t('specialPricesHelp')),
      h('button', { class: 'btn primary block', html: icon.plus, onclick: async () => {
        const product = await pickProduct(t('chooseProduct'));
        if (product) await edit(product, rows.find((r) => r.productId === product.id)?.price);
      } }, h('span', {}, t('addSpecialPrice'))),
      h('div', { class: 'list', style: 'margin-top:10px' }, rows.length ? rows.map((r) => {
        const diff = r.price - r.product.salePrice;
        return h('button', { class: 'item', onclick: () => rowActions(r) },
          h('div', { class: 'grow' }, h('div', { class: 'title' }, pname(r.product)), h('div', { class: 'sub' }, `${t('normal')} ${priceLabel(r.product)}`)),
          h('div', { class: 'end' }, h('div', { class: 'bold' }, priceLabel(r.product, r.price)),
            h('div', { class: `tiny ${diff < 0 ? 'pos' : diff > 0 ? 'neg' : 'muted'}` }, diff === 0 ? '=' : `${diff > 0 ? '+' : '−'}${inr(Math.abs(diff))}`)));
      }) : h('div', { class: 'empty' }, t('noSpecialPrices'))),
      h('button', { class: 'btn soft block', onclick: () => close() }, t('close')));
    draw();
    return body;
  });
}

function statementButtons(getData) {
  const run = (btn, fn) => async () => {
    const span = btn.querySelector('span');
    const label = span.textContent;
    btn.disabled = true;
    span.textContent = t('makingPdf');
    try { await fn(getData(), store.settings); } catch (e) { showError(e); } finally { btn.disabled = false; span.textContent = label; }
  };
  const share = h('button', { class: 'btn primary', html: icon.share }, h('span', {}, t('shareStatement')));
  const save = h('button', { class: 'btn', html: icon.backup }, h('span', {}, t('downloadPdf')));
  share.addEventListener('click', run(share, shareStatementPdf));
  save.addEventListener('click', run(save, downloadStatementPdf));
  return h('div', { class: 'grid2' }, share, save);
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
