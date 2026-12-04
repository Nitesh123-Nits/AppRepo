// End-to-end tests of the use cases against a real (in-memory) IndexedDB.
import 'fake-indexeddb/auto';
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { openDb, useDb, db } from '../js/data/db.js';
import * as repo from '../js/data/repos.js';
import { createProduct, updateProduct, setActive } from '../js/app/catalog.js';
import { addSupplier, recordPurchase, suppliersWithDues, paySupplier } from '../js/app/purchases.js';
import { checkout, undoSale, UNDO_WINDOW_MS } from '../js/app/sales.js';
import { addCustomer, receivePayment, customersWithBalance, customerReturn, supplierReturn } from '../js/app/credit.js';
import { adjustStock, applyCount, inventoryRows } from '../js/app/inventory.js';
import { loadReport, billProfit } from '../js/app/reports.js';
import { exportAll, importAll } from '../js/app/backup.js';
import { seedDemo } from '../js/app/seed.js';
import { deriveStock, reconcile } from '../js/core/stock.js';
import { rangeFor } from '../js/core/dates.js';

let n = 0;
beforeEach(async () => {
  useDb(openDb(`test-${++n}`));
  await db.open();
});

async function assertLedgerReconciles() {
  const [mv, batches, deficits] = await Promise.all([repo.movements.all(), repo.batches.all(), repo.deficits.all()]);
  const stock = deriveStock(mv);
  for (const [productId, qty] of stock) {
    const r = reconcile(qty, batches.filter((b) => b.productId === productId), deficits.filter((d) => d.productId === productId));
    assert.ok(r.ok, `product ${productId}: ledger ${r.stock} != batches ${r.inBatches} - owed ${r.owed}`);
  }
}

const sugarInput = { name: 'Sugar', hindiName: 'चीनी', category: 'Staples', unitType: 'weight', sellUnit: 'kg', salePrice: 4800, lowStock: 2000 };
const line = (productId, qty, unitPrice, factor = 1000, extra = {}) => ({ productId, qty, unitPrice, factor, discount: 0, ...extra });

describe('sale with FIFO costing', () => {
  test('cost crosses batches and the ledger matches stock', async () => {
    const sugar = await createProduct(sugarInput);
    const sup = await addSupplier({ name: 'Sharma' });
    await recordPurchase({ supplierId: sup, at: 1000, lines: [{ productId: sugar, qty: 2000, unitCost: 4000 }], amountPaid: 8000 });
    await recordPurchase({ supplierId: sup, at: 2000, lines: [{ productId: sugar, qty: 5000, unitCost: 4200 }], amountPaid: 0 });

    const sale = await checkout({ lines: [line(sugar, 3000, 4800)], paymentMode: 'CASH', at: 3000 });
    assert.equal(sale.total, 14400);
    assert.equal(sale.lines[0].cogs, 8000 + 4200);
    assert.equal((await billProfit(sale)).profit, 14400 - 12200);

    const inv = (await inventoryRows(4000)).find((r) => r.product.id === sugar);
    assert.equal(inv.qty, 4000);
    assert.equal(inv.costValue, 16800);
    const dues = await suppliersWithDues();
    assert.equal(dues[0].payable, 21000);
    await assertLedgerReconciles();
  });

  test('price on a bill is frozen when the product price changes later', async () => {
    const sugar = await createProduct(sugarInput);
    const sale = await checkout({ lines: [line(sugar, 1000, 4800)], paymentMode: 'UPI', at: 10 });
    await updateProduct(sugar, { salePrice: 5200 });
    const stored = await repo.sales.get(sale.id);
    assert.equal(stored.lines[0].unitPrice, 4800);
    assert.equal(stored.total, 4800);
    const history = await repo.priceHistory.forProduct(sugar);
    assert.deepEqual(history.map((h) => h.price), [4800, 5200]);
  });

  test('overselling warns, goes negative, and is reconciled by the next purchase', async () => {
    const maggi = await createProduct({ name: 'Maggi', unitType: 'piece', sellUnit: 'packet', salePrice: 1500, lastBuyPrice: 1250 });
    const sup = await addSupplier({ name: 'Gupta' });
    await recordPurchase({ supplierId: sup, at: 100, lines: [{ productId: maggi, qty: 2, unitCost: 1250 }] });

    const sale = await checkout({ lines: [line(maggi, 5, 1500, 1)], paymentMode: 'CASH', at: 200 });
    assert.equal(sale.warnings[0].shortfall, 3);
    assert.equal(sale.lines[0].cogs, 5 * 1250); // 2 real + 3 provisional at last cost
    let inv = (await inventoryRows()).find((r) => r.product.id === maggi);
    assert.equal(inv.qty, -3);
    assert.equal(inv.status, 'negative');
    await assertLedgerReconciles();

    // Next purchase costs ₹13.20: the 3 owed packets are re-costed
    await recordPurchase({ supplierId: sup, at: 300, lines: [{ productId: maggi, qty: 10, unitCost: 1320 }] });
    inv = (await inventoryRows()).find((r) => r.product.id === maggi);
    assert.equal(inv.qty, 7);
    assert.equal(inv.costValue, 7 * 1320);
    const p = await billProfit(sale);
    assert.equal(p.cogs, 2 * 1250 + 3 * 1320);
    assert.equal(p.profit, 7500 - 6460);
    await assertLedgerReconciles();
  });

  test('validation: empty cart, zero qty, udhaar without customer, oversize discount', async () => {
    const sugar = await createProduct(sugarInput);
    await assert.rejects(checkout({ lines: [], paymentMode: 'CASH' }), { code: 'EMPTY_CART' });
    await assert.rejects(checkout({ lines: [line(sugar, 0, 4800)], paymentMode: 'CASH' }), { code: 'QTY_POSITIVE' });
    await assert.rejects(checkout({ lines: [line(sugar, 1000, 4800)], paymentMode: 'UDHAAR' }), { code: 'CUSTOMER_REQUIRED' });
    await assert.rejects(checkout({ lines: [line(sugar, 1000, 4800)], billDiscount: 5000, paymentMode: 'CASH' }), { code: 'DISCOUNT_TOO_BIG' });
    await assert.rejects(createProduct({ ...sugarInput, salePrice: -1 }), { code: 'INVALID' });
    assert.equal(await db.sales.count(), 0, 'failed checkouts leave nothing behind');
  });
});

describe('udhaar and undo', () => {
  test('credit sale, payment, and undo keep balances and stock right', async () => {
    const sugar = await createProduct(sugarInput);
    const sup = await addSupplier({ name: 'S' });
    await recordPurchase({ supplierId: sup, at: 1, lines: [{ productId: sugar, qty: 10000, unitCost: 4000 }] });
    const cust = await addCustomer({ name: 'Ramesh', phone: '9876511111', openingBalance: 10000 });

    const s1 = await checkout({ lines: [line(sugar, 5000, 4800)], paymentMode: 'UDHAAR', customerId: cust, at: 10 });
    await receivePayment({ customerId: cust, amount: 15000, mode: 'UPI', at: 20 });
    let c = (await customersWithBalance())[0];
    assert.equal(c.balance, 10000 + 24000 - 15000);

    const now = Date.now();
    const s2 = await checkout({ lines: [line(sugar, 1000, 4800)], paymentMode: 'UDHAAR', customerId: cust, at: now });
    await undoSale(s2.id, now + 60_000);
    c = (await customersWithBalance())[0];
    assert.equal(c.balance, 19000);
    assert.equal((await repo.sales.get(s2.id)).status, 'VOIDED');
    const inv = (await inventoryRows()).find((r) => r.product.id === sugar);
    assert.equal(inv.qty, 5000);
    await assertLedgerReconciles();

    // Too late to undo the first sale
    await assert.rejects(undoSale(s1.id, 10 + UNDO_WINDOW_MS + 1), { code: 'UNDO_EXPIRED' });
    // Voided sale is excluded from reports
    const r = await loadReport({ from: 0, to: now + 120_000 });
    assert.equal(r.summary.billCount, 1);
    assert.equal(r.money.udhaarCollected, 15000);
  });

  test('undo restores a negative-stock sale', async () => {
    const maggi = await createProduct({ name: 'Maggi', unitType: 'piece', sellUnit: 'packet', salePrice: 1500 });
    const now = Date.now();
    const s = await checkout({ lines: [line(maggi, 4, 1500, 1)], paymentMode: 'CASH', at: now });
    await undoSale(s.id, now + 1000);
    const inv = (await inventoryRows()).find((r) => r.product.id === maggi);
    assert.equal(inv.qty, 0);
    await assertLedgerReconciles();
  });
});

describe('inventory adjustments, counts and returns', () => {
  test('damage needs a reason and stock; counts post corrections', async () => {
    const sugar = await createProduct(sugarInput);
    const sup = await addSupplier({ name: 'S' });
    await recordPurchase({ supplierId: sup, at: 1, lines: [{ productId: sugar, qty: 5000, unitCost: 4000 }] });
    await assert.rejects(adjustStock({ productId: sugar, delta: -100 }), { code: 'REASON_REQUIRED' });
    await assert.rejects(adjustStock({ productId: sugar, delta: -9000, reason: 'DAMAGE' }), { code: 'INSUFFICIENT_STOCK' });
    await adjustStock({ productId: sugar, delta: -500, reason: 'DAMAGE', note: 'wet bag', at: 5 });
    const r = await loadReport({ from: 0, to: 10 });
    assert.equal(r.wastage.total, 2000);

    const { changed } = await applyCount([{ productId: sugar, counted: 4200 }], 6);
    assert.equal(changed, 1);
    const inv = (await inventoryRows()).find((x) => x.product.id === sugar);
    assert.equal(inv.qty, 4200);
    await assertLedgerReconciles();
  });

  test('customer return to udhaar and supplier return', async () => {
    const soap = await createProduct({ name: 'Lux', unitType: 'piece', sellUnit: 'pcs', salePrice: 4500 });
    const sup = await addSupplier({ name: 'Gupta' });
    await recordPurchase({ supplierId: sup, at: 1, lines: [{ productId: soap, qty: 10, unitCost: 3900 }] });
    const cust = await addCustomer({ name: 'Pooja' });
    const sale = await checkout({ lines: [line(soap, 2, 4500, 1)], paymentMode: 'UDHAAR', customerId: cust, at: 2 });
    await customerReturn({ productId: soap, qty: 1, amount: 4500, refundMode: 'CREDIT', customerId: cust, saleId: sale.id, at: 3 });
    assert.equal((await customersWithBalance())[0].balance, 4500);
    await supplierReturn({ supplierId: sup, productId: soap, qty: 3, amount: 11700, at: 4 });
    assert.equal((await suppliersWithDues())[0].payable, 39000 - 11700);
    await assert.rejects(supplierReturn({ supplierId: sup, productId: soap, qty: 99, amount: 0 }), { code: 'INSUFFICIENT_STOCK' });
    const inv = (await inventoryRows()).find((x) => x.product.id === soap);
    assert.equal(inv.qty, 10 - 2 + 1 - 3);
    const r = await loadReport({ from: 0, to: 10 });
    assert.equal(r.summary.netRevenue, 9000 - 4500);
    assert.equal(r.summary.cogs, 7800 - 3900);
    await paySupplier({ supplierId: sup, amount: 1000 });
    await assertLedgerReconciles();
  });

  test('soft delete keeps history', async () => {
    const sugar = await createProduct(sugarInput);
    await checkout({ lines: [line(sugar, 500, 4800)], paymentMode: 'CASH', at: 1 });
    await setActive(sugar, false);
    assert.equal((await repo.products.get(sugar)).active, false);
    assert.equal((await repo.movements.forProduct(sugar)).length, 1);
  });
});

describe('backup and demo data', () => {
  test('demo seed is internally consistent and survives a backup round trip', async () => {
    const now = Date.UTC(2026, 11, 4, 9, 30);
    await seedDemo({ now, days: 21 });
    assert.equal(await db.products.count(), 30);
    await assertLedgerReconciles();
    const before = await loadReport(rangeFor('month', now));
    assert.ok(before.summary.billCount > 20);
    assert.ok(before.summary.profit > 0);
    assert.ok((await db.costAdjustments.count()) > 0, 'Maggi oversell should be reconciled');

    const dump = JSON.parse(JSON.stringify(await exportAll(now)));
    useDb(openDb(`restore-${n}`));
    await db.open();
    await importAll(dump);
    const after = await loadReport(rangeFor('month', now));
    assert.deepEqual(after.summary, before.summary);
    await assertLedgerReconciles();
    await assert.rejects(importAll({ app: 'other' }), { code: 'BAD_BACKUP' });
  });
});
