import 'fake-indexeddb/auto';
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { buildStatement, productSummary } from '../js/core/statement.js';
import { openDb, useDb, db } from '../js/data/db.js';
import { createProduct } from '../js/app/catalog.js';
import { addSupplier, recordPurchase } from '../js/app/purchases.js';
import { checkout, undoSale } from '../js/app/sales.js';
import { addCustomer, receivePayment, customerStatementData, customersWithBalance, customerReturn } from '../js/app/credit.js';

const line = (productId, name, qty, net) => ({ productId, name, qty, net, unitType: 'piece', sellUnit: 'pcs' });

describe('buildStatement (pure)', () => {
  const sales = [
    { id: 1, at: 100, status: 'DONE', paymentMode: 'CASH', total: 5000, lines: [line(1, 'Soap', 2, 5000)] },
    { id: 2, at: 200, status: 'DONE', paymentMode: 'UDHAAR', total: 12000, lines: [line(1, 'Soap', 1, 2500), line(2, 'Oil', 1, 9500)] },
    { id: 3, at: 300, status: 'VOIDED', paymentMode: 'UDHAAR', total: 999, lines: [line(2, 'Oil', 1, 999)] },
  ];
  const txns = [
    { id: 1, type: 'OPENING', amount: 3000, at: 50 },
    { id: 2, type: 'CREDIT_SALE', amount: 12000, at: 200, ref: { saleId: 2 } },
    { id: 3, type: 'CREDIT_SALE', amount: 999, at: 300, ref: { saleId: 3 } },
    { id: 4, type: 'SALE_UNDO', amount: 999, at: 301, ref: { saleId: 3 } },
    { id: 5, type: 'PAYMENT', amount: 7000, mode: 'UPI', at: 400 },
  ];
  test('bills with items, payments, totals and pending', () => {
    const st = buildStatement({ sales, txns, from: 0, to: 1000 });
    assert.equal(st.opening, 0);
    assert.deepEqual(st.entries.map((e) => e.kind), ['OPENING', 'BILL', 'BILL', 'PAYMENT']);
    assert.equal(st.totals.purchased, 17000);
    assert.equal(st.totals.paidAtCounter, 5000);
    assert.equal(st.totals.udhaarAdded, 12000);
    assert.equal(st.totals.paymentsReceived, 7000);
    assert.equal(st.totals.totalPaid, 12000);
    assert.equal(st.closing, 3000 + 12000 - 7000);
    assert.deepEqual(st.entries.map((e) => e.balance), [3000, 3000, 15000, 8000]);
  });
  test('period: earlier activity becomes the opening balance', () => {
    const st = buildStatement({ sales, txns, from: 150, to: 1000 });
    assert.equal(st.opening, 3000);
    assert.equal(st.totals.bills, 1);
    assert.equal(st.closing, 8000);
  });
  test('merged product summary', () => {
    const st = buildStatement({ sales, txns, from: 0, to: 1000 });
    const soap = productSummary(st.entries).find((p) => p.productId === 1);
    assert.deepEqual([soap.qty, soap.amount, soap.bills], [3, 7500, 2]);
  });
  test('overpayment shows as advance (negative pending)', () => {
    const st = buildStatement({ sales: [], txns: [{ id: 1, type: 'PAYMENT', amount: 500, at: 1 }], from: 0, to: 10 });
    assert.equal(st.closing, -500);
  });
});

describe('customer statement end to end', () => {
  let n = 0;
  beforeEach(async () => { useDb(openDb(`st-${++n}`)); await db.open(); });
  test('cash bill with customer, udhaar, payment, undo and return all reconcile with udhaar balance', async () => {
    const soap = await createProduct({ name: 'Lux', unitType: 'piece', sellUnit: 'pcs', salePrice: 4500 });
    const sup = await addSupplier({ name: 'S' });
    await recordPurchase({ supplierId: sup, at: 1, lines: [{ productId: soap, qty: 50, unitCost: 3900 }] });
    const c = await addCustomer({ name: 'Ramesh', openingBalance: 10000 });
    const l = (q) => [{ productId: soap, qty: q, unitPrice: 4500, factor: 1, discount: 0 }];
    await checkout({ lines: l(2), paymentMode: 'CASH', customerId: c, at: 10 });
    await checkout({ lines: l(3), paymentMode: 'UDHAAR', customerId: c, at: 20 });
    await receivePayment({ customerId: c, amount: 5000, mode: 'UPI', at: 30 });
    const now = Date.now();
    const s = await checkout({ lines: l(1), paymentMode: 'UDHAAR', customerId: c, at: now });
    await undoSale(s.id, now + 1000);
    await customerReturn({ productId: soap, qty: 1, amount: 4500, refundMode: 'CREDIT', customerId: c, at: now + 2000 });
    const st = await customerStatementData(c, { from: 0, to: now + 5000 });
    assert.equal(st.totals.bills, 2);
    assert.equal(st.totals.purchased, 9000 + 13500);
    assert.equal(st.totals.paidAtCounter, 9000);
    assert.equal(st.totals.totalPaid, 9000 + 5000);
    const bal = (await customersWithBalance())[0].balance;
    assert.equal(st.closing, bal);
    assert.equal(bal, 10000 + 13500 - 5000 - 4500);
  });
});

describe('adding a customer to a bill after checkout', () => {
  let n = 0;
  beforeEach(async () => { useDb(openDb(`sc-${++n}`)); await db.open(); });
  test('labels a cash bill only; udhaar and already-labelled bills are refused', async () => {
    const { setSaleCustomer } = await import('../js/app/sales.js');
    const p = await createProduct({ name: 'Lux', unitType: 'piece', sellUnit: 'pcs', salePrice: 4500 });
    const a = await addCustomer({ name: 'A' });
    const b = await addCustomer({ name: 'B' });
    const l = [{ productId: p, qty: 1, unitPrice: 4500, factor: 1, discount: 0 }];
    const cash = await checkout({ lines: l, paymentMode: 'CASH', at: 5 });
    const txBefore = await db.customerTxns.count();
    await setSaleCustomer(cash.id, a);
    assert.equal((await db.sales.get(cash.id)).customerId, a);
    assert.equal(await db.customerTxns.count(), txBefore, 'no udhaar entry is created');
    await assert.rejects(setSaleCustomer(cash.id, b), { code: 'INVALID' });
    const ud = await checkout({ lines: l, paymentMode: 'UDHAAR', customerId: a, at: 6 });
    await assert.rejects(setSaleCustomer(ud.id, b), { code: 'INVALID' });
    const st = await customerStatementData(a, { from: 0, to: 10 });
    assert.equal(st.totals.bills, 2);
    assert.equal(st.totals.paidAtCounter, 4500);
  });
});
