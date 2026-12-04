import 'fake-indexeddb/auto';
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { packsFor, validatePacks, packToBase, sumWeights, packSaleAmount, unitCostFromTotal, describeInPacks, DOZEN } from '../js/core/packs.js';
import { formatQty } from '../js/core/units.js';
import { validateProduct } from '../js/core/validation.js';
import { openDb, useDb, db } from '../js/data/db.js';
import { createProduct, updateProduct } from '../js/app/catalog.js';
import { addSupplier, recordPurchase } from '../js/app/purchases.js';
import { checkout } from '../js/app/sales.js';
import { inventoryRows } from '../js/app/inventory.js';

const rice = { unitType: 'weight', sellUnit: 'kg', packs: [{ id: 'b', kind: 'bag', label: 'Bag', qty: 50000, variable: true }] };
const biscuit = { unitType: 'piece', sellUnit: 'packet', packs: [{ id: 'c', kind: 'carton', label: 'Carton', qty: 48, salePrice: 45000 }] };
const fmtPc = (q) => formatQty(q, 'piece', 'packet');

describe('packs (pure)', () => {
  test('piece items always get Dozen; weight items do not', () => {
    assert.deepEqual(packsFor(biscuit).map((p) => p.id), ['c', 'dozen']);
    assert.deepEqual(packsFor(rice).map((p) => p.id), ['b']);
    assert.deepEqual(packsFor({ unitType: 'piece', packs: [] }), [DOZEN]);
  });
  test('validation', () => {
    assert.deepEqual(validatePacks(rice.packs, 'weight'), []);
    assert.ok(validatePacks([{ id: 'x', kind: 'carton', label: 'Carton', qty: 48 }], 'weight')[0].includes("doesn't fit"));
    assert.ok(validatePacks([{ id: 'x', kind: 'tin', label: '', qty: 1 }], 'volume').length === 2);
    assert.ok(validatePacks([{ id: 'x', kind: 'box', label: 'A', qty: 5 }, { id: 'x', kind: 'box', label: 'B', qty: 6 }], 'piece').some((e) => e.includes('unique')));
    assert.ok(validateProduct({ name: 'Rice', unitType: 'weight', sellUnit: 'kg', salePrice: 6000, packs: [{ id: 'q', kind: 'carton', label: 'C', qty: 4 }] }).packs);
  });
  test('bags: count × nominal, or the weighed total when bags differ', () => {
    const bag = rice.packs[0];
    assert.equal(packToBase(bag, 10), 500000);
    assert.equal(sumWeights([51000, 52000, 50500, 0, NaN]), 153500);
    assert.equal(packToBase(bag, 3, 153500), 153500);
    assert.equal(unitCostFromTotal(614000, 153500, 1000), 4000); // ₹6,140 for 153.5 kg = ₹40/kg
  });
  test('carton rate vs per-piece price', () => {
    const c = biscuit.packs[0];
    assert.equal(packSaleAmount(c, 2, 96, 1000, 1), 90000); // 2 cartons at ₹450
    assert.equal(packSaleAmount({ ...c, salePrice: null }, 2, 96, 1000, 1), 96000);
    assert.equal(packSaleAmount(DOZEN, 1, 12, 700, 1), 8400); // dozen eggs at ₹7
  });
  test('stock in packs', () => {
    assert.equal(describeInPacks(biscuit, 100, fmtPc), '2 Carton + 4 pkt');
    assert.equal(describeInPacks(biscuit, 60, fmtPc), '1 Carton + 12 pkt');
    assert.equal(describeInPacks({ unitType: 'piece', packs: [] }, 25, fmtPc), '');
    assert.equal(describeInPacks(biscuit, 5, fmtPc), '');
    assert.equal(describeInPacks(rice, 1260000, () => ''), '≈ 25.2 Bag');
    assert.equal(describeInPacks(rice, 20000, () => ''), '');
  });
});

describe('packs end to end', () => {
  let n = 0;
  beforeEach(async () => { useDb(openDb(`pk-${++n}`)); await db.open(); });
  test('bags of different weights in, carton out, stock and cost exact', async () => {
    const r = await createProduct({ name: 'Rice', unitType: 'weight', sellUnit: 'kg', salePrice: 5000, packs: rice.packs });
    const b = await createProduct({ name: 'Parle-G', unitType: 'piece', sellUnit: 'packet', salePrice: 1000, packs: biscuit.packs });
    const sup = await addSupplier({ name: 'S' });
    // 3 bags weighing 51 + 52 + 50.5 kg for ₹6,140 → ₹40/kg; 2 cartons of 48 at ₹8.50
    await recordPurchase({ supplierId: sup, at: 1, lines: [
      { productId: r, qty: 153500, unitCost: 4000, pack: { id: 'b', label: 'Bag', count: 3, weights: [51000, 52000, 50500] } },
      { productId: b, qty: 96, unitCost: 850, pack: { id: 'c', label: 'Carton', count: 2 } },
    ] });
    const p = (await db.purchases.toArray())[0];
    assert.equal(p.total, 614000 + 81600);
    assert.deepEqual(p.lines[0].pack, { id: 'b', label: 'Bag', count: 3, weights: [51000, 52000, 50500] });
    // sell 1 carton at carton rate
    const sale = await checkout({ lines: [{ productId: b, qty: 48, unitPrice: 1000, factor: 1, amountOverride: 45000, discount: 0, pack: { id: 'c', label: 'Carton', count: 1 } }], paymentMode: 'CASH', at: 2 });
    assert.equal(sale.total, 45000);
    assert.equal(sale.lines[0].cogs, 48 * 850);
    assert.deepEqual(sale.lines[0].pack, { id: 'c', label: 'Carton', count: 1 });
    const inv = await inventoryRows();
    assert.equal(inv.find((x) => x.product.id === r).qty, 153500);
    assert.equal(inv.find((x) => x.product.id === b).qty, 48);
    // packs survive product edits; unknown types rejected
    await updateProduct(b, { salePrice: 1100 });
    assert.equal((await db.products.get(b)).packs[0].qty, 48);
    await assert.rejects(updateProduct(r, { packs: [{ id: 'z', kind: 'carton', label: 'C', qty: 4 }] }), { code: 'INVALID' });
  });
});
