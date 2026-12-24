import { readFileSync, readdirSync } from 'node:fs';
import { parseBook, problems } from './parse.mjs';
const dir = new URL('../content/', import.meta.url); let t = 0, w = 0, bad = 0;
for (const f of readdirSync(dir).filter(f => /^\d\d-.*\.txt$/.test(f)).sort()) {
  const src = readFileSync(new URL(f, dir), 'utf8'), b = parseBook(src, f), p = problems(b), words = src.split(/\s+/).length;
  const exp = Number(b.count); if (exp !== b.chapters.length) p.push(`${b.id}: expected ${exp} chapters, found ${b.chapters.length}`);
  t += b.chapters.length; w += words; bad += p.length;
  console.log(f, b.chapters.length, 'chapters', words, 'words'); p.forEach(x => console.log('  !', x));
}
console.log(t, 'chapters', w, 'words', bad, 'problems'); process.exit(bad ? 1 : 0);
