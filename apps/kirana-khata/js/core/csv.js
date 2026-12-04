// Minimal RFC 4180 CSV parse/serialise plus product import mapping.

import { toPaise } from './money.js';
import { UNIT_TYPES, parseQty, unitFactor } from './units.js';
import { validateProduct } from './validation.js';

export function parseCsv(text) {
  const s = String(text ?? '').replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

function esc(v) {
  const s = v == null ? '' : String(v);
  // Guard against spreadsheet formula injection when the CSV is opened in Excel/Sheets.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows) {
  return rows.map((r) => r.map(esc).join(',')).join('\r\n') + '\r\n';
}

export const PRODUCT_CSV_HEADERS = [
  'name', 'hindi_name', 'category', 'unit_type', 'sell_unit', 'sale_price', 'mrp', 'buy_price',
  'gst_pct', 'low_stock', 'barcode', 'keywords', 'opening_stock',
];

/** Sample rows users can download as a template. */
export function productCsvTemplate() {
  return toCsv([
    PRODUCT_CSV_HEADERS,
    ['Sugar', 'चीनी', 'Staples', 'weight', 'kg', '46', '50', '40', '', '5', '', 'chini shakkar', '25'],
    ['Parle-G 80g', 'पारले-जी', 'Biscuits', 'piece', 'packet', '10', '10', '8.5', '18', '12', '8901719101038', 'biscuit', '48'],
  ]);
}

/**
 * Map CSV text to product drafts. Quantities like low_stock and opening_stock are in the
 * sell unit (e.g. "5" kg) and converted to base units.
 * @returns {{items: {product, openingStock, buyPrice}[], errors: {row:number, message:string}[]}}
 */
export function parseProductCsv(text) {
  const rows = parseCsv(text);
  if (!rows.length) return { items: [], errors: [{ row: 0, message: 'File is empty' }] };
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  if (!header.includes('name') || !header.includes('sale_price')) {
    return { items: [], errors: [{ row: 1, message: 'Header must include at least name and sale_price' }] };
  }
  const col = (r, k) => (header.indexOf(k) >= 0 ? (r[header.indexOf(k)] ?? '').trim() : '');
  const items = [];
  const errors = [];
  rows.slice(1).forEach((r, idx) => {
    const rowNo = idx + 2;
    const unitType = (col(r, 'unit_type') || 'piece').toLowerCase();
    const sellUnitRaw = col(r, 'sell_unit') || UNIT_TYPES[unitType]?.sellUnits[0] || 'pcs';
    const sellUnit = sellUnitRaw.toLowerCase() === 'l' ? 'L' : sellUnitRaw.toLowerCase();
    const num = (k) => (col(r, k) === '' ? null : toPaise(col(r, k)));
    const product = {
      name: col(r, 'name'),
      hindiName: col(r, 'hindi_name'),
      category: col(r, 'category') || 'General',
      unitType,
      sellUnit,
      salePrice: num('sale_price'),
      mrp: num('mrp'),
      gstPct: col(r, 'gst_pct') === '' ? null : Number(col(r, 'gst_pct')),
      barcode: col(r, 'barcode') || null,
      keywords: col(r, 'keywords'),
      lowStock: 0,
      active: true,
    };
    let openingStock = 0;
    try {
      if (UNIT_TYPES[unitType]?.sellUnits.includes(sellUnit)) {
        unitFactor(sellUnit);
        const ls = col(r, 'low_stock');
        product.lowStock = ls === '' ? 0 : parseQty(ls, sellUnit);
        const os = col(r, 'opening_stock');
        openingStock = os === '' ? 0 : parseQty(os, sellUnit);
      }
    } catch { /* reported by validateProduct */ }
    const buyPrice = num('buy_price');
    const errs = Object.values(validateProduct(product));
    if (Number.isNaN(openingStock) || openingStock < 0) errs.push('opening_stock must be a number ≥ 0');
    if (Number.isNaN(product.lowStock)) errs.push('low_stock must be a number');
    if (buyPrice != null && Number.isNaN(buyPrice)) errs.push('buy_price is not a valid amount');
    if (openingStock > 0 && buyPrice == null) errs.push('buy_price is needed when opening_stock is given');
    if (errs.length) errors.push({ row: rowNo, message: `${product.name || '(no name)'}: ${errs.join('; ')}` });
    else items.push({ product, openingStock, buyPrice });
  });
  return { items, errors };
}
