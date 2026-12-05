// Order list data: stock, last-30-day sales and each product's latest supplier.
import * as repo from '../data/repos.js';
import { deriveStock, MOVEMENT } from '../core/stock.js';
import { reorderList } from '../core/reorder.js';
import { DAY_MS } from '../core/dates.js';

export async function loadReorder(now = Date.now(), days = 30) {
  const [products, movements, batches, purchases, suppliers] = await Promise.all([
    repo.products.active(), repo.movements.all(), repo.batches.all(), repo.purchases.recent(500), repo.suppliers.all(),
  ]);
  const stock = deriveStock(movements);
  const sold = new Map();
  for (const m of movements) {
    if (m.at < now - days * DAY_MS) continue;
    if (m.type === MOVEMENT.SALE) sold.set(m.productId, (sold.get(m.productId) ?? 0) - m.qty);
    if (m.type === MOVEMENT.RETURN && m.ref?.kind === 'SALE_UNDO') sold.set(m.productId, (sold.get(m.productId) ?? 0) - m.qty);
  }
  const purchaseSupplier = new Map(purchases.map((p) => [p.id, { supplierId: p.supplierId, at: p.at }]));
  const lastSupplier = new Map();
  const lastAt = new Map();
  for (const b of batches) {
    const ps = purchaseSupplier.get(b.purchaseId);
    if (!ps?.supplierId) continue;
    if ((lastAt.get(b.productId) ?? 0) <= ps.at) { lastAt.set(b.productId, ps.at); lastSupplier.set(b.productId, ps.supplierId); }
  }
  return { rows: reorderList({ products, stock, sold, lastSupplier, days }), suppliers };
}
