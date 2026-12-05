// Order list (reorder): what to buy next, how much, and from whom. Pure.

import { unitFactor, formatQty } from './units.js';

/**
 * @param products  active products
 * @param stock     Map productId -> stock (base units)
 * @param sold      Map productId -> base units sold in the last `days` days
 * @param lastSupplier Map productId -> supplierId of its latest purchase
 * Returns rows { product, stock, sold, perDay, daysLeft, suggest, supplierId, reason } sorted most urgent first.
 * An item is listed when it is at/below its low-stock level, out of stock but selling, or will run out
 * within `soonDays` at the current pace. Suggested quantity covers `coverDays` of sales (at least twice the
 * low-stock level), rounded up to whole pieces / whole kg or L.
 */
export function reorderList({ products, stock, sold, lastSupplier = new Map(), days = 30, coverDays = 14, soonDays = 3 }) {
  const rows = [];
  for (const p of products) {
    if (p.active === false) continue;
    const st = stock.get(p.id) ?? 0;
    const s = sold.get(p.id) ?? 0;
    const perDay = s / days;
    const low = p.lowStock ?? 0;
    const daysLeft = perDay > 0 ? Math.max(0, st) / perDay : Infinity;
    let reason = null;
    if (st <= 0 && (s > 0 || low > 0)) reason = 'OUT';
    else if (low > 0 && st <= low) reason = 'LOW';
    else if (perDay > 0 && daysLeft <= soonDays) reason = 'SOON';
    if (!reason) continue;
    const target = Math.max(low * 2, Math.ceil(perDay * coverDays));
    let need = Math.max(0, target - Math.max(0, st));
    if (need <= 0) need = Math.max(low, Math.ceil(perDay * 7)) || (p.unitType === 'piece' ? 1 : 1000);
    const step = p.unitType === 'piece' ? 1 : 1000; // whole kg / L
    const suggest = Math.ceil(need / step) * step;
    rows.push({ product: p, stock: st, sold: s, perDay, daysLeft, suggest, supplierId: lastSupplier.get(p.id) ?? null, reason });
  }
  const rank = { OUT: 0, LOW: 1, SOON: 2 };
  return rows.sort((a, b) => rank[a.reason] - rank[b.reason] || a.daysLeft - b.daysLeft || b.perDay - a.perDay);
}

/** WhatsApp text for one supplier's order. items: [{ product, qty }] */
export function orderText({ shopName, supplierName, items, lang = 'en' }) {
  const head = lang === 'hi' ? `🧾 *माल का ऑर्डर* — ${shopName || 'दुकान'}` : `🧾 *Order* — ${shopName || 'Kirana Store'}`;
  const lines = [head];
  if (supplierName) lines.push(lang === 'hi' ? `${supplierName} जी, कृपया यह माल भेज दें:` : `Hi ${supplierName}, please send:`);
  items.forEach((it, i) => lines.push(`${i + 1}. ${it.product.name} — ${formatQty(it.qty, it.product.unitType, it.product.sellUnit)}`));
  lines.push(lang === 'hi' ? 'धन्यवाद 🙏' : 'Thank you 🙏');
  return lines.join('\n');
}

export const qtyToSellUnits = (p, qty) => qty / unitFactor(p.sellUnit);
