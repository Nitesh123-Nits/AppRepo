// Loads rows for a date range and runs the pure report functions over them.

import * as repo from '../data/repos.js';
import { expenseSummary } from '../core/expenses.js';
import { salesSummary, udhaarCollected, moneyIn, productPerformance, topSelling, mostProfitable, slowMovers, purchasesBySupplier, wastageLoss, dailySeries, hourlySeries } from '../core/reports.js';
import { deriveStock, valuation, stockStatus } from '../core/stock.js';
import { saleProfit } from '../core/billing.js';
import { unitFactor } from '../core/units.js';
import { rangeFor, DAY_MS } from '../core/dates.js';

async function salesWithAdjustments(from, to) {
  const sales = await repo.sales.between(from, to);
  const done = sales.filter((s) => s.status === 'DONE' || s.status === 'VOIDED');
  const adj = await repo.costAdjustments.forSales(done.map((s) => s.id));
  return { sales: done, adj };
}

export async function stockValue() {
  const [products, movements, batches] = await Promise.all([repo.products.all(), repo.movements.all(), repo.batches.all()]);
  const stock = deriveStock(movements);
  const bp = new Map();
  for (const b of batches) (bp.get(b.productId) ?? bp.set(b.productId, []).get(b.productId)).push(b);
  let cost = 0;
  let sale = 0;
  for (const p of products) {
    const v = valuation(p, stock.get(p.id) ?? 0, bp.get(p.id) ?? [], unitFactor(p.sellUnit));
    cost += v.costValue;
    sale += v.saleValue;
  }
  return { cost, sale, stock, products };
}

export async function loadReport({ from, to }) {
  const [{ sales, adj }, purchases, returns, movements, ctx, suppliers, sv, exp] = await Promise.all([
    salesWithAdjustments(from, to),
    repo.purchases.between(from, to),
    repo.returns.between(from, to),
    repo.movements.between(from, to),
    repo.customerTxns.between(from, to),
    repo.suppliers.all(),
    stockValue(),
    repo.expenses.between(from, to),
  ]);
  const customerReturns = returns.filter((r) => r.kind === 'CUSTOMER');
  const summary = salesSummary(sales, adj, customerReturns);
  const collected = udhaarCollected(ctx);
  const refunds = { CASH: 0, UPI: 0 };
  for (const r of customerReturns) if (r.refundMode in refunds) refunds[r.refundMode] += r.amount;
  const perf = productPerformance(sales, adj);
  return {
    from,
    to,
    summary,
    collected,
    money: moneyIn(summary, collected, refunds),
    top: topSelling(perf, 8),
    profitable: mostProfitable(perf, 8),
    slow: slowMovers(sv.products, perf, sv.stock, 8),
    bySupplier: purchasesBySupplier(purchases, suppliers),
    purchaseTotal: purchases.reduce((s, p) => s + p.total, 0),
    wastage: wastageLoss(movements),
    returns: { customer: customerReturns.reduce((s, r) => s + r.amount, 0), supplier: returns.filter((r) => r.kind === 'SUPPLIER').reduce((s, r) => s + r.amount, 0) },
    series: to - from <= 92 * DAY_MS ? dailySeries(sales, adj, from, to) : null,
    hourly: hourlySeries(sales),
    stockValue: { cost: sv.cost, sale: sv.sale },
    expenses: expenseSummary(exp),
    netProfit: summary.profit - exp.reduce((s, e) => s + e.amount, 0),
  };
}

/** Today's numbers for the home dashboard. */
export async function dashboard(now = Date.now()) {
  const { from, to } = rangeFor('today', now);
  const [{ sales, adj }, products, movements] = await Promise.all([
    salesWithAdjustments(from, to), repo.products.active(), repo.movements.all(),
  ]);
  const s = salesSummary(sales, adj);
  const stock = deriveStock(movements);
  const low = products.filter((p) => ['low', 'out', 'negative'].includes(stockStatus(p, stock.get(p.id) ?? 0))).length;
  return { sales: s.revenue, profit: s.profit, bills: s.billCount, lowStock: low };
}

export async function billProfit(sale) {
  const adj = await repo.costAdjustments.forSales([sale.id]);
  return saleProfit(sale, adj);
}

export async function recentBills(n = 50) {
  const list = await repo.sales.recent(n);
  return list.filter((s) => s.status !== 'PENDING');
}

/** Most-sold products in the last N days, for the frequent items grid and search ranking. */
export async function popularity(days = 30, now = Date.now()) {
  const sales = await repo.sales.between(now - days * DAY_MS, now + 1);
  const m = new Map();
  for (const s of sales) if (s.status === 'DONE') for (const l of s.lines) m.set(l.productId, (m.get(l.productId) ?? 0) + 1);
  return m;
}
