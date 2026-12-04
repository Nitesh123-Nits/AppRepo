// Input validation. Each function returns an object of field -> message; empty = valid.

import { isValidSellUnit, UNIT_TYPES } from './units.js';
import { validatePacks } from './packs.js';

const isMoney = (v) => Number.isInteger(v) && v >= 0;

export function validateProduct(p) {
  const e = {};
  if (!p.name || !String(p.name).trim()) e.name = 'Name is required';
  else if (String(p.name).length > 80) e.name = 'Name is too long';
  if (!UNIT_TYPES[p.unitType]) e.unitType = 'Choose weight, volume or piece';
  else if (!isValidSellUnit(p.unitType, p.sellUnit)) e.sellUnit = `Sell unit must be one of ${UNIT_TYPES[p.unitType].sellUnits.join(', ')}`;
  if (!isMoney(p.salePrice)) e.salePrice = 'Sale price must be ₹0 or more';
  if (p.mrp != null && !isMoney(p.mrp)) e.mrp = 'MRP must be ₹0 or more';
  if (isMoney(p.mrp) && isMoney(p.salePrice) && p.mrp > 0 && p.salePrice > p.mrp) e.salePrice = 'Sale price is above MRP';
  if (p.gstPct != null && !(Number.isFinite(p.gstPct) && p.gstPct >= 0 && p.gstPct <= 28)) e.gstPct = 'GST must be between 0 and 28';
  if (p.lowStock != null && !(Number.isInteger(p.lowStock) && p.lowStock >= 0)) e.lowStock = 'Low-stock level must be 0 or more';
  if (p.barcode != null && p.barcode !== '' && !/^[0-9A-Za-z\-]{4,32}$/.test(String(p.barcode))) e.barcode = 'Barcode looks invalid';
  if (p.packs != null) {
    if (!Array.isArray(p.packs)) e.packs = 'Packs must be a list';
    else if (UNIT_TYPES[p.unitType]) { const pe = validatePacks(p.packs, p.unitType); if (pe.length) e.packs = pe[0]; }
  }
  return e;
}

export function validatePurchase(pu) {
  const e = {};
  if (!pu.supplierId) e.supplierId = 'Choose a supplier';
  if (!pu.lines?.length) e.lines = 'Add at least one item';
  (pu.lines ?? []).forEach((l, i) => {
    if (!l.productId) e[`line${i}`] = 'Choose a product';
    else if (!Number.isInteger(l.qty) || l.qty <= 0) e[`line${i}`] = 'Quantity must be more than 0';
    else if (!isMoney(l.unitCost)) e[`line${i}`] = 'Buy price must be ₹0 or more';
  });
  if (!isMoney(pu.amountPaid ?? 0)) e.amountPaid = 'Amount paid must be ₹0 or more';
  return e;
}

export function validatePayment(amount) {
  if (!Number.isInteger(amount) || amount <= 0) return { amount: 'Enter an amount more than ₹0' };
  return {};
}

export const hasErrors = (e) => Object.keys(e).length > 0;

/** Suggest a sale price from a new buy price using the product's usual markup. */
export function suggestSalePrice({ newBuyPrice, lastBuyPrice, currentSalePrice, mrp, defaultMarkupPct = 10 }) {
  let markup = defaultMarkupPct / 100;
  if (lastBuyPrice > 0 && currentSalePrice > 0) markup = (currentSalePrice - lastBuyPrice) / lastBuyPrice;
  if (markup < 0) markup = defaultMarkupPct / 100;
  let price = Math.round((newBuyPrice * (1 + markup)) / 100) * 100; // nearest rupee
  if (price < newBuyPrice) price = newBuyPrice;
  if (mrp > 0 && price > mrp) price = mrp;
  return { price, markupPct: Math.round(markup * 1000) / 10 };
}
