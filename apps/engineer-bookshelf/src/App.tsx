import { useEffect, useMemo, useState } from 'react';
import { loadLibrary } from './content';
import { useMode } from './mode';
import { href, parseRoute, useHash } from './router';
import type { Library } from './types';
import { BookPage } from './views/BookPage';
import { ChapterPage } from './views/ChapterPage';
import { SavedPage } from './views/SavedPage';
import { SearchPage } from './views/SearchPage';
import { Shelf } from './views/Shelf';
import { SyncPage } from './views/SyncPage';

export const SYNC_ENABLED = import.meta.env.MODE !== 'preview-page';

/** Runs a loader and reports failure with a way to retry. */
export function useLoad<T>(loader: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string; data?: T; failed?: boolean }>({ key });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState({ key });
    loader().then(data => live && setState({ key, data }), () => live && setState({ key, failed: true }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key identifies the loader
  }, [key, attempt]);
  return { data: state.key === key ? state.data : undefined, failed: state.key === key && !!state.failed, retry: () => setAttempt(a => a + 1) };
}

export function Pending({ failed, retry }: { failed: boolean; retry: () => void }) {
  return failed
    ? <p className="wrap state">The notes didn’t load. Check your connection. <button onClick={retry}>Try again</button></p>
    : <p className="wrap state" role="status">Loading notes…</p>;
}

export function App() {
  const hash = useHash();
  const route = useMemo(() => parseRoute(hash), [hash]);
  const [mode, switchMode] = useMode();
  const lib = useLoad<Library>(loadLibrary, 'library');
  useEffect(() => { scrollTo({ top: 0, behavior: 'instant' }); }, [hash]);

  const nav = (view: string, link: string, label: string) => <a href={link} aria-current={route.view === view ? 'page' : undefined}>{label}</a>;
  return <>
    <header className="top"><nav className="wrap" aria-label="Main">
      <a className="brand" href={href.shelf}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h4v16H4zM10 4h4v16h-4zM16.2 5.2l3.8-1 3.6 14.6-3.8 1z" /></svg>Bookshelf</a>
      <span className="links">{nav('shelf', href.shelf, 'Library')}{nav('search', href.search, 'Search')}{nav('saved', href.saved, 'Saved')}{SYNC_ENABLED && nav('sync', href.sync, 'Sync')}
        <button className="mode" onClick={switchMode} aria-label={mode === 'dark' ? 'Use light mode' : 'Use dark mode'} title={mode === 'dark' ? 'Light mode' : 'Dark mode'}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{mode === 'dark'
            ? <path d="M12 7.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
            : <path d="M20 14.2A8.2 8.2 0 019.8 4a8.2 8.2 0 1010.2 10.2z" />}</svg>
        </button></span>
    </nav></header>
    <main>{!lib.data ? <Pending {...lib} /> : (() => {
      switch (route.view) {
        case 'book': return <BookPage key={route.bookId} library={lib.data} bookId={route.bookId} />;
        case 'chapter': return <ChapterPage library={lib.data} bookId={route.bookId} chapterId={route.chapterId} />;
        case 'search': return <SearchPage />;
        case 'saved': return <SavedPage library={lib.data} />;
        case 'sync': return SYNC_ENABLED ? <SyncPage /> : <Shelf library={lib.data} />;
        default: return <Shelf library={lib.data} />;
      }
    })()}</main>
    <footer className="wrap">Original study notes, not the books’ text. Contents lists were checked against publisher, author or library pages; the notes were written without the books at hand, so check exact figures and wording in the book.</footer>
  </>;
}
