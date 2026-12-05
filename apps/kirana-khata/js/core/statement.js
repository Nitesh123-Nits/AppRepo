// Customer statement: everything a customer bought (with items), what they paid, and what is pending.
// Pure: the caller loads the customer's sales and udhaar ledger entries.

import { customerEntryAmount } from './ledgers.js';
import { udhaarOf } from './billing.js';

/**
 * @param {{sales: object[], txns: object[], from: number, to: number}} input
 *   sales: the customer's stored sales (any payment mode); txns: their udhaar ledger entries.
 *   [from, to) is the statement period in epoch ms.
 * @returns {{opening:number, closing:number, entries:object[], totals:object}}
 *
 * Pending money comes only from the udhaar ledger, which is the source of truth. Udhaar bills appear
 * as bills (with items) rather than as their CREDIT_SALE entries; an undone bill and its SALE_UNDO
 * entry are both left out, because together they net to zero.
 */
export function buildStatement({ sales, txns, from, to }) {
  const voided = new Set(sales.filter((s) => s.status === 'VOIDED').map((s) => s.id));
  const before = txns.filter((t) => t.at < from);
  const opening = before.reduce((s, t) => s + customerEntryAmount(t), 0);

  const entries = [];
  for (const s of sales) {
    if (s.status !== 'DONE' || s.at < from || s.at >= to) continue;
    const udhaar = udhaarOf(s);
    entries.push({
      kind: 'BILL', at: s.at, id: s.id, sale: s, amount: s.total,
      paid: s.total - udhaar, udhaar, mode: s.paymentMode, change: udhaar,
    });
  }
  for (const t of txns) {
    if (t.at < from || t.at >= to) continue;
    if (t.type === 'CREDIT_SALE') {
      // Shown through its bill. Keep it only if the bill itself is missing (e.g. partial backup).
      if (t.ref?.saleId && (voided.has(t.ref.saleId) || sales.some((s) => s.id === t.ref.saleId))) continue;
    }
    if (t.type === 'SALE_UNDO' && t.ref?.saleId && voided.has(t.ref.saleId)) continue;
    entries.push({ kind: t.type, at: t.at, id: t.id, mode: t.mode ?? null, note: t.note ?? '', amount: t.amount, change: customerEntryAmount(t) });
  }
  entries.sort((a, b) => a.at - b.at || (a.kind === 'BILL' ? -1 : 1));

  let bal = opening;
  for (const e of entries) {
    bal += e.change;
    e.balance = bal;
  }

  const bills = entries.filter((e) => e.kind === 'BILL');
  const totals = {
    bills: bills.length,
    purchased: bills.reduce((s, e) => s + e.amount, 0),
    paidAtCounter: bills.reduce((s, e) => s + e.paid, 0),
    udhaarAdded: bills.reduce((s, e) => s + e.udhaar, 0),
    paymentsReceived: entries.filter((e) => e.kind === 'PAYMENT').reduce((s, e) => s + e.amount, 0),
    returnsCredited: entries.filter((e) => e.kind === 'RETURN_CREDIT').reduce((s, e) => s + e.amount, 0),
    items: bills.reduce((s, e) => s + e.sale.lines.length, 0),
  };
  totals.totalPaid = totals.paidAtCounter + totals.paymentsReceived;
  return { opening, closing: bal, entries, totals };
}

/** Products bought in the period, merged across bills: [{productId, name, qty, amount, bills}] */
export function productSummary(entries) {
  const m = new Map();
  for (const e of entries) {
    if (e.kind !== 'BILL') continue;
    for (const l of e.sale.lines) {
      const r = m.get(l.productId) ?? { productId: l.productId, name: l.name, hindiName: l.hindiName, unitType: l.unitType, sellUnit: l.sellUnit, qty: 0, amount: 0, bills: 0 };
      r.qty += l.qty;
      r.amount += l.net;
      r.bills += 1;
      m.set(l.productId, r);
    }
  }
  return [...m.values()].sort((a, b) => b.amount - a.amount);
}
