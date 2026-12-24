import type { Book, Library } from './types';

const cache = new Map<string, Promise<unknown>>();

/** Loads a content file once. A failed load is forgotten, so "Try again" really tries again. */
function load<T>(path: string): Promise<T> {
  let hit = cache.get(path) as Promise<T> | undefined;
  if (!hit) {
    hit = fetch(`content/${path}`).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<T>;
    });
    hit.catch(() => cache.delete(path));
    cache.set(path, hit);
  }
  return hit;
}

export const loadLibrary = () => load<Library>('library.json');
export const loadBook = (id: string) => load<Book>(`books/${id}.json`);
export const loadAllBooks = async () => {
  const lib = await loadLibrary();
  return Promise.all(lib.books.map(b => loadBook(b.id)));
};
