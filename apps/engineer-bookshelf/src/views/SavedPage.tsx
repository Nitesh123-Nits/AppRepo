import { useProgress, markKey } from '../progress';
import { href } from '../router';
import type { Library } from '../types';

export function SavedPage({ library }: { library: Library }) {
  const { marks } = useProgress();
  const groups = library.books.map(b => ({ b, saved: b.chapters.filter(c => marks[markKey(b.id, c.id)]?.bookmarked) })).filter(g => g.saved.length);
  return <section className="wrap toc">
    <h1>Saved chapters</h1>
    {!groups.length && <p>Nothing saved yet. Open a chapter and press Save to keep it here.</p>}
    {groups.map(({ b, saved }) => <section key={b.id}><h2>{b.title}</h2><ol>{saved.map(c => <li key={c.id}><a href={href.chapter(b.id, c.id)}>
      <span className="no">{/^\d/.test(c.no) ? c.no : ''}</span><span className="t">{c.title}</span><small>{marks[markKey(b.id, c.id)]?.completed ? 'Completed' : `${c.minutes} min`}</small></a></li>)}</ol></section>)}
  </section>;
}
