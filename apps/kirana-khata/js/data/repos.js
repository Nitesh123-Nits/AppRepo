// Thin repositories over Dexie. They know storage, not business rules.
// Inside a db.transaction() callback these calls join the same transaction (Dexie zones).

import { db } from './db.js';

export const products = {
  all: () => db.products.toArray(),
  active: () => db.products.filter((p) => p.active).toArray(),
  get: (id) => db.products.get(id),
  byBarcode: (code) => db.products.where('barcode').equals(String(code)).first(),
  add: (p) => db.products.add(p),
  update: (id, changes) => db.products.update(id, changes),
};

export const suppliers = {
  all: () => db.suppliers.orderBy('name').toArray(),
  get: (id) => db.suppliers.get(id),
  add: (s) => db.suppliers.add(s),
  update: (id, c) => db.suppliers.update(id, c),
};

export const customers = {
  all: () => db.customers.orderBy('name').toArray(),
  get: (id) => db.customers.get(id),
  add: (c) => db.customers.add(c),
  update: (id, c) => db.customers.update(id, c),
};

export const batches = {
  forProduct: (productId) => db.batches.where('productId').equals(productId).toArray(),
  all: () => db.batches.toArray(),
  get: (id) => db.batches.get(id),
  add: (b) => db.batches.add(b),
  setRemaining: (id, remaining) => db.batches.update(id, { remaining }),
};

export const deficits = {
  openForProduct: (productId) =>
    db.deficits.where('productId').equals(productId).filter((d) => d.status === 'OPEN').toArray(),
  forSale: (saleId) => db.deficits.where('saleId').equals(saleId).toArray(),
  all: () => db.deficits.toArray(),
  add: (d) => db.deficits.add(d),
  put: (d) => db.deficits.put(d),
};

export const movements = {
  append: (m) => db.movements.add(m),
  all: () => db.movements.toArray(),
  forProduct: (productId) => db.movements.where('productId').equals(productId).toArray(),
  between: (from, to) => db.movements.where('at').between(from, to, true, false).toArray(),
};

export const sales = {
  add: (s) => db.sales.add(s),
  get: (id) => db.sales.get(id),
  update: (id, c) => db.sales.update(id, c),
  between: (from, to) => db.sales.where('at').between(from, to, true, false).toArray(),
  recent: (n = 30) => db.sales.orderBy('at').reverse().limit(n).toArray(),
  forCustomer: (customerId) => db.sales.where('customerId').equals(customerId).toArray(),
};

export const purchases = {
  add: (p) => db.purchases.add(p),
  get: (id) => db.purchases.get(id),
  between: (from, to) => db.purchases.where('at').between(from, to, true, false).toArray(),
  recent: (n = 30) => db.purchases.orderBy('at').reverse().limit(n).toArray(),
};

export const costAdjustments = {
  add: (a) => db.costAdjustments.add(a),
  forSales: (saleIds) => (saleIds.length ? db.costAdjustments.where('saleId').anyOf(saleIds).toArray() : Promise.resolve([])),
};

export const priceHistory = {
  add: (p) => db.priceHistory.add(p),
  forProduct: (productId) => db.priceHistory.where('productId').equals(productId).sortBy('at'),
};

export const customerTxns = {
  add: (t) => db.customerTxns.add(t),
  all: () => db.customerTxns.toArray(),
  forCustomer: (customerId) => db.customerTxns.where('customerId').equals(customerId).toArray(),
  between: (from, to) => db.customerTxns.where('at').between(from, to, true, false).toArray(),
};

export const supplierTxns = {
  add: (t) => db.supplierTxns.add(t),
  all: () => db.supplierTxns.toArray(),
  forSupplier: (supplierId) => db.supplierTxns.where('supplierId').equals(supplierId).toArray(),
};

export const returns = {
  add: (r) => db.returns.add(r),
  between: (from, to) => db.returns.where('at').between(from, to, true, false).toArray(),
  recent: (n = 20) => db.returns.orderBy('at').reverse().limit(n).toArray(),
};

export const customerPrices = {
  forCustomer: (customerId) => db.customerPrices.where('customerId').equals(customerId).toArray(),
  forProduct: (productId) => db.customerPrices.where('productId').equals(productId).toArray(),
  get: (customerId, productId) => db.customerPrices.where('[customerId+productId]').equals([customerId, productId]).first(),
  put: (row) => db.customerPrices.put(row),
  delete: (id) => db.customerPrices.delete(id),
};

export const settings = {
  async get(key, fallback = null) {
    const row = await db.settings.get(key);
    return row ? row.value : fallback;
  },
  set: (key, value) => db.settings.put({ key, value }),
  async all() {
    const rows = await db.settings.toArray();
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  },
};

export const expenses = {
  all: () => db.expenses.orderBy('at').toArray(),
  between: (from, to) => db.expenses.where('at').between(from, to, true, false).toArray(),
  add: (e) => db.expenses.add(e),
  remove: (id) => db.expenses.delete(id),
};
