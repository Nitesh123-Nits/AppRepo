// Inventory: stock, value, margin, filters, product detail, manual adjustments.

import { confirmCritical } from '../pin.js';
import { h, mount, sheet, toast, showError, field, debounce } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { store, refresh } from '../store.js';
import { inr, pname, altName, priceLabel, qtyOf, pct } from '../format.js';
import { qtyKeypad } from '../keypad.js';
import { productForm } from './products.js';
import { describeInPacks } from '../../core/packs.js';
import { inventoryRows, productDetail, adjustStock } from '../../app/inventory.js';
import { searchProducts, indexProduct } from '../../core/search.js';
import { formatDateTime, formatDate, daysUntil } from '../../core/dates.js';
import { perUnitLabel } from '../../core/units.js';

const FILTERS = [
  ['all', 'all'], ['low', 'lowStock'], ['out', 'outOfStock'], ['negative', 'negativeStock'],
  ['exp7', 'expiring7'], ['exp30', 'expiring30'], ['dead', 'deadStock'], ['inactive', 'inactive'],
];

function matches(r, f) {
  const active = r.product.active;
  switch (f) {
    case 'all': return active;
    case 'low': return active && ['low', 'out', 'negative'].includes(r.status);
    case 'out': return active && r.status === 'out';
    case 'negative': return active && r.status === 'negative';
    case 'exp7': return r.expiryDays != null && r.expiryDays <= 7;
    case 'exp30': return r.expiryDays != null && r.expiryDays <= 30;
    case 'dead': return active && r.dead;
    case 'inactive': return !active;
    default: return true;
  }
}

const STATUS_BADGE = { negative: 'danger', out: 'danger', low: 'warn', ok: 'ok' };

export const REASONS = ['DAMAGE', 'EXPIRED', 'COUNT_CORRECTION', 'PERSONAL_USE'];

/** Adjust stock sheet with mandatory reason. Returns true if saved. */
export async function adjustFlow(product, { batch } = {}) {
  const res = await sheet((close) => {
    let reason = batch ? 'EXPIRED' : null;
    let direction = -1;
    const err = h('div', { class: 'err' });
    const note = h('input', { class: 'input', placeholder: t('optional') });
    const reasonBox = h('div', { class: 'chips', style: 'flex-wrap:wrap' });
    const dirBox = h('div');
    const drawReasons = () => mount(reasonBox, REASONS.map((r) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(r === reason), onclick: () => { reason = r; if (r !== 'COUNT_CORRECTION') direction = -1; drawReasons(); drawDir(); } }, t(`reason_${r}`))));
    const drawDir = () => mount(dirBox, reason === 'COUNT_CORRECTION'
      ? h('div', { class: 'seg', style: 'margin-bottom:12px' },
        h('button', { type: 'button', 'aria-pressed': String(direction < 0), onclick: () => { direction = -1; drawDir(); } }, `− ${t('reduce')}`),
        h('button', { type: 'button', 'aria-pressed': String(direction > 0), onclick: () => { direction = 1; drawDir(); } }, `+ ${t('increase')}`))
      : null);
    drawReasons();
    drawDir();
    return h('div', {},
      h('h3', {}, `${t('adjustStock')} · ${pname(product)}`),
      batch ? h('div', { class: 'banner warn' }, `${t('batch')} ${batch.batchNo || batch.id} · ${t('exp')} ${batch.expiry} · ${qtyOf(product, batch.remaining)}`) : null,
      h('div', { class: 'field' }, h('span', {}, t('reasonRequired')), reasonBox),
      dirBox,
      field(t('note'), note),
      err,
      h('div', { class: 'actions' },
        h('button', { class: 'btn soft', onclick: () => close(null) }, t('cancel')),
        h('button', { class: 'btn primary', onclick: () => {
          if (!reason) { err.textContent = t('chooseReason'); return; }
          close({ reason, direction, note: note.value.trim() });
        } }, t('next'))));
  });
  if (!res) return false;
  const stock = store.stock.get(product.id) ?? 0;
  const q = await qtyKeypad(product, { qty: batch && res.direction < 0 ? batch.remaining : undefined });
  if (!q) return false;
  if (res.direction < 0 && q.qty > Math.max(0, stock)) { toast(`${t('onlyInStock')} ${qtyOf(product, Math.max(0, stock))}`, 'error'); return false; }
  if (!(await confirmCritical(`${t('adjustStock')} · ${pname(product)}`))) return false;
  try {
    await adjustStock({ productId: product.id, delta: res.direction * q.qty, reason: res.reason, note: res.note, batchId: batch?.id });
    await refresh();
    toast(t('stockAdjusted'), 'ok');
    return true;
  } catch (e) { showError(e); return false; }
}

const MOVE_LABEL = () => ({ PURCHASE: t('mv_PURCHASE'), SALE: t('mv_SALE'), RETURN: t('mv_RETURN'), DAMAGE: t('mv_DAMAGE'), WASTAGE: t('mv_WASTAGE'), MANUAL_ADJUSTMENT: t('mv_MANUAL_ADJUSTMENT') });

export async function detailSheet(productId, { go } = {}) {
  let d = await productDetail(productId);
  await sheet((close) => {
    const body = h('div');
    const draw = () => {
      const p = d.product;
      const labels = MOVE_LABEL();
      mount(body,
        h('h3', {}, pname(p), p.active ? null : h('span', { class: 'badge', style: 'margin-left:8px' }, t('inactive'))),
        h('div', { class: 'card' },
          h('div', { class: 'row between' },
            h('div', {}, h('div', { class: 'muted small' }, t('inStock')), h('div', { class: `big-number ${d.qty < 0 ? 'neg' : ''}` }, qtyOf(p, d.qty)),
              d.qty > 0 && describeInPacks(p, d.qty, (q) => qtyOf(p, q)) ? h('div', { class: 'small muted' }, describeInPacks(p, d.qty, (q) => qtyOf(p, q))) : null),
            h('div', { class: 'right' }, h('div', { class: 'muted small' }, t('salePrice')), h('div', { class: 'bold' }, priceLabel(p)),
              store.cost.get(p.id) ? h('div', { class: 'small muted' }, `${t('buy')} ${priceLabel(p, store.cost.get(p.id))}`) : null)),
          d.owed ? h('div', { class: 'banner warn', style: 'margin-top:10px' }, `${t('owedExplain')} ${qtyOf(p, d.owed)}`) : null),
        h('div', { class: 'grid2' },
          h('button', { class: 'btn', onclick: async () => { if (await adjustFlow(p)) { d = await productDetail(productId); draw(); } } }, t('adjust')),
          h('button', { class: 'btn', onclick: async () => {
            // Edit in place over the details, then show the updated product.
            if (await productForm(store.byId.get(p.id) ?? p)) { d = await productDetail(productId); draw(); }
          } }, t('edit'))),
        h('div', { class: 'section-title' }, t('batches')),
        d.batches.length ? h('div', { class: 'list' }, d.batches.map((b) => {
          const days = daysUntil(b.expiry);
          return h('div', { class: 'item' },
            h('div', { class: 'grow' },
              h('div', { class: 'title' }, `${qtyOf(p, b.remaining)} @ ${inr(b.unitCost)}/${perUnitLabel(p.sellUnit)}`),
              h('div', { class: 'sub' }, [formatDate(b.receivedAt), b.batchNo, b.expiry ? `${t('exp')} ${b.expiry}` : null].filter(Boolean).join(' · '))),
            b.expiry && days <= 30 ? h('button', { class: `btn sm ${days < 0 ? 'danger' : 'soft'}`, onclick: async () => { if (await adjustFlow(p, { batch: b })) { d = await productDetail(productId); draw(); } } },
              days < 0 ? t('expired') : `${days}d`) : null);
        })) : h('div', { class: 'card empty' }, t('noBatches')),
        h('div', { class: 'section-title' }, t('priceHistory')),
        d.prices.length ? h('div', { class: 'list' }, d.prices.slice(0, 15).map((ph) => h('div', { class: 'item' },
          h('div', { class: 'grow' }, h('div', { class: 'title' }, ph.kind === 'BUY' ? t('buyPrice') : ph.kind === 'CUSTOMER' ? `⭐ ${t('customerPrice')}${ph.customerId && store.customerNames?.get(ph.customerId) ? ` · ${store.customerNames.get(ph.customerId)}` : ''}` : t('salePrice')), h('div', { class: 'sub' }, formatDateTime(ph.at))),
          h('div', { class: 'end' }, h('div', { class: 'bold' }, `${inr(ph.price)}/${perUnitLabel(p.sellUnit)}`), ph.prev != null ? h('div', { class: 'tiny muted' }, `${t('was')} ${inr(ph.prev)}`) : null)))) : h('div', { class: 'empty' }, '—'),
        h('div', { class: 'section-title' }, t('stockLedger')),
        h('div', { class: 'list' }, d.movements.slice(0, 40).map((m) => h('div', { class: 'item' },
          h('div', { class: 'grow' }, h('div', { class: 'title' }, labels[m.type] ?? m.type), h('div', { class: 'sub' }, [formatDateTime(m.at), m.reason && m.reason !== 'Sale' ? m.reason : null].filter(Boolean).join(' · '))),
          h('div', { class: `end bold num ${m.qty < 0 ? 'neg' : 'pos'}` }, `${m.qty > 0 ? '+' : ''}${qtyOf(p, m.qty)}`)))),
        d.movements.length > 40 ? h('div', { class: 'tiny muted', style: 'text-align:center' }, `${t('showingLatest')} 40 / ${d.movements.length}`) : null,
        h('button', { class: 'btn soft block', style: 'margin-top:12px', onclick: () => close() }, t('close')));
    };
    draw();
    return body;
  });
}

export async function render(root, { params, go }) {
  let filter = params.filter ?? 'all';
  let rows = await inventoryRows();
  const listBox = h('div');
  const summary = h('div', { class: 'stats' });
  const q = h('input', { class: 'input', type: 'search', placeholder: t('searchPlaceholder'), autocomplete: 'off' });
  const chipBox = h('div');

  const draw = () => {
    const visible = rows.filter((r) => matches(r, filter));
    const counts = Object.fromEntries(FILTERS.map(([f]) => [f, rows.filter((r) => matches(r, f)).length]));
    mount(chipBox, h('div', { class: 'chips' }, FILTERS.map(([f, label]) => h('button', {
      class: 'chip', 'aria-pressed': String(f === filter), onclick: () => { filter = f; draw(); },
    }, t(label), h('span', { class: 'count' }, counts[f])))));
    const activeRows = rows.filter((r) => r.product.active);
    const cost = activeRows.reduce((s, r) => s + r.costValue, 0);
    const sale = activeRows.reduce((s, r) => s + r.saleValue, 0);
    mount(summary,
      h('div', { class: 'stat' }, h('div', { class: 'label' }, t('valueAtCost')), h('div', { class: 'value' }, inr(Math.round(cost / 100) * 100))),
      h('div', { class: 'stat' }, h('div', { class: 'label' }, t('valueAtSale')), h('div', { class: 'value' }, inr(Math.round(sale / 100) * 100))),
      h('div', { class: 'stat' }, h('div', { class: 'label' }, t('margin')), h('div', { class: 'value' }, pct(sale ? ((sale - cost) / sale) * 100 : 0))));

    let list = visible;
    const s = q.value.trim();
    if (s) {
      const ids = new Set(searchProducts(visible.map((r) => indexProduct(r.product)), s, { limit: 100 }).map((p) => p.id));
      list = visible.filter((r) => ids.has(r.product.id));
    }
    if (filter.startsWith('exp')) list.sort((a, b) => a.expiryDays - b.expiryDays);
    else if (filter === 'low') list.sort((a, b) => a.qty - b.qty);
    else list.sort((a, b) => pname(a.product).localeCompare(pname(b.product)));

    mount(listBox, list.length ? h('div', { class: 'list' }, list.map((r) => {
      const p = r.product;
      return h('button', { class: 'item', onclick: async () => { await detailSheet(p.id, { go }); rows = await inventoryRows(); draw(); } },
        h('div', { class: 'grow' },
          h('div', { class: 'title ellipsis' }, pname(p)),
          h('div', { class: 'sub ellipsis' }, [`${inr(r.costValue)} ${t('atCost')}`, `${t('margin')} ${pct(r.marginPct)}`, r.nextExpiry ? `${t('exp')} ${r.nextExpiry}` : null].filter(Boolean).join(' · '))),
        h('div', { class: 'end' },
          h('div', { class: `bold num ${r.qty < 0 ? 'neg' : ''}` }, qtyOf(p, r.qty)),
          r.qty > 0 && describeInPacks(p, r.qty, (q) => qtyOf(p, q)) ? h('div', { class: 'tiny muted' }, describeInPacks(p, r.qty, (q) => qtyOf(p, q))) : null,
          r.status !== 'ok' ? h('span', { class: `badge ${STATUS_BADGE[r.status]}` }, t(`status_${r.status}`))
            : r.expiryDays != null && r.expiryDays <= 7 ? h('span', { class: 'badge warn' }, r.expiryDays < 0 ? t('expired') : `${t('exp')} ${r.expiryDays}d`)
              : r.dead ? h('span', { class: 'badge' }, t('deadStock')) : null));
    })) : h('div', { class: 'card empty' }, t('nothingHere')));
  };
  q.addEventListener('input', debounce(draw, 100));

  mount(root,
    summary,
    h('div', { class: 'row', style: 'margin-bottom:8px' }, h('div', { class: 'grow' }, q),
      h('button', { class: 'btn soft', html: icon.count, 'aria-label': t('stockCount'), onclick: () => go('count') }, h('span', {}, t('count')))),
    chipBox,
    listBox);
  draw();
}
