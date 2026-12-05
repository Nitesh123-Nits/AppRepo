// Shop expenses (kharcha): rent, electricity, salary, tea, transport… so reports show real (net) profit.

import { h, mount, sheet, toast, showError, field, confirmDialog, moneyHint } from '../dom.js';
import { t } from '../i18n.js';
import { inr } from '../format.js';
import { addExpense, deleteExpense, expensesBetween } from '../../app/expenses.js';
import { EXPENSE_CATEGORIES, EXPENSE_ICONS, expenseSummary } from '../../core/expenses.js';
import { toPaise } from '../../core/money.js';
import { rangeFor, dayKey, dayStart, formatDate, formatTime } from '../../core/dates.js';

const catLabel = (c) => `${EXPENSE_ICONS[c]} ${t(`exp_${c}`)}`;

export async function expenseSheet() {
  return sheet((close) => {
    let category = 'TEA';
    let mode = 'CASH';
    const err = h('div', { class: 'err' });
    const amount = h('input', { class: 'input big', inputmode: 'decimal', placeholder: '₹', autofocus: true });
    const note = h('input', { class: 'input', placeholder: t('expenseNoteHint') });
    const date = h('input', { class: 'input', type: 'date', value: dayKey(Date.now()), max: dayKey(Date.now()) });
    const catBox = h('div', { class: 'chips' });
    const modeBox = h('div', { class: 'seg' });
    const drawCats = () => mount(catBox, EXPENSE_CATEGORIES.map((c) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(c === category), onclick: () => { category = c; drawCats(); } }, catLabel(c))));
    const drawMode = () => mount(modeBox, [['CASH', t('cash')], ['UPI', 'UPI']].map(([m, l]) => h('button', { type: 'button', 'aria-pressed': String(m === mode), onclick: () => { mode = m; drawMode(); } }, l)));
    drawCats(); drawMode();
    const submit = async (e) => {
      e.preventDefault();
      const amt = toPaise(amount.value);
      if (!Number.isInteger(amt) || amt <= 0) { err.textContent = t('amountInvalid'); return; }
      const today = date.value === dayKey(Date.now());
      const at = today ? Date.now() : dayStart(date.value) + 12 * 3600e3;
      try { await addExpense({ amount: amt, category, mode, note: note.value, at }); toast(t('expenseSaved'), 'ok'); close(true); } catch (ex) { showError(ex); }
    };
    return h('form', { onsubmit: submit },
      h('h3', {}, t('addExpense')),
      field(t('amount'), amount, { hint: moneyHint(amount, { parse: toPaise, format: inr, invalidText: t('amountInvalid') }) }),
      h('div', { class: 'field' }, h('span', {}, t('category')), catBox),
      h('div', { class: 'grid2' }, h('div', { class: 'field' }, h('span', {}, t('paidBy')), modeBox), field(t('date'), date)),
      field(t('note'), note),
      err,
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn soft', onclick: () => close(false) }, t('cancel')),
        h('button', { type: 'submit', class: 'btn primary' }, t('save'))));
  });
}

export async function render(root) {
  let preset = 'month';
  const body = h('div');
  const chipBox = h('div', { class: 'chips' });
  const kv = (k, v, cls = '') => h('div', { class: 'kv' }, h('span', {}, k), h('span', { class: `v ${cls}` }, v));

  async function load() {
    const range = rangeFor(preset, Date.now(), {});
    const list = (await expensesBetween(range.from, range.to)).sort((a, b) => b.at - a.at);
    const s = expenseSummary(list);
    const byDay = new Map();
    for (const e of list) { const k = dayKey(e.at); (byDay.get(k) ?? byDay.set(k, []).get(k)).push(e); }
    mount(body,
      h('div', { class: 'stats' },
        h('div', { class: 'stat' }, h('div', { class: 'label' }, t('totalExpenses')), h('div', { class: 'value neg' }, inr(s.total))),
        h('div', { class: 'stat' }, h('div', { class: 'label' }, t('cash')), h('div', { class: 'value' }, inr(s.byMode.CASH))),
        h('div', { class: 'stat' }, h('div', { class: 'label' }, 'UPI'), h('div', { class: 'value' }, inr(s.byMode.UPI)))),
      s.count ? h('div', { class: 'card' }, h('h2', {}, t('byCategory')),
        Object.entries(s.byCategory).sort((a, b) => b[1] - a[1]).map(([c, v]) => kv(catLabel(c), inr(v)))) : null,
      s.count ? [...byDay.entries()].map(([day, items]) => h('div', { class: 'card' },
        h('div', { class: 'row between' }, h('b', {}, formatDate(items[0].at)), h('b', { class: 'neg' }, inr(items.reduce((x, e) => x + e.amount, 0)))),
        h('div', { class: 'list' }, items.map((e) => h('div', { class: 'item' },
          h('div', { class: 'grow' }, h('div', { class: 'title' }, catLabel(e.category)), h('div', { class: 'sub' }, [e.mode === 'CASH' ? t('cash') : 'UPI', e.note, formatTime(e.at)].filter(Boolean).join(' · '))),
          h('div', { class: 'end bold' }, inr(e.amount)),
          h('button', { class: 'iconbtn', 'aria-label': t('remove'), onclick: async () => {
            if (!(await confirmDialog({ title: t('deleteExpenseQ'), message: `${catLabel(e.category)} · ${inr(e.amount)}`, okText: t('remove'), danger: true }))) return;
            await deleteExpense(e.id); load();
          } }, '🗑')))))) : h('div', { class: 'card empty' }, t('noExpensesYet')));
  }
  const drawChips = () => mount(chipBox, [['today', 'today'], ['week', 'thisWeek'], ['month', 'thisMonth']].map(([v, l]) =>
    h('button', { class: 'chip', 'aria-pressed': String(v === preset), onclick: () => { preset = v; drawChips(); load(); } }, t(l))));
  mount(root,
    h('button', { class: 'btn primary block', style: 'margin-bottom:12px', onclick: async () => { if (await expenseSheet()) load(); } }, `+ ${t('addExpense')}`),
    chipBox, body);
  drawChips();
  await load();
}
