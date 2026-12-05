// Sizes (variants), split payments, MRP savings, expenses, order list.
import 'fake-indexeddb/auto';
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { openDb, useDb, db } from '../js/data/db.js';
import * as repo from '../js/data/repos.js';
import { createProduct, createFamily, updateProduct } from '../js/app/catalog.js';
import { checkout, undoSale } from '../js/app/sales.js';
import { addCustomer, customerStatement, customerStatementData } from '../js/app/credit.js';
import { addExpense, deleteExpense } from '../js/app/expenses.js';
import { loadReport } from '../js/app/reports.js';
import { loadReorder } from '../js/app/reorder.js';
import { addOpeningStock } from '../js/app/inventory.js';
import { exportAll, importAll } from '../js/app/backup.js';
import { parseSize, sizeLabel, groupByFamily, unitRate, validateFamily, siblings } from '../js/core/variants.js';
import { resolvePayments, paymentsOf, mrpSavings } from '../js/core/billing.js';
import { reorderList, orderText } from '../js/core/reorder.js';
import { expenseSummary } from '../js/core/expenses.js';

describe('sizes (pure)', () => {
  test('parses the ways shopkeepers write sizes', () => {
    assert.deepEqual(parseSize('500ml'), { value: 500, unit: 'ml' });
    assert.deepEqual(parseSize('1 Ltr'), { value: 1, unit: 'L' });
    assert.deepEqual(parseSize('1,5 kg'), { value: 1.5, unit: 'kg' });
    assert.deepEqual(parseSize('250 gm'), { value: 250, unit: 'g' });
    assert.deepEqual(parseSize('6 pcs'), { value: 6, unit: 'pcs' });
    assert.equal(parseSize('500'), null);
    assert.equal(parseSize('0 ml'), null);
    assert.equal(sizeLabel({ value: 1, unit: 'L' }), '1 L');
  });
  test('groups sizes of a family, smallest first; singles stay single', () => {
    const list = [
      { id: 1, name: 'Oil 5 L', family: 'Oil', size: { value: 5, unit: 'L' } },
      { id: 2, name: 'Rice', family: null },
      { id: 3, name: 'Oil 500 ml', family: 'oil', size: { value: 500, unit: 'ml' } },
      { id: 4, name: 'Ghee 1 kg', family: 'Ghee', size: { value: 1, unit: 'kg' } },
    ];
    const g = groupByFamily(list);
    assert.equal(g.length, 3);
    assert.deepEqual(g[0].items.map((p) => p.id), [3, 1]);
    assert.equal(g[1].product.id, 2);
    assert.equal(g[2].product.id, 4); // one size only → plain product
  });
  test('rate per kg / litre and validation', () => {
    assert.deepEqual(unitRate(9500, { value: 500, unit: 'ml' }), { rate: 19000, per: 'L' });
    assert.deepEqual(unitRate(30000, { value: 250, unit: 'g' }), { rate: 120000, per: 'kg' });
    assert.equal(unitRate(1000, { value: 6, unit: 'pcs' }), null);
    assert.equal(validateFamily('', [{ size: { value: 1, unit: 'L' }, salePrice: 100 }]), 'familyNameRequired');
    assert.equal(validateFamily('Oil', [{ size: { value: 1, unit: 'L' }, salePrice: 100 }, { size: { value: 1000, unit: 'ml' }, salePrice: 100 }]), 'sizeDuplicate');
    assert.equal(validateFamily('Oil', [{ size: { value: 1, unit: 'L' }, salePrice: 100 }], [{ value: 1, unit: 'L' }]), 'sizeDuplicate');
    assert.equal(validateFamily('Oil', [{ size: { value: 1, unit: 'L' }, salePrice: null }]), 'salePriceRequired');
  });
});

describe('payments & savings (pure)', () => {
  test('split resolves to one mode or SPLIT and must add up', () => {
    assert.deepEqual(resolvePayments(1000, { CASH: 1000 }), { payments: { CASH: 1000, UPI: 0, UDHAAR: 0 }, mode: 'CASH' });
    assert.equal(resolvePayments(1000, { CASH: 400, UDHAAR: 600 }).mode, 'SPLIT');
    assert.equal(resolvePayments(1000, { CASH: 400 }).error, 'PAYMENT_MISMATCH');
    assert.equal(resolvePayments(1000, { CASH: -1, UPI: 1001 }).error, 'PAYMENT_INVALID');
    assert.deepEqual(paymentsOf({ paymentMode: 'UPI', total: 500 }), { CASH: 0, UPI: 500, UDHAAR: 0 });
  });
  test('MRP savings count only lines with an MRP above what was charged', () => {
    const lines = [
      { qty: 2, factor: 1, mrp: 15000, net: 26000 }, // 2 × ₹150 MRP sold for ₹260 → ₹40
      { qty: 500, factor: 1000, mrp: 6000, net: 2800 }, // 0.5 kg, MRP ₹60/kg = ₹30, charged ₹28 → ₹2
      { qty: 1, factor: 1, mrp: null, net: 1000 },
      { qty: 1, factor: 1, mrp: 900, net: 1000 }, // above MRP: no "saving"
    ];
    assert.equal(mrpSavings(lines), 4200);
  });
});

describe('order list & expenses (pure)', () => {
  test('lists out / low / running-out items with ~2 weeks of cover, most urgent first', () => {
    const products = [
      { id: 1, name: 'Sugar', unitType: 'weight', sellUnit: 'kg', lowStock: 5000 },
      { id: 2, name: 'Soap', unitType: 'piece', sellUnit: 'pcs', lowStock: 0 },
      { id: 3, name: 'Salt', unitType: 'piece', sellUnit: 'pcs', lowStock: 5 },
      { id: 4, name: 'Tea', unitType: 'piece', sellUnit: 'pcs', lowStock: 2 },
    ];
    const stock = new Map([[1, 3000], [2, 0], [3, 40], [4, 2]]);
    const sold = new Map([[1, 30000], [2, 60], [3, 30], [4, 6]]);
    const rows = reorderList({ products, stock, sold });
    assert.deepEqual(rows.map((r) => [r.product.name, r.reason]), [['Soap', 'OUT'], ['Sugar', 'LOW'], ['Tea', 'LOW']]);
    assert.equal(rows.find((r) => r.product.name === 'Sugar').suggest, 11000); // 14 days × 1 kg/day − 3 kg, whole kg
    assert.equal(rows.find((r) => r.product.name === 'Soap').suggest, 28);
    assert.match(orderText({ shopName: 'Shop', supplierName: 'Gupta', items: [{ product: products[0], qty: 11000 }] }), /1\. Sugar — 11 kg/);
  });
  test('expense summary', () => {
    const s = expenseSummary([{ amount: 50000, category: 'RENT', mode: 'UPI' }, { amount: 2000, category: 'TEA', mode: 'CASH' }, { amount: 1000, category: 'TEA', mode: 'CASH' }]);
    assert.deepEqual(s, { total: 53000, byCategory: { RENT: 50000, TEA: 3000 }, byMode: { CASH: 3000, UPI: 50000 }, count: 3 });
  });
});

describe('IndexedDB flows', () => {
  let n = 0;
  beforeEach(async () => { useDb(openDb(`feat-${++n}`)); await db.open(); });

  test('create an item in sizes with opening stock; sell sizes independently', async () => {
    const ids = await createFamily({ family: 'Fortune Sunflower Oil', category: 'Oil & Ghee', gstPct: 5 }, [
      { size: parseSize('500 ml'), salePrice: 9500, mrp: 10500, lastBuyPrice: 8800, openingStock: 12, barcode: '8901' },
      { size: parseSize('1 L'), salePrice: 18000, mrp: 19900, lastBuyPrice: 16800, openingStock: 10 },
      { size: parseSize('5 L'), salePrice: 85000, lastBuyPrice: 80000, openingStock: 0 },
    ]);
    assert.equal(ids.length, 3);
    const all = await repo.products.all();
    assert.deepEqual(all.map((p) => p.name), ['Fortune Sunflower Oil 500 ml', 'Fortune Sunflower Oil 1 L', 'Fortune Sunflower Oil 5 L']);
    assert.ok(all.every((p) => p.unitType === 'piece' && p.family === 'Fortune Sunflower Oil' && p.gstPct === 5));
    assert.equal(siblings(all, all[2]).length, 3);
    assert.equal((await repo.products.byBarcode('8901')).id, ids[0]);
    const sale = await checkout({ lines: [
      { productId: ids[1], qty: 2, unitPrice: 18000, factor: 1, discount: 0 },
      { productId: ids[0], qty: 1, unitPrice: 9500, factor: 1, discount: 0 },
    ], paymentMode: 'CASH' });
    assert.equal(sale.total, 45500);
    assert.equal(mrpSavings(sale.lines), 2 * 1900 + 1000);
    const mv = await repo.movements.all();
    const stockOf = (id) => mv.filter((m) => m.productId === id).reduce((s, m) => s + m.qty, 0);
    assert.deepEqual([stockOf(ids[0]), stockOf(ids[1]), stockOf(ids[2])], [11, 8, 0]);
    // add another size later; duplicates rejected
    await assert.rejects(createFamily({ family: 'fortune sunflower oil' }, [{ size: parseSize('1000 ml'), salePrice: 1 }]), /sizeDuplicate/);
    const more = await createFamily({ family: 'Fortune Sunflower Oil' }, [{ size: parseSize('200 ml'), salePrice: 4000 }]);
    assert.equal((await repo.products.get(more[0])).category, 'Oil & Ghee');
    // link an existing single product into a family
    const ghee = await createProduct({ name: 'Amul Ghee 500g', unitType: 'piece', sellUnit: 'pcs', salePrice: 33000 });
    await updateProduct(ghee, { family: 'Amul Ghee', size: parseSize('500 g') });
    assert.equal((await repo.products.get(ghee)).family, 'Amul Ghee');
  });

  test('part payment: cash now, rest on udhaar; undo reverses only the udhaar part', async () => {
    const p = await createProduct({ name: 'Atta 10kg', unitType: 'piece', sellUnit: 'pcs', salePrice: 42000, lastBuyPrice: 39000 });
    await addOpeningStock({ productId: p, qty: 5, unitCost: 39000 });
    const c = await addCustomer({ name: 'Ramesh' });
    const line = { productId: p, qty: 2, unitPrice: 42000, factor: 1, discount: 0 };
    await assert.rejects(checkout({ lines: [line], payments: { CASH: 50000, UDHAAR: 34000 } }), { code: 'CUSTOMER_REQUIRED' });
    await assert.rejects(checkout({ lines: [line], payments: { CASH: 50000, UDHAAR: 30000 }, customerId: c }), { code: 'PAYMENT_MISMATCH' });
    const sale = await checkout({ lines: [line], payments: { CASH: 50000, UPI: 4000, UDHAAR: 30000 }, customerId: c });
    assert.equal(sale.paymentMode, 'SPLIT');
    assert.equal((await customerStatement(c)).balance, 30000);
    const st = await customerStatementData(c);
    assert.equal(st.entries[0].paid, 54000);
    assert.equal(st.entries[0].udhaar, 30000);
    const now = Date.now();
    const r = await loadReport({ from: now - 3600e3, to: now + 3600e3 });
    assert.deepEqual(r.summary.byMode, { CASH: 50000, UPI: 4000, UDHAAR: 30000 });
    await undoSale(sale.id, sale.at + 1000);
    assert.equal((await customerStatement(c)).balance, 0);
  });

  test('expenses reduce net profit, round-trip through backup', async () => {
    const p = await createProduct({ name: 'Biscuit', unitType: 'piece', sellUnit: 'pcs', salePrice: 1000, lastBuyPrice: 800 });
    await addOpeningStock({ productId: p, qty: 100, unitCost: 800 });
    await checkout({ lines: [{ productId: p, qty: 50, unitPrice: 1000, factor: 1, discount: 0 }], paymentMode: 'CASH' });
    await assert.rejects(addExpense({ amount: 0, category: 'TEA' }), { code: 'AMOUNT_POSITIVE' });
    const id = await addExpense({ amount: 3000, category: 'TEA', mode: 'CASH', note: 'chai' });
    await addExpense({ amount: 2000, category: 'TRANSPORT', mode: 'UPI' });
    const now = Date.now();
    let r = await loadReport({ from: now - 3600e3, to: now + 3600e3 });
    assert.equal(r.summary.profit, 10000);
    assert.equal(r.expenses.total, 5000);
    assert.equal(r.netProfit, 5000);
    const dump = JSON.parse(JSON.stringify(await exportAll()));
    assert.equal(dump.tables.expenses.length, 2);
    await deleteExpense(id);
    await importAll(dump);
    r = await loadReport({ from: now - 3600e3, to: now + 3600e3 });
    assert.equal(r.expenses.total, 5000);
  });

  test('order list uses sales pace and last supplier', async () => {
    const p = await createProduct({ name: 'Maggi', unitType: 'piece', sellUnit: 'pcs', salePrice: 1400, lowStock: 10, lastBuyPrice: 1200 });
    await addOpeningStock({ productId: p, qty: 20, unitCost: 1200 });
    await checkout({ lines: [{ productId: p, qty: 15, unitPrice: 1400, factor: 1, discount: 0 }], paymentMode: 'CASH' });
    const { rows } = await loadReorder();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].reason, 'LOW');
    assert.equal(rows[0].stock, 5);
    assert.equal(rows[0].suggest, 15); // max(2×10, ceil(0.5/day × 14)=7) − 5
  });
});
