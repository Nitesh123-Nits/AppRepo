import type { CSSProperties } from 'react';
import { markKey, useProgress } from '../progress';
import { href } from '../router';
import type { BookSummary, Library } from '../types';

const shape = (b: BookSummary) => ({ '--c': b.color, '--h': `${74 + (b.position * 37) % 27}%`, '--g': Math.max(3, Math.sqrt(b.chapters.length) + 1) }) as CSSProperties;

export function Shelf({ library }: { library: Library }) {
  const { marks, last } = useProgress();
  const done = (b: BookSummary) => b.chapters.filter(c => marks[markKey(b.id, c.id)]?.completed).length;
  const withNotes = (b: BookSummary) => b.chapters.filter(c => c.hasNotes).length;
  const total = library.books.reduce((n, b) => n + withNotes(b), 0), read = library.books.reduce((n, b) => n + done(b), 0);
  const lastBook = last && library.books.find(b => b.id === last.bookId), lastChapter = lastBook?.chapters.find(c => c.id === last?.chapterId);
  const rows = [0, 5, 10, 15].map(i => library.books.slice(i, i + 5));
  return <>
    <section className="hero">
      <div className="wrap intro">
        <h1>Twenty books, one chapter at a time</h1>
        {lastBook && lastChapter
          ? <a className="go" href={href.chapter(lastBook.id, lastChapter.id)}>Continue: {lastBook.title}, {lastChapter.title}</a>
          : <a className="go" href={href.chapter('pragmatic-programmer', '1')}>Start with The Pragmatic Programmer</a>}
        <p>{read} of {total} chapters completed</p>
      </div>
      <div className="wrap shelves" aria-hidden="true">{rows.map((row, i) => <div className="plank" key={i}>{row.map(b =>
        <a key={b.id} tabIndex={-1} className="spine" style={shape(b)} href={href.book(b.id)}><span>{b.title}</span></a>)}</div>)}</div>
    </section>
    <section className="wrap">
      <h2>All books</h2>
      <ol className="books">{library.books.map(b => <li key={b.id}><a href={href.book(b.id)}>
        <Cover book={b} />
        <span className="meta"><strong>{b.title}</strong><span>{b.authors}</span><small>{done(b) ? `${done(b)} of ${withNotes(b)} completed` : `${b.chapters.length} ${b.id === 'taocp-1' ? 'sections' : 'chapters'}`}</small></span>
      </a></li>)}</ol>
    </section>
  </>;
}

/** A plain typographic cover in the book's own colour; publishers' cover art is not reproduced. */
export function Cover({ book }: { book: { title: string; authors: string; color: string } }) {
  return <span className="cover" style={{ '--c': book.color } as CSSProperties} aria-hidden="true"><b>{book.title}</b><i>{book.authors.split(',')[0]}</i></span>;
}
