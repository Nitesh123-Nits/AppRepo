// Customer-specific prices.
import * as repo from '../data/repos.js';
import { tx, AppError, requireProduct } from './stockOps.js';

export async function customerPriceMap(customerId) {
  if (!customerId) return new Map();
  const rows = await repo.customerPrices.forCustomer(customerId);
  return new Map(rows.map((r) => [r.productId, r.price]));
}

/** [{productId, price, updatedAt, product}] for the customer's price list screen. */
export async function customerPriceList(customerId) {
  const rows = await repo.customerPrices.forCustomer(customerId);
  const out = [];
  for (const r of rows) out.push({ ...r, product: await repo.products.get(r.productId) });
  return out.filter((r) => r.product).sort((a, b) => a.product.name.localeCompare(b.product.name));
}

/** Set (or change) a customer's price for a product, in paise per the product's sell unit. */
export async function setCustomerPrice(customerId, productId, price, at = Date.now()) {
  if (!Number.isInteger(price) || price < 0) throw new AppError('PRICE_NON_NEGATIVE', 'Price cannot be negative');
  return tx(async () => {
    if (!(await repo.customers.get(customerId))) throw new AppError('NOT_FOUND', 'Customer not found');
    const product = await requireProduct(productId);
    const existing = await repo.customerPrices.get(customerId, productId);
    if (existing?.price === price) return existing.id;
    await repo.priceHistory.add({ productId, kind: 'CUSTOMER', customerId, price, prev: existing?.price ?? product.salePrice, at });
    return repo.customerPrices.put({ ...(existing ?? {}), customerId, productId, price, updatedAt: at });
  });
}

/** Remove a special price: the customer pays the normal price again. */
export async function removeCustomerPrice(customerId, productId, at = Date.now()) {
  return tx(async () => {
    const existing = await repo.customerPrices.get(customerId, productId);
    if (!existing) return false;
    const product = await requireProduct(productId);
    await repo.priceHistory.add({ productId, kind: 'CUSTOMER', customerId, price: product.salePrice, prev: existing.price, at, note: 'special price removed' });
    await repo.customerPrices.delete(existing.id);
    return true;
  });
}

/** How many customers have a special price for this product (shown on the product). */
export async function specialPriceCount(productId) {
  return (await repo.customerPrices.forProduct(productId)).length;
}
