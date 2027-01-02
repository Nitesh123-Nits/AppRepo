/** Small pure helpers shared by the core modules. */
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const sum = xs => xs.reduce((a, b) => a + b, 0);
export const mean = xs => xs.length ? sum(xs) / xs.length : 0;
export const groupBy = (xs, key) => xs.reduce((m, x) => { const k = key(x); (m.get(k) ?? m.set(k, []).get(k)).push(x); return m; }, new Map());

/** 32-bit hash of a string (FNV-1a), used to seed the generator below. */
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Seeded random numbers (mulberry32): the same seed always gives the same sequence. */
export function rng(seed) {
  let a = typeof seed === 'string' ? hash(seed) : seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = xs => xs[int(0, xs.length - 1)];
  const shuffle = xs => { const r = [...xs]; for (let i = r.length - 1; i > 0; i--) { const j = int(0, i); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  return { next, int, pick, shuffle };
}

/** Days are local calendar days written YYYY-MM-DD. */
export const dayKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
export const uuid = () => globalThis.crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
