// Big numeric keypad sheet. Avoids the phone keyboard covering the screen at the counter.

import { h, sheet } from './dom.js';
import { t } from './i18n.js';
import { inr, pname, priceLabel } from './format.js';
import { parseQty, qtyForAmount, amountFor, unitFactor, isLoose, qtyToInput, formatQty } from '../core/units.js';
import { toPaise, paiseToInput } from '../core/money.js';
import { icon } from './icons.js';
import { packsFor, packToBase } from '../core/packs.js';

function keyGrid(onKey) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];
  return h('div', { class: 'keypad' }, keys.map((k) => h('button', {
    type: 'button', 'aria-label': k === '⌫' ? t('backspace') : k, onclick: () => onKey(k),
  }, k)));
}

function press(text, k, maxDecimals) {
  if (k === '⌫') return text.slice(0, -1);
  if (k === '.') return maxDecimals === 0 || text.includes('.') ? text : (text || '0') + '.';
  if (text.includes('.') && text.split('.')[1].length >= maxDecimals) return text;
  if (text === '0') return k;
  if (text.replace('.', '').length >= 7) return text;
  return text + k;
}

/**
 * Quantity entry for a product. Loose items can be entered by weight/volume or by ₹ amount.
 * @returns {Promise<{qty:number, amountOverride:number|null, unitPrice:number}|null>}
 */
export async function qtyKeypad(product, opts = {}) {
  const r = await qtyKeypadSheet(product, opts);
  if (!r?.weigh) return r;
  // Bags vary in weight: confirm the real weight, prefilled with count × nominal.
  const w = await qtyKeypadSheet(product, { qty: r.qty, unitPrice: r.unitPrice, stock: opts.stock, weighOnly: true, title: `${r.pack.count} ${r.pack.label} — ${t('actualWeight')}` });
  if (!w) return null;
  return { ...r, qty: w.qty, weigh: undefined };
}

function qtyKeypadSheet(product, { qty, amountOverride = null, unitPrice = product.salePrice, stock, pack = null, weighOnly = false, title } = {}) {
  const loose = isLoose(product);
  const packs = weighOnly ? [] : packsFor(product);
  const packOf = (m) => (typeof m === 'string' && m.startsWith('pack:') ? packs.find((x) => `pack:${x.id}` === m) : null);
  const big = product.unitType === 'weight' ? 'kg' : product.unitType === 'volume' ? 'L' : product.sellUnit;
  const small = product.unitType === 'weight' ? 'g' : product.unitType === 'volume' ? 'ml' : null;
  const factor = unitFactor(product.sellUnit);
  let mode = pack && packs.some((x) => x.id === pack.id) ? `pack:${pack.id}` : amountOverride != null ? 'amount' : loose ? (product.sellUnit === 'g' || product.sellUnit === 'ml' ? small : big) : big;
  let text = '';
  if (packOf(mode)) text = String(pack.count);
  else if (amountOverride != null) text = paiseToInput(amountOverride);
  else if (qty) text = qtyToInput(qty, mode);

  return sheet((close) => {
    const display = h('div', { class: 'val' });
    const calc = h('div', { class: 'calc' });
    const modeBox = h('div');
    const okBtn = h('button', { type: 'button', class: 'ok', onclick: () => submit() }, t('ok'));

    const current = () => {
      const pk = packOf(mode);
      if (pk) {
        const n = Number(text);
        if (!Number.isInteger(n) || n <= 0) return null;
        const base = packToBase(pk, n);
        const rate = Number.isInteger(pk.salePrice) && !pk.variable ? pk.salePrice * n : null;
        return { qty: base, amountOverride: rate, pack: { id: pk.id, label: pk.label, count: n }, weigh: pk.variable };
      }
      if (mode === 'amount') {
        const amt = toPaise(text);
        if (!Number.isFinite(amt) || amt <= 0) return null;
        const q = qtyForAmount(amt, unitPrice, factor);
        return Number.isFinite(q) && q > 0 ? { qty: q, amountOverride: amt } : null;
      }
      const q = parseQty(text, mode);
      return Number.isFinite(q) && q > 0 ? { qty: q, amountOverride: null } : null;
    };
    const unitText = (m) => (packOf(m) ? packOf(m).label : m === 'amount' ? '₹' : m === 'packet' ? 'pkt' : m);
    const render = () => {
      display.textContent = mode === 'amount' ? `₹${text || '0'}` : `${text || '0'} ${unitText(mode)}`;
      const c = current();
      const pk = packOf(mode);
      if (!c) calc.textContent = pk ? `1 ${pk.label} = ${qtyText(pk.qty)}${Number.isInteger(pk.salePrice) && !pk.variable ? ` · ${inr(pk.salePrice)}` : ''}` : priceLabel(product, unitPrice);
      else if (pk) calc.textContent = `= ${qtyText(c.qty)} · ${inr(c.amountOverride ?? amountFor(c.qty, unitPrice, factor))}${pk.variable ? ` · ${t('weighNext')}` : ''}`;
      else if (mode === 'amount') calc.textContent = `= ${qtyToInput(c.qty, big)} ${big}`;
      else calc.textContent = `= ${inr(amountFor(c.qty, unitPrice, factor))}`;
      if (c && stock != null && c.qty > stock) calc.append(h('div', { class: 'neg small' }, t('moreThanStock')));
      okBtn.disabled = !c;
    };
    const setMode = (m) => { mode = m; text = ''; renderModes(); render(); };
    const renderModes = () => {
      if (!loose && !packs.length) { modeBox.replaceChildren(); return; }
      const opts = weighOnly ? [[big, big], [small, small]] : loose ? [[big, big], [small, small], ['amount', '₹']] : [[big, unitText(big)]];
      const packOpts = packs.map((x) => [`pack:${x.id}`, x.label]);
      modeBox.replaceChildren(
        h('div', { class: 'seg', style: 'margin-bottom:8px' }, opts.map(([v, l]) =>
          h('button', { type: 'button', 'aria-pressed': String(mode === v), onclick: () => setMode(v) }, l))),
        packOpts.length ? h('div', { class: 'chips', style: 'margin-bottom:4px' }, packOpts.map(([v, l]) =>
          h('button', { type: 'button', class: 'chip', 'aria-pressed': String(mode === v), onclick: () => setMode(v) }, `📦 ${l}`))) : null);
    };
    const qtyText = (q) => formatQty(q, product.unitType, product.sellUnit);
    const quick = () => {
      if (weighOnly) return null;
      const presets = loose
        ? [[small, '100'], [small, '250'], [small, '500'], [big, '1'], [big, '2'], [big, '5'], ['amount', '10'], ['amount', '20'], ['amount', '50'], ['amount', '100']]
        : [[big, '1'], [big, '2'], [big, '3'], [big, '5'], [big, '6'], [big, '10'], [big, '12']];
      for (const x of packs) presets.unshift([`pack:${x.id}`, '1']);
      return h('div', { class: 'kp-quick chips' }, presets.map(([m, v]) => h('button', {
        type: 'button', class: 'chip', onclick: () => { mode = m; text = v; renderModes(); render(); },
      }, m === 'amount' ? `₹${v}` : `${v} ${unitText(m)}`)));
    };
    function submit() {
      const c = current();
      if (c) close({ ...c, unitPrice });
    }
    const maxDec = () => (packOf(mode) ? 0 : mode === 'amount' ? 2 : mode === 'pcs' || mode === 'packet' || mode === 'g' || mode === 'ml' ? 0 : 3);
    const grid = keyGrid((k) => { text = press(text, k, maxDec()); render(); });
    renderModes();
    render();
    return h('div', {},
      h('h3', {}, title ?? pname(product)),
      modeBox,
      h('div', { class: 'kp-display' }, display, calc),
      quick(),
      grid,
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn soft', onclick: () => close(null) }, t('cancel')),
        Object.assign(okBtn, { className: 'btn primary' })),
    );
  });
}

/** Amount entry (₹). Returns paise or null. */
export function amountKeypad(title, { initial = null, hint = '', allowZero = false } = {}) {
  let text = initial != null ? paiseToInput(initial) : '';
  return sheet((close) => {
    const display = h('div', { class: 'val' });
    const ok = h('button', { type: 'button', class: 'btn primary', onclick: () => submit() }, t('ok'));
    const value = () => (text === '' ? (allowZero ? 0 : NaN) : toPaise(text));
    const render = () => {
      display.textContent = `₹${text || '0'}`;
      const v = value();
      ok.disabled = !(Number.isFinite(v) && (allowZero ? v >= 0 : v > 0));
    };
    function submit() { const v = value(); if (Number.isFinite(v)) close(v); }
    const grid = keyGrid((k) => { text = press(text, k, 2); render(); });
    render();
    return h('div', {},
      h('h3', {}, title),
      hint ? h('p', { class: 'muted small' }, hint) : null,
      h('div', { class: 'kp-display' }, display),
      grid,
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn soft', onclick: () => close(null) }, t('cancel')), ok));
  });
}

export { icon };
