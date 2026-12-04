// In-memory caches for fast counter use. IndexedDB stays the source of truth;
// these are rebuilt after every write.

import * as repo from '../data/repos.js';
import { deriveStock } from '../core/stock.js';
import { indexProduct } from '../core/search.js';
import { latestCost } from '../core/fifo.js';
import { unitFactor } from '../core/units.js';
import { popularity } from '../app/reports.js';

export const store = {
  settings: {},
  products: [],
  byId: new Map(),
  index: [],
  stock: new Map(),
  cost: new Map(), // productId -> latest buy price per sell unit
  popularity: new Map(),
  customerNames: new Map(),
};

const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => fn());

export async function loadSettings() {
  store.settings = await repo.settings.all();
  return store.settings;
}

export async function setSetting(key, value) {
  await repo.settings.set(key, value);
  store.settings[key] = value;
}

export async function refresh() {
  const [products, movements, batches, pop, customers] = await Promise.all([
    repo.products.all(), repo.movements.all(), repo.batches.all(), popularity(30), repo.customers.all(),
  ]);
  store.customerNames = new Map(customers.map((c) => [c.id, c.name]));
  store.products = products;
  store.byId = new Map(products.map((p) => [p.id, p]));
  store.index = products.filter((p) => p.active).map(indexProduct);
  store.stock = deriveStock(movements);
  const byProduct = new Map();
  for (const b of batches) (byProduct.get(b.productId) ?? byProduct.set(b.productId, []).get(b.productId)).push(b);
  store.cost = new Map();
  for (const p of products) {
    const f = unitFactor(p.sellUnit);
    const lc = latestCost(byProduct.get(p.id) ?? [], { unitCost: p.lastBuyPrice ?? 0, factor: f });
    store.cost.set(p.id, lc.unitCost ? Math.round((lc.unitCost * f) / lc.factor) : null);
  }
  store.popularity = pop;
  emit();
}

/** Frequent items: most sold in 30 days, topped up with pinned/first active products. */
export function frequentProducts(n = 12) {
  const active = store.products.filter((p) => p.active);
  const ranked = [...active].sort((a, b) => (store.popularity.get(b.id) ?? 0) - (store.popularity.get(a.id) ?? 0) || a.name.localeCompare(b.name));
  return ranked.slice(0, n);
}
