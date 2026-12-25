// Mobile Mastery storage: everything lives in localStorage on the device. Export/import moves it between phone and web.
window.Store = (() => {
  const KEY = "mm.v1", C = MMCore;
  const blank = () => ({ settings: { theme: "system", daily: 1, weekly: 5, focus: "flutter" }, done: {}, saved: [], recent: [], notes: {}, quiz: {}, ex: {}, iq: {}, act: {}, hist: [] });
  let s;
  try { s = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch { s = blank(); }
  const b = blank();
  for (const k of Object.keys(b)) if (s[k] == null) s[k] = b[k];
  s.settings = Object.assign(b.settings, s.settings);
  let timer = 0;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn("save failed", e); } };
  const saveLater = () => { clearTimeout(timer); timer = setTimeout(save, 400); };
  const touch = () => { const k = C.dkey(); s.act[k] = (s.act[k] || 0) + 1; };
  const log = (k, id) => { s.hist.unshift({ k, id, at: Date.now() }); s.hist.length = Math.min(s.hist.length, 200); };

  const effective = () => s.settings.theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : s.settings.theme;
  const applyTheme = () => { const e = effective(); document.documentElement.dataset.theme = e; document.querySelector('meta[name="theme-color"]')?.setAttribute("content", e === "dark" ? "#0d1522" : "#f3f5f8"); };
  const setSetting = (k, v) => { s.settings[k] = v; save(); if (k === "theme") applyTheme(); };

  const isSaved = id => s.saved.includes(id);
  const toggleSaved = id => { const i = s.saved.indexOf(id); if (i >= 0) s.saved.splice(i, 1); else s.saved.unshift(id); save(); return i < 0; };
  const addRecent = id => { s.recent = [id, ...s.recent.filter(x => x !== id)].slice(0, 12); saveLater(); };
  const isDone = id => !!s.done[id];
  const setDone = (id, v) => { if (v) { s.done[id] = Date.now(); touch(); log("done", id); } else delete s.done[id]; save(); };
  const note = id => s.notes[id]?.t || "";
  const setNote = (id, t) => { if (t.trim()) s.notes[id] = { t, at: Date.now() }; else delete s.notes[id]; saveLater(); };
  const setQuiz = (id, pct) => { const o = s.quiz[id]; s.quiz[id] = { best: Math.max(pct, o?.best || 0), last: pct, runs: (o?.runs || 0) + 1, at: Date.now() }; touch(); log("quiz", id); save(); };
  const toggleEx = id => { if (s.ex[id]) delete s.ex[id]; else { s.ex[id] = Date.now(); touch(); log("exercise", id); } save(); return !!s.ex[id]; };
  const toggleIq = id => { if (s.iq[id]) delete s.iq[id]; else { s.iq[id] = Date.now(); touch(); } save(); return !!s.iq[id]; };

  const exportJSON = () => JSON.stringify({ app: "mobile-mastery", v: 1, at: new Date().toISOString(), data: s }, null, 2);
  const importJSON = (text, validIds) => { s = Object.assign(blank(), C.sanitizeBackup(JSON.parse(text), validIds)); save(); applyTheme(); };
  const reset = () => { s = blank(); save(); applyTheme(); };

  return { get: () => s, save, saveLater, effective, applyTheme, setSetting, isSaved, toggleSaved, addRecent, isDone, setDone, note, setNote, setQuiz, toggleEx, toggleIq, exportJSON, importJSON, reset };
})();
