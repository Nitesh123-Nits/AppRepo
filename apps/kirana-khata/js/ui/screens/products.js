// Products: list, add/edit, deactivate (soft delete), CSV import, price history.

import { confirmCritical } from '../pin.js';
import { h, mount, sheet, toast, showError, field, debounce, chips, pickFile, downloadBlob, confirmDialog, moneyHint } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { store, refresh } from '../store.js';
import { inr, pname, altName, priceLabel, qtyOf, inSellUnit } from '../format.js';
import { scanBarcode } from '../scanner.js';
import { detailSheet } from './inventory.js';
import { packsEditor } from '../packs-ui.js';
import { createProduct, updateProduct, setActive, importProducts, categories } from '../../app/catalog.js';
import { addOpeningStock } from '../../app/inventory.js';
import { parseProductCsv, productCsvTemplate } from '../../core/csv.js';
import { searchProducts, indexProduct } from '../../core/search.js';
import { UNIT_TYPES, parseQty, unitFactor, perUnitLabel } from '../../core/units.js';
import { toPaise, paiseToInput } from '../../core/money.js';

export async function productForm(existing, preset = {}) {
  const cats = await categories();
  const p = existing ?? {
    name: preset.name ?? '', hindiName: '', category: cats[0] ?? 'General', unitType: 'piece', sellUnit: 'pcs',
    salePrice: null, mrp: null, gstPct: null, lowStock: 0, barcode: preset.barcode ?? '', keywords: '', lastBuyPrice: null,
  };
  return sheet((close) => {
    const errors = h('div', { class: 'err' });
    const name = h('input', { class: 'input', value: p.name, autocomplete: 'off', autofocus: !existing });
    const hindi = h('input', { class: 'input', value: p.hindiName ?? '', lang: 'hi' });
    const keywords = h('input', { class: 'input', value: p.keywords ?? '', placeholder: 'chini, shakkar' });
    const category = h('input', { class: 'input', value: p.category ?? '', list: 'cat-list' });
    const catList = h('datalist', { id: 'cat-list' }, cats.map((c) => h('option', { value: c })));
    let unitType = p.unitType;
    let sellUnit = p.sellUnit;
    const unitBox = h('div');
    const sale = h('input', { class: 'input', inputmode: 'decimal', value: p.salePrice != null ? paiseToInput(p.salePrice) : '' });
    const mrp = h('input', { class: 'input', inputmode: 'decimal', value: p.mrp != null ? paiseToInput(p.mrp) : '' });
    const buy = h('input', { class: 'input', inputmode: 'decimal', value: p.lastBuyPrice != null ? paiseToInput(p.lastBuyPrice) : '' });
    const gst = h('input', { class: 'input', inputmode: 'decimal', value: p.gstPct ?? '' });
    const low = h('input', { class: 'input', inputmode: 'decimal', value: p.lowStock ? inSellUnit(p, p.lowStock) : '' });
    const opening = h('input', { class: 'input', inputmode: 'decimal', placeholder: '0' });
    const barcode = h('input', { class: 'input', value: p.barcode ?? '', inputmode: 'numeric' });
    const unitLabels = h('span');
    const hints = [];
    const hintFor = (input) => { const el = moneyHint(input, { parse: toPaise, format: inr, suffix: () => `/${perUnitLabel(sellUnit)}`, invalidText: t('amountInvalid') }); hints.push(el); return el; };
    const lockedUnits = !!existing && (store.stock.has(existing.id));
    const packs = (p.packs ?? []).map((x) => ({ ...x }));
    const packEd = packsEditor(() => ({ unitType, sellUnit }), packs);

    const drawUnits = () => {
      mount(unitBox,
        h('div', { class: 'field' }, h('span', {}, t('soldAs')),
          lockedUnits ? h('div', { class: 'muted' }, `${t(`ut_${unitType}`)} · ${sellUnit} (${t('unitLocked')})`)
            : h('div', { class: 'seg' }, Object.keys(UNIT_TYPES).map((u) => h('button', { type: 'button', 'aria-pressed': String(u === unitType), onclick: () => { unitType = u; sellUnit = UNIT_TYPES[u].sellUnits[0]; drawUnits(); packEd.clearIncompatible(); } }, t(`ut_${u}`))))),
        lockedUnits ? null : h('div', { class: 'field' }, h('span', {}, t('priceUnit')),
          h('div', { class: 'seg' }, UNIT_TYPES[unitType].sellUnits.map((su) => h('button', { type: 'button', 'aria-pressed': String(su === sellUnit), onclick: () => { sellUnit = su; drawUnits(); } }, `${t('per')} ${perUnitLabel(su)}`)))));
      unitLabels.textContent = perUnitLabel(sellUnit);
      hints.forEach((x) => x.refresh());
      for (const [el, base] of [[sale, t('salePrice')], [mrp, t('mrp')], [buy, t('buyPrice')]]) el.closest('label')?.querySelector('span') && (el.closest('label').querySelector('span').textContent = `${base} ₹/${perUnitLabel(sellUnit)}`);
      for (const [el, base] of [[low, t('lowStockAt')], [opening, t('openingStock')]]) el.closest('label')?.querySelector('span') && (el.closest('label').querySelector('span').textContent = `${base} (${perUnitLabel(sellUnit)})`);
    };

    const submit = async (e) => {
      e.preventDefault();
      const num = (el) => (el.value.trim() === '' ? null : toPaise(el.value));
      const draft = {
        name: name.value, hindiName: hindi.value, keywords: keywords.value, category: category.value || 'General',
        unitType, sellUnit, salePrice: num(sale), mrp: num(mrp), lastBuyPrice: num(buy),
        gstPct: gst.value.trim() === '' ? null : Number(gst.value),
        lowStock: low.value.trim() === '' ? 0 : parseQty(low.value, sellUnit),
        barcode: barcode.value.trim() || null,
        packs,
      };
      if (draft.salePrice == null) { errors.textContent = t('salePriceRequired'); return; }
      if ([draft.salePrice, draft.mrp, draft.lastBuyPrice].some((v) => Number.isNaN(v)) || Number.isNaN(draft.lowStock)) { errors.textContent = t('checkNumbers'); return; }
      const openQty = opening.value.trim() === '' ? 0 : parseQty(opening.value, sellUnit);
      if (Number.isNaN(openQty) || openQty < 0) { errors.textContent = t('checkNumbers'); return; }
      if (openQty > 0 && draft.lastBuyPrice == null) { errors.textContent = t('buyPriceForOpening'); return; }
      if (draft.lastBuyPrice != null && draft.salePrice < draft.lastBuyPrice) toast(t('salePriceBelowCost'), 'error');
      try {
        let id;
        if (existing) { await updateProduct(existing.id, draft); id = existing.id; } else id = await createProduct(draft);
        if (openQty > 0) await addOpeningStock({ productId: id, qty: openQty, unitCost: draft.lastBuyPrice });
        await refresh();
        close(id);
      } catch (ex) { errors.textContent = ex.message; }
    };

    const form = h('form', { onsubmit: submit },
      h('h3', {}, existing ? t('editProduct') : t('addProduct')),
      field(t('nameEnglish'), name),
      field(t('nameHindi'), hindi),
      field(t('searchWords'), keywords, { hint: t('searchWordsHint') }),
      field(t('category'), category), catList,
      unitBox,
      h('div', { class: 'grid2' }, field(t('salePrice'), sale, { hint: hintFor(sale) }), field(t('mrp'), mrp, { hint: hintFor(mrp) })),
      h('div', { class: 'grid2' }, field(t('buyPrice'), buy, { hint: hintFor(buy) }), field(t('gstPct'), gst)),
      h('div', { class: 'grid2' }, field(t('lowStockAt'), low), existing ? h('div') : field(t('openingStock'), opening)),
      packEd.el,
      field(t('barcode'), h('div', { class: 'row' }, h('div', { class: 'grow' }, barcode),
        h('button', { type: 'button', class: 'btn soft', html: icon.scan, 'aria-label': t('scan'), onclick: async () => { const c = await scanBarcode(); if (c) barcode.value = c; } }))),
      errors,
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn soft', onclick: () => close(null) }, t('cancel')),
        h('button', { type: 'submit', class: 'btn primary' }, t('save'))),
      existing ? h('button', { type: 'button', class: `btn block ${existing.active ? 'danger' : ''}`, style: 'margin-top:10px', onclick: async () => {
        const deactivate = existing.active;
        if (deactivate && !(await confirmDialog({ title: t('deactivateQ'), message: t('deactivateText'), okText: t('deactivate'), danger: true }))) return;
        if (deactivate && !(await confirmCritical(t('deactivate')))) return;
        await setActive(existing.id, !deactivate);
        await refresh();
        close(existing.id);
      } }, existing.active ? t('deactivate') : t('reactivate')) : null);
    drawUnits();
    return form;
  });
}

async function importFlow() {
  const action = await sheet((close) => h('div', {},
    h('h3', {}, t('importCsv')),
    h('p', { class: 'muted small' }, t('importHelp')),
    h('div', { class: 'stack' },
      h('button', { class: 'btn primary block', html: icon.upload, onclick: () => close('pick') }, h('span', {}, t('chooseCsv'))),
      h('button', { class: 'btn soft block', onclick: () => close('template') }, t('downloadTemplate')))));
  if (action === 'template') { downloadBlob(new Blob([productCsvTemplate()], { type: 'text/csv' }), 'products-template.csv'); return; }
  if (action !== 'pick') return;
  const file = await pickFile('.csv,text/csv');
  if (!file) return;
  const { items, errors } = parseProductCsv(await file.text());
  const ok = await sheet((close) => h('div', {},
    h('h3', {}, t('importPreview')),
    h('p', {}, `${items.length} ${t('readyToImport')}`),
    errors.length ? h('div', { class: 'banner warn', style: 'display:block' }, h('b', {}, `${errors.length} ${t('rowsWithErrors')}`),
      h('ul', { class: 'small' }, errors.slice(0, 12).map((e) => h('li', {}, `${t('row')} ${e.row}: ${e.message}`)))) : null,
    h('div', { class: 'list' }, items.slice(0, 8).map((i) => h('div', { class: 'item' }, h('div', { class: 'grow' }, i.product.name), h('div', { class: 'end small' }, `${inr(i.product.salePrice)}/${perUnitLabel(i.product.sellUnit)}`)))),
    h('div', { class: 'actions' }, h('button', { class: 'btn soft', onclick: () => close(false) }, t('cancel')),
      h('button', { class: 'btn primary', disabled: !items.length, onclick: () => close(true) }, t('import')))));
  if (!ok) return;
  try {
    const r = await importProducts(items);
    await refresh();
    toast(`${r.created} ${t('imported')}${r.skipped.length ? `, ${r.skipped.length} ${t('skippedExisting')}` : ''}`, 'ok');
  } catch (e) { showError(e); }
}

export async function render(root, { params, go }) {
  let cat = 'all';
  let showInactive = false;
  const q = h('input', { class: 'input', type: 'search', placeholder: t('searchPlaceholder'), autocomplete: 'off' });
  const listBox = h('div');
  const chipBox = h('div');

  function draw() {
    const cats = ['all', ...new Set(store.products.map((p) => p.category))];
    mount(chipBox, chips([...cats.map((c) => [c, c === 'all' ? t('all') : c]), ['__inactive', t('inactive')]], showInactive ? '__inactive' : cat, (v) => {
      if (v === '__inactive') { showInactive = true; cat = 'all'; } else { showInactive = false; cat = v; }
      draw();
    }));
    let list = store.products.filter((p) => (showInactive ? !p.active : p.active) && (cat === 'all' || p.category === cat));
    const s = q.value.trim();
    if (s) list = searchProducts(list.map(indexProduct), s, { limit: 200 });
    else list = list.sort((a, b) => pname(a).localeCompare(pname(b)));
    mount(listBox, list.length ? h('div', { class: 'list' }, list.map((p) => h('div', { class: 'item' },
      h('button', { class: 'grow', style: 'border:0;background:none;text-align:left;padding:0;min-height:48px', onclick: () => edit(p) },
        h('div', { class: 'title' }, pname(p)),
        h('div', { class: 'sub' }, [altName(p), p.category, p.barcode].filter(Boolean).join(' · '))),
      h('div', { class: 'end' }, h('div', { class: 'bold' }, priceLabel(p)), h('div', { class: 'tiny muted' }, qtyOf(p, store.stock.get(p.id) ?? 0))),
      h('button', { class: 'iconbtn', 'aria-label': t('history'), html: icon.history, onclick: () => detailSheet(p.id, { go }) }))))
      : h('div', { class: 'card empty' }, t('nothingHere')));
  }

  async function edit(p) {
    if (await productForm(p)) draw();
  }

  q.addEventListener('input', debounce(draw, 100));
  mount(root,
    h('div', { class: 'row', style: 'margin-bottom:8px' }, h('div', { class: 'grow' }, q),
      h('button', { class: 'btn primary', html: icon.plus, 'aria-label': t('addProduct'), onclick: async () => { if (await productForm()) draw(); } })),
    chipBox,
    h('button', { class: 'btn soft block', html: icon.upload, style: 'margin-bottom:12px', onclick: async () => { await importFlow(); draw(); } }, h('span', {}, t('importCsv'))),
    listBox);
  draw();

  if (params.new || params.edit) history.replaceState(null, '', '#/products');
  if (params.new) {
    const id = await productForm(null, { name: params.name, barcode: params.barcode });
    if (id) { toast(t('productSaved'), 'ok'); draw(); }
  } else if (params.edit) {
    const p = store.byId.get(Number(params.edit));
    if (p) await edit(p);
  }
}
