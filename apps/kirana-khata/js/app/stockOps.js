// Stock in / stock out primitives shared by every use case. Must run inside a transaction.

import * as repo from '../data/repos.js';
import { db, TABLES } from '../data/db.js';
import { allocateFifo, settleDeficits, costOf, latestCost } from '../core/fifo.js';
import { unitFactor } from '../core/units.js';

export class AppError extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

/** Run a read-write transaction over every table: one shop, one user, no contention. */
export function tx(fn) {
  return db.transaction('rw', TABLES.map((n) => db[n]), fn);
}

export async function requireProduct(productId) {
  const p = await repo.products.get(productId);
  if (!p) throw new AppError('NOT_FOUND', 'Product not found');
  return p;
}

/** Best-known cost per sell unit: newest batch, else product.lastBuyPrice, else 0. */
export async function provisionalCost(product) {
  const bs = await repo.batches.forProduct(product.id);
  const fallback = { unitCost: product.lastBuyPrice ?? 0, factor: unitFactor(product.sellUnit) };
  return latestCost(bs, fallback);
}

/**
 * Bring stock in. Open deficits (stock sold while negative) are settled first at this cost,
 * posting cost adjustments to their sales; the rest becomes a new batch.
 */
export async function receiveStock({ product, qty, unitCost, factor, type, reason, ref, expiry = null, batchNo = '', purchaseId = null, at }) {
  if (!Number.isInteger(qty) || qty <= 0) throw new AppError('QTY_POSITIVE', 'Quantity must be more than 0');
  if (!Number.isInteger(unitCost) || unitCost < 0) throw new AppError('PRICE_NON_NEGATIVE', 'Price cannot be negative');
  const open = await repo.deficits.openForProduct(product.id);
  const { settlements, remaining } = settleDeficits(open, qty, unitCost, factor);
  for (const s of settlements) {
    const d = open.find((x) => x.id === s.deficitId);
    await repo.deficits.put({
      ...d,
      settledQty: d.settledQty + s.qty,
      provisionalSettled: d.provisionalSettled + s.provisionalShare,
      status: s.closes ? 'SETTLED' : 'OPEN',
    });
    if (s.delta !== 0) {
      await repo.costAdjustments.add({
        saleId: d.saleId, lineIndex: d.lineIndex, productId: product.id, delta: s.delta, qty: s.qty, at, source: ref,
      });
    }
  }
  const batchId = await repo.batches.add({
    productId: product.id, purchaseId, initialQty: qty, remaining, unitCost, factor, expiry, batchNo, receivedAt: at, source: type,
  });
  await repo.movements.append({
    productId: product.id, type, qty, costPaise: costOf(qty, unitCost, factor), reason, ref: { ...ref, batchId }, at,
  });
  return { batchId, settledQty: qty - remaining };
}

/**
 * Take stock out FIFO (not for sales: those allow negative stock and live in sales.js).
 * Fails if there isn't enough stock, so write-offs can't invent negative stock.
 */
export async function issueStock({ product, qty, type, reason, ref, at, preferBatchId }) {
  if (!Number.isInteger(qty) || qty <= 0) throw new AppError('QTY_POSITIVE', 'Quantity must be more than 0');
  const bs = await repo.batches.forProduct(product.id);
  const alloc = allocateFifo(bs, qty, { preferBatchId });
  if (alloc.shortfall > 0) throw new AppError('INSUFFICIENT_STOCK', 'Not enough stock for this', { available: qty - alloc.shortfall });
  for (const a of alloc.allocations) {
    const b = bs.find((x) => x.id === a.batchId);
    await repo.batches.setRemaining(b.id, b.remaining - a.qty);
  }
  await repo.movements.append({
    productId: product.id, type, qty: -qty, costPaise: alloc.cost, reason, ref: { ...ref, allocations: alloc.allocations }, at,
  });
  return alloc;
}

export async function currentStock(productId) {
  const mv = await repo.movements.forProduct(productId);
  return mv.reduce((s, m) => s + m.qty, 0);
}
