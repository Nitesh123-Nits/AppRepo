// UI formatting helpers shared by screens.
import { formatINR } from '../core/money.js';
import { formatQty, perUnitLabel, unitFactor } from '../core/units.js';
import { getLang, t } from './i18n.js';
import { paymentsOf } from '../core/billing.js';

export { formatINR as inr, formatQty };

/** Product display name in the current language, falling back to English. */
export function pname(p) {
  if (!p) return '';
  return getLang() === 'hi' && p.hindiName ? p.hindiName : p.name;
}

/** Secondary name (the other language) for search results and tiles. */
export function altName(p) {
  if (!p?.hindiName) return '';
  return getLang() === 'hi' ? p.name : p.hindiName;
}

export function priceLabel(p, price = p.salePrice) {
  return `${formatINR(price)}/${perUnitLabel(p.sellUnit)}`;
}

export const qtyOf = (p, qty) => formatQty(qty, p.unitType, p.sellUnit);

/** Rate text for a bill line: "₹450/Carton" when a pack rate was charged, else "₹10/pkt". */
export const lineRate = (l) => (l.pack && l.amountOverride != null
  ? `${formatINR(Math.round(l.amountOverride / l.pack.count))}/${l.pack.label}`
  : `${formatINR(l.unitPrice)}/${perUnitLabel(l.sellUnit)}`);

/** Quantity text for a bill line: "2 Carton (96 pkt)" when sold as packs, else "1.5 kg". */
export const lineQty = (l) => (l.pack ? `${l.pack.count} ${l.pack.label} (${qtyOf(l, l.qty)})` : qtyOf(l, l.qty));

/** Quantity in the product's sell unit as a plain number string ("2.5" kg). */
export function inSellUnit(p, qty) {
  return String(Math.round((qty / unitFactor(p.sellUnit)) * 1000) / 1000);
}

export function pct(n) {
  return `${Number.isFinite(n) ? n.toFixed(1) : '0.0'}%`;
}

const MODE = () => ({ CASH: t('cash'), UPI: 'UPI', UDHAAR: t('udhaar') });
/** "Cash" or, for a split bill, "Cash ₹200 + Udhaar ₹540". */
export function payLabel(sale) {
  if (sale?.paymentMode !== 'SPLIT') return MODE()[sale?.paymentMode] ?? sale?.paymentMode ?? '';
  const p = paymentsOf(sale);
  return Object.entries(p).filter(([, v]) => v > 0).map(([k, v]) => `${MODE()[k]} ${formatINR(v)}`).join(' + ');
}
