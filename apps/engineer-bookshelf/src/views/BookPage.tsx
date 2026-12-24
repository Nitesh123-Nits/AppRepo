import { Fragment, type CSSProperties } from 'react';
import { markKey, useProgress } from '../progress';
import { href } from '../router';
import type { Library } from '../types';
import { Cover } from './Shelf';

export function BookPage({ library, bookId }: { library: Library; bookId: string }) {
  const { marks } = useProgress();
  const book = library.books.find(b => b.id === bookId);
  if (!book) return <p className="wrap state">That book isn’t on this shelf. <a href={href.shelf}>See all books</a></p>;
  const mark = (id: string) => marks[markKey(book.id, id)];
  const done = book.chapters.filter(c => mark(c.id)?.completed).length;
  const total = book.chapters.filter(c => c.hasNotes).length;
  const next = book.chapters.find(c => c.hasNotes && !mark(c.id)?.completed);
  return <>
    <section className="bookhead" style={{ '--c': book.color } as CSSProperties}><div className="wrap">
      <Cover book={book} />
      <div>
        <h1>{book.title}</h1>
        <p className="sub">{book.subtitle}</p>
        <p>{book.authors}. {book.edition}.</p>
        {next && <a className="go" href={href.chapter(book.id, next.id)}>{done ? 'Continue' : 'Start'}: {next.title}</a>}
      </div>
    </div></section>
    <section className="wrap toc">
      <p className="about">{book.about}</p>
      <h2>Contents</h2>
      <progress max={total} value={done} aria-label="Chapters completed" /><small>{done} of {total} completed</small>
      <ol>{book.chapters.map((c, i) => <Fragment key={c.id}>
        {c.part && c.part !== book.chapters[i - 1]?.part && <li className="part"><h3>{c.part}</h3></li>}
        <li><a href={href.chapter(book.id, c.id)}>
          <span className="no">{/^\d/.test(c.no) ? c.no : ''}</span>
          <span className="t">{c.title}</span>
          <small>{!c.hasNotes ? 'No notes' : mark(c.id)?.completed ? 'Completed' : `${c.minutes} min`}{mark(c.id)?.bookmarked && ', saved'}</small>
        </a></li>
      </Fragment>)}</ol>
      <p><a href={book.source}>Where this contents list was checked</a></p>
    </section>
  </>;
}
