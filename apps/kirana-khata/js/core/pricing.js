// Which price applies to a product on a bill: the customer's special price if they have one,
// otherwise the product's normal sale price. Pure.

/** @param {Map<number, number>} special productId -> paise per sell unit for the bill's customer */
export function effectivePrice(product, special) {
  const sp = special?.get(product.id);
  return Number.isInteger(sp) ? { price: sp, special: true } : { price: product.salePrice, special: false };
}

/**
 * Re-price cart lines after the bill's customer changes. Lines whose price was typed by hand keep it.
 * "₹50 worth" lines keep the amount and get a new quantity for the new price.
 * @returns {{lines: object[], changed: number}} new line objects, and how many prices changed
 */
export function repriceLines(lines, productsById, special) {
  let changed = 0;
  const out = lines.map((l) => {
    const p = productsById.get(l.productId);
    if (!p || l.manualPrice) return l;
    const { price, special: isSpecial } = effectivePrice(p, special);
    if (price === l.unitPrice) return { ...l, specialPrice: isSpecial };
    changed++;
    const next = { ...l, unitPrice: price, specialPrice: isSpecial };
    if (l.pack) return next; // packs keep their contents (and carton rate, if one was used)
    if (l.amountOverride != null && price > 0) next.qty = Math.max(1, Math.round((l.amountOverride * l.factor) / price));
    return next;
  });
  return { lines: out, changed };
}
