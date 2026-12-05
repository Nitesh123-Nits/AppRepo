// Full JSON backup/restore and CSV exports.

import * as repo from '../data/repos.js';
import { db, TABLES, SCHEMA_VERSION } from '../data/db.js';
import { AppError } from './stockOps.js';
import { toCsv } from '../core/csv.js';
import { formatQty, unitFactor } from '../core/units.js';
import { paiseToInput } from '../core/money.js';
import { formatDateTime, dayKey, DAY_MS } from '../core/dates.js';
import { inventoryRows } from './inventory.js';

const APP_ID = 'kirana-khata';
/** Settings that describe this phone, not the shop: kept out of backups. */
const DEVICE_KEYS = new Set([
  'lastSale', 'draftCart', 'heldCarts',
  // backup setup belongs to this phone: never overwritten by restoring an older backup
  'backupLog', 'lastAutoBackupAt', 'autoBackup', 'backupKeep', 'driveConnected', 'driveFolderId', 'driveEmail',
  // PIN and lock belong to this phone: a restored backup never brings an old or unknown PIN
  'pinHash', 'pinSalt', 'pinFails', 'pinLockedUntil', 'appLock', 'lockAfterMin', 'protectActions',
]);
/** Business tables cleared on reset. Preferences in settings survive a reset. */
const BUSINESS_TABLES = TABLES.filter((t) => t !== 'settings');

export async function exportAll(now = Date.now()) {
  const tables = {};
  for (const t of TABLES) {
    const rows = await db[t].toArray();
    tables[t] = t === 'settings' ? rows.filter((r) => !DEVICE_KEYS.has(r.key)) : rows;
  }
  return { app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: now, tables };
}

export function backupFileName(now = Date.now()) {
  return `kirana-backup-${dayKey(now)}.json`;
}

export async function markBackedUp(now = Date.now()) {
  await repo.settings.set('lastBackupAt', now);
}

export function validateBackup(data) {
  if (!data || data.app !== APP_ID) throw new AppError('BAD_BACKUP', 'This is not a Kirana Khata backup file');
  if (!Number.isInteger(data.schemaVersion) || data.schemaVersion > SCHEMA_VERSION) {
    throw new AppError('BAD_BACKUP', 'Backup is from a newer version of the app. Update the app first.');
  }
  for (const t of TABLES) {
    if (data.tables?.[t] && !Array.isArray(data.tables[t])) throw new AppError('BAD_BACKUP', `Backup table ${t} is damaged`);
  }
  if (!Array.isArray(data.tables?.products)) throw new AppError('BAD_BACKUP', 'Backup has no products');
  return {
    products: data.tables.products.length,
    sales: data.tables.sales?.length ?? 0,
    customers: data.tables.customers?.length ?? 0,
    exportedAt: data.exportedAt,
  };
}

/** Replace everything on this phone with the backup, atomically. This phone's backup setup is kept. */
export async function importAll(data) {
  validateBackup(data);
  await db.transaction('rw', TABLES.map((t) => db[t]), async () => {
    const keep = (await db.settings.toArray()).filter((r) => DEVICE_KEYS.has(r.key) && r.key !== 'lastSale' && r.key !== 'draftCart');
    for (const t of TABLES) {
      await db[t].clear();
      let rows = data.tables[t] ?? [];
      if (t === 'settings') rows = rows.filter((r) => !DEVICE_KEYS.has(r.key)).concat(keep);
      if (rows.length) await db[t].bulkAdd(rows);
    }
  });
}

/** Erase all shop data (keeps language/theme/shop details). */
export async function resetBusinessData() {
  await db.transaction('rw', TABLES.map((t) => db[t]), async () => {
    for (const t of BUSINESS_TABLES) await db[t].clear();
    for (const k of ['demo', 'lastSale', 'draftCart', 'heldCarts', 'lastCountAt']) await db.settings.delete(k);
  });
}

export async function backupDue(now = Date.now()) {
  const last = await repo.settings.get('lastBackupAt');
  const hasData = (await db.sales.count()) > 0 || (await db.purchases.count()) > 0;
  if (!hasData) return false;
  return !last || now - last > 7 * DAY_MS;
}

const rs = (paise) => paiseToInput(paise);

export async function salesCsv(from, to) {
  const [sales, customers] = await Promise.all([repo.sales.between(from, to), repo.customers.all()]);
  const names = new Map(customers.map((c) => [c.id, c.name]));
  const rows = [['bill_no', 'date_time', 'status', 'payment', 'customer', 'item', 'qty', 'unit_price', 'line_discount', 'line_amount', 'cost', 'bill_discount', 'round_off', 'bill_total']];
  for (const s of sales.sort((a, b) => a.at - b.at)) {
    if (s.status === 'PENDING') continue;
    s.lines.forEach((l, i) => rows.push([
      s.id, formatDateTime(s.at), s.status, s.paymentMode, names.get(s.customerId) ?? '', l.name,
      formatQty(l.qty, l.unitType, l.sellUnit), rs(l.unitPrice), rs(l.discount), rs(l.net), rs(l.cogs),
      i === 0 ? rs(s.billDiscount) : '', i === 0 ? rs(s.roundOff) : '', i === 0 ? rs(s.total) : '',
    ]));
  }
  return toCsv(rows);
}

export async function purchasesCsv(from, to) {
  const [list, suppliers] = await Promise.all([repo.purchases.between(from, to), repo.suppliers.all()]);
  const names = new Map(suppliers.map((s) => [s.id, s.name]));
  const rows = [['purchase_no', 'date_time', 'supplier', 'invoice', 'item', 'qty', 'buy_price', 'line_total', 'expiry', 'batch', 'bill_total', 'paid', 'due']];
  for (const p of list.sort((a, b) => a.at - b.at)) {
    p.lines.forEach((l, i) => rows.push([
      p.id, formatDateTime(p.at), names.get(p.supplierId) ?? '', p.invoiceNo, l.name, l.qty / l.factor, rs(l.unitCost), rs(l.lineTotal),
      l.expiry ?? '', l.batchNo, i === 0 ? rs(p.total) : '', i === 0 ? rs(p.amountPaid) : '', i === 0 ? rs(p.amountDue) : '',
    ]));
  }
  return toCsv(rows);
}

export async function inventoryCsv() {
  const list = await inventoryRows();
  const rows = [['name', 'hindi_name', 'category', 'sell_unit', 'stock', 'stock_in_sell_unit', 'sale_price', 'stock_value_cost', 'stock_value_sale', 'margin_pct', 'status', 'next_expiry', 'active']];
  for (const r of list.sort((a, b) => a.product.name.localeCompare(b.product.name))) {
    const p = r.product;
    rows.push([p.name, p.hindiName, p.category, p.sellUnit, formatQty(r.qty, p.unitType, p.sellUnit), r.qty / unitFactor(p.sellUnit),
      rs(p.salePrice), rs(r.costValue), rs(r.saleValue), r.marginPct, r.status, r.nextExpiry ?? '', p.active ? 'yes' : 'no']);
  }
  return toCsv(rows);
}
