// Stoa store: all data stays on the device (localStorage). Works even if storage is blocked (falls back to memory).
globalThis.StoaStore = (() => {
  const KEY = "stoa.v1", C = globalThis.StoaCore;
  const blank = () => ({ v: 1, theme: "dark", scale: 1, name: "", dob: "", seen: false, done: {}, bm: [], notes: {}, actDone: {}, days: {}, entries: { reframes: [], premeds: [], decisions: [], setbacks: [], tens: [], losses: [] }, controls: [], discomfort: {}, charter: {} });
  let state = blank(), timer = null, persistOk = true;
  try { const raw = localStorage.getItem(KEY); if (raw) state = C.sanitizeBackup(JSON.parse(raw)) || blank(); } catch { persistOk = false; }
  const flush = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); persistOk = true; } catch { persistOk = false; } };
  const save = () => { clearTimeout(timer); timer = setTimeout(flush, 250); };
  addEventListener("pagehide", flush); addEventListener("visibilitychange", () => { if (document.hidden) flush(); });

  const day = k => state.days[k] || (state.days[k] = { virtue: "", intent: "", risk: "", chal: 0, chalDone: false, stops: 0 });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return {
    get: () => state, save, flush, day, uid, canPersist: () => persistOk,
    exportJSON: () => JSON.stringify(state, null, 2),
    importJSON(text) { const next = C.sanitizeBackup(JSON.parse(text)); if (!next) throw new Error("Not a Stoa backup"); state = next; flush(); return state; },
    reset() { state = blank(); flush(); return state; }
  };
})();
