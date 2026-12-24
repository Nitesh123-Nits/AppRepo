import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Pending, useLoad } from '../App';
import { loadBook } from '../content';
import { highlight, Inline } from '../highlight';
import { markKey, progress, useProgress } from '../progress';
import { href } from '../router';
import type { Book, Chapter, CodeSample, Diagram, Library } from '../types';
import { Cover } from './Cover';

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
    <div className="readbar" aria-hidden="true" />
    <header className="chapterhead cloth"><div className="wrap">
      <div>
        <a href={href.book(book.id)}>{book.title}</a>
        <h1>{c.title}</h1>
        <p>{/^\d/.test(c.no) && `Chapter ${c.no}`.replace(/Chapter (?=.*\.)/, 'Section ')}{/^\d/.test(c.no) && !c.unavailable && ', '}{!c.unavailable && `${c.minutes} minute read`}</p>
        {!c.unavailable && <div className="tools">
          {doneButton}
          <button aria-pressed={!!mark?.bookmarked} onClick={() => progress.toggle(book.id, c.id, 'bookmarked')}>{mark?.bookmarked ? 'Saved' : 'Save'}</button>
          <span role="group" aria-label="Text size"><button aria-label="Smaller text" onClick={() => progress.textSize(textSize - 0.1)}>A−</button><button aria-label="Larger text" onClick={() => progress.textSize(textSize + 0.1)}>A+</button></span>
        </div>}
      </div>
      <Cover book={book} />
    </div></header>
    <div className="wrap page">
      {!c.unavailable && <SideNav key={c.id} c={c} />}
      <div className="read">
        {c.unavailable ? <p className="missing"><strong>No notes for this section.</strong> {c.unavailable}</p> : <Notes c={c} />}
        {!c.unavailable && <p className="end">{doneButton}</p>}
        <nav className="pager" aria-label="Chapters">
          {prev ? <a href={href.chapter(book.id, prev.id)}><small>Previous</small>{prev.title}</a> : <span />}
          {next ? <a href={href.chapter(book.id, next.id)}><small>Next</small>{next.title}</a> : <a href={href.shelf}><small>Last chapter</small>Back to the library</a>}
        </nav>
      </div>
    </div>
  </article>;
}

const list = (items: string[]) => <ul>{items.map((t, i) => <li key={i}><Inline text={t} /></li>)}</ul>;
const prose = (items: string[]) => items.map((t, i) => <p key={i}><Inline text={t} /></p>);

/** Sections in reading order; empty ones are left out of both the page and the side list. */
function sections(c: Chapter): [string, ReactNode][] {
  return ([
    ['Summary', prose(c.summary), true],
    ['In depth', prose(c.depth), c.depth.length > 0],
    ['Major concepts', <dl>{c.concepts.map((x, i) => <div key={i}><dt><Inline text={x.name} /></dt><dd><Inline text={x.text} /></dd></div>)}</dl>, true],
    ['How it flows', c.diagrams.map((d, i) => <Flow key={i} d={d} />), c.diagrams.length > 0],
    ['Principles', list(c.principles), true],
    [c.examples.length > 1 ? 'Practical examples' : 'Practical example', prose(c.examples), true],
    ['Code', c.code.map((s, i) => <Sample key={i} s={s} />), c.code.length > 0],
    ['In real systems', list(c.realWorld), true],
    ['Key takeaways', list(c.takeaways), true],
    ['Interview questions', c.questions.map((x, i) => <details key={i}><summary><Inline text={x.q} /></summary><p><Inline text={x.a} /></p></details>), true],
    ['Revision notes', list(c.revision), true],
  ] as [string, ReactNode, boolean][]).filter(s => s[2]).map(([title, body]) => [title, body]);
}
const slug = (title: string) => 's-' + title.toLowerCase().replace(/[^a-z]+/g, '-');

const Notes = ({ c }: { c: Chapter }) => <>{sections(c).map(([title, body]) => <section key={title} id={slug(title)} className={slug(title)}><h2>{title}</h2>{body}</section>)}</>;

/** Scrolls without touching the hash, which holds the route. */
function SideNav({ c }: { c: Chapter }) {
  const titles = sections(c).map(s => s[0]);
  const [now, setNow] = useState(titles[0]);
  useEffect(() => {
    const onScroll = () => {
      const passed = titles.filter(t => (document.getElementById(slug(t))?.getBoundingClientRect().top ?? 1e9) < 180);
      setNow(passed.at(-1) ?? titles[0]);
      const max = document.documentElement.scrollHeight - innerHeight;
      document.documentElement.style.setProperty('--read', String(max > 0 ? scrollY / max : 0));
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- remounted per chapter by its key
  }, []);
  return <nav className="side" aria-label="On this page">{titles.map(t => <button key={t} aria-current={t === now ? 'true' : undefined} onClick={() => document.getElementById(slug(t))?.scrollIntoView()}>{t}</button>)}</nav>;
}

function Flow({ d }: { d: Diagram }) {
  return <figure className="flow"><figcaption>{d.title}</figcaption>{d.rows.map((row, i) =>
    <ol key={i}>{row.map((n, j) => <li key={j}>{j > 0 && <span className="arrow">{n.label && <em>{n.label}</em>}<svg viewBox="0 0 28 12" aria-hidden="true"><path d="M0 6h24M19 1l6 5-6 5" /></svg></span>}<b>{n.text}</b></li>)}</ol>)}</figure>;
}

function Sample({ s }: { s: CodeSample }) {
  const [copied, setCopied] = useState('');
  const copy = () => navigator.clipboard.writeText(s.text).then(() => setCopied('Copied'), () => setCopied('Copy failed'));
  return <figure className="code"><figcaption><span>{s.title}</span><button onClick={copy}>{copied || 'Copy'}</button></figcaption><pre tabIndex={0}><code>{highlight(s.text, s.lang)}</code></pre></figure>;
}
