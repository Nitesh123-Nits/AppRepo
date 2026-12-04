// FIFO costing over batches (cost layers). Pure functions: callers persist the results.
//
// Batch:   { id, remaining, unitCost, factor, receivedAt }   unitCost = paise per sell unit
// Deficit: { id, qty, settledQty, provisionalCost, provisionalSettled, at }
//          A deficit is stock sold that no batch covered (stock went negative). It carries a
//          provisional cost, and is settled by the next stock that arrives.

export function costOf(qty, unitCost, factor) {
  return Math.round((qty * unitCost) / factor);
}

export function sortFifo(batches) {
  return [...batches].sort((a, b) => a.receivedAt - b.receivedAt || a.id - b.id);
}

/**
 * Take `qty` from batches oldest-first. `preferBatchId` is consumed first (e.g. writing off
 * the batch that actually expired).
 * @returns {{allocations: {batchId:number, qty:number, cost:number}[], shortfall:number, cost:number}}
 */
export function allocateFifo(batches, qty, { preferBatchId } = {}) {
  if (!Number.isInteger(qty) || qty <= 0) throw new Error('Quantity must be a positive integer');
  let ordered = sortFifo(batches.filter((b) => b.remaining > 0));
  if (preferBatchId != null) {
    ordered = [...ordered.filter((b) => b.id === preferBatchId), ...ordered.filter((b) => b.id !== preferBatchId)];
  }
  const allocations = [];
  let left = qty;
  let cost = 0;
  for (const b of ordered) {
    if (left === 0) break;
    const take = Math.min(b.remaining, left);
    const c = costOf(take, b.unitCost, b.factor);
    allocations.push({ batchId: b.id, qty: take, cost: c });
    cost += c;
    left -= take;
  }
  return { allocations, shortfall: left, cost };
}

/** Apply allocations to batches, returning new batch objects (input untouched). */
export function applyAllocations(batches, allocations) {
  const byId = new Map(allocations.map((a) => [a.batchId, a.qty]));
  return batches.map((b) => (byId.has(b.id) ? { ...b, remaining: b.remaining - byId.get(b.id) } : b));
}

/**
 * Settle open deficits (oldest first) with newly received stock at its real cost.
 * Each settlement yields a cost delta to post against the original sale.
 * @returns {{settlements: {deficitId, qty, actualCost, provisionalShare, delta, closes}[], remaining:number}}
 */
export function settleDeficits(deficits, qty, unitCost, factor) {
  const open = [...deficits]
    .filter((d) => d.qty - d.settledQty > 0)
    .sort((a, b) => a.at - b.at || a.id - b.id);
  const settlements = [];
  let left = qty;
  for (const d of open) {
    if (left === 0) break;
    const openQty = d.qty - d.settledQty;
    const take = Math.min(openQty, left);
    const closes = take === openQty;
    const provisionalShare = closes
      ? d.provisionalCost - d.provisionalSettled
      : Math.round((d.provisionalCost * take) / d.qty);
    const actualCost = costOf(take, unitCost, factor);
    settlements.push({ deficitId: d.id, qty: take, actualCost, provisionalShare, delta: actualCost - provisionalShare, closes });
    left -= take;
  }
  return { settlements, remaining: left };
}

/** Apply settlements to deficit objects, returning updated copies. */
export function applySettlements(deficits, settlements) {
  const byId = new Map(settlements.map((s) => [s.deficitId, s]));
  return deficits.map((d) => {
    const s = byId.get(d.id);
    if (!s) return d;
    return {
      ...d,
      settledQty: d.settledQty + s.qty,
      provisionalSettled: d.provisionalSettled + s.provisionalShare,
      status: s.closes ? 'SETTLED' : 'OPEN',
    };
  });
}

/** Latest known unit cost for provisional costing: newest batch, else a fallback price. */
export function latestCost(batches, fallback = { unitCost: 0, factor: 1 }) {
  if (!batches.length) return fallback;
  const newest = sortFifo(batches).at(-1);
  return { unitCost: newest.unitCost, factor: newest.factor };
}

/** Weighted-average unit cost (per sell unit with given factor) of remaining stock. */
export function averageCost(batches, factor) {
  let qty = 0;
  let value = 0;
  for (const b of batches) {
    if (b.remaining <= 0) continue;
    qty += b.remaining;
    value += (b.remaining * b.unitCost) / b.factor;
  }
  if (qty === 0) return null;
  return Math.round((value / qty) * factor);
}
