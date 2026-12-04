// Packing units editor (product form) and pack labels.
import { h, sheet, field, toast, mount } from './dom.js';
import { t, getLang } from './i18n.js';
import { inr, qtyOf } from './format.js';
import { PACK_KINDS, packKindsFor, newPackId, validatePacks } from '../core/packs.js';
import { toPaise, paiseToInput } from '../core/money.js';
import { parseQty, qtyToInput } from '../core/units.js';

export const kindName = (kind) => (kind === 'dozen' ? t('dozen') : getLang() === 'hi' ? PACK_KINDS[kind]?.hi : PACK_KINDS[kind]?.en) ?? kind;

/** Contents in words: "50 kg", "48 pkt (4 dozen)", "15 L". */
export function packContents(product, pack) {
  const base = qtyOf(product, pack.qty);
  if (product.unitType === 'piece' && pack.qty % 12 === 0 && pack.qty > 12) return `${base} (${pack.qty / 12} ${t('dozen')})`;
  return base;
}

/** One pack: type, name, contents (pcs or dozen / kg / L), varies-per-bag, optional pack price. */
export function packSheet(product, pack = null) {
  const kinds = packKindsFor(product.unitType);
  let kind = pack?.kind ?? kinds[0];
  let pieceUnit = 'pcs';
  const bigUnit = product.unitType === 'weight' ? 'kg' : product.unitType === 'volume' ? 'L' : 'pcs';
  return sheet((close) => {
    const err = h('div', { class: 'err' });
    const label = h('input', { class: 'input', value: pack?.label ?? kindName(kind) });
    const qty = h('input', { class: 'input', inputmode: 'decimal', value: pack ? qtyToInput(pack.qty, bigUnit) : (kind === 'bag' ? '50' : '') });
    const price = h('input', { class: 'input', inputmode: 'decimal', value: pack?.salePrice != null ? paiseToInput(pack.salePrice) : '', placeholder: t('optional') });
    const variable = h('input', { type: 'checkbox', checked: pack ? !!pack.variable : PACK_KINDS[kind]?.variable });
    const kindBox = h('div');
    const unitBox = h('div');
    let labelTouched = !!pack;
    label.addEventListener('input', () => { labelTouched = true; });
    const drawKinds = () => mount(kindBox, h('div', { class: 'chips', style: 'flex-wrap:wrap' }, kinds.map((k) => h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(k === kind),
      onclick: () => { kind = k; if (!labelTouched) label.value = kindName(k); variable.checked = !!PACK_KINDS[k].variable; drawKinds(); },
    }, kindName(k)))));
    const drawUnit = () => mount(unitBox, product.unitType === 'piece'
      ? h('div', { class: 'seg', style: 'margin-bottom:12px' }, [['pcs', product.sellUnit === 'packet' ? 'pkt' : 'pcs'], ['dozen', t('dozen')]].map(([v, l]) =>
        h('button', { type: 'button', 'aria-pressed': String(v === pieceUnit), onclick: () => { pieceUnit = v; drawUnit(); } }, l)))
      : null);
    drawKinds();
    drawUnit();
    return h('form', { onsubmit: (e) => {
      e.preventDefault();
      let q;
      if (product.unitType === 'piece') {
        const n = Number(qty.value);
        q = Number.isInteger(n) ? n * (pieceUnit === 'dozen' ? 12 : 1) : NaN;
      } else q = parseQty(qty.value, bigUnit);
      const sp = price.value.trim() === '' ? null : toPaise(price.value);
      const next = { id: pack?.id ?? newPackId(), kind, label: label.value.trim(), qty: q, variable: product.unitType === 'weight' && variable.checked, salePrice: sp };
      const errors = validatePacks([next], product.unitType);
      if (Number.isNaN(sp)) errors.unshift(t('priceInvalid'));
      if (errors.length) { err.textContent = errors[0]; return; }
      close(next);
    } },
    h('h3', {}, pack ? t('editPack') : t('addPack')),
    h('div', { class: 'field' }, h('span', {}, t('packType')), kindBox),
    field(t('packName'), label, { hint: t('packNameHint') }),
    field(product.unitType === 'piece' ? t('piecesInPack') : `${t('contents')} (${bigUnit})`, qty),
    unitBox,
    product.unitType === 'weight' ? h('label', { class: 'row', style: 'margin-bottom:12px;min-height:48px' }, variable, h('span', {}, t('weightVaries'))) : null,
    field(`${t('packSalePrice')} ₹`, price, { hint: t('packSalePriceHint') }),
    err,
    h('div', { class: 'actions' },
      pack ? h('button', { type: 'button', class: 'btn danger', onclick: () => close('remove') }, t('remove')) : h('button', { type: 'button', class: 'btn soft', onclick: () => close(null) }, t('cancel')),
      h('button', { type: 'submit', class: 'btn primary' }, t('ok'))));
  });
}

/** Packs section for the product form. getProduct() returns {unitType, sellUnit}; packs is mutated. */
export function packsEditor(getProduct, packs) {
  const box = h('div', { class: 'field' });
  const draw = () => {
    const p = getProduct();
    mount(box,
      h('span', {}, t('packingUnits')),
      h('div', { class: 'hint', style: 'margin:0 0 6px' }, p.unitType === 'piece' ? t('packingHintPiece') : t('packingHintLoose')),
      packs.length ? h('div', { class: 'list', style: 'margin-bottom:8px' }, packs.map((pk, i) => h('button', { type: 'button', class: 'item', onclick: async () => {
        const r = await packSheet(p, pk);
        if (r === 'remove') packs.splice(i, 1); else if (r) packs[i] = r;
        draw();
      } },
      h('div', { class: 'grow' }, h('div', { class: 'title' }, `${pk.label} = ${packContents(p, pk)}`),
        h('div', { class: 'sub' }, [pk.variable ? t('weightVariesShort') : '', pk.salePrice != null ? `${t('packRate')} ${inr(pk.salePrice)}` : ''].filter(Boolean).join(' · '))),
      h('span', { class: 'badge' }, kindName(pk.kind))))) : null,
      h('button', { type: 'button', class: 'btn soft block', onclick: async () => {
        const r = await packSheet(p);
        if (r && r !== 'remove') { packs.push(r); draw(); }
      } }, `+ ${t('addPack')}`));
  };
  draw();
  return { el: box, redraw: draw, clearIncompatible: () => {
    const p = getProduct();
    for (let i = packs.length - 1; i >= 0; i--) if (validatePacks([packs[i]], p.unitType).length) packs.splice(i, 1);
    draw();
  } };
}
