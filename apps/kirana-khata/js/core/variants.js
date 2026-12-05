// Sizes (variants): one item sold in several pack sizes, e.g. oil 200 ml / 500 ml / 1 L / 5 L,
// ghee 100 g / 200 g / 500 g / 1 kg. Each size is its own product (own price, MRP, barcode, stock in
// pieces, FIFO cost) linked by a shared `family` name and a `size` { value, unit }. Keeping sizes as
// ordinary products means billing, stock, returns, reports and backups need no special cases.

export const SIZE_UNITS = ['g', 'kg', 'ml', 'L', 'pcs'];
const TO_BASE = { g: 1, kg: 1000, ml: 1, L: 1000, pcs: 1 };
const KIND = { g: 'weight', kg: 'weight', ml: 'volume', L: 'volume', pcs: 'count' };

/** Common pack sizes in Indian kirana shops, by kind. */
export const SIZE_PRESETS = {
  weight: ['50 g', '100 g', '200 g', '250 g', '500 g', '1 kg', '2 kg', '5 kg'],
  volume: ['100 ml', '200 ml', '250 ml', '500 ml', '1 L', '2 L', '5 L', '15 L'],
  count: ['1 pcs', '4 pcs', '6 pcs', '10 pcs', '12 pcs', '30 pcs'],
};

/** "500ml", "1 L", "1.5kg", "250 gm", "1ltr" → { value, unit } or null. */
export function parseSize(text) {
  const m = String(text ?? '').trim().toLowerCase().replace(',', '.').match(/^(\d+(?:\.\d+)?|\.\d+)\s*(g|gm|gms|gram|grams|kg|kgs|ml|l|lt|ltr|litre|liter|litres|liters|pc|pcs|pieces?|nos?)?$/);
  if (!m) return null;
  const value = Number(m[1]);
  if (!(value > 0)) return null;
  const u = m[2] ?? '';
  const unit = /^(g|gm|gms|grams?)$/.test(u) ? 'g' : /^kgs?$/.test(u) ? 'kg' : u === 'ml' ? 'ml'
    : /^(l|lt|ltr|litres?|liters?)$/.test(u) ? 'L' : /^(pcs?|pieces?|nos?)$/.test(u) ? 'pcs' : null;
  if (!unit) return null;
  return { value: Math.round(value * 1000) / 1000, unit };
}

/** { value: 500, unit: 'ml' } → "500 ml"; 1 L → "1 L"; 6 pcs → "6 pcs". */
export function sizeLabel(size) {
  if (!size || !SIZE_UNITS.includes(size.unit)) return '';
  return `${String(Math.round(size.value * 1000) / 1000)} ${size.unit}`;
}

/** Size in base units (g, ml, pcs) for sorting and per-kg / per-litre maths. */
export const sizeBase = (size) => (size && TO_BASE[size.unit] ? size.value * TO_BASE[size.unit] : 0);
export const sizeKind = (size) => KIND[size?.unit] ?? null;

/** Product name for one size: "Fortune Sunflower Oil 1 L". */
export function variantName(family, size) {
  return `${String(family ?? '').trim()} ${sizeLabel(size)}`.trim();
}

export const familyKey = (p) => (p?.family ? String(p.family).trim().toLowerCase() : null);

/** Sizes of the same family as `p` (including p), smallest first. */
export function siblings(products, p, { activeOnly = true } = {}) {
  const k = familyKey(p);
  if (!k) return p ? [p] : [];
  return products.filter((x) => familyKey(x) === k && (!activeOnly || x.active !== false)).sort(bySize);
}

export function bySize(a, b) {
  return sizeBase(a.size) - sizeBase(b.size) || (a.salePrice ?? 0) - (b.salePrice ?? 0) || String(a.name).localeCompare(String(b.name));
}

/**
 * Group a product list for display: every family becomes one entry { family, items[] } placed where its
 * first member was; products without a family stay as { product }.
 */
export function groupByFamily(list) {
  const out = [];
  const seen = new Map();
  for (const p of list) {
    const k = familyKey(p);
    if (!k) { out.push({ product: p }); continue; }
    let g = seen.get(k);
    if (!g) { g = { family: p.family, key: k, items: [] }; seen.set(k, g); out.push(g); }
    g.items.push(p);
  }
  for (const g of seen.values()) g.items.sort(bySize);
  // a family with a single size in this list displays as a plain product
  return out.map((e) => (e.items && e.items.length === 1 ? { product: e.items[0] } : e));
}

/** Price per kg / per litre for a size, to compare value across sizes. null for piece sizes. */
export function unitRate(price, size) {
  const kind = sizeKind(size);
  const base = sizeBase(size);
  if (!price || !base || kind === 'count') return null;
  return { rate: Math.round((price * 1000) / base), per: kind === 'weight' ? 'kg' : 'L' };
}

/** Lowest–highest sale price across sizes. */
export function priceRange(items) {
  const ps = items.map((p) => p.salePrice).filter((x) => Number.isInteger(x));
  return ps.length ? { min: Math.min(...ps), max: Math.max(...ps) } : null;
}

/**
 * Validate a family form: a name and at least one size, no duplicate sizes, each size with a sale price.
 * rows: [{ size: {value, unit}|null, salePrice, ... }]. Returns an error message or null.
 */
export function validateFamily(family, rows, existingSizes = []) {
  if (!String(family ?? '').trim()) return 'familyNameRequired';
  if (!rows.length) return 'addAtLeastOneSize';
  const keys = new Set(existingSizes.map((s) => sizeBase(s) + KIND[s.unit]));
  for (const r of rows) {
    if (!r.size) return 'sizeInvalid';
    if (!Number.isInteger(r.salePrice) || r.salePrice <= 0) return 'salePriceRequired';
    const k = sizeBase(r.size) + KIND[r.size.unit];
    if (keys.has(k)) return 'sizeDuplicate';
    keys.add(k);
  }
  return null;
}
