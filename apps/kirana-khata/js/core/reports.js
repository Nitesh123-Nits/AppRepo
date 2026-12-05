// Report calculations over plain arrays. The caller loads rows for the date range.

import { marginPct } from './money.js';
import { dayKey, daysInRange } from './dates.js';
import { MOVEMENT } from './stock.js';
import { paymentsOf } from './billing.js';

const active = (sales) => sales.filter((s) => s.status !== 'VOIDED');

function adjustmentsBySaleLine(costAdjustments) {
  const m = new Map();
  for (const a of costAdjustments) {
    const k = `${a.saleId}:${a.lineIndex}`;
    m.set(k, (m.get(k) ?? 0) + a.delta);
  }
  return m;
}

/**
 * Headline numbers. Customer returns in the range reduce sales and cost of goods.
 * @param sales stored sales in range
 * @param costAdjustments FIFO reconciliation deltas for those sales
 * @param customerReturns returns { amount, cost } in range
 */
export function salesSummary(sales, costAdjustments = [], customerReturns = []) {
  const s = active(sales);
  const adj = adjustmentsBySaleLine(costAdjustments);
  let gross = 0;
  let discounts = 0;
  let roundOff = 0;
  let revenue = 0;
  let cogs = 0;
  const byMode = { CASH: 0, UPI: 0, UDHAAR: 0 };
  for (const sale of s) {
    gross += sale.subtotal;
    discounts += sale.lineDiscounts + sale.billDiscount;
    roundOff += sale.roundOff;
    revenue += sale.total;
    const pm = paymentsOf(sale);
    for (const k of Object.keys(byMode)) byMode[k] += pm[k];
    sale.lines.forEach((l, i) => {
      cogs += l.cogs + (adj.get(`${sale.id}:${i}`) ?? 0);
    });
  }
  const returnsAmount = customerReturns.reduce((a, r) => a + r.amount, 0);
  const returnsCost = customerReturns.reduce((a, r) => a + r.cost, 0);
  const netRevenue = revenue - returnsAmount;
  const netCogs = cogs - returnsCost;
  return {
    billCount: s.length,
    gross,
    discounts,
    roundOff,
    revenue,
    returnsAmount,
    netRevenue,
    cogs: netCogs,
    profit: netRevenue - netCogs,
    marginPct: marginPct(netRevenue, netCogs),
    avgBill: s.length ? Math.round(revenue / s.length) : 0,
    byMode,
  };
}

/** Udhaar money actually collected from customers, by mode. */
export function udhaarCollected(customerTxns) {
  const out = { CASH: 0, UPI: 0, total: 0 };
  for (const t of customerTxns) {
    if (t.type !== 'PAYMENT') continue;
    const mode = t.mode === 'UPI' ? 'UPI' : 'CASH';
    out[mode] += t.amount;
    out.total += t.amount;
  }
  return out;
}

/**
 * Money that came in, by channel: cash and UPI sales plus udhaar payments received.
 * Udhaar sales are not money in until they are paid.
 */
export function moneyIn(summary, collected, refunds = { CASH: 0, UPI: 0 }) {
  const cash = summary.byMode.CASH + collected.CASH - (refunds.CASH ?? 0);
  const upi = summary.byMode.UPI + collected.UPI - (refunds.UPI ?? 0);
  return { cash, upi, udhaarGiven: summary.byMode.UDHAAR, udhaarCollected: collected.total, total: cash + upi };
}

/** Per-product quantity, revenue, cost and profit. */
export function productPerformance(sales, costAdjustments = []) {
  const adj = adjustmentsBySaleLine(costAdjustments);
  const m = new Map();
  for (const sale of active(sales)) {
    sale.lines.forEach((l, i) => {
      const p = m.get(l.productId) ?? { productId: l.productId, name: l.name, qty: 0, revenue: 0, cogs: 0, bills: 0 };
      p.qty += l.qty;
      p.revenue += l.revenue;
      p.cogs += l.cogs + (adj.get(`${sale.id}:${i}`) ?? 0);
      p.bills += 1;
      m.set(l.productId, p);
    });
  }
  return [...m.values()].map((p) => ({ ...p, profit: p.revenue - p.cogs, marginPct: marginPct(p.revenue, p.cogs) }));
}

export const topSelling = (perf, n = 5) => [...perf].sort((a, b) => b.revenue - a.revenue).slice(0, n);
export const mostProfitable = (perf, n = 5) => [...perf].sort((a, b) => b.profit - a.profit).slice(0, n);

/**
 * Slow movers: active products that have stock but sold least (or nothing) in the range.
 * @param stock Map productId -> qty
 */
export function slowMovers(products, perf, stock, n = 5) {
  const sold = new Map(perf.map((p) => [p.productId, p.revenue]));
  return products
    .filter((p) => p.active && (stock.get(p.id) ?? 0) > 0)
    .map((p) => ({ productId: p.id, name: p.name, revenue: sold.get(p.id) ?? 0, stock: stock.get(p.id) }))
    .sort((a, b) => a.revenue - b.revenue || b.stock - a.stock)
    .slice(0, n);
}

export function purchasesBySupplier(purchases, suppliers) {
  const names = new Map(suppliers.map((s) => [s.id, s.name]));
  const m = new Map();
  for (const p of purchases) {
    const r = m.get(p.supplierId) ?? { supplierId: p.supplierId, name: names.get(p.supplierId) ?? '—', count: 0, total: 0, paid: 0 };
    r.count += 1;
    r.total += p.total;
    r.paid += p.amountPaid;
    m.set(p.supplierId, r);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

/** Loss from damage, expiry and wastage (cost of the stock written off). */
export function wastageLoss(movements) {
  const out = { DAMAGE: 0, WASTAGE: 0, total: 0, count: 0 };
  for (const mv of movements) {
    if ((mv.type === MOVEMENT.DAMAGE || mv.type === MOVEMENT.WASTAGE) && mv.qty < 0) {
      out[mv.type] += mv.costPaise ?? 0;
      out.total += mv.costPaise ?? 0;
      out.count += 1;
    }
  }
  return out;
}

/** Sales and profit per IST day for charts. */
export function dailySeries(sales, costAdjustments, from, to) {
  const adj = adjustmentsBySaleLine(costAdjustments);
  const days = new Map(daysInRange(from, to).map((d) => [d, { day: d, sales: 0, profit: 0, bills: 0 }]));
  for (const sale of active(sales)) {
    const row = days.get(dayKey(sale.at));
    if (!row) continue;
    const cogs = sale.lines.reduce((s, l, i) => s + l.cogs + (adj.get(`${sale.id}:${i}`) ?? 0), 0);
    row.sales += sale.total;
    row.profit += sale.total - cogs;
    row.bills += 1;
  }
  return [...days.values()];
}

/** Sales by hour of day (IST) to see rush hours. */
export function hourlySeries(sales) {
  const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, sales: 0, bills: 0 }));
  for (const sale of active(sales)) {
    const h = new Date(sale.at + 330 * 60000).getUTCHours();
    hours[h].sales += sale.total;
    hours[h].bills += 1;
  }
  return hours;
}
