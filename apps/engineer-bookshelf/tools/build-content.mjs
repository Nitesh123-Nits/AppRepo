// content/*.txt -> public/content/library.json + public/content/books/<id>.json
// The web app, the Android app (as assets) and the server (as its seed) all read these files.
// node tools/build-content.mjs          write them
// node tools/build-content.mjs --check  fail if the committed files are stale
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { motifs } from './motifs.mjs';
import { addDepth, parseBook, problems } from './parse.mjs';
const src = new URL('../content/', import.meta.url), out = new URL('../public/content/', import.meta.url);
const words = c => JSON.stringify([c.summary, c.depth, c.concepts, c.principles, c.examples, c.realWorld, c.code, c.takeaways, c.questions, c.revision]).split(/\s+/).length;
const files = new Map(), books = [], errors = [];
for (const f of readdirSync(src).filter(f => /^\d\d-.*\.txt$/.test(f)).sort()) {
  const b = parseBook(readFileSync(new URL(f, src), 'utf8'), f);
  const extra = new URL(`depth/${f.slice(0, 2)}.txt`, src);
  if (existsSync(extra)) errors.push(...addDepth(b, readFileSync(extra, 'utf8')));
  errors.push(...problems(b));
  if (!motifs[b.id]) errors.push(`${b.id}: no cover drawing`);
  if (Number(b.count) !== b.chapters.length) errors.push(`${b.id}: expected ${b.count} chapters`);
  const position = Number(f.slice(0, 2));
  const chapters = b.chapters.map(c => ({ id: c.no.toLowerCase().replace(/[^a-z0-9]+/g, '-'), ...c, minutes: Math.max(1, Math.round(words(c) / 170)) }));
  if (new Set(chapters.map(c => c.id)).size !== chapters.length) errors.push(`${b.id}: duplicate chapter ids`);
  const meta = { id: b.id, position, title: b.title, subtitle: b.subtitle, authors: b.authors, edition: b.edition, about: b.about, color: b.color, theme: b.theme, motif: motifs[b.id], source: b.source };
  books.push({ ...meta, chapters: chapters.map(({ id, no, title, part, minutes, unavailable }) => ({ id, no, title, part, minutes, hasNotes: !unavailable })) });
  files.set(`books/${b.id}.json`, JSON.stringify({ ...meta, chapters }));
}
if (books.length !== 20) errors.push(`expected 20 books, found ${books.length}`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const version = createHash('sha256').update([...files.values()].join('\n')).digest('hex').slice(0, 16);
files.set('library.json', JSON.stringify({ version, books }));
if (process.argv.includes('--check')) {
  const stale = [...files].filter(([p, t]) => !existsSync(new URL(p, out)) || readFileSync(new URL(p, out), 'utf8') !== t).map(([p]) => p);
  if (stale.length) { console.error('Stale, run npm run content:', stale.join(', ')); process.exit(1); }
  console.log('content is up to date', version);
} else {
  rmSync(out, { recursive: true, force: true }); mkdirSync(new URL('books/', out), { recursive: true });
  for (const [p, t] of files) writeFileSync(new URL(p, out), t);
  console.log(books.length, 'books', books.reduce((n, b) => n + b.chapters.length, 0), 'chapters, version', version);
}
