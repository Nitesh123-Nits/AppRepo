// Stock In: purchases from suppliers, supplier dues and payments.

import * as repo from '../data/repos.js';
import { tx, AppError, requireProduct, receiveStock } from './stockOps.js';
import { validatePurchase, hasErrors, validatePayment } from '../core/validation.js';
import { costOf } from '../core/fifo.js';
import { unitFactor } from '../core/units.js';
import { MOVEMENT } from '../core/stock.js';
import { SUPPLIER_TXN, supplierBalance, supplierBalances } from '../core/ledgers.js';

/**
 * @param {{supplierId:number, at?:number, invoiceNo?:string, amountPaid?:number, payMode?:string,
 *   lines:{productId:number, qty:number, unitCost:number, expiry?:string, batchNo?:string, newSalePrice?:number}[]}} input
 *   qty is base units, unitCost is paise per the product's sell unit.
 */
export async function recordPurchase(input) {
  const { supplierId, at = Date.now(), invoiceNo = '', amountPaid = 0, payMode = 'CASH', lines } = input;
  const errs = validatePurchase(input);
  if (hasErrors(errs)) throw new AppError('INVALID', Object.values(errs)[0], errs);

  return tx(async () => {
    const supplier = await repo.suppliers.get(supplierId);
    if (!supplier) throw new AppError('NOT_FOUND', 'Supplier not found');
    const stored = [];
    for (const l of lines) {
      const product = await requireProduct(l.productId);
      const factor = unitFactor(product.sellUnit);
      stored.push({
        productId: product.id, name: product.name, qty: l.qty, unitCost: l.unitCost, factor,
        lineTotal: Number.isInteger(l.lineTotal) && l.lineTotal >= 0 ? l.lineTotal : costOf(l.qty, l.unitCost, factor), expiry: l.expiry || null, batchNo: l.batchNo || '',
        pack: l.pack ? { id: l.pack.id, label: l.pack.label, count: l.pack.count, ...(l.pack.weights ? { weights: l.pack.weights } : {}) } : null,
      });
    }
    const total = stored.reduce((s, l) => s + l.lineTotal, 0);
    if (amountPaid > total) throw new AppError('OVERPAID', 'Amount paid is more than the bill total');
    const purchaseId = await repo.purchases.add({
      supplierId, at, invoiceNo, lines: stored, total, amountPaid, amountDue: total - amountPaid,
    });

    for (let i = 0; i < stored.length; i++) {
      const l = stored[i];
      const product = await requireProduct(l.productId);
      await receiveStock({
        product, qty: l.qty, unitCost: l.unitCost, factor: l.factor, type: MOVEMENT.PURCHASE,
        reason: `Purchase from ${supplier.name}`, ref: { kind: 'PURCHASE', purchaseId, lineIndex: i },
        expiry: l.expiry, batchNo: l.batchNo, purchaseId, at,
      });
      const changes = {};
      if (product.lastBuyPrice !== l.unitCost) {
        await repo.priceHistory.add({ productId: product.id, kind: 'BUY', price: l.unitCost, prev: product.lastBuyPrice ?? null, at, ref: { purchaseId } });
        changes.lastBuyPrice = l.unitCost;
      }
      const newSale = lines[i].newSalePrice;
      if (Number.isInteger(newSale) && newSale >= 0 && newSale !== product.salePrice) {
        await repo.priceHistory.add({ productId: product.id, kind: 'SELL', price: newSale, prev: product.salePrice, at, ref: { purchaseId } });
        changes.salePrice = newSale;
      }
      if (Object.keys(changes).length) await repo.products.update(product.id, changes);
    }

    await repo.supplierTxns.add({ supplierId, type: SUPPLIER_TXN.PURCHASE, amount: total, ref: { purchaseId }, at, note: invoiceNo ? `Invoice ${invoiceNo}` : `Purchase #${purchaseId}` });
    if (amountPaid > 0) {
      await repo.supplierTxns.add({ supplierId, type: SUPPLIER_TXN.PAYMENT, amount: amountPaid, mode: payMode, ref: { purchaseId }, at, note: 'Paid at purchase' });
    }
    return { id: purchaseId, total, amountPaid, amountDue: total - amountPaid };
  });
}

export async function addSupplier({ name, phone = '', notes = '', openingDue = 0 }) {
  if (!name?.trim()) throw new AppError('INVALID', 'Supplier name is required');
  return tx(async () => {
    const id = await repo.suppliers.add({ name: name.trim(), phone: phone.trim(), notes, createdAt: Date.now() });
    if (openingDue > 0) await repo.supplierTxns.add({ supplierId: id, type: SUPPLIER_TXN.OPENING, amount: openingDue, at: Date.now(), note: 'Opening balance' });
    return id;
  });
}

export async function paySupplier({ supplierId, amount, mode = 'CASH', note = '', at = Date.now() }) {
  const e = validatePayment(amount);
  if (hasErrors(e)) throw new AppError('INVALID', e.amount);
  return tx(async () => {
    if (!(await repo.suppliers.get(supplierId))) throw new AppError('NOT_FOUND', 'Supplier not found');
    return repo.supplierTxns.add({ supplierId, type: SUPPLIER_TXN.PAYMENT, amount, mode, at, note });
  });
}

export async function suppliersWithDues() {
  const [list, txns] = await Promise.all([repo.suppliers.all(), repo.supplierTxns.all()]);
  const bal = supplierBalances(txns);
  return list.map((s) => ({ ...s, payable: bal.get(s.id) ?? 0 }));
}

export async function supplierStatement(supplierId) {
  const txns = await repo.supplierTxns.forSupplier(supplierId);
  return { txns: txns.sort((a, b) => b.at - a.at), payable: supplierBalance(txns) };
}
