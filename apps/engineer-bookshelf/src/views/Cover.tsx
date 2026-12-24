import type { CSSProperties } from 'react';
import type { BookMeta } from '../types';

/** A clothbound, foil-stamped cover drawn for this library; publishers' cover art is not reproduced. */
export function Cover({ book, className = '' }: { book: Pick<BookMeta, 'title' | 'authors' | 'color' | 'motif'>; className?: string }) {
  return <span className={`cover ${className}`} style={{ '--c': book.color } as CSSProperties} aria-hidden="true">
    <span>
      <svg viewBox="0 0 100 100"><path d={book.motif} /></svg>
      <b>{book.title}</b>
      <i>{surnames(book.authors)}</i>
    </span>
  </span>;
}

export function surnames(authors: string) {
  const names = authors.replace(/, Jr\.| with /g, m => m === ' with ' ? ' ' : '').split(',').map(a => a.trim().split(' ').at(-1)!);
  return names.length > 2 ? `${names[0]} and others` : names.join(' and ');
}
