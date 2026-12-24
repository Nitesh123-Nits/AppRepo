import { useSyncExternalStore } from 'react';

/** One record per chapter. updatedAt (ms) decides which device wins when progress is synced. */
export interface Mark { bookId: string; chapterId: string; completed: boolean; bookmarked: boolean; updatedAt: number }
export interface Progress { marks: Record<string, Mark>; last: { bookId: string; chapterId: string } | null; textSize: number }

const KEY = 'engineer-bookshelf';
export const markKey = (bookId: string, chapterId: string) => `${bookId}/${chapterId}`;
const empty: Progress = { marks: {}, last: null, textSize: 1 };

function read(): Progress {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return { ...empty, ...JSON.parse(saved) as Progress };
    return migrateFirstVersion(localStorage.getItem('shelf'));
  } catch { return empty; }
}

/** The first version of this page only had DDIA chapters, stored as "1.<index>". */
export function migrateFirstVersion(raw: string | null): Progress {
  if (!raw) return empty;
  const old = JSON.parse(raw) as { done?: Record<string, boolean>; mark?: Record<string, boolean> };
  const marks: Record<string, Mark> = {};
  for (let i = 0; i < 12; i++) {
    const completed = !!old.done?.[`1.${i}`], bookmarked = !!old.mark?.[`1.${i}`];
    if (completed || bookmarked) marks[markKey('ddia', `${i + 1}`)] = { bookId: 'ddia', chapterId: `${i + 1}`, completed, bookmarked, updatedAt: Date.now() };
  }
  return { ...empty, marks };
}

let state = read();
const listeners = new Set<() => void>();
function set(next: Progress) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private window: progress lasts for this visit */ }
  listeners.forEach(l => l());
}

export const progress = {
  get: () => state,
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
  toggle(bookId: string, chapterId: string, field: 'completed' | 'bookmarked') {
    const k = markKey(bookId, chapterId);
    const old = state.marks[k] ?? { bookId, chapterId, completed: false, bookmarked: false, updatedAt: 0 };
    set({ ...state, marks: { ...state.marks, [k]: { ...old, [field]: !old[field], updatedAt: Math.max(Date.now(), old.updatedAt + 1) } } });
  },
  opened(bookId: string, chapterId: string) {
    if (state.last?.bookId !== bookId || state.last.chapterId !== chapterId) set({ ...state, last: { bookId, chapterId } });
  },
  textSize(value: number) { set({ ...state, textSize: Math.min(1.4, Math.max(0.85, Math.round(value * 100) / 100)) }); },
  merge(remote: Mark[]) { set({ ...state, marks: mergeMarks(state.marks, remote) }); },
};

/** Last writer wins, per chapter. */
export function mergeMarks(local: Record<string, Mark>, remote: Mark[]) {
  const marks = { ...local };
  for (const m of remote) {
    const k = markKey(m.bookId, m.chapterId), mine = marks[k];
    if (!mine || m.updatedAt > mine.updatedAt) marks[k] = m;
  }
  return marks;
}

export const useProgress = () => useSyncExternalStore(progress.subscribe, progress.get);
