import type { Book, Chapter } from './types';

export interface Hit { book: Book; chapter: Chapter; score: number; snippet: string }
interface Doc { book: Book; chapter: Chapter; title: string; names: string; body: string; pieces: string[] }

const plain = (s: string) => s.replace(/[*`]/g, '');
export const terms = (query: string) => query.toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);

export function buildIndex(books: Book[]): Doc[] {
  return books.flatMap(book => book.chapters.filter(c => !c.unavailable).map(chapter => {
    const pieces = [
      ...chapter.summary, ...chapter.depth, ...chapter.concepts.map(c => `${c.name}: ${c.text}`), ...chapter.principles, ...chapter.examples,
      ...chapter.realWorld, ...chapter.takeaways, ...chapter.questions.map(q => `${q.q} ${q.a}`), ...chapter.revision,
      ...chapter.code.map(c => c.title),
    ].map(plain);
    return {
      book, chapter, pieces,
      title: `${chapter.title} ${book.title}`.toLowerCase(),
      names: chapter.concepts.map(c => c.name).join(' ').toLowerCase(),
      body: pieces.join('\n').toLowerCase(),
    };
  }));
}

/** Every word must occur in the chapter. Titles outrank concept names, which outrank the text. */
export function search(index: Doc[], query: string, limit = 60): Hit[] {
  const words = terms(query);
  if (!words.length) return [];
  const phrase = words.join(' ');
  const hits: Hit[] = [];
  for (const d of index) {
    if (!words.every(w => d.title.includes(w) || d.body.includes(w))) continue;
    let score = 0;
    for (const w of words) score += (d.title.includes(w) ? 10 : 0) + (d.names.includes(w) ? 5 : 0) + Math.min(d.body.split(w).length - 1, 5);
    if (d.title.includes(phrase)) score += 20;
    if (d.names.includes(phrase)) score += 10;
    const best = d.pieces.reduce((a, p) => {
      const l = p.toLowerCase(), n = words.filter(w => l.includes(w)).length + (l.includes(phrase) ? 1 : 0);
      return n > a.n ? { n, p } : a;
    }, { n: 0, p: d.pieces[0] ?? '' }).p;
    hits.push({ book: d.book, chapter: d.chapter, score, snippet: excerpt(best, words) });
  }
  return hits.sort((a, b) => b.score - a.score || a.book.position - b.book.position).slice(0, limit);
}

function excerpt(text: string, words: string[], size = 200) {
  if (text.length <= size) return text;
  const at = Math.min(...words.map(w => text.toLowerCase().indexOf(w)).filter(i => i >= 0), text.length);
  let from = at === text.length ? 0 : Math.max(0, at - 60);
  if (from > 0) from = text.indexOf(' ', from) + 1;
  const end = text.lastIndexOf(' ', from + size);
  return (from ? '… ' : '') + text.slice(from, end > from ? end : from + size) + (end < text.length ? ' …' : '');
}
