// Stock In: record a purchase with several items, see last buy price, get a suggested sale price.

import { h, mount, sheet, toast, showError, field, debounce, confirmDialog } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { store, refresh } from '../store.js';
import { inr, pname, altName, priceLabel, qtyOf, inSellUnit } from '../format.js';
import { scanBarcode } from '../scanner.js';
import { recordPurchase, suppliersWithDues, addSupplier } from '../../app/purchases.js';
import { purchases as purchaseRepo } from '../../data/repos.js';
import { searchProducts } from '../../core/search.js';
import { suggestSalePrice } from '../../core/validation.js';
import { toPaise, paiseToInput } from '../../core/money.js';
import { parseQty, unitFactor, amountFor, perUnitLabel } from '../../core/units.js';
import { dayKey, dayStart, formatDateTime } from '../../core/dates.js';
import * as repo from '../../data/repos.js';

let draft = null;
const freshDraft = () => ({ supplierId: null, date: dayKey(Date.now()), invoiceNo: '', lines: [], amountPaid: null });

export async function pickProduct(title = t('chooseProduct')) {
  return sheet((close) => {
    const q = h('input', { class: 'input', type: 'search', placeholder: t('searchPlaceholder'), autocomplete: 'off', autofocus: true });
    const box = h('div', { class: 'list' });
    const render = () => {
      const s = q.value.trim();
      const rows = s ? searchProducts(store.index, s, { limit: 15 }) : [...store.products.filter((p) => p.active)].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 40);
      mount(box, rows.length ? rows.map((p) => h('button', { class: 'item', onclick: () => close(p) },
        h('div', { class: 'grow' }, h('div', { class: 'title' }, pname(p)), h('div', { class: 'sub' }, [altName(p), `${t('stock')}: ${qtyOf(p, store.stock.get(p.id) ?? 0)}`].filter(Boolean).join(' · '))),
        h('div', { class: 'end small muted' }, priceLabel(p)))) : h('div', { class: 'empty' }, t('noMatch')));
    };
    q.addEventListener('input', debounce(render, 80));
    render();
    return h('div', {}, h('h3', {}, title),
      h('div', { class: 'row', style: 'margin-bottom:8px' }, h('div', { class: 'grow' }, q),
        h('button', { class: 'btn soft', html: icon.scan, 'aria-label': t('scan'), onclick: async () => {
          const code = await scanBarcode();
          if (!code) return;
          const p = await repo.products.byBarcode(code);
          if (p) close(p); else toast(t('unknownBarcode'), 'error');
        } })),
      box);
  });
}

/** Edit one purchase line: qty in sell units, buy price per unit (or line total), expiry, new sale price. */
function lineSheet(p, line = {}) {
  const f = unitFactor(p.sellUnit);
  const unit = perUnitLabel(p.sellUnit);
  const lastBuy = store.cost.get(p.id);
  return sheet((close) => {
    const qty = h('input', { class: 'input', inputmode: 'decimal', value: line.qty ? inSellUnit(p, line.qty) : '', autofocus: true });
    const price = h('input', { class: 'input', inputmode: 'decimal', value: line.unitCost != null ? paiseToInput(line.unitCost) : lastBuy ? paiseToInput(lastBuy) : '' });
    const total = h('input', { class: 'input', inputmode: 'decimal' });
    const expiry = h('input', { class: 'input', type: 'date', value: line.expiry ?? '' });
    const batchNo = h('input', { class: 'input', value: line.batchNo ?? '' });
    const sale = h('input', { class: 'input', inputmode: 'decimal', value: paiseToInput(line.newSalePrice ?? p.salePrice) });
    const suggestBox = h('div', { class: 'hint' });
    const err = h('div', { class: 'err' });

    const parsed = () => ({ q: parseQty(qty.value, p.sellUnit), c: toPaise(price.value) });
    const recalc = (from) => {
      const { q, c } = parsed();
      if (from === 'total') {
        const tot = toPaise(total.value);
        if (Number.isFinite(q) && q > 0 && Number.isFinite(tot)) price.value = paiseToInput(Math.round((tot * f) / q));
      } else if (Number.isFinite(q) && Number.isFinite(c)) total.value = paiseToInput(amountFor(q, c, f));
      const cc = toPaise(price.value);
      if (Number.isFinite(cc) && cc > 0) {
        const sug = suggestSalePrice({ newBuyPrice: cc, lastBuyPrice: lastBuy, currentSalePrice: p.salePrice, mrp: p.mrp, defaultMarkupPct: store.settings.defaultMarkupPct ?? 10 });
        suggestBox.replaceChildren(`${t('suggested')}: `, h('button', { type: 'button', class: 'btn sm soft', onclick: () => { sale.value = paiseToInput(sug.price); } }, `${inr(sug.price)}/${unit}`), ` (${sug.markupPct}% ${t('markup')})`);
      } else suggestBox.replaceChildren();
    };
    qty.addEventListener('input', () => recalc('qty'));
    price.addEventListener('input', () => recalc('price'));
    total.addEventListener('input', () => recalc('total'));
    recalc('qty');

    return h('form', { onsubmit: (e) => {
      e.preventDefault();
      const { q, c } = parsed();
      const sp = toPaise(sale.value);
      if (!Number.isFinite(q) || q <= 0) { err.textContent = t('qtyPositive'); return; }
      if (!Number.isFinite(c)) { err.textContent = t('priceInvalid'); return; }
      if (!Number.isFinite(sp)) { err.textContent = t('priceInvalid'); return; }
      if (sp < c) toast(t('salePriceBelowCost'), 'error');
      close({ productId: p.id, qty: q, unitCost: c, expiry: expiry.value || null, batchNo: batchNo.value.trim(), newSalePrice: sp });
    } },
    h('h3', {}, pname(p)),
    lastBuy ? h('div', { class: 'banner info' }, `${t('lastBuyPrice')}: ${inr(lastBuy)}/${unit} · ${t('salePrice')}: ${inr(p.salePrice)}/${unit}`) : null,
    h('div', { class: 'grid2' },
      field(`${t('quantity')} (${unit})`, qty),
      field(`${t('buyPrice')} ₹/${unit}`, price)),
    field(t('lineTotalOptional'), total, { hint: t('lineTotalHint') }),
    h('div', { class: 'grid2' }, field(t('expiryOptional'), expiry), field(t('batchOptional'), batchNo)),
    field(`${t('salePrice')} ₹/${unit}`, sale),
    suggestBox,
    err,
    h('div', { class: 'actions' },
      line.productId ? h('button', { type: 'button', class: 'btn danger', onclick: () => close('remove') }, t('remove')) : h('button', { type: 'button', class: 'btn soft', onclick: () => close(null) }, t('cancel')),
      h('button', { class: 'btn primary', type: 'submit' }, t('ok'))));
  });
}

export async function supplierForm() {
  return sheet((close) => {
    const name = h('input', { class: 'input', autofocus: true, autocomplete: 'off' });
    const phone = h('input', { class: 'input', type: 'tel', inputmode: 'tel' });
    const notes = h('input', { class: 'input' });
    const due = h('input', { class: 'input', inputmode: 'decimal', placeholder: '0' });
    const err = h('div', { class: 'err' });
    return h('form', { onsubmit: async (e) => {
      e.preventDefault();
      const d = due.value.trim() ? toPaise(due.value) : 0;
      if (Number.isNaN(d)) { err.textContent = t('amountInvalid'); return; }
      try { close(await addSupplier({ name: name.value, phone: phone.value, notes: notes.value, openingDue: d })); } catch (ex) { err.textContent = ex.message; }
    } },
    h('h3', {}, t('addSupplier')), field(t('name'), name), field(t('phone'), phone), field(t('notes'), notes),
    field(t('openingDue'), due), err,
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn soft', onclick: () => close(null) }, t('cancel')), h('button', { class: 'btn primary' }, t('save'))));
  });
}

export async function render(root) {
  if (!draft) draft = freshDraft();
  let suppliers = await suppliersWithDues();

  async function chooseSupplier() {
    const id = await sheet((close) => h('div', {},
      h('h3', {}, t('chooseSupplier')),
      h('button', { class: 'btn primary block', style: 'margin-bottom:10px', onclick: () => close('new') }, `+ ${t('addSupplier')}`),
      h('div', { class: 'list' }, suppliers.length ? suppliers.map((s) => h('button', { class: 'item', onclick: () => close(s.id) },
        h('div', { class: 'grow' }, h('div', { class: 'title' }, s.name), h('div', { class: 'sub' }, s.notes || s.phone || '')),
        h('div', { class: `end bold ${s.payable > 0 ? 'neg' : ''}` }, inr(s.payable)))) : h('div', { class: 'empty' }, t('noSuppliers')))));
    if (id === 'new') {
      const nid = await supplierForm();
      if (nid) { suppliers = await suppliersWithDues(); draft.supplierId = nid; }
    } else if (id) draft.supplierId = id;
    draw();
  }

  async function addItem() {
    const p = await pickProduct();
    if (!p) return;
    const line = await lineSheet(p);
    if (line && line !== 'remove') { draft.lines.push(line); draw(); }
  }

  async function editItem(i) {
    const p = store.byId.get(draft.lines[i].productId);
    const r = await lineSheet(p, draft.lines[i]);
    if (r === 'remove') draft.lines.splice(i, 1);
    else if (r) draft.lines[i] = r;
    draw();
  }

  function total() {
    return draft.lines.reduce((s, l) => s + amountFor(l.qty, l.unitCost, unitFactor(store.byId.get(l.productId).sellUnit)), 0);
  }

  async function save() {
    const tot = total();
    const paid = draft.amountPaid ?? tot;
    if (!Number.isFinite(paid) || paid > tot) { toast(paid > tot ? t('paidMoreThanTotal') : t('amountInvalid'), 'error'); return; }
    try {
      const at = draft.date === dayKey(Date.now()) ? Date.now() : dayStart(draft.date) + 12 * 3600000;
      const r = await recordPurchase({ supplierId: draft.supplierId, at, invoiceNo: draft.invoiceNo.trim(), lines: draft.lines, amountPaid: paid });
      toast(`${t('purchaseSaved')} ${inr(r.total)}${r.amountDue ? ` · ${t('due')} ${inr(r.amountDue)}` : ''}`, 'ok');
      draft = freshDraft();
      await refresh();
      suppliers = await suppliersWithDues();
      draw();
    } catch (e) { showError(e); }
  }

  const body = h('div');
  function draw() {
    const sup = suppliers.find((s) => s.id === draft.supplierId);
    const tot = total();
    const paidInput = h('input', { class: 'input', inputmode: 'decimal', value: draft.amountPaid == null ? paiseToInput(tot) : paiseToInput(draft.amountPaid) });
    const dueLine = h('div', { class: 'hint' });
    const updateDue = (fromUser) => {
      const v = paidInput.value.trim() === '' ? 0 : toPaise(paidInput.value);
      if (fromUser) draft.amountPaid = Number.isFinite(v) ? v : null;
      dueLine.textContent = Number.isFinite(v) ? (v > tot ? t('paidMoreThanTotal') : `${t('due')}: ${inr(tot - v)}`) : t('amountInvalid');
    };
    paidInput.addEventListener('input', () => updateDue(true));
    updateDue(false);
    const date = h('input', { class: 'input', type: 'date', value: draft.date, max: dayKey(Date.now()), onchange: (e) => { draft.date = e.target.value || dayKey(Date.now()); } });
    const inv = h('input', { class: 'input', value: draft.invoiceNo, placeholder: t('optional'), oninput: (e) => { draft.invoiceNo = e.target.value; } });

    mount(body,
      h('div', { class: 'card' },
        field(t('supplier'), h('button', { class: 'btn block', style: 'justify-content:space-between', onclick: chooseSupplier },
          h('span', {}, sup ? sup.name : t('chooseSupplier')), sup?.payable ? h('span', { class: 'badge danger' }, `${t('due')} ${inr(sup.payable)}`) : null)),
        h('div', { class: 'grid2' }, field(t('date'), date), field(t('invoiceNo'), inv))),
      h('div', { class: 'section-title' }, `${t('items')} · ${draft.lines.length}`),
      draft.lines.length ? h('div', { class: 'list' }, draft.lines.map((l, i) => {
        const p = store.byId.get(l.productId);
        const f = unitFactor(p.sellUnit);
        return h('button', { class: 'item', onclick: () => editItem(i) },
          h('div', { class: 'grow' },
            h('div', { class: 'title' }, pname(p)),
            h('div', { class: 'sub' }, `${qtyOf(p, l.qty)} × ${inr(l.unitCost)}/${perUnitLabel(p.sellUnit)}${l.expiry ? ` · ${t('exp')} ${l.expiry}` : ''}`),
            l.newSalePrice !== p.salePrice ? h('div', { class: 'small pos' }, `${t('newSalePrice')} ${inr(l.newSalePrice)}`) : null),
          h('div', { class: 'end bold num' }, inr(amountFor(l.qty, l.unitCost, f))));
      })) : h('div', { class: 'card empty' }, t('noItemsYet')),
      h('button', { class: 'btn block', html: icon.plus, onclick: addItem }, h('span', {}, t('addItem'))),
      draft.lines.length ? h('div', { class: 'card', style: 'margin-top:12px' },
        h('div', { class: 'row between' }, h('span', { class: 'muted' }, t('billTotal')), h('span', { class: 'big-number' }, inr(tot))),
        field(t('amountPaidNow'), paidInput),
        dueLine,
        h('button', { class: 'btn primary block', disabled: !draft.supplierId, onclick: save }, draft.supplierId ? t('savePurchase') : t('chooseSupplierFirst'))) : null,
      recentBox);
    loadRecent();
  }

  const recentBox = h('div');
  async function loadRecent() {
    const list = await purchaseRepo.recent(8);
    const names = new Map(suppliers.map((s) => [s.id, s.name]));
    mount(recentBox, list.length ? [h('div', { class: 'section-title' }, t('recentPurchases')), h('div', { class: 'list' }, list.map((p) => h('div', { class: 'item' },
      h('div', { class: 'grow' }, h('div', { class: 'title' }, names.get(p.supplierId) ?? '—'), h('div', { class: 'sub' }, `${formatDateTime(p.at)} · ${p.lines.length} ${t(p.lines.length === 1 ? 'item' : 'items')}${p.invoiceNo ? ` · ${p.invoiceNo}` : ''}`)),
      h('div', { class: 'end' }, h('div', { class: 'bold num' }, inr(p.total)), p.amountDue ? h('div', { class: 'tiny neg' }, `${t('due')} ${inr(p.amountDue)}`) : null))))] : []);
  }

  mount(root, body);
  draw();
}
