import { useSyncExternalStore } from 'react';

export type Route =
  | { view: 'shelf' } | { view: 'search' } | { view: 'saved' } | { view: 'sync' }
  | { view: 'book'; bookId: string } | { view: 'chapter'; bookId: string; chapterId: string };

export const href = {
  shelf: '#shelf', search: '#search', saved: '#saved', sync: '#sync',
  book: (id: string) => `#b-${id}`,
  chapter: (bookId: string, chapterId: string) => `#c-${bookId}--${chapterId}`,
};

export function parseRoute(hash: string): Route {
  const h = hash.replace(/^#/, '');
  const chapter = /^c-([a-z0-9-]+?)--([a-z0-9-]+)$/.exec(h);
  if (chapter) return { view: 'chapter', bookId: chapter[1]!, chapterId: chapter[2]! };
  if (h.startsWith('b-')) return { view: 'book', bookId: h.slice(2) };
  return h === 'search' || h === 'saved' || h === 'sync' ? { view: h } : { view: 'shelf' };
}

const subscribe = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export const useHash = () => useSyncExternalStore(subscribe, () => location.hash);
