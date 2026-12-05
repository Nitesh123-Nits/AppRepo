// IndexedDB schema via Dexie. All business data lives here, never in Web Storage.
//
// Mutability rules:
//  - movements, priceHistory, customerTxns, supplierTxns, costAdjustments, returns: append-only.
//  - sales, purchases: immutable once written, except sale.status may go DONE -> VOIDED (undo).
//  - batches.remaining and deficits.settledQty are derived cost-layer caches updated in the
//    same transaction as the ledger entry that moves them.
//  - products: editable master data; never hard-deleted (active=false).
//  - customerPrices: current special price per customer + product; every change is also
//    appended to priceHistory (kind CUSTOMER) so old prices stay on record.

import Dexie from '../../vendor/dexie.mjs';

export const DB_NAME = 'kirana-khata';
export const SCHEMA_VERSION = 3;

export function openDb(name = DB_NAME) {
  const db = new Dexie(name);
  // v1: initial schema. Never edit an old version: add a new one so phones upgrade in place.
  db.version(1).stores({
    products: '++id, name, category, barcode, active',
    suppliers: '++id, name',
    customers: '++id, name, phone',
    purchases: '++id, supplierId, at',
    batches: '++id, productId, purchaseId, expiry',
    deficits: '++id, productId, saleId, status',
    sales: '++id, at, customerId, status',
    costAdjustments: '++id, saleId, at',
    movements: '++id, productId, type, at',
    priceHistory: '++id, productId, at',
    customerTxns: '++id, customerId, at, type',
    supplierTxns: '++id, supplierId, at, type',
    returns: '++id, kind, at, productId',
    settings: 'key',
  });
  // v2: per-customer special prices (one row per customer + product).
  db.version(2).stores({
    customerPrices: '++id, customerId, productId, &[customerId+productId]',
  });
  // v3: shop expenses (rent, electricity, salary, tea…) for net profit. Edits are deletes + re-adds.
  db.version(3).stores({
    expenses: '++id, at, category',
  });
  return db;
}

export const TABLES = [
  'products', 'suppliers', 'customers', 'purchases', 'batches', 'deficits', 'sales', 'costAdjustments',
  'movements', 'priceHistory', 'customerTxns', 'supplierTxns', 'returns', 'customerPrices', 'expenses', 'settings',
];

export let db = openDb();

/** Tests swap in an isolated database. */
export function useDb(instance) {
  db = instance;
}
