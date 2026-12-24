import { useState } from 'react';
import { markKey, useProgress } from '../progress';
import { href } from '../router';
import type { BookSummary, Library } from '../types';
import { Cover, surnames } from './Cover';

const FRONT = ['ddia', 'mythical-man-month', 'clrs', 'philosophy-software-design', 'sicp'];

export function Shelf({ library }: { library: Library }) {
  const { marks, last } = useProgress();
  const [theme, setTheme] = useState('');
  const withNotes = (b: BookSummary) => b.chapters.filter(c => c.hasNotes).length;
  const done = (b: BookSummary) => b.chapters.filter(c => marks[markKey(b.id, c.id)]?.completed).length;
  const total = library.books.reduce((n, b) => n + withNotes(b), 0), read = library.books.reduce((n, b) => n + done(b), 0);
  const lastBook = last && library.books.find(b => b.id === last.bookId), lastChapter = lastBook?.chapters.find(c => c.id === last?.chapterId);
  const themes = [...new Set(library.books.map(b => b.theme))];
  const front = FRONT.map(id => library.books.find(b => b.id === id)!);
  return <>
    <section className="hero cloth"><div className="wrap">
      <div className="intro">
        <h1>The engineer’s bookshelf</h1>
        <p>Twenty essential software books, explained chapter by chapter in original study notes.</p>
        {lastBook && lastChapter
          ? <a className="go" href={href.chapter(lastBook.id, lastChapter.id)}><small>Continue reading</small>{lastChapter.title}</a>
          : <a className="go" href={href.chapter('pragmatic-programmer', '1')}>Start reading</a>}
        {read > 0 && <p className="count">{read} of {total} chapters completed</p>}
      </div>
      <div className="front">{front.map(b => <a key={b.id} href={href.book(b.id)} aria-label={b.title}><Cover book={b} /></a>)}</div>
    </div></section>
    <section className="wrap library">
      <div className="libhead"><h2>The collection</h2>
        <div className="themes" role="group" aria-label="Show books about">{['', ...themes].map(t => <button key={t} aria-pressed={theme === t} onClick={() => setTheme(t)}>{t || 'All twenty'}</button>)}</div>
      </div>
      <ol className="books">{library.books.filter(b => !theme || b.theme === theme).map(b => <li key={b.id}><a href={href.book(b.id)}>
        <Cover book={b} />
        <strong>{b.title}</strong>
        <span>{surnames(b.authors)}</span>
        {done(b) > 0 ? <span className="bar" role="img" aria-label={`${done(b)} of ${withNotes(b)} completed`}><i style={{ width: `${done(b) / withNotes(b) * 100}%` }} /></span>
          : <span>{b.chapters.length} {b.id === 'taocp-1' ? 'sections' : 'chapters'}</span>}
      </a></li>)}</ol>
    </section>
  </>;
}
