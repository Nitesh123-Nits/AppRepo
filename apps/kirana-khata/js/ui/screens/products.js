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
import { familySheet } from '../sizes-ui.js';
import { groupByFamily, parseSize, sizeLabel, priceRange } from '../../core/variants.js';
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
    const families = [...new Set(store.products.map((x) => x.family).filter(Boolean))].sort();
    const famIn = h('input', { class: 'input', value: p.family ?? '', list: 'fam-list', placeholder: 'Amul Ghee', autocomplete: 'off' });
    const famList = h('datalist', { id: 'fam-list' }, families.map((f) => h('option', { value: f })));
    const sizeIn = h('input', { class: 'input', value: p.size ? sizeLabel(p.size) : '', placeholder: '500 g', autocomplete: 'off' });
    const sizeBox = h('div');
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
      mount(sizeBox, unitType !== 'piece' ? null : h('details', { class: 'card', open: !!p.family },
        h('summary', { class: 'bold' }, `📏 ${t('sizeVariant')}`, p.family ? h('span', { class: 'muted small' }, ` · ${p.family} ${sizeLabel(p.size)}`) : null),
        h('p', { class: 'muted small' }, t('sizeVariantHelp')),
        h('div', { class: 'grid2' }, field(t('itemName'), famIn), field(t('packSize'), sizeIn)), famList,
        existing?.family ? h('button', { type: 'button', class: 'btn soft block', onclick: () => close({ addSizes: existing }) }, `+ ${t('addMoreSizes')}`) : null));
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
        family: unitType === 'piece' && famIn.value.trim() ? famIn.value.trim() : null,
        size: unitType === 'piece' && famIn.value.trim() ? parseSize(sizeIn.value) : null,
      };
      if (draft.family && !draft.size) { errors.textContent = t('sizeInvalid'); return; }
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
      existing ? null : h('button', { type: 'button', class: 'btn soft block sizes-cta', onclick: () => close({ sizes: name.value }) },
        h('b', {}, `📏 ${t('comesInSizes')}`), h('div', { class: 'tiny muted' }, t('comesInSizesSub'))),
      field(t('nameEnglish'), name),
      field(t('nameHindi'), hindi),
      field(t('searchWords'), keywords, { hint: t('searchWordsHint') }),
      field(t('category'), category), catList,
      unitBox,
      h('div', { class: 'grid2' }, field(t('salePrice'), sale, { hint: hintFor(sale) }), field(t('mrp'), mrp, { hint: hintFor(mrp) })),
      h('div', { class: 'grid2' }, field(t('buyPrice'), buy, { hint: hintFor(buy) }), field(t('gstPct'), gst)),
      h('div', { class: 'grid2' }, field(t('lowStockAt'), low), existing ? h('div') : field(t('openingStock'), opening)),
      packEd.el,
      sizeBox,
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

/** Add/edit with the sizes flow: productForm may hand over to the sizes sheet. Returns an id, ids or null. */
export async function productFlow(existing, preset = {}) {
  const r = await productForm(existing, preset);
  if (r && typeof r === 'object' && 'sizes' in r) return familySheet({ preset: { name: r.sizes, sizes: [] } });
  if (r && typeof r === 'object' && r.addSizes) return familySheet({ family: r.addSizes });
  return r;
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
  const expanded = new Set();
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
    const row = (p, nested) => h('div', { class: `item ${nested ? 'nested' : ''}` },
      h('button', { class: 'grow', style: 'border:0;background:none;text-align:left;padding:0;min-height:48px', onclick: () => edit(p) },
        h('div', { class: 'title' }, nested && p.size ? sizeLabel(p.size) : pname(p)),
        h('div', { class: 'sub' }, [nested ? null : altName(p), nested ? (p.mrp ? `MRP ${inr(p.mrp)}` : null) : p.category, p.barcode].filter(Boolean).join(' · '))),
      h('div', { class: 'end' }, h('div', { class: 'bold' }, priceLabel(p)), h('div', { class: 'tiny muted' }, qtyOf(p, store.stock.get(p.id) ?? 0))),
      h('button', { class: 'iconbtn', 'aria-label': t('history'), html: icon.history, onclick: () => detailSheet(p.id, { go }) }));
    const groups = groupByFamily(list);
    mount(listBox, list.length ? h('div', { class: 'list' }, groups.map((g) => {
      if (g.product) return row(g.product, false);
      const open = expanded.has(g.key) || !!s;
      const pr = priceRange(g.items);
      const head = h('button', { class: 'item family-head', onclick: () => { if (expanded.has(g.key)) expanded.delete(g.key); else expanded.add(g.key); draw(); } },
        h('div', { class: 'grow' }, h('div', { class: 'title' }, `${open ? '▾' : '▸'} ${g.family}`),
          h('div', { class: 'sub' }, `📏 ${g.items.length} ${t('sizes')}: ${g.items.map((x) => sizeLabel(x.size)).join(' · ')}`)),
        h('div', { class: 'end' }, h('div', { class: 'bold' }, pr ? (pr.min === pr.max ? inr(pr.min) : `${inr(pr.min)}–${inr(pr.max)}`) : ''),
          h('div', { class: 'tiny muted' }, `${g.items.reduce((s2, x) => s2 + Math.max(0, store.stock.get(x.id) ?? 0), 0)} ${t('pcsShort')}`)));
      return h('div', { class: 'family' }, head, open ? g.items.map((p) => row(p, true)) : null,
        open && !showInactive ? h('button', { class: 'btn ghost sm', style: 'margin:4px 0 8px 18px', onclick: async () => { if (await familySheet({ family: g.items[0] })) draw(); } }, `+ ${t('addMoreSizes')}`) : null);
    }))
      : h('div', { class: 'card empty' }, t('nothingHere')));
  }

  async function edit(p) {
    if (await productFlow(p)) draw();
  }

  q.addEventListener('input', debounce(draw, 100));
  mount(root,
    h('div', { class: 'row', style: 'margin-bottom:8px' }, h('div', { class: 'grow' }, q),
      h('button', { class: 'btn primary', html: icon.plus, 'aria-label': t('addProduct'), onclick: async () => { if (await productFlow()) draw(); } })),
    chipBox,
    h('button', { class: 'btn soft block', html: icon.upload, style: 'margin-bottom:12px', onclick: async () => { await importFlow(); draw(); } }, h('span', {}, t('importCsv'))),
    listBox);
  draw();

  if (params.new || params.edit) history.replaceState(null, '', '#/products');
  if (params.new) {
    const id = await productFlow(null, { name: params.name, barcode: params.barcode });
    if (id) { toast(t('productSaved'), 'ok'); draw(); }
  } else if (params.edit) {
    const p = store.byId.get(Number(params.edit));
    if (p) await edit(p);
  }
}
