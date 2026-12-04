// Quantities are integers in the base unit: grams, millilitres or pieces.

import { normalizeNumberText } from './numtext.js';
// Prices are paise per *sell unit* (e.g. ₹48 per kg = 4800 with factor 1000).

export const UNIT_TYPES = {
  weight: { base: 'g', sellUnits: ['kg', 'g'] },
  volume: { base: 'ml', sellUnits: ['L', 'ml'] },
  piece: { base: 'pcs', sellUnits: ['pcs', 'packet'] },
};

const FACTORS = { kg: 1000, g: 1, L: 1000, ml: 1, pcs: 1, packet: 1 };

export function unitFactor(sellUnit) {
  const f = FACTORS[sellUnit];
  if (!f) throw new Error(`Unknown unit: ${sellUnit}`);
  return f;
}

export function isValidSellUnit(unitType, sellUnit) {
  return !!UNIT_TYPES[unitType] && UNIT_TYPES[unitType].sellUnits.includes(sellUnit);
}

export function baseUnit(unitType) {
  return UNIT_TYPES[unitType]?.base ?? 'pcs';
}

export function isLoose(product) {
  return product.unitType === 'weight' || product.unitType === 'volume';
}

function trim(n, maxDecimals = 3) {
  return String(Math.round(n * 10 ** maxDecimals) / 10 ** maxDecimals);
}

/** 250 -> "250 g", 1500 -> "1.5 kg", 3 -> "3 pcs" */
export function formatQty(qty, unitType, sellUnit) {
  if (!Number.isFinite(qty)) return '—';
  const neg = qty < 0 ? '-' : '';
  const a = Math.abs(qty);
  if (unitType === 'weight') return a >= 1000 ? `${neg}${trim(a / 1000)} kg` : `${neg}${a} g`;
  if (unitType === 'volume') return a >= 1000 ? `${neg}${trim(a / 1000)} L` : `${neg}${a} ml`;
  return `${neg}${a} ${sellUnit === 'packet' ? 'pkt' : 'pcs'}`;
}

/**
 * Parse keypad text in a given input unit into base units.
 * parseQty("1.5", "kg") -> 1500; parseQty("250", "g") -> 250; parseQty("2", "pcs") -> 2
 * Returns NaN on invalid input. Pieces must be whole numbers.
 */
export function parseQty(text, inputUnit) {
  const s = normalizeNumberText(text); // "1,5" kg → 1.5 kg
  if (s == null) return NaN;
  const n = Number(s);
  const f = unitFactor(inputUnit);
  const base = Math.round(n * f);
  if ((inputUnit === 'pcs' || inputUnit === 'packet') && !Number.isInteger(n)) return NaN;
  return base;
}

/** Base qty to a number in the given unit for editing: 1500 g in kg -> "1.5" */
export function qtyToInput(qty, inputUnit) {
  return trim(qty / unitFactor(inputUnit));
}

/** Price label: "₹48/kg" style suffix */
export function perUnitLabel(sellUnit) {
  return sellUnit === 'packet' ? 'pkt' : sellUnit;
}

/** Amount for a quantity at a price per sell unit, in paise. */
export function amountFor(qty, pricePaise, factor) {
  return Math.round((qty * pricePaise) / factor);
}

/** Quantity (base units) that ₹amount buys at a price per sell unit. "₹50 worth of sugar". */
export function qtyForAmount(amountPaise, pricePaise, factor) {
  if (pricePaise <= 0) return NaN;
  return Math.round((amountPaise * factor) / pricePaise);
}
