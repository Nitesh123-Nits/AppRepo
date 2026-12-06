// Content layer: loads the structured scripture data, resolves references, and builds the
// search / retrieval index (source-linked chunks with scripture, chapter and verse metadata).
const cache = {};
async function getJSON(path) {
  if (!cache[path]) cache[path] = fetch(path).then(r => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); })
    .catch(e => { delete cache[path]; throw e; });
  return cache[path];
}

export const C = {
  lib: null, concepts: null, explore: null, books: {},
  async init() {
    [this.lib, this.concepts, this.explore] = await Promise.all([getJSON("data/library.json"), getJSON("data/concepts.json"), getJSON("data/explore.json")]);
    return this;
  },
  meta(id) { return this.lib.books.find(b => b.id === id); },
  cat(id) { return this.lib.categories.find(c => c.id === id); },
  concept(id) { return this.concepts.concepts.find(c => c.id === id); },
  complete() { return this.lib.books.filter(b => b.status === "complete"); },
  async book(id) {
    if (!this.books[id]) this.books[id] = await getJSON(`data/books/${id}.json`);
    return this.books[id];
  },
  async allBooks() { await Promise.all(this.complete().map(b => this.book(b.id))); return this.books; },
  chapter(book, chId) { return book.chapters.find(c => c.id === chId); },
  chapterIndex(book, chId) { return book.chapters.findIndex(c => c.id === chId); }
};

// "2.47" → chapter "2" (Gita); "1.2.18" → "1.2" (Katha); "6" → "4-8" (Isha mantra ranges); verse refs first.
export function resolveRef(book, ref) {
  const r = String(ref).replace(/–.*/, "").trim();
  for (const ch of book.chapters) if (ch.verses.some(v => v.ref === ref || v.ref.split(/[–-]/)[0] === r)) return ch.id;
  const ids = book.chapters.map(c => c.id);
  const parts = r.split(".");
  for (let n = parts.length - 1; n > 0; n--) { const p = parts.slice(0, n).join("."); if (ids.includes(p)) return p; }
  if (ids.includes(r)) return r;
  const num = parseFloat(r);
  if (!isNaN(num)) for (const ch of book.chapters) {
    const m = ch.id.match(/^(\d+)(?:-(\d+))?$/);
    if (m && num >= +m[1] && num <= +(m[2] || m[1])) return ch.id;
  }
  return null;
}

// ---------- text normalisation ----------
export const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const STOP = new Set("a an and are as at be but by can do does for from has have how i if in into is it its me my of on or our so than that the their them then there these they this to was we what when where which who whom why will with you your about explain tell say says teach teaches does did".split(" "));
export const tokens = s => norm(s).split(/[^a-z0-9]+/).filter(t => t.length > 1 && !STOP.has(t));
const stem = t => t.length > 4 ? t.replace(/(ing|ment|ness|ed|es|s)$/, "") : t;

// ---------- index ----------
let IDX = null;
export async function index() {
  if (IDX) return IDX;
  await C.allBooks();
  const docs = [];
  const add = d => { d.terms = tokens(`${d.title} ${d.title} ${d.text} ${d.extra || ""}`).map(stem); docs.push(d); };
  for (const m of C.lib.books) {
    add({ type: "Scripture", title: m.title, text: `${m.blurb} ${m.structure} ${m.attributed} ${m.tags.join(" ")} ${m.sanskrit}`, href: `#/book/${m.id}`, book: m.id });
  }
  for (const b of Object.values(C.books)) {
    if (b.invocation) addVerse(b, null, b.invocation);
    for (const ch of b.chapters) {
      const href = `#/read/${b.id}/${ch.id}`;
      add({ type: "Chapter", title: `${b.title} · ${ch.num} ${ch.english}`, text: `${ch.original} ${ch.intro} ${ch.message}`, extra: ch.concepts.join(" "), href, book: b.id, ch: ch.id, cite: `${b.title} ${ch.num}` });
      add({ type: "Teaching", title: `${b.title} · ${ch.english}`, text: `${ch.events.join(" ")} ${ch.explanation}`, href, book: b.id, ch: ch.id, cite: `${b.title} ${ch.num}`, chunk: true, quiet: true });
      add({ type: "Lesson", title: `${b.title} · ${ch.english} — practical lessons`, text: ch.lessons.join(" ") + " " + ch.takeaways.join(" "), href, book: b.id, ch: ch.id, cite: `${b.title} ${ch.num}`, chunk: true, quiet: true });
      for (const v of ch.verses) addVerse(b, ch, v);
    }
    for (const t of b.teachings) {
      const ch = resolveRef(b, t.ref);
      add({ type: "Teaching", title: `${b.title}: ${t.principle}`, text: `${t.simple} ${t.example} ${t.apply}`, href: ch ? `#/read/${b.id}/${ch}` : `#/book/${b.id}/teachings`, book: b.id, ch, cite: `${b.title} ${ch && ch === t.ref ? C.chapter(b, ch).num : t.ref}`, chunk: true });
    }
    for (const [k, v] of Object.entries(b.practical)) {
      add({ type: "Practical wisdom", title: `${b.title} on ${PRACTICAL[k] || k}`, text: v, href: `#/book/${b.id}/practical`, book: b.id, cite: `${b.title} — practical wisdom`, chunk: true, quiet: true });
    }
  }
  for (const c of C.concepts.concepts) {
    add({ type: "Concept", title: `${c.term} — ${c.short}`, text: `${c.simple} ${c.example}`, extra: `${c.iast} ${c.keywords.join(" ")} ${c.schools}`, href: `#/concept/${c.id}`, concept: c.id, cite: `Concept: ${c.term}`, chunk: true });
  }
  for (const q of C.explore.questions) {
    add({ type: "Question", title: q.q, text: `${q.traditional} ${q.schools} ${q.modern}`, extra: q.scripture.map(s => s.text).join(" "), href: `#/explore/${q.id}`, cite: `Explore: ${q.q}`, chunk: true });
  }
  function addVerse(b, ch, v) {
    const chId = ch ? ch.id : b.chapters[0].id;
    add({ type: "Verse", title: `${b.title} ${v.ref}`, text: `${v.translation} ${v.explanation}`, extra: `${v.iast} ${v.lesson}`, href: `#/read/${b.id}/${chId}?v=${encodeURIComponent(v.ref)}`, book: b.id, ch: chId, ref: v.ref, cite: `${b.title} ${v.ref}`, chunk: true, verse: v });
  }
  // BM25 statistics
  const df = {}; let total = 0;
  for (const d of docs) { total += d.terms.length; d.tf = {}; for (const t of d.terms) d.tf[t] = (d.tf[t] || 0) + 1; for (const t in d.tf) df[t] = (df[t] || 0) + 1; }
  IDX = { docs, df, avg: total / docs.length, N: docs.length };
  return IDX;
}
const PRACTICAL = { mind: "controlling the mind", fear: "fear and anxiety", anger: "managing anger", attachment: "overcoming attachment", purpose: "finding purpose", discipline: "discipline", success: "success and failure", relationships: "relationships", awareness: "self-awareness", death: "life and death" };
export const PRACTICAL_LABELS = PRACTICAL;

// Which scriptures / concepts does a question name? ("What does Krishna say…" → Bhagavad Gita)
const BOOK_NAMES = { "bhagavad-gita": ["gita", "bhagavad", "krishna", "arjuna", "kurukshetra"], "katha-upanishad": ["katha", "nachiketa", "nachiketas", "yama"],
  "isha-upanishad": ["isha", "ishavasya", "isa"], "mandukya-upanishad": ["mandukya"], "ashtavakra-gita": ["ashtavakra", "janaka"] };
export function named(q) {
  const t = new Set(tokens(q)); const books = new Set(), conceptTerms = new Set();
  for (const [id, names] of Object.entries(BOOK_NAMES)) if (names.some(n => t.has(n))) books.add(id);
  if (books.has("ashtavakra-gita") && !t.has("bhagavad") && !t.has("krishna") && !t.has("arjuna")) books.delete("bhagavad-gita"); // "Ashtavakra Gita"
  for (const c of C.concepts.concepts) if (tokens(c.term).every(x => t.has(x)) || t.has(norm(c.iast).replace(/[^a-z]/g, ""))) conceptTerms.add(c.id);
  return { books, conceptTerms };
}

export function expand(q) {
  const base = tokens(q);
  const syn = C.concepts.synonyms;
  const out = new Set(base.map(stem));
  for (const t of base) for (const [k, list] of Object.entries(syn)) {
    const all = [k, ...list].map(norm);
    if (all.includes(t) || all.some(x => stem(x) === stem(t))) all.forEach(x => tokens(x).forEach(y => out.add(stem(y))));
  }
  return { base: base.map(stem), all: [...out] };
}

export function rank(idx, q, opts = {}) {
  const { chunksOnly = false, limit = 40 } = opts;
  const { base, all } = expand(q);
  if (!all.length) return [];
  const k1 = 1.4, b = 0.7;
  const scored = [];
  for (const d of idx.docs) {
    if (chunksOnly && !d.chunk) continue;
    let s = 0, hitBase = 0;
    for (const t of all) {
      const tf = d.tf[t]; if (!tf) continue;
      const idf = Math.log(1 + (idx.N - idx.df[t] + .5) / (idx.df[t] + .5));
      const w = base.includes(t) ? 1 : 0.55; // direct query words count more than synonyms
      if (base.includes(t)) hitBase++;
      s += w * idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * d.terms.length / idx.avg));
    }
    if (s > 0 && d.concept && opts.conceptTerms?.has(d.concept)) s *= 1.9; // the question names this concept
    if (s > 0 && opts.books?.size) s *= d.book && opts.books.has(d.book) ? 1.9 : 0.55; // the question names a scripture
    if (s > 0) {
      const titleHit = base.filter(t => tokens(d.title).map(stem).includes(t)).length;
      s *= 1 + 0.35 * titleHit + (base.length > 1 ? 0.25 * (hitBase / base.length) : 0);
      scored.push({ d, s, coverage: base.length ? hitBase / base.length : 0 });
    }
  }
  return scored.sort((x, y) => y.s - x.s).slice(0, limit);
}

// Verse pool for Daily Wisdom: every verse with source reference, in a stable order.
export async function versePool() {
  await C.allBooks();
  const pool = [];
  for (const m of C.complete()) {
    const b = C.books[m.id];
    if (b.invocation) pool.push({ book: b, ch: b.chapters[0], v: b.invocation });
    for (const ch of b.chapters) for (const v of ch.verses) pool.push({ book: b, ch, v });
  }
  return pool;
}
