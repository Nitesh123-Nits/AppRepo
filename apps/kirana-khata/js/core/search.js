// Fuzzy product search over English name, Hindi name, Hinglish keywords and barcode.
// Tolerates typos ("suagr" -> sugar), prefixes ("ata" -> atta) and Hinglish ("chini").

export function normalize(s) {
  // Strip Latin accents only: Devanagari vowel signs are combining marks too and must stay.
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Optimal-string-alignment distance (edits + adjacent swaps), early exit above `max`. */
export function editDistance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

function isSubsequence(q, s) {
  let i = 0;
  for (let j = 0; j < s.length && i < q.length; j++) if (s[j] === q[i]) i++;
  return i === q.length;
}

/** Score one query token against one field text. 0 = no match. */
function tokenScore(tok, field, words) {
  if (!field) return 0;
  if (field === tok) return 100;
  if (field.startsWith(tok)) return 85;
  if (words.some((w) => w === tok)) return 80;
  if (words.some((w) => w.startsWith(tok))) return 70;
  if (field.includes(tok)) return 50;
  if (tok.length >= 3) {
    const max = tok.length <= 5 ? 1 : 2;
    for (const w of words) {
      if (editDistance(tok, w, max) <= max) return 40;
      if (w.length > tok.length && editDistance(tok, w.slice(0, tok.length), 1) <= 1 && tok.length >= 4) return 35;
    }
    if (tok.length >= 3 && isSubsequence(tok, field.replace(/ /g, ''))) return 20;
  }
  return 0;
}

/** Pre-normalised search fields for a product; cache this per product list. */
export function indexProduct(p) {
  const fields = [
    { text: normalize(p.name), weight: 1 },
    { text: normalize(p.hindiName), weight: 1 },
    { text: normalize(p.keywords), weight: 0.9 },
    { text: normalize(p.category), weight: 0.5 },
  ].filter((f) => f.text);
  return { product: p, fields: fields.map((f) => ({ ...f, words: f.text.split(' ') })), barcode: p.barcode ? String(p.barcode) : '' };
}

export function scoreIndexed(entry, query) {
  const q = normalize(query);
  if (!q) return 0;
  if (entry.barcode && entry.barcode === q.replace(/ /g, '')) return 1000;
  const tokens = q.split(' ');
  let total = 0;
  for (const tok of tokens) {
    let best = 0;
    for (const f of entry.fields) best = Math.max(best, tokenScore(tok, f.text, f.words) * f.weight);
    if (best === 0) return 0; // every token must match something
    total += best;
  }
  return total / tokens.length;
}

/**
 * @param index array from indexProduct
 * @param boost optional Map productId -> popularity (sale count), used as a tie-breaker
 */
export function searchProducts(index, query, { limit = 20, boost } = {}) {
  const out = [];
  for (const e of index) {
    const s = scoreIndexed(e, query);
    if (s > 0) out.push({ product: e.product, score: s + Math.min(5, Math.log2(1 + (boost?.get(e.product.id) ?? 0))) });
  }
  out.sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name));
  return out.slice(0, limit).map((r) => r.product);
}
