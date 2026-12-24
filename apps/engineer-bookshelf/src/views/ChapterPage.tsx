import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Pending, useLoad } from '../App';
import { loadBook } from '../content';
import { highlight, Inline } from '../highlight';
import { markKey, progress, useProgress } from '../progress';
import { href } from '../router';
import type { Book, Chapter, CodeSample, Diagram, Library } from '../types';

export function ChapterPage({ library, bookId, chapterId }: { library: Library; bookId: string; chapterId: string }) {
  const known = library.books.find(b => b.id === bookId)?.chapters.some(c => c.id === chapterId);
  const book = useLoad<Book>(() => known ? loadBook(bookId) : Promise.reject(new Error('unknown chapter')), bookId);
  if (!known) return <p className="wrap state">That chapter doesn’t exist. <a href={href.shelf}>See all books</a></p>;
  if (!book.data) return <Pending {...book} />;
  return <Reader book={book.data} chapter={book.data.chapters.find(c => c.id === chapterId)!} />;
}

function Reader({ book, chapter: c }: { book: Book; chapter: Chapter }) {
  const { marks, textSize } = useProgress();
  const i = book.chapters.indexOf(c), prev = book.chapters[i - 1], next = book.chapters[i + 1];
  const mark = marks[markKey(book.id, c.id)];
  useEffect(() => { progress.opened(book.id, c.id); }, [book.id, c.id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.target as HTMLElement).closest('input,textarea,pre,.scroll')) return;
      const to = e.key === 'ArrowLeft' ? prev : e.key === 'ArrowRight' ? next : undefined;
      if (to) location.hash = href.chapter(book.id, to.id);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [book.id, prev, next]);

  const doneButton = <button className="main" aria-pressed={!!mark?.completed} onClick={() => progress.toggle(book.id, c.id, 'completed')}>{mark?.completed ? 'Completed' : 'Mark as completed'}</button>;
  return <article style={{ '--c': book.color, '--size': textSize } as CSSProperties}>
    <header className="chapterhead"><div className="wrap">
      <a href={href.book(book.id)}>{book.title}</a>
      <h1>{/^\d/.test(c.no) && <span>{c.no}</span>}{c.title}</h1>
      {!c.unavailable && <div className="tools">
        {doneButton}
        <button aria-pressed={!!mark?.bookmarked} onClick={() => progress.toggle(book.id, c.id, 'bookmarked')}>{mark?.bookmarked ? 'Saved' : 'Save'}</button>
        <span role="group" aria-label="Text size"><button aria-label="Smaller text" onClick={() => progress.textSize(textSize - 0.1)}>A−</button><button aria-label="Larger text" onClick={() => progress.textSize(textSize + 0.1)}>A+</button></span>
      </div>}
    </div></header>
    <div className="wrap read">
      {c.unavailable ? <p className="missing"><strong>No notes for this section.</strong> {c.unavailable}</p> : <Notes c={c} />}
      {!c.unavailable && <p className="end">{doneButton}</p>}
      <nav className="pager" aria-label="Chapters">
        {prev ? <a href={href.chapter(book.id, prev.id)}><small>Previous chapter</small>{prev.title}</a> : <span />}
        {next ? <a href={href.chapter(book.id, next.id)}><small>Next chapter</small>{next.title}</a> : <a href={href.shelf}><small>Last chapter</small>Back to the shelf</a>}
      </nav>
    </div>
  </article>;
}

function Notes({ c }: { c: Chapter }) {
  const list = (items: string[]) => <ul>{items.map((t, i) => <li key={i}><Inline text={t} /></li>)}</ul>;
  return <>
    <Part title="Summary">{c.summary.map((t, i) => <p key={i}><Inline text={t} /></p>)}</Part>
    <Part title="Major concepts"><dl>{c.concepts.map((x, i) => <div key={i}><dt><Inline text={x.name} /></dt><dd><Inline text={x.text} /></dd></div>)}</dl></Part>
    {c.diagrams.map((d, i) => <Flow key={i} d={d} />)}
    <Part title="Principles">{list(c.principles)}</Part>
    <Part title={c.examples.length > 1 ? 'Practical examples' : 'Practical example'}>{c.examples.map((t, i) => <p key={i}><Inline text={t} /></p>)}</Part>
    {c.code.length > 0 && <Part title="Code">{c.code.map((s, i) => <Sample key={i} s={s} />)}</Part>}
    <Part title="In real systems">{list(c.realWorld)}</Part>
    <Part title="Key takeaways" className="takeaways">{list(c.takeaways)}</Part>
    <Part title="Interview questions">{c.questions.map((x, i) => <details key={i}><summary><Inline text={x.q} /></summary><p><Inline text={x.a} /></p></details>)}</Part>
    <Part title="Revision notes">{list(c.revision)}</Part>
  </>;
}

const Part = ({ title, className, children }: { title: string; className?: string; children: ReactNode }) => <section className={className}><h2>{title}</h2>{children}</section>;

function Flow({ d }: { d: Diagram }) {
  return <figure className="flow"><figcaption>{d.title}</figcaption>{d.rows.map((row, i) =>
    <ol key={i}>{row.map((n, j) => <li key={j}>{j > 0 && <span className="arrow">{n.label && <em>{n.label}</em>}<svg viewBox="0 0 28 12" aria-hidden="true"><path d="M0 6h24M19 1l6 5-6 5" /></svg></span>}<b>{n.text}</b></li>)}</ol>)}</figure>;
}

function Sample({ s }: { s: CodeSample }) {
  const [copied, setCopied] = useState('');
  const copy = () => navigator.clipboard.writeText(s.text).then(() => setCopied('Copied'), () => setCopied('Copy failed'));
  return <figure className="code"><figcaption><span>{s.title}</span><button onClick={copy}>{copied || 'Copy'}</button></figcaption><pre tabIndex={0}><code>{highlight(s.text, s.lang)}</code></pre></figure>;
}
