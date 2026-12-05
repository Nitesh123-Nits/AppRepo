// Products: create, edit, deactivate (soft delete), CSV import, price history.

import * as repo from '../data/repos.js';
import { tx, AppError, receiveStock } from './stockOps.js';
import { validateProduct, hasErrors } from '../core/validation.js';
import { unitFactor } from '../core/units.js';
import { MOVEMENT } from '../core/stock.js';
import { variantName, validateFamily, sizeLabel, familyKey } from '../core/variants.js';

const DEFAULTS = {
  hindiName: '', category: 'General', barcode: null, mrp: null, gstPct: null, lowStock: 0, keywords: '',
  active: true, lastBuyPrice: null, packs: [], family: null, familyHindi: '', size: null,
};

function clean(p) {
  const out = { ...DEFAULTS, ...p };
  out.name = String(out.name ?? '').trim();
  out.hindiName = String(out.hindiName ?? '').trim();
  out.category = String(out.category || 'General').trim();
  out.barcode = out.barcode ? String(out.barcode).trim() : null;
  out.family = out.family ? String(out.family).trim() : null;
  if (!out.family) out.size = null;
  out.packs = Array.isArray(out.packs) ? out.packs.map((p) => ({ ...p, label: String(p.label ?? '').trim() })) : [];
  return out;
}

async function assertBarcodeFree(barcode, exceptId) {
  if (!barcode) return;
  const other = await repo.products.byBarcode(barcode);
  if (other && other.id !== exceptId) throw new AppError('DUPLICATE_BARCODE', `Barcode already used by ${other.name}`);
}

export async function createProduct(input, at = Date.now()) {
  const p = clean(input);
  const errs = validateProduct(p);
  if (hasErrors(errs)) throw new AppError('INVALID', Object.values(errs)[0], errs);
  return tx(async () => {
    await assertBarcodeFree(p.barcode);
    const id = await repo.products.add({ ...p, createdAt: at, updatedAt: at });
    await repo.priceHistory.add({ productId: id, kind: 'SELL', price: p.salePrice, prev: null, at });
    if (Number.isInteger(p.lastBuyPrice)) await repo.priceHistory.add({ productId: id, kind: 'BUY', price: p.lastBuyPrice, prev: null, at });
    return id;
  });
}

export async function updateProduct(id, changes, at = Date.now()) {
  return tx(async () => {
    const before = await repo.products.get(id);
    if (!before) throw new AppError('NOT_FOUND', 'Product not found');
    const after = clean({ ...before, ...changes });
    const errs = validateProduct(after);
    if (hasErrors(errs)) throw new AppError('INVALID', Object.values(errs)[0], errs);
    if (after.unitType !== before.unitType) {
      const mv = await repo.movements.forProduct(id);
      if (mv.length) throw new AppError('UNIT_LOCKED', 'Unit type cannot change after stock has moved. Create a new product instead.');
    }
    await assertBarcodeFree(after.barcode, id);
    if (after.salePrice !== before.salePrice) {
      await repo.priceHistory.add({ productId: id, kind: 'SELL', price: after.salePrice, prev: before.salePrice, at });
    }
    if (after.lastBuyPrice !== before.lastBuyPrice && Number.isInteger(after.lastBuyPrice)) {
      await repo.priceHistory.add({ productId: id, kind: 'BUY', price: after.lastBuyPrice, prev: before.lastBuyPrice, at });
    }
    const { id: _ignore, createdAt, ...rest } = after;
    await repo.products.update(id, { ...rest, updatedAt: at });
    return id;
  });
}

/** Soft delete: history stays; the product disappears from sale search. */
export const setActive = (id, active) => repo.products.update(id, { active, updatedAt: Date.now() });

/**
 * Import parsed CSV items. Existing products with the same name (case-insensitive) are skipped
 * so re-importing a file is safe.
 */
export async function importProducts(items, at = Date.now()) {
  return tx(async () => {
    const existing = new Set((await repo.products.all()).map((p) => p.name.toLowerCase()));
    let created = 0;
    const skipped = [];
    for (const { product, openingStock, buyPrice } of items) {
      if (existing.has(product.name.toLowerCase())) { skipped.push(product.name); continue; }
      const p = clean({ ...product, lastBuyPrice: buyPrice ?? null });
      await assertBarcodeFree(p.barcode);
      const id = await repo.products.add({ ...p, createdAt: at, updatedAt: at });
      await repo.priceHistory.add({ productId: id, kind: 'SELL', price: p.salePrice, prev: null, at });
      if (buyPrice != null) await repo.priceHistory.add({ productId: id, kind: 'BUY', price: buyPrice, prev: null, at });
      if (openingStock > 0) {
        await receiveStock({
          product: { ...p, id }, qty: openingStock, unitCost: buyPrice, factor: unitFactor(p.sellUnit),
          type: MOVEMENT.MANUAL_ADJUSTMENT, reason: 'OPENING_STOCK', ref: { kind: 'IMPORT' }, at,
        });
      }
      existing.add(p.name.toLowerCase());
      created++;
    }
    return { created, skipped };
  });
}

export async function categories() {
  const all = await repo.products.all();
  return [...new Set(all.map((p) => p.category).filter(Boolean))].sort();
}

/**
 * Create several sizes of one item at once ("Fortune Sunflower Oil": 500 ml, 1 L, 5 L). Each size becomes
 * its own piece-counted product, so it has its own price, MRP, barcode, stock and cost. Adding sizes to an
 * existing family passes the same family name; sizes it already has are rejected.
 *   shared: { family, familyHindi, category, keywords, gstPct }
 *   rows:   [{ size: {value, unit}, salePrice, mrp, lastBuyPrice, barcode, lowStock, openingStock }]
 * Returns the new product ids.
 */
export async function createFamily(shared, rows, at = Date.now()) {
  const family = String(shared.family ?? '').trim();
  return tx(async () => {
    const all = await repo.products.all();
    const existing = all.filter((p) => familyKey(p) === family.toLowerCase());
    const err = validateFamily(family, rows, existing.filter((p) => p.active !== false).map((p) => p.size).filter(Boolean));
    if (err) throw new AppError('INVALID', err);
    const ids = [];
    for (const r of rows) {
      const p = clean({
        name: variantName(family, r.size),
        hindiName: shared.familyHindi ? `${String(shared.familyHindi).trim()} ${sizeLabel(r.size)}` : '',
        category: shared.category || existing[0]?.category || 'General',
        keywords: shared.keywords ?? existing[0]?.keywords ?? '',
        gstPct: shared.gstPct ?? existing[0]?.gstPct ?? null,
        unitType: 'piece', sellUnit: 'pcs',
        salePrice: r.salePrice, mrp: r.mrp ?? null, lastBuyPrice: r.lastBuyPrice ?? null,
        barcode: r.barcode || null, lowStock: r.lowStock ?? 0,
        family, familyHindi: String(shared.familyHindi ?? existing[0]?.familyHindi ?? '').trim(), size: r.size,
      });
      const errs = validateProduct(p);
      if (hasErrors(errs)) throw new AppError('INVALID', `${sizeLabel(r.size)}: ${Object.values(errs)[0]}`, errs);
      if (r.openingStock > 0 && !Number.isInteger(p.lastBuyPrice)) throw new AppError('INVALID', `${sizeLabel(r.size)}: buyPriceForOpening`);
      await assertBarcodeFree(p.barcode);
      const id = await repo.products.add({ ...p, createdAt: at, updatedAt: at });
      await repo.priceHistory.add({ productId: id, kind: 'SELL', price: p.salePrice, prev: null, at });
      if (Number.isInteger(p.lastBuyPrice)) await repo.priceHistory.add({ productId: id, kind: 'BUY', price: p.lastBuyPrice, prev: null, at });
      if (r.openingStock > 0) {
        await receiveStock({
          product: { ...p, id }, qty: r.openingStock, unitCost: p.lastBuyPrice, factor: 1,
          type: MOVEMENT.MANUAL_ADJUSTMENT, reason: 'OPENING_STOCK', ref: { kind: 'ADJUSTMENT', reason: 'OPENING_STOCK' }, at,
        });
      }
      ids.push(id);
    }
    return ids;
  });
}

/**
 * Put an existing piece product into a family (or change its size), e.g. turn "Amul Ghee 500g" into the
 * 500 g size of "Amul Ghee". Renames it to "<family> <size>" unless keepName is set.
 */
export async function setFamily(id, family, size, { keepName = false } = {}, at = Date.now()) {
  const p = await repo.products.get(id);
  if (!p) throw new AppError('NOT_FOUND', 'Product not found');
  const changes = family ? { family, size, ...(keepName ? {} : { name: variantName(family, size) }) } : { family: null, size: null };
  return updateProduct(id, changes, at);
}
