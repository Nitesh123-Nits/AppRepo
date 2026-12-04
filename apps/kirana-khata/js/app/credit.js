// Udhaar (customer credit) and returns.

import * as repo from '../data/repos.js';
import { tx, AppError, requireProduct, receiveStock, issueStock, provisionalCost } from './stockOps.js';
import { CUSTOMER_TXN, SUPPLIER_TXN, customerBalances, customerBalance, withRunningBalance } from '../core/ledgers.js';
import { validatePayment, hasErrors } from '../core/validation.js';
import { MOVEMENT } from '../core/stock.js';
import { costOf } from '../core/fifo.js';
import { buildStatement } from '../core/statement.js';

export async function addCustomer({ name, phone = '', openingBalance = 0, note = '', at = Date.now() }) {
  if (!name?.trim()) throw new AppError('INVALID', 'Customer name is required');
  return tx(async () => {
    const id = await repo.customers.add({ name: name.trim(), phone: phone.trim(), note, createdAt: at });
    if (openingBalance > 0) {
      await repo.customerTxns.add({ customerId: id, type: CUSTOMER_TXN.OPENING, amount: openingBalance, at, note: 'Opening balance' });
    }
    return id;
  });
}

export const updateCustomer = (id, changes) => repo.customers.update(id, changes);

export async function receivePayment({ customerId, amount, mode = 'CASH', note = '', at = Date.now() }) {
  const e = validatePayment(amount);
  if (hasErrors(e)) throw new AppError('INVALID', e.amount);
  if (!['CASH', 'UPI'].includes(mode)) throw new AppError('BAD_MODE', 'Payment must be Cash or UPI');
  return tx(async () => {
    if (!(await repo.customers.get(customerId))) throw new AppError('NOT_FOUND', 'Customer not found');
    return repo.customerTxns.add({ customerId, type: CUSTOMER_TXN.PAYMENT, amount, mode, at, note });
  });
}

export async function customersWithBalance() {
  const [list, txns] = await Promise.all([repo.customers.all(), repo.customerTxns.all()]);
  const bal = customerBalances(txns);
  const last = new Map();
  for (const t of txns) if ((last.get(t.customerId) ?? 0) < t.at) last.set(t.customerId, t.at);
  return list.map((c) => ({ ...c, balance: bal.get(c.id) ?? 0, lastActivity: last.get(c.id) ?? c.createdAt }));
}

export async function customerStatement(customerId) {
  const [customer, txns] = await Promise.all([repo.customers.get(customerId), repo.customerTxns.forCustomer(customerId)]);
  if (!customer) throw new AppError('NOT_FOUND', 'Customer not found');
  return { customer, balance: customerBalance(txns), rows: withRunningBalance(txns).reverse() };
}

/**
 * Customer brings goods back: stock comes back in, and money goes back as cash/UPI refund or
 * as credit against their udhaar. Restocked at the original bill's cost when linked, else
 * at the latest buy price.
 */
export async function customerReturn({ productId, qty, amount, refundMode, customerId = null, saleId = null, note = '', at = Date.now() }) {
  if (!['CASH', 'UPI', 'CREDIT'].includes(refundMode)) throw new AppError('BAD_MODE', 'Choose how to refund');
  if (refundMode === 'CREDIT' && !customerId) throw new AppError('CUSTOMER_REQUIRED', 'Choose the customer to credit');
  if (!Number.isInteger(amount) || amount < 0) throw new AppError('INVALID', 'Refund cannot be negative');
  return tx(async () => {
    const product = await requireProduct(productId);
    let unitCost;
    let factor;
    if (saleId) {
      const sale = await repo.sales.get(saleId);
      const line = sale?.lines.find((l) => l.productId === productId);
      if (line && line.qty > 0) { unitCost = Math.round((line.cogs * line.factor) / line.qty); factor = line.factor; }
    }
    if (unitCost == null) ({ unitCost, factor } = await provisionalCost(product));
    const cost = costOf(qty, unitCost, factor);
    const returnId = await repo.returns.add({ kind: 'CUSTOMER', productId, qty, amount, cost, refundMode, customerId, saleId, note, at });
    await receiveStock({ product, qty, unitCost, factor, type: MOVEMENT.RETURN, reason: 'Customer return', ref: { kind: 'CUSTOMER_RETURN', returnId }, at });
    if (refundMode === 'CREDIT') {
      await repo.customerTxns.add({ customerId, type: CUSTOMER_TXN.RETURN_CREDIT, amount, ref: { returnId }, at, note: `Return: ${product.name}` });
    }
    return returnId;
  });
}

/** Goods sent back to a supplier: stock goes out FIFO and the supplier credits us. */
export async function supplierReturn({ supplierId, productId, qty, amount, note = '', at = Date.now() }) {
  if (!Number.isInteger(amount) || amount < 0) throw new AppError('INVALID', 'Credit amount cannot be negative');
  return tx(async () => {
    if (!(await repo.suppliers.get(supplierId))) throw new AppError('NOT_FOUND', 'Supplier not found');
    const product = await requireProduct(productId);
    const alloc = await issueStock({ product, qty, type: MOVEMENT.RETURN, reason: 'Returned to supplier', ref: { kind: 'SUPPLIER_RETURN', supplierId }, at });
    const returnId = await repo.returns.add({ kind: 'SUPPLIER', productId, qty, amount, supplierId, note, at, cost: alloc.cost });
    if (amount > 0) await repo.supplierTxns.add({ supplierId, type: SUPPLIER_TXN.RETURN, amount, ref: { returnId }, at, note: `Return: ${product.name}` });
    return { returnId, cost: alloc.cost };
  });
}


/** Everything needed for a customer statement over [from, to). */
export async function customerStatementData(customerId, { from = 0, to = Date.now() + 1 } = {}) {
  const [customer, txns, sales] = await Promise.all([
    repo.customers.get(customerId), repo.customerTxns.forCustomer(customerId), repo.sales.forCustomer(customerId),
  ]);
  if (!customer) throw new AppError('NOT_FOUND', 'Customer not found');
  return { customer, from, to, ...buildStatement({ sales, txns, from, to }) };
}
