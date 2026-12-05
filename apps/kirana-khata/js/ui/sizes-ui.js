// Sizes (variants) UI: create an item in several pack sizes, add sizes to an existing item,
// and pick a size at the counter.

import { h, mount, sheet, toast, field, moneyHint } from './dom.js';
import { t } from './i18n.js';
import { icon } from './icons.js';
import { store, refresh } from './store.js';
import { inr, pname } from './format.js';
import { scanBarcode } from './scanner.js';
import { createFamily, categories } from '../app/catalog.js';
import { SIZE_PRESETS, parseSize, sizeLabel, sizeKind, siblings, unitRate, bySize } from '../core/variants.js';
import { toPaise } from '../core/money.js';

const tr = (msg) => {
  const [head, tail] = String(msg ?? '').split(': ');
  const key = tail ?? head;
  const label = t(key);
  return tail ? `${head}: ${label}` : label;
};

/**
 * Create an item that comes in sizes, or add sizes to an existing family (pass `family` = one of its
 * products). Returns the new product ids or null.
 */
export async function familySheet({ family = null, preset = {} } = {}) {
  const cats = await categories();
  const existing = family ? siblings(store.products, family) : [];
  return sheet((close) => {
    const errors = h('div', { class: 'err' });
    const name = h('input', { class: 'input', value: family?.family ?? preset.name ?? '', autocomplete: 'off', autofocus: !family, placeholder: 'Fortune Sunflower Oil', disabled: !!family });
    const hindi = h('input', { class: 'input', value: family?.familyHindi ?? '', lang: 'hi', placeholder: 'फॉर्च्यून सूरजमुखी तेल', disabled: !!family });
    const category = h('input', { class: 'input', value: family?.category ?? cats[0] ?? 'General', list: 'fam-cat-list', disabled: !!family });
    const catList = h('datalist', { id: 'fam-cat-list' }, cats.map((c) => h('option', { value: c })));
    const keywords = h('input', { class: 'input', value: family?.keywords ?? '', placeholder: 'tel, sunflower', disabled: !!family });
    const gst = h('input', { class: 'input', inputmode: 'decimal', value: family?.gstPct ?? '', disabled: !!family });
    let kind = sizeKind(existing[0]?.size) ?? 'volume';
    const rows = [];
    const rowsBox = h('div', { class: 'stack' });
    const presetBox = h('div');

    const usedKeys = () => new Set([...existing.map((p) => sizeLabel(p.size)), ...rows.map((r) => r.sizeText())]);
    const drawPresets = () => mount(presetBox,
      h('div', { class: 'seg', style: 'margin-bottom:8px' }, [['weight', t('sizeWeight')], ['volume', t('sizeVolume')], ['count', t('sizeCount')]].map(([k, l]) =>
        h('button', { type: 'button', 'aria-pressed': String(k === kind), onclick: () => { kind = k; drawPresets(); } }, l))),
      h('div', { class: 'chips' }, SIZE_PRESETS[kind].map((s) => {
        const used = usedKeys().has(sizeLabel(parseSize(s)));
        return h('button', { type: 'button', class: 'chip', 'aria-pressed': String(used), disabled: existing.some((p) => sizeLabel(p.size) === sizeLabel(parseSize(s))),
          onclick: () => { if (used) { const r = rows.find((x) => x.sizeText() === sizeLabel(parseSize(s))); if (r) r.remove(); } else addRow(s); drawPresets(); } }, s.replace(' pcs', ' pc'));
      })),
      h('button', { type: 'button', class: 'btn ghost sm', style: 'margin-top:6px', onclick: () => addRow('') }, `+ ${t('otherSize')}`));

    function addRow(sizeText) {
      const size = h('input', { class: 'input', value: sizeText, placeholder: '750 ml', autocomplete: 'off' });
      const sale = h('input', { class: 'input', inputmode: 'decimal', placeholder: '₹' });
      const mrp = h('input', { class: 'input', inputmode: 'decimal', placeholder: '₹' });
      const buy = h('input', { class: 'input', inputmode: 'decimal', placeholder: '₹' });
      const opening = h('input', { class: 'input', inputmode: 'numeric', placeholder: '0' });
      const barcode = h('input', { class: 'input', inputmode: 'numeric', placeholder: t('optional') });
      const rate = h('div', { class: 'hint' });
      const upd = () => {
        const sz = parseSize(size.value), p = toPaise(sale.value);
        const ur = sz && Number.isFinite(p) ? unitRate(p, sz) : null;
        rate.textContent = !size.value.trim() ? '' : !sz ? `⚠ ${t('sizeInvalid')}` : ur ? `= ${inr(ur.rate)}/${ur.per}` : '';
      };
      size.addEventListener('input', () => { upd(); drawPresets(); });
      sale.addEventListener('input', upd);
      const el = h('div', { class: 'card size-row' },
        h('div', { class: 'row between' },
          h('div', { class: 'grow' }, field(t('packSize'), size, { hint: rate })),
          h('button', { type: 'button', class: 'iconbtn', 'aria-label': t('remove'), html: icon.x, onclick: () => { row.remove(); drawPresets(); } })),
        h('div', { class: 'grid2' },
          field(`${t('salePrice')} ₹`, sale, { hint: moneyHint(sale, { parse: toPaise, format: inr, invalidText: t('amountInvalid') }) }),
          field(`${t('mrp')} ₹`, mrp)),
        h('div', { class: 'grid2' }, field(`${t('buyPrice')} ₹`, buy), field(`${t('openingStock')} (${t('pcsShort')})`, opening)),
        field(t('barcode'), h('div', { class: 'row' }, h('div', { class: 'grow' }, barcode),
          h('button', { type: 'button', class: 'btn soft', html: icon.scan, 'aria-label': t('scan'), onclick: async () => { const c = await scanBarcode(); if (c) barcode.value = c; } }))));
      const row = {
        el, sizeText: () => sizeLabel(parseSize(size.value)),
        remove: () => { rows.splice(rows.indexOf(row), 1); el.remove(); },
        read: () => {
          const num = (x) => (x.value.trim() === '' ? null : toPaise(x.value));
          const op = opening.value.trim() === '' ? 0 : Number(opening.value);
          return { size: parseSize(size.value), salePrice: num(sale), mrp: num(mrp), lastBuyPrice: num(buy), openingStock: Number.isInteger(op) && op >= 0 ? op : NaN, barcode: barcode.value.trim() || null };
        },
      };
      rows.push(row);
      rowsBox.append(el);
      upd();
      if (!sizeText) size.focus(); else sale.focus();
    }

    const submit = async (e) => {
      e.preventDefault();
      errors.textContent = '';
      const data = rows.map((r) => r.read());
      if (data.some((d) => [d.salePrice, d.mrp, d.lastBuyPrice].some((v) => Number.isNaN(v)) || Number.isNaN(d.openingStock))) { errors.textContent = t('checkNumbers'); return; }
      try {
        const ids = await createFamily({
          family: name.value, familyHindi: hindi.value, category: category.value || 'General', keywords: keywords.value,
          gstPct: gst.value.trim() === '' ? null : Number(gst.value),
        }, data);
        await refresh();
        toast(`${ids.length} ${t('sizesSaved')}`, 'ok');
        close(ids);
      } catch (ex) { errors.textContent = tr(ex.message); }
    };

    drawPresets();
    if (!family) for (const s of preset.sizes ?? []) addRow(s);
    return h('form', { onsubmit: submit },
      h('h3', {}, family ? `${t('addSizesTo')} ${family.family}` : t('itemWithSizes')),
      family ? h('div', { class: 'card small' }, h('div', { class: 'muted' }, t('existingSizes')),
        h('div', { class: 'chips' }, existing.map((p) => h('span', { class: 'chip', 'aria-pressed': 'true' }, `${sizeLabel(p.size)} · ${inr(p.salePrice)}`))))
        : h('p', { class: 'muted small' }, t('itemWithSizesHelp')),
      family ? null : field(t('itemName'), name, { hint: t('itemNameHint') }),
      family ? null : field(t('nameHindi'), hindi),
      family ? null : h('div', { class: 'grid2' }, field(t('category'), category), field(t('gstPct'), gst)), catList,
      family ? null : field(t('searchWords'), keywords),
      h('div', { class: 'section-title', style: 'margin-top:10px' }, t('tapSizesToAdd')),
      presetBox,
      rowsBox,
      errors,
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn soft', onclick: () => close(null) }, t('cancel')),
        h('button', { type: 'submit', class: 'btn primary' }, t('save'))));
  });
}

/**
 * Counter size picker: big buttons, one per size. Each tap adds one to the bill and the sheet stays open
 * (customers often take 2 × 1 L + 1 × 500 ml); a loose-sold sibling is left out (it has no size).
 *   opts.priceOf(p) → { price, special }   opts.onPick(p) → adds to cart
 */
export function sizePicker(items, { priceOf, onPick, title }) {
  const sizes = [...items].filter((p) => p.size).sort(bySize);
  const counts = new Map();
  return sheet((close) => {
    const grid = h('div', { class: 'size-grid' });
    const total = h('div', { class: 'small muted', style: 'text-align:center;margin-top:8px' });
    const draw = () => {
      mount(grid, sizes.map((p) => {
        const { price, special } = priceOf(p);
        const stock = store.stock.get(p.id) ?? 0;
        const n = counts.get(p.id) ?? 0;
        const ur = unitRate(price, p.size);
        return h('button', { class: `size-btn ${n ? 'on' : ''} ${stock <= 0 ? 'short' : ''}`, onclick: () => { onPick(p); counts.set(p.id, n + 1); navigator.vibrate?.(12); draw(); } },
          n ? h('span', { class: 'size-n' }, `×${n}`) : null,
          h('b', {}, sizeLabel(p.size)),
          h('span', { class: 'size-price' }, `${special ? '⭐ ' : ''}${inr(price)}`),
          p.mrp && p.mrp > price ? h('s', { class: 'tiny muted' }, `MRP ${inr(p.mrp)}`) : null,
          h('span', { class: `tiny ${stock <= 0 ? 'neg' : 'muted'}` }, stock <= 0 ? (stock < 0 ? t('negative') : t('out')) : `${t('stock')} ${stock}`),
          ur ? h('span', { class: 'tiny muted' }, `${inr(ur.rate)}/${ur.per}`) : null);
      }));
      const added = [...counts.values()].reduce((s, x) => s + x, 0);
      total.textContent = added ? `${added} ${t('addedToBill')}` : t('tapSizeToAdd');
    };
    draw();
    return h('div', {},
      h('h3', {}, title ?? pname(sizes[0])?.replace(/\s+\S+\s+\S+$/, '')),
      grid, total,
      h('button', { class: 'btn primary block', style: 'margin-top:12px', onclick: () => close([...counts.entries()]) }, t('done')));
  });
}
