// Packing units: bags, cartons, dozens, tins, boxes, crates. Stock is always kept in base units
// (g / ml / pcs); a pack is just a named multiple of the base unit. Pure functions.
//
// Pack on a product: { id, kind, label, qty, variable, salePrice }
//   qty       base units in one pack (50 kg bag = 50000, carton of 48 = 48, 15 L tin = 15000)
//   variable  true when real contents differ per pack (bags of 51, 52 kg): weigh at stock in / sale
//   salePrice optional paise for one whole pack (carton rate); else qty × the unit price

import { amountFor } from './units.js';

export const PACK_KINDS = Object.freeze({
  bag: { en: 'Bag', hi: 'बोरी', units: ['weight'], variable: true },
  carton: { en: 'Carton', hi: 'कार्टन', units: ['piece'] },
  tin: { en: 'Tin', hi: 'टिन', units: ['weight', 'volume'] },
  box: { en: 'Box', hi: 'डिब्बा', units: ['piece', 'weight', 'volume'] },
  crate: { en: 'Crate', hi: 'क्रेट', units: ['piece', 'weight'] },
  can: { en: 'Can / Jar', hi: 'कैन', units: ['volume', 'weight'] },
  pack: { en: 'Pack', hi: 'पैक', units: ['piece', 'weight', 'volume'] },
});

export const DOZEN = Object.freeze({ id: 'dozen', kind: 'dozen', label: 'Dozen', qty: 12, variable: false, builtIn: true });

export function packKindsFor(unitType) {
  return Object.entries(PACK_KINDS).filter(([, k]) => k.units.includes(unitType)).map(([key]) => key);
}

/** Packs usable for a product: its own, plus Dozen for piece items (unless it defines one). */
export function packsFor(product) {
  const own = Array.isArray(product.packs) ? product.packs : [];
  if (product.unitType === 'piece' && !own.some((p) => p.qty === 12 && p.kind === 'dozen')) return [...own, DOZEN];
  return own;
}

export function findPack(product, packId) {
  return packsFor(product).find((p) => p.id === packId) ?? null;
}

/** Validate a product's packs; returns an array of messages. */
export function validatePacks(packs, unitType) {
  const errors = [];
  (packs ?? []).forEach((p, i) => {
    const n = `Pack ${i + 1}`;
    if (!PACK_KINDS[p.kind] && p.kind !== 'dozen') errors.push(`${n}: unknown type`);
    else if (PACK_KINDS[p.kind] && !PACK_KINDS[p.kind].units.includes(unitType)) errors.push(`${n}: ${PACK_KINDS[p.kind].en} doesn't fit this item`);
    if (!Number.isInteger(p.qty) || p.qty <= 1) errors.push(`${n}: contents must be more than 1 unit`);
    if (p.salePrice != null && !(Number.isInteger(p.salePrice) && p.salePrice >= 0)) errors.push(`${n}: pack price must be ₹0 or more`);
    if (!String(p.label ?? '').trim()) errors.push(`${n}: name is required`);
  });
  const ids = (packs ?? []).map((p) => p.id);
  if (new Set(ids).size !== ids.length) errors.push('Pack ids must be unique');
  return errors;
}

/** Base quantity for `count` packs. For variable packs pass the weighed total (base units). */
export function packToBase(pack, count, weighed = null) {
  if (!(count > 0)) return NaN;
  if (pack.variable && weighed != null) return weighed;
  return Math.round(pack.qty * count);
}

/** Sum of individually weighed bags given in the sell unit's base (e.g. [51000, 52000]). */
export function sumWeights(weights) {
  return weights.reduce((s, w) => s + (Number.isFinite(w) && w > 0 ? w : 0), 0);
}

/** Amount for selling `count` packs: pack price if set, else contents × unit price. */
export function packSaleAmount(pack, count, baseQty, unitPrice, factor) {
  if (Number.isInteger(pack.salePrice) && !pack.variable) return pack.salePrice * count;
  return amountFor(baseQty, unitPrice, factor);
}

/** Cost per sell unit from a purchase total, e.g. 10 bags (512 kg) for ₹20,480 → ₹40/kg. */
export function unitCostFromTotal(totalPaise, baseQty, factor) {
  if (!(baseQty > 0)) return NaN;
  return Math.round((totalPaise * factor) / baseQty);
}

/**
 * Human breakdown of a base quantity in packs, largest first.
 * Pieces: exact (2 ctn + 1 dozen + 4 pkt). Weight/volume: approximate in the largest pack (≈ 25.2 bags).
 * @param fmtBase function formatting a base qty (e.g. "300 g" / "4 pkt")
 */
export function describeInPacks(product, qty, fmtBase) {
  // Only packs the shop added: the built-in Dozen would clutter every piece item ("2 Dozen + 1").
  const own = Array.isArray(product.packs) ? product.packs : [];
  const packs = own.filter((p) => p.qty > 1).sort((a, b) => b.qty - a.qty);
  if (!packs.length || qty <= 0) return '';
  if (product.unitType !== 'piece') {
    const big = packs[0];
    if (qty < big.qty) return '';
    const n = Math.round((qty / big.qty) * 10) / 10;
    return `≈ ${n} ${big.label}`;
  }
  let left = qty;
  const parts = [];
  for (const p of packs) {
    const n = Math.floor(left / p.qty);
    if (n > 0) { parts.push(`${n} ${p.label}`); left -= n * p.qty; }
  }
  if (!parts.length) return '';
  if (left > 0) parts.push(fmtBase(left));
  return parts.join(' + ');
}

/** Short label used on bills: "2 Carton (96 pkt)". */
export function packLineLabel(pack, count, baseText) {
  return `${count} ${pack.label} (${baseText})`;
}

export function newPackId() {
  return `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}
