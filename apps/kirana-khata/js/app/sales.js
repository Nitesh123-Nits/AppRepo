// Checkout and undo. Sales may push stock negative; the shortfall is tracked as a deficit
// with a provisional cost that is reconciled when stock next arrives.

import * as repo from '../data/repos.js';
import { tx, AppError, requireProduct, provisionalCost } from './stockOps.js';
import { computeBill, lineRevenues, validateLine, PAYMENT_MODES, resolvePayments, udhaarOf } from '../core/billing.js';
import { allocateFifo, costOf } from '../core/fifo.js';
import { MOVEMENT } from '../core/stock.js';
import { CUSTOMER_TXN } from '../core/ledgers.js';

export const UNDO_WINDOW_MS = 5 * 60 * 1000;

/**
 * @param {{lines: object[], billDiscount?: number, paymentMode: string, customerId?: number, at?: number, note?: string}} input
 * @returns {Promise<object>} the stored sale
 */
export async function checkout({ lines, billDiscount = 0, paymentMode, payments = null, customerId = null, at = Date.now(), note = '' }) {
  if (!lines?.length) throw new AppError('EMPTY_CART', 'Add at least one item');
  if (!payments && !PAYMENT_MODES.includes(paymentMode)) throw new AppError('BAD_MODE', 'Choose Cash, UPI or Udhaar');
  lines.forEach((l, i) => {
    const errs = validateLine(l);
    if (errs.length) throw new AppError(errs[0], `Line ${i + 1}: ${errs[0]}`);
  });
  const bill = computeBill(lines, billDiscount);
  if (bill.errors.length) throw new AppError(bill.errors[0], 'Discount is larger than the bill');
  const revenues = lineRevenues(bill);
  // One mode pays the whole bill, or a split (part cash / UPI, rest udhaar).
  const pay = resolvePayments(bill.total, payments ?? { [paymentMode]: bill.total });
  if (pay.error) throw new AppError(pay.error, 'Payment parts must add up to the bill total');
  if (pay.payments.UDHAAR > 0 && !customerId) throw new AppError('CUSTOMER_REQUIRED', 'Choose a customer for udhaar');

  return tx(async () => {
    if (customerId && !(await repo.customers.get(customerId))) throw new AppError('NOT_FOUND', 'Customer not found');
    const saleId = await repo.sales.add({ at, status: 'PENDING' });
    const stored = [];
    const warnings = [];
    for (let i = 0; i < bill.lines.length; i++) {
      const l = bill.lines[i];
      const product = await requireProduct(l.productId);
      const bs = await repo.batches.forProduct(product.id);
      const alloc = allocateFifo(bs, l.qty);
      for (const a of alloc.allocations) {
        const b = bs.find((x) => x.id === a.batchId);
        await repo.batches.setRemaining(b.id, b.remaining - a.qty);
      }
      let cogs = alloc.cost;
      if (alloc.shortfall > 0) {
        const pc = await provisionalCost(product);
        const provisional = costOf(alloc.shortfall, pc.unitCost, pc.factor);
        cogs += provisional;
        await repo.deficits.add({
          productId: product.id, saleId, lineIndex: i, qty: alloc.shortfall, settledQty: 0,
          provisionalCost: provisional, provisionalSettled: 0, status: 'OPEN', at,
        });
        warnings.push({ productId: product.id, name: product.name, shortfall: alloc.shortfall });
      }
      await repo.movements.append({
        productId: product.id, type: MOVEMENT.SALE, qty: -l.qty, costPaise: cogs, reason: 'Sale',
        ref: { kind: 'SALE', saleId, lineIndex: i }, at,
      });
      stored.push({
        productId: product.id,
        name: product.name,
        hindiName: product.hindiName ?? '',
        unitType: product.unitType,
        sellUnit: product.sellUnit,
        gstPct: product.gstPct ?? null,
        mrp: product.mrp ?? null,
        qty: l.qty,
        unitPrice: l.unitPrice, // frozen at time of sale
        factor: l.factor,
        amountOverride: l.amountOverride ?? null,
        gross: l.gross,
        discount: l.discount ?? 0,
        net: l.net,
        revenue: revenues[i],
        cogs,
        allocations: alloc.allocations,
        shortfall: alloc.shortfall,
        pack: l.pack ? { id: l.pack.id, label: l.pack.label, count: l.pack.count } : null,
      });
    }
    const sale = {
      id: saleId,
      at,
      status: 'DONE',
      lines: stored,
      subtotal: bill.subtotal,
      lineDiscounts: bill.lineDiscounts,
      billDiscount: bill.billDiscount,
      roundOff: bill.roundOff,
      total: bill.total,
      paymentMode: pay.mode,
      payments: pay.payments,
      customerId,
      note,
      warnings,
    };
    await repo.sales.update(saleId, sale);
    if (pay.payments.UDHAAR > 0) {
      await repo.customerTxns.add({ customerId, type: CUSTOMER_TXN.CREDIT_SALE, amount: pay.payments.UDHAAR, ref: { saleId }, at, note: `Bill #${saleId}` });
    }
    await repo.settings.set('lastSale', { id: saleId, at });
    return sale;
  });
}

export function canUndo(sale, now = Date.now()) {
  return !!sale && sale.status === 'DONE' && now - sale.at <= UNDO_WINDOW_MS;
}

/**
 * Undo a sale made in the last 5 minutes. History is not deleted: stock comes back through
 * RETURN ledger entries, cost layers are restored, and the sale is marked VOIDED.
 */
export async function undoSale(saleId, now = Date.now()) {
  return tx(async () => {
    const sale = await repo.sales.get(saleId);
    if (!sale) throw new AppError('NOT_FOUND', 'Bill not found');
    if (!canUndo(sale, now)) throw new AppError('UNDO_EXPIRED', 'Undo is only possible within 5 minutes. Use a return instead.');
    const defs = await repo.deficits.forSale(saleId);
    if (defs.some((d) => d.settledQty > 0)) {
      throw new AppError('UNDO_BLOCKED', 'New stock has already been costed against this bill. Use a return instead.');
    }
    for (let i = 0; i < sale.lines.length; i++) {
      const l = sale.lines[i];
      for (const a of l.allocations) {
        const b = await repo.batches.get(a.batchId);
        await repo.batches.setRemaining(b.id, b.remaining + a.qty);
      }
      await repo.movements.append({
        productId: l.productId, type: MOVEMENT.RETURN, qty: l.qty, costPaise: l.cogs, reason: 'Sale undone',
        ref: { kind: 'SALE_UNDO', saleId, lineIndex: i }, at: now,
      });
    }
    for (const d of defs) await repo.deficits.put({ ...d, status: 'CANCELLED' });
    if (udhaarOf(sale) > 0) {
      await repo.customerTxns.add({ customerId: sale.customerId, type: CUSTOMER_TXN.SALE_UNDO, amount: udhaarOf(sale), ref: { saleId }, at: now, note: `Bill #${saleId} undone` });
    }
    await repo.sales.update(saleId, { status: 'VOIDED', voidedAt: now });
    await repo.settings.set('lastSale', null);
    return { ...sale, status: 'VOIDED' };
  });
}

/**
 * Attach a customer to a Cash/UPI bill after checkout so the name prints on the bill and the bill
 * shows on their statement. This labels the bill only: no money, stock or udhaar entry changes,
 * so it is allowed on a saved sale. Udhaar bills already have a customer and are never changed,
 * and an existing customer is never replaced.
 */
export async function setSaleCustomer(saleId, customerId) {
  return tx(async () => {
    const sale = await repo.sales.get(saleId);
    if (!sale) throw new AppError('NOT_FOUND', 'Bill not found');
    if (udhaarOf(sale) > 0) throw new AppError('INVALID', 'Udhaar bills already belong to a customer');
    if (sale.customerId) throw new AppError('INVALID', 'This bill already has a customer');
    if (!(await repo.customers.get(customerId))) throw new AppError('NOT_FOUND', 'Customer not found');
    await repo.sales.update(saleId, { customerId, customerAddedAt: Date.now() });
    return { ...sale, customerId };
  });
}
