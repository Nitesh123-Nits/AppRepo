// User data: settings, bookmarks, highlights, notes, reading progress, history, saved daily teachings.
// Stored on the device (localStorage) and exportable as a JSON backup.
const KEY = "gyankosh:v1";
const DEFAULTS = {
  settings: { theme: "auto", size: 18, readFont: "sans", aiMode: "library", apiKey: "", model: "claude-sonnet-5-5", voice: "", audioRate: 1, audioPitch: 1 },
  bookmarks: {},   // "book/chapter" -> { at }
  highlights: [],  // { id, book, ch, pid, start, end, text, note, at }
  notes: [],       // chapter notes { id, book, ch, text, at }
  progress: {},    // book -> { ch, pct, at, done: [chapterIds] }
  last: null,      // { book, ch, pct, at }
  history: [],     // { book, ch, at } newest first
  savedDaily: []   // teaching keys "book|index"
};

let state = load();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw) return { ...structuredClone(DEFAULTS), ...raw, settings: { ...DEFAULTS.settings, ...raw.settings } };
  } catch { /* storage unavailable or corrupt: start fresh */ }
  return structuredClone(DEFAULTS);
}

let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota or private mode */ } }, 120);
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const store = {
  get s() { return state; },
  setSetting(k, v) { state.settings[k] = v; save(); },

  isBookmarked: (book, ch) => !!state.bookmarks[`${book}/${ch}`],
  toggleBookmark(book, ch) {
    const k = `${book}/${ch}`;
    if (state.bookmarks[k]) delete state.bookmarks[k]; else state.bookmarks[k] = { at: Date.now() };
    save(); return !!state.bookmarks[k];
  },

  addHighlight(h) { const x = { id: uid(), at: Date.now(), note: "", ...h }; state.highlights.push(x); save(); return x; },
  updateHighlight(id, patch) { const h = state.highlights.find(x => x.id === id); if (h) Object.assign(h, patch); save(); },
  removeHighlight(id) { state.highlights = state.highlights.filter(x => x.id !== id); save(); },
  highlightsFor: (book, ch) => state.highlights.filter(h => h.book === book && h.ch === ch),

  addNote(book, ch, text) { const n = { id: uid(), book, ch, text, at: Date.now() }; state.notes.unshift(n); save(); return n; },
  updateNote(id, text) { const n = state.notes.find(x => x.id === id); if (n) { n.text = text; n.at = Date.now(); } save(); },
  removeNote(id) { state.notes = state.notes.filter(x => x.id !== id); save(); },
  notesFor: (book, ch) => state.notes.filter(n => n.book === book && n.ch === ch),

  setProgress(book, ch, pct) {
    const p = state.progress[book] || (state.progress[book] = { done: [] });
    Object.assign(p, { ch, pct, at: Date.now() });
    if (pct > 0.92 && !p.done.includes(ch)) p.done.push(ch);
    state.last = { book, ch, pct, at: Date.now() };
    save();
  },
  visit(book, ch) {
    state.history = [{ book, ch, at: Date.now() }, ...state.history.filter(h => !(h.book === book && h.ch === ch))].slice(0, 60);
    save();
  },
  clearHistory() { state.history = []; save(); },

  isSavedDaily: k => state.savedDaily.includes(k),
  toggleDaily(k) {
    state.savedDaily = state.savedDaily.includes(k) ? state.savedDaily.filter(x => x !== k) : [k, ...state.savedDaily];
    save(); return state.savedDaily.includes(k);
  },

  exportJSON() {
    const { apiKey, ...settings } = state.settings; // never export the API key
    return JSON.stringify({ app: "gyan-kosh", version: 1, exported: new Date().toISOString(), data: { ...state, settings } }, null, 2);
  },
  importJSON(text) {
    const obj = JSON.parse(text);
    if (obj.app !== "gyan-kosh" || !obj.data) throw new Error("This is not a Gyan Kosh backup file.");
    const key = state.settings.apiKey;
    state = { ...structuredClone(DEFAULTS), ...obj.data, settings: { ...DEFAULTS.settings, ...obj.data.settings, apiKey: key } };
    save();
  },
  reset() { const key = state.settings.apiKey; state = structuredClone(DEFAULTS); state.settings.apiKey = key; save(); }
};
