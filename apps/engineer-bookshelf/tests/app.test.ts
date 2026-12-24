import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mergeMarks, migrateFirstVersion } from '../src/progress';
import { href, parseRoute } from '../src/router';
import { buildIndex, search } from '../src/search';
import { serverAddress } from '../src/sync';
import type { Book, Library } from '../src/types';

const read = <T,>(p: string) => JSON.parse(readFileSync(new URL(`../public/content/${p}`, import.meta.url), 'utf8')) as T;
const library = read<Library>('library.json');
const books = library.books.map(b => read<Book>(`books/${b.id}.json`));

describe('content', () => {
  it('has exactly the 20 books, in order', () => {
    expect(library.books.map(b => b.position)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(readdirSync(new URL('../public/content/books/', import.meta.url))).toHaveLength(20);
  });
  it('gives every chapter either complete notes or a stated reason', () => {
    for (const b of books) for (const c of b.chapters)
      if (!c.unavailable) expect([c.summary, c.concepts, c.principles, c.examples, c.realWorld, c.takeaways, c.questions, c.revision].every(x => x.length > 0), `${b.id} ${c.no}`).toBe(true);
  });
  it('has a working link for every chapter', () => {
    for (const b of books) for (const c of b.chapters)
      expect(parseRoute(href.chapter(b.id, c.id))).toEqual({ view: 'chapter', bookId: b.id, chapterId: c.id });
  });
});

describe('search', () => {
  const index = buildIndex(books);
  it('ranks a chapter about the subject first', () => {
    expect(search(index, 'transactional sagas')[0]?.chapter.title).toBe('Transactional Sagas');
    expect(search(index, 'red-black')[0]?.chapter.title).toBe('Red-Black Trees');
  });
  it('needs all words and tolerates punctuation', () => {
    expect(search(index, 'zzzz idempotency')).toEqual([]);
    expect(search(index, '  ()*[ ')).toEqual([]);
  });
});

describe('progress', () => {
  const mark = (updatedAt: number, completed: boolean) => ({ bookId: 'ddia', chapterId: '1', completed, bookmarked: false, updatedAt });
  it('keeps the newest change when merging', () => {
    expect(mergeMarks({ 'ddia/1': mark(5, true) }, [mark(4, false)])['ddia/1']?.completed).toBe(true);
    expect(mergeMarks({ 'ddia/1': mark(5, true) }, [mark(6, false)])['ddia/1']?.completed).toBe(false);
  });
  it('carries over marks from the first version', () => {
    expect(migrateFirstVersion('{"done":{"1.0":true},"mark":{"1.4":true}}').marks).toMatchObject({ 'ddia/1': { completed: true }, 'ddia/5': { bookmarked: true } });
  });
  it('refuses to send a password over plain http', () => {
    expect(() => serverAddress('http://example.com')).toThrow(/https/);
    expect(serverAddress('http://localhost:8080/')).toBe('http://localhost:8080');
  });
});
