// The StockMovement ledger is append-only and is the source of truth for quantity.
// Movement: { id, productId, type, qty (signed, base units), costPaise, reason, ref, at }

import { costOf } from './fifo.js';
import { daysUntil } from './dates.js';
import { marginPct } from './money.js';

export const MOVEMENT = Object.freeze({
  PURCHASE: 'PURCHASE',
  SALE: 'SALE',
  RETURN: 'RETURN',
  DAMAGE: 'DAMAGE',
  WASTAGE: 'WASTAGE',
  MANUAL_ADJUSTMENT: 'MANUAL_ADJUSTMENT',
});

export const ADJUST_REASONS = Object.freeze({
  DAMAGE: { type: MOVEMENT.DAMAGE, loss: true },
  EXPIRED: { type: MOVEMENT.WASTAGE, loss: true },
  WASTAGE: { type: MOVEMENT.WASTAGE, loss: true },
  COUNT_CORRECTION: { type: MOVEMENT.MANUAL_ADJUSTMENT, loss: false },
  PERSONAL_USE: { type: MOVEMENT.MANUAL_ADJUSTMENT, loss: false },
  OPENING_STOCK: { type: MOVEMENT.MANUAL_ADJUSTMENT, loss: false },
});

/** Map productId -> current stock, derived purely from the ledger. */
export function deriveStock(movements) {
  const m = new Map();
  for (const mv of movements) m.set(mv.productId, (m.get(mv.productId) ?? 0) + mv.qty);
  return m;
}

export function stockOf(movements, productId) {
  return movements.reduce((s, mv) => (mv.productId === productId ? s + mv.qty : s), 0);
}

/**
 * Invariant between the ledger and the cost layers:
 *   ledger stock == sum(batch.remaining) - sum(open deficit qty)
 */
export function reconcile(stock, batches, deficits) {
  const inBatches = batches.reduce((s, b) => s + b.remaining, 0);
  const owed = deficits.reduce((s, d) => s + (d.status === 'CANCELLED' ? 0 : d.qty - d.settledQty), 0);
  return { ok: stock === inBatches - owed, stock, inBatches, owed };
}

export function stockStatus(product, qty) {
  if (qty < 0) return 'negative';
  if (qty === 0) return 'out';
  if (qty <= (product.lowStock ?? 0)) return 'low';
  return 'ok';
}

/** Batches with stock left that expire within `days` (includes already expired). */
export function expiringBatches(batches, days, now = Date.now()) {
  return batches
    .filter((b) => b.remaining > 0 && b.expiry && daysUntil(b.expiry, now) <= days)
    .sort((a, b) => (a.expiry < b.expiry ? -1 : 1));
}

/** Stock value at cost (from batches) and at current sale price, plus margin %. */
export function valuation(product, qty, batches, factor) {
  const costValue = batches.reduce((s, b) => s + (b.remaining > 0 ? costOf(b.remaining, b.unitCost, b.factor) : 0), 0);
  const saleValue = qty > 0 ? costOf(qty, product.salePrice, factor) : 0;
  return { costValue, saleValue, marginPct: marginPct(saleValue, costValue) };
}

/** Last time each product was sold, from the ledger. */
export function lastSoldAt(movements) {
  const m = new Map();
  for (const mv of movements) {
    if (mv.type !== MOVEMENT.SALE) continue;
    if ((m.get(mv.productId) ?? 0) < mv.at) m.set(mv.productId, mv.at);
  }
  return m;
}
