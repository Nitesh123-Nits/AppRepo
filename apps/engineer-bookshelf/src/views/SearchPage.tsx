import { useDeferredValue, useMemo, useState } from 'react';
import { Pending, useLoad } from '../App';
import { loadAllBooks } from '../content';
import { href } from '../router';
import { buildIndex, search, terms } from '../search';

let remembered = '';

export function SearchPage() {
  const books = useLoad(loadAllBooks, 'all-books');
  const [query, setQuery] = useState(remembered);
  const [bookId, setBookId] = useState('');
  const deferred = useDeferredValue(query);
  const index = useMemo(() => books.data && buildIndex(books.data), [books.data]);
  const hits = useMemo(() => index ? search(bookId ? index.filter(d => d.book.id === bookId) : index, deferred) : [], [index, deferred, bookId]);
  if (!index) return <Pending {...books} />;
  return <section className="wrap searching">
    <h1>Search the notes</h1>
    <div className="fields">
      <label htmlFor="q">Words<input id="q" type="search" autoFocus value={query} onChange={e => { remembered = e.target.value; setQuery(e.target.value); }} placeholder="idempotency, deep modules, B-tree" /></label>
      <label htmlFor="in">Book<select id="in" value={bookId} onChange={e => setBookId(e.target.value)}><option value="">All 20 books</option>{books.data!.map(b => <option key={b.id} value={b.id}>{b.title}</option>)}</select></label>
    </div>
    <p role="status">{!terms(deferred).length ? 'Finds chapters that contain all your words.' : hits.length === 0 ? 'No chapter contains all of those words. Try fewer or simpler words.' : `${hits.length === 60 ? 'Best 60' : hits.length} ${hits.length === 1 ? 'chapter' : 'chapters'}`}</p>
    <ol className="hits">{hits.map(h => <li key={`${h.book.id}/${h.chapter.id}`}><a href={href.chapter(h.book.id, h.chapter.id)}>
      <small style={{ '--c': h.book.color } as React.CSSProperties}>{h.book.title}</small><strong>{h.chapter.title}</strong><span><Marked text={h.snippet} words={terms(deferred)} /></span>
    </a></li>)}</ol>
  </section>;
}

function Marked({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return <>{text}</>;
  const re = new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return <>{text.split(re).map((p, i) => i % 2 ? <mark key={i}>{p}</mark> : p)}</>;
}
