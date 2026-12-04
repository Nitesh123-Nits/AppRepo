// Inventory views, manual adjustments and stock counts.

import * as repo from '../data/repos.js';
import { tx, AppError, requireProduct, receiveStock, issueStock, provisionalCost } from './stockOps.js';
import { deriveStock, stockStatus, valuation, lastSoldAt, ADJUST_REASONS, expiringBatches, MOVEMENT } from '../core/stock.js';
import { unitFactor } from '../core/units.js';
import { averageCost } from '../core/fifo.js';
import { daysUntil, DAY_MS } from '../core/dates.js';

/**
 * Adjust stock with a mandatory reason. Negative delta takes stock out FIFO (or from a chosen
 * batch); positive delta adds a batch at the latest known cost.
 */
export async function adjustStock({ productId, delta, reason, note = '', batchId, at = Date.now() }) {
  const rule = ADJUST_REASONS[reason];
  if (!rule) throw new AppError('REASON_REQUIRED', 'Choose a reason for the adjustment');
  if (!Number.isInteger(delta) || delta === 0) throw new AppError('QTY_POSITIVE', 'Enter a quantity');
  return tx(async () => {
    const product = await requireProduct(productId);
    const ref = { kind: 'ADJUSTMENT', reason };
    const text = note ? `${reason}: ${note}` : reason;
    if (delta < 0) {
      return issueStock({ product, qty: -delta, type: rule.type, reason: text, ref, at, preferBatchId: batchId });
    }
    if (rule.loss) throw new AppError('INVALID', 'Damage or expiry can only reduce stock');
    const pc = await provisionalCost(product);
    return receiveStock({ product, qty: delta, unitCost: pc.unitCost, factor: pc.factor, type: rule.type, reason: text, ref, at });
  });
}

/** Opening stock for a new product, at a known buy price per sell unit. */
export async function addOpeningStock({ productId, qty, unitCost, expiry = null, at = Date.now() }) {
  return tx(async () => {
    const product = await requireProduct(productId);
    return receiveStock({
      product, qty, unitCost, factor: unitFactor(product.sellUnit), type: MOVEMENT.MANUAL_ADJUSTMENT,
      reason: 'OPENING_STOCK', ref: { kind: 'ADJUSTMENT', reason: 'OPENING_STOCK' }, expiry, at,
    });
  });
}

/** Differences between physical counts and the ledger. counts: [{productId, counted}] */
export async function previewCount(counts) {
  const stock = deriveStock(await repo.movements.all());
  return counts
    .filter((c) => Number.isInteger(c.counted) && c.counted >= 0)
    .map((c) => {
      const system = stock.get(c.productId) ?? 0;
      return { ...c, system, diff: c.counted - system };
    });
}

/** Apply a stock count: each difference becomes a COUNT_CORRECTION ledger entry. */
export async function applyCount(counts, at = Date.now()) {
  return tx(async () => {
    const rows = await previewCount(counts);
    let changed = 0;
    for (const r of rows) {
      if (r.diff === 0) continue;
      const product = await requireProduct(r.productId);
      const ref = { kind: 'COUNT', counted: r.counted, system: r.system };
      if (r.diff < 0) {
        await issueStock({ product, qty: -r.diff, type: MOVEMENT.MANUAL_ADJUSTMENT, reason: 'COUNT_CORRECTION', ref, at });
      } else {
        const pc = await provisionalCost(product);
        await receiveStock({ product, qty: r.diff, unitCost: pc.unitCost, factor: pc.factor, type: MOVEMENT.MANUAL_ADJUSTMENT, reason: 'COUNT_CORRECTION', ref, at });
      }
      changed++;
    }
    await repo.settings.set('lastCountAt', at);
    return { changed };
  });
}

/** One row per product with everything the inventory list and filters need. */
export async function inventoryRows(now = Date.now()) {
  const [products, movements, batches] = await Promise.all([repo.products.all(), repo.movements.all(), repo.batches.all()]);
  const stock = deriveStock(movements);
  const sold = lastSoldAt(movements);
  const byProduct = new Map();
  for (const b of batches) {
    if (!byProduct.has(b.productId)) byProduct.set(b.productId, []);
    byProduct.get(b.productId).push(b);
  }
  return products.map((p) => {
    const qty = stock.get(p.id) ?? 0;
    const bs = byProduct.get(p.id) ?? [];
    const factor = unitFactor(p.sellUnit);
    const v = valuation(p, qty, bs, factor);
    const exp = expiringBatches(bs, 30, now);
    const nextExpiry = exp[0]?.expiry ?? null;
    const lastSale = sold.get(p.id) ?? null;
    const created = p.createdAt ?? 0;
    return {
      product: p,
      qty,
      status: stockStatus(p, qty),
      ...v,
      avgCost: averageCost(bs, factor),
      nextExpiry,
      expiryDays: nextExpiry ? daysUntil(nextExpiry, now) : null,
      lastSoldAt: lastSale,
      dead: qty > 0 && (lastSale ? now - lastSale > 30 * DAY_MS : now - created > 30 * DAY_MS),
    };
  });
}

export async function productDetail(productId) {
  const [product, batches, movements, prices, open] = await Promise.all([
    requireProduct(productId),
    repo.batches.forProduct(productId),
    repo.movements.forProduct(productId),
    repo.priceHistory.forProduct(productId),
    repo.deficits.openForProduct(productId),
  ]);
  return {
    product,
    qty: movements.reduce((s, m) => s + m.qty, 0),
    batches: batches.filter((b) => b.remaining > 0).sort((a, b) => a.receivedAt - b.receivedAt),
    movements: movements.sort((a, b) => b.at - a.at),
    prices: prices.reverse(),
    owed: open.reduce((s, d) => s + d.qty - d.settledQty, 0),
  };
}

/** Counts used by the home dashboard. */
export async function lowStockCount() {
  const [products, movements] = await Promise.all([repo.products.active(), repo.movements.all()]);
  const stock = deriveStock(movements);
  return products.filter((p) => ['low', 'out', 'negative'].includes(stockStatus(p, stock.get(p.id) ?? 0))).length;
}
