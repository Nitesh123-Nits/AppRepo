// Bill arithmetic. Pure: no storage, no DOM.
//
// Cart line: { productId, name, qty, unitPrice, factor, amountOverride?, discount }
//   unitPrice is paise per sell unit and is frozen onto the sale at checkout.
//   amountOverride is set when the customer asked for "₹50 worth": the line charges exactly that.

import { allocateProportionally, roundToRupee, marginPct } from './money.js';
import { amountFor } from './units.js';

export const PAYMENT_MODES = Object.freeze(['CASH', 'UPI', 'UDHAAR']);

export function lineGross(line) {
  return line.amountOverride != null ? line.amountOverride : amountFor(line.qty, line.unitPrice, line.factor);
}

export function lineNet(line) {
  return lineGross(line) - (line.discount ?? 0);
}

/** Validate one cart line; returns an array of error codes (empty = valid). */
export function validateLine(line) {
  const e = [];
  if (!Number.isInteger(line.qty) || line.qty <= 0) e.push('QTY_POSITIVE');
  if (!Number.isInteger(line.unitPrice) || line.unitPrice < 0) e.push('PRICE_NON_NEGATIVE');
  const d = line.discount ?? 0;
  if (!Number.isInteger(d) || d < 0) e.push('DISCOUNT_NON_NEGATIVE');
  else if (d > lineGross(line)) e.push('DISCOUNT_TOO_BIG');
  return e;
}

/**
 * Totals for a bill. Line discounts come off each line, the bill discount comes off the
 * subtotal, then the total is rounded to the nearest rupee and the round-off is shown.
 */
export function computeBill(lines, billDiscount = 0) {
  const priced = lines.map((l) => {
    const gross = lineGross(l);
    const discount = l.discount ?? 0;
    return { ...l, gross, net: gross - discount };
  });
  const subtotal = priced.reduce((s, l) => s + l.gross, 0);
  const lineDiscounts = priced.reduce((s, l) => s + (l.discount ?? 0), 0);
  const afterLines = subtotal - lineDiscounts;
  const errors = [];
  if (!Number.isInteger(billDiscount) || billDiscount < 0) errors.push('DISCOUNT_NON_NEGATIVE');
  else if (billDiscount > afterLines) errors.push('DISCOUNT_TOO_BIG');
  const rawTotal = afterLines - billDiscount;
  const { rounded, roundOff } = roundToRupee(rawTotal);
  return {
    lines: priced,
    subtotal,
    lineDiscounts,
    billDiscount,
    rawTotal,
    roundOff,
    total: rounded,
    itemCount: priced.length,
    errors,
  };
}

/**
 * Spread the bill discount and round-off over lines (proportional to line net) so that
 * sum(line.revenue) === bill total. Lets product-level profit add up to bill profit.
 */
export function lineRevenues(bill) {
  const adjust = bill.roundOff - bill.billDiscount;
  const shares = allocateProportionally(adjust, bill.lines.map((l) => l.net));
  return bill.lines.map((l, i) => l.net + shares[i]);
}

/** Profit of a stored sale, including any later FIFO cost reconciliation deltas. */
export function saleProfit(sale, costAdjustments = []) {
  const adj = costAdjustments.filter((a) => a.saleId === sale.id).reduce((s, a) => s + a.delta, 0);
  const cogs = sale.lines.reduce((s, l) => s + l.cogs, 0) + adj;
  const revenue = sale.total;
  return { revenue, cogs, profit: revenue - cogs, marginPct: marginPct(revenue, cogs) };
}

/** Lines priced below their known unit cost (per sell unit). Warn, don't block. */
export function isBelowCost(unitPrice, unitCost) {
  return unitCost != null && unitCost > 0 && unitPrice < unitCost;
}

/**
 * GST included in a stored sale, grouped by rate. Shop prices are GST-inclusive, so for each line
 * taxable = value × 100 / (100 + rate). The bill discount is spread over lines first; round-off
 * is not taxed. Lines without a GST rate are left out.
 * @returns {{rate:number, value:number, taxable:number, tax:number}[]} sorted by rate
 */
export function gstBreakup(sale) {
  const shares = allocateProportionally(sale.billDiscount ?? 0, sale.lines.map((l) => l.net));
  const byRate = new Map();
  sale.lines.forEach((l, i) => {
    const rate = Number(l.gstPct);
    if (!Number.isFinite(rate) || rate <= 0) return;
    const value = l.net - shares[i];
    const taxable = Math.round((value * 100) / (100 + rate));
    const row = byRate.get(rate) ?? { rate, value: 0, taxable: 0, tax: 0 };
    row.value += value;
    row.taxable += taxable;
    row.tax += value - taxable;
    byRate.set(rate, row);
  });
  return [...byRate.values()].sort((a, b) => a.rate - b.rate);
}
