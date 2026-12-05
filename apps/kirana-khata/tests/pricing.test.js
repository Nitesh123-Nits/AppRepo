import 'fake-indexeddb/auto';
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import Dexie from '../vendor/dexie.mjs';
import { effectivePrice, repriceLines } from '../js/core/pricing.js';
import { openDb, useDb, db } from '../js/data/db.js';
import * as repo from '../js/data/repos.js';
import { createProduct } from '../js/app/catalog.js';
import { addCustomer } from '../js/app/credit.js';
import { checkout } from '../js/app/sales.js';
import { setCustomerPrice, removeCustomerPrice, customerPriceMap, customerPriceList } from '../js/app/pricing.js';
import { exportAll, importAll } from '../js/app/backup.js';

describe('pricing (pure)', () => {
  const sugar = { id: 1, salePrice: 4600 };
  const soap = { id: 2, salePrice: 4500 };
  const products = new Map([[1, sugar], [2, soap]]);
  test('special price wins, otherwise normal price', () => {
    assert.deepEqual(effectivePrice(sugar, new Map([[1, 4400]])), { price: 4400, special: true });
    assert.deepEqual(effectivePrice(soap, new Map([[1, 4400]])), { price: 4500, special: false });
    assert.deepEqual(effectivePrice(soap, null), { price: 4500, special: false });
  });
  test('repricing keeps hand-typed prices and re-derives qty for ₹-amount lines', () => {
    const lines = [
      { productId: 1, qty: 1087, unitPrice: 4600, factor: 1000, amountOverride: 5000 },
      { productId: 2, qty: 2, unitPrice: 4000, factor: 1, manualPrice: true },
    ];
    const r = repriceLines(lines, products, new Map([[1, 4400], [2, 4200]]));
    assert.equal(r.changed, 1);
    assert.equal(r.lines[0].unitPrice, 4400);
    assert.equal(r.lines[0].qty, Math.round(5000 * 1000 / 4400));
    assert.equal(r.lines[0].specialPrice, true);
    assert.equal(r.lines[1].unitPrice, 4000);
    const back = repriceLines(r.lines, products, new Map());
    assert.equal(back.lines[0].unitPrice, 4600);
    assert.equal(back.lines[0].specialPrice, false);
  });
});

describe('customer prices (IndexedDB)', () => {
  let n = 0;
  beforeEach(async () => { useDb(openDb(`pr-${++n}`)); await db.open(); });

  test('set, change, remove with history; bills keep the price they were sold at', async () => {
    const p = await createProduct({ name: 'Sugar', unitType: 'weight', sellUnit: 'kg', salePrice: 4600 });
    const c = await addCustomer({ name: 'Ramesh' });
    await setCustomerPrice(c, p, 4400, 10);
    await setCustomerPrice(c, p, 4400, 11); // unchanged: no new history row
    assert.deepEqual([...(await customerPriceMap(c))], [[p, 4400]]);
    const sale = await checkout({ lines: [{ productId: p, qty: 1000, unitPrice: 4400, factor: 1000, discount: 0 }], paymentMode: 'CASH', customerId: c, at: 20 });
    await setCustomerPrice(c, p, 4300, 30);
    assert.equal((await repo.sales.get(sale.id)).lines[0].unitPrice, 4400);
    assert.equal((await customerPriceList(c))[0].price, 4300);
    assert.equal(await removeCustomerPrice(c, p, 40), true);
    assert.equal((await customerPriceMap(c)).size, 0);
    const hist = (await repo.priceHistory.forProduct(p)).filter((h) => h.kind === 'CUSTOMER');
    assert.deepEqual(hist.map((h) => [h.prev, h.price]), [[4600, 4400], [4400, 4300], [4300, 4600]]);
    await assert.rejects(setCustomerPrice(c, p, -1), { code: 'PRICE_NON_NEGATIVE' });
  });

  test('one price per customer and product (unique)', async () => {
    const p = await createProduct({ name: 'Oil', unitType: 'piece', sellUnit: 'pcs', salePrice: 14000 });
    const c = await addCustomer({ name: 'A' });
    await setCustomerPrice(c, p, 13500);
    await assert.rejects(db.customerPrices.add({ customerId: c, productId: p, price: 1 }));
  });

  test('backup round trip includes special prices; old v1 backups still import', async () => {
    const p = await createProduct({ name: 'Rice', unitType: 'weight', sellUnit: 'kg', salePrice: 6200 });
    const c = await addCustomer({ name: 'B' });
    await setCustomerPrice(c, p, 6000);
    const dump = JSON.parse(JSON.stringify(await exportAll()));
    assert.equal(dump.schemaVersion, 3);
    assert.equal(dump.tables.customerPrices.length, 1);
    const v1 = { ...dump, schemaVersion: 1, tables: { ...dump.tables } };
    delete v1.tables.customerPrices;
    useDb(openDb(`pr-restore-${n}`)); await db.open();
    await importAll(v1);
    assert.equal(await db.customerPrices.count(), 0);
    await importAll(dump);
    assert.equal((await customerPriceMap(c)).get(p), 6000);
  });
});

test('a phone with version 1 data upgrades in place without losing anything', async () => {
  const name = 'upgrade-v1';
  const old = new Dexie(name);
  old.version(1).stores({
    products: '++id, name, category, barcode, active', suppliers: '++id, name', customers: '++id, name, phone',
    purchases: '++id, supplierId, at', batches: '++id, productId, purchaseId, expiry', deficits: '++id, productId, saleId, status',
    sales: '++id, at, customerId, status', costAdjustments: '++id, saleId, at', movements: '++id, productId, type, at',
    priceHistory: '++id, productId, at', customerTxns: '++id, customerId, at, type', supplierTxns: '++id, supplierId, at, type',
    returns: '++id, kind, at, productId', settings: 'key',
  });
  await old.open();
  await old.products.add({ name: 'Old item', salePrice: 1000, unitType: 'piece', sellUnit: 'pcs', active: true });
  await old.settings.put({ key: 'shopName', value: 'Old Shop' });
  old.close();
  useDb(openDb(name));
  await db.open();
  assert.equal(db.verno, 3);
  assert.equal(await db.expenses.count(), 0);
  assert.equal((await db.products.toArray())[0].name, 'Old item');
  assert.equal((await db.settings.get('shopName')).value, 'Old Shop');
  assert.equal(await db.customerPrices.count(), 0);
});
