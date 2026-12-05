// Bill history: re-share, print, see profit, undo the latest within 5 minutes.
import { h, mount, sheet, showError, toast, confirmDialog } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { store, refresh, setSetting } from '../store.js';
import { inr, qtyOf, pct, lineQty, lineRate, payLabel } from '../format.js';
import { shareBillWhatsApp, shareBillImage, printBill } from '../bill.js';
import { pdfButtons } from '../invoice-actions.js';
import { paymentChoiceRow } from '../payment-details.js';
import { recentBills, billProfit } from '../../app/reports.js';
import { canUndo, undoSale, setSaleCustomer } from '../../app/sales.js';
import { pickCustomer } from './udhaar.js';
import { requirePin, confirmCritical } from '../pin.js';
import * as repo from '../../data/repos.js';
import { formatDateTime, dayKey } from '../../core/dates.js';
import { perUnitLabel } from '../../core/units.js';
import { udhaarOf } from '../../core/billing.js';

const MODE_BADGE = { CASH: 'ok', UPI: 'upi', UDHAAR: 'accent', SPLIT: 'warn' };

async function billSheet(sale, reload) {
  let reopen = false;
  const customer = sale.customerId ? await repo.customers.get(sale.customerId) : null;
  const shop = store.settings;
  await sheet((close) => {
    const profitBox = h('div');
    return h('div', {},
      h('h3', {}, `${t('billNo')} ${sale.id} · ${inr(sale.total)}`),
      h('div', { class: 'small muted' }, `${formatDateTime(sale.at)} · ${payLabel(sale)}${customer ? ` · ${customer.name}` : ''}`),
      !customer && !udhaarOf(sale) && sale.status === 'DONE' ? h('button', { class: 'btn soft block', style: 'margin-top:8px', onclick: async () => {
        const c = await pickCustomer();
        if (!c) return;
        try { await setSaleCustomer(sale.id, c.id); toast(t('customerAdded'), 'ok'); reopen = true; close(); } catch (e) { showError(e); }
      } }, `👤 ${t('addCustomerToBill')}`) : null,
      sale.status === 'VOIDED' ? h('div', { class: 'banner warn', style: 'margin-top:8px' }, t('billVoided')) : null,
      h('div', { class: 'list', style: 'margin-top:10px' }, sale.lines.map((l) => h('div', { class: 'item' },
        h('div', { class: 'grow' }, h('div', { class: 'title' }, l.name), h('div', { class: 'sub' }, `${lineQty(l)} × ${lineRate(l)}${l.discount ? ` −${inr(l.discount)}` : ''}`)),
        h('div', { class: 'end bold num' }, inr(l.net))))),
      h('div', { class: 'card' },
        sale.billDiscount ? h('div', { class: 'kv' }, h('span', {}, t('billDiscount')), h('span', { class: 'v' }, `−${inr(sale.billDiscount)}`)) : null,
        sale.roundOff ? h('div', { class: 'kv' }, h('span', {}, t('roundOff')), h('span', { class: 'v' }, inr(sale.roundOff))) : null,
        h('div', { class: 'kv' }, h('span', {}, t('total')), h('span', { class: 'v' }, inr(sale.total))),
        profitBox,
        h('button', { class: 'btn ghost sm', onclick: async () => {
          if (!(await requirePin())) return;
          const p = await billProfit(sale);
          mount(profitBox, h('div', { class: 'kv' }, h('span', {}, t('costOfGoods')), h('span', { class: 'v' }, inr(p.cogs))),
            h('div', { class: 'kv' }, h('span', {}, t('profit')), h('span', { class: `v ${p.profit < 0 ? 'neg' : 'pos'}` }, `${inr(p.profit)} (${pct(p.marginPct)})`)));
        } }, t('showProfit'))),
      paymentChoiceRow(),
      h('div', { class: 'grid2' },
        h('button', { class: 'btn', html: icon.whatsapp, onclick: () => shareBillWhatsApp(sale, shop, customer) }, h('span', {}, 'WhatsApp')),
        h('button', { class: 'btn', html: icon.share, onclick: () => shareBillImage(sale, shop, customer).catch(showError) }, h('span', {}, t('image')))),
      pdfButtons([sale], shop, customer),
      h('div', { class: 'grid2', style: 'margin-top:8px' },
        h('button', { class: 'btn', html: icon.print, onclick: () => printBill(sale, shop, customer) }, h('span', {}, t('print'))),
        canUndo(sale) ? h('button', { class: 'btn danger', html: icon.undo, onclick: async () => {
          if (!(await confirmDialog({ title: t('undoQ'), message: t('undoText'), okText: t('undo'), danger: true })) || !(await confirmCritical(t('undoBill')))) return;
          try { await undoSale(sale.id); await setSetting('lastSale', null); await refresh(); toast(t('saleUndone'), 'ok'); close(); reload(); } catch (e) { showError(e); }
        } }, h('span', {}, t('undo'))) : h('button', { class: 'btn soft', onclick: () => close() }, t('close'))));
  });
  if (reopen) { const fresh = await repo.sales.get(sale.id); reload(); await billSheet(fresh, reload); }
}

export async function render(root) {
  const box = h('div');
  const toolbar = h('div');
  const bar = h('div', { class: 'checkout hidden' });
  let list = [];
  let names = new Map();
  let customers = new Map();
  let selecting = false;
  const selected = new Set();

  const done = (x) => x.status !== 'PENDING';
  const pick = (pred) => { list.filter(pred).forEach((x) => selected.add(x.id)); draw(); };

  function drawToolbar() {
    if (!selecting) {
      mount(toolbar, h('button', { class: 'btn soft block', html: icon.receipt, style: 'margin-bottom:10px', onclick: () => { selecting = true; draw(); } },
        h('span', {}, t('selectBillsForPdf'))));
      return;
    }
    const today = dayKey(Date.now());
    const yesterday = dayKey(Date.now() - 86400000);
    mount(toolbar,
      paymentChoiceRow(),
      h('div', { class: 'row between' }, h('b', {}, t('selectBills')), h('button', { class: 'btn ghost sm', onclick: () => { selecting = false; selected.clear(); draw(); } }, t('cancel'))),
      h('div', { class: 'chips' },
        h('button', { class: 'chip', onclick: () => pick((x) => dayKey(x.at) === today) }, t('today')),
        h('button', { class: 'chip', onclick: () => pick((x) => dayKey(x.at) === yesterday) }, t('yesterday')),
        h('button', { class: 'chip', onclick: () => pick((x) => x.status === 'DONE') }, t('allShown')),
        h('button', { class: 'chip', onclick: () => { selected.clear(); draw(); } }, t('clear'))));
  }

  function drawBar() {
    if (!selecting) { bar.classList.add('hidden'); root.classList.remove('has-checkout'); return; }
    root.classList.add('has-checkout');
    bar.classList.remove('hidden');
    const chosen = () => list.filter((x) => selected.has(x.id)).sort((a, b) => a.at - b.at);
    const total = chosen().filter((x) => x.status === 'DONE').reduce((s, x) => s + x.total, 0);
    const btns = pdfButtons(async () => chosen(), store.settings, customers);
    if (!selected.size) btns.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    mount(bar, h('div', { class: 'inner' },
      h('div', { class: 'row between', style: 'margin-bottom:4px' }, h('span', { class: 'bold' }, `${selected.size} ${t('billsSelected')}`), h('span', { class: 'bold num' }, inr(total))),
      selected.size > 60 ? h('div', { class: 'tiny muted' }, t('largePdfNote')) : null,
      btns));
  }

  function draw() {
    drawToolbar();
    drawBar();
    mount(box, list.length ? h('div', { class: 'list' }, list.map((s) => {
      const on = selected.has(s.id);
      return h('button', { class: 'item', 'aria-pressed': selecting ? String(on) : null, onclick: () => {
        if (!selecting) { billSheet(s, load); return; }
        if (on) selected.delete(s.id); else selected.add(s.id);
        draw();
      } },
      selecting ? h('span', { class: `check ${on ? 'on' : ''}`, 'aria-hidden': 'true' }, on ? '✓' : '') : null,
      h('div', { class: 'grow' },
        h('div', { class: 'title' }, `#${s.id} · ${s.lines.length} ${t(s.lines.length === 1 ? 'item' : 'items')}`, s.status === 'VOIDED' ? h('span', { class: 'badge danger', style: 'margin-left:6px' }, t('voided')) : null),
        h('div', { class: 'sub' }, [formatDateTime(s.at), names.get(s.customerId)].filter(Boolean).join(' · '))),
      h('div', { class: 'end' }, h('div', { class: `bold num ${s.status === 'VOIDED' ? 'muted' : ''}`, style: s.status === 'VOIDED' ? 'text-decoration:line-through' : '' }, inr(s.total)),
        h('span', { class: `badge ${MODE_BADGE[s.paymentMode]}` }, s.paymentMode === 'SPLIT' ? t('split') : s.paymentMode)));
    })) : h('div', { class: 'card empty' }, t('noBills')));
  }

  async function load() {
    const [bills, cs] = await Promise.all([recentBills(200), repo.customers.all()]);
    list = bills.filter(done);
    customers = new Map(cs.map((c) => [c.id, c]));
    names = new Map(cs.map((c) => [c.id, c.name]));
    draw();
  }
  mount(root, toolbar, box, bar);
  await load();
  return () => root.classList.remove('has-checkout');
}
