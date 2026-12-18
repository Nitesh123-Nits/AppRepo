// Tiny on-device store: theme, text size, saved items and the last chapter read. Falls back to memory if storage is blocked.
globalThis.StoaStore = (() => {
  const KEY = "stoa.v2", C = globalThis.StoaCore;
  let state = C.prefs({});
  try { const raw = localStorage.getItem(KEY); if (raw) state = C.prefs(JSON.parse(raw)); else { state.theme = localStorage.getItem("stoa.theme") || "dark"; state.scale = parseFloat(localStorage.getItem("stoa.scale")) || 1; state = C.prefs(state); } } catch {}
  const flush = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); localStorage.setItem("stoa.theme", state.theme); localStorage.setItem("stoa.scale", String(state.scale)); } catch {} };
  const save = () => flush();
  const toggleBm = id => { const i = state.bm.indexOf(id); if (i < 0) state.bm.unshift(id); else state.bm.splice(i, 1); save(); return i < 0; };
  return { get: () => state, save, toggleBm, isBm: id => state.bm.includes(id), setLast: id => { state.last = id; save(); } };
})();
