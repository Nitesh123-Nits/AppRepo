// Production Mastery storage: everything lives in localStorage on the device. Export/import moves it between phone and web.
window.Store = (() => {
  const KEY = "pm.v1";
  const blank = () => ({ settings: { theme: "system" }, saved: [], recent: [], studied: {}, f5: {}, docs: {}, tpl: {}, sim: {}, act: {} });
  let s;
  try { s = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch { s = blank(); }
  const b = blank();
  for (const k of Object.keys(b)) if (s[k] == null) s[k] = b[k];
  s.settings = Object.assign(b.settings, s.settings);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn("save failed", e); } };
  const dkey = (d = new Date()) => d.toISOString().slice(0, 10);
  const touch = () => { const k = dkey(); s.act[k] = (s.act[k] || 0) + 1; };

  const theme = () => s.settings.theme;
  const effective = () => theme() === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme();
  const setTheme = t => { s.settings.theme = t; save(); applyTheme(); };
  const applyTheme = () => {
    const e = effective(); document.documentElement.dataset.theme = e;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", e === "dark" ? "#0b0d11" : "#f6f6f3");
    document.dispatchEvent(new Event("themechange"));
  };

  const isSaved = id => s.saved.includes(id);
  const toggleSaved = id => { const i = s.saved.indexOf(id); if (i >= 0) s.saved.splice(i, 1); else s.saved.unshift(id); save(); return i < 0; };
  const addRecent = id => { s.recent = [id, ...s.recent.filter(x => x !== id)].slice(0, 12); save(); };
  const studied = id => !!s.studied[id];
  const setStudied = (id, v) => { if (v) { s.studied[id] = Date.now(); touch(); } else delete s.studied[id]; save(); };
  const f5 = (id, i) => !!(s.f5[id] && s.f5[id][i]);
  const f5Toggle = (id, i) => { const o = s.f5[id] ||= {}; if (o[i]) delete o[i]; else o[i] = 1; if (!Object.keys(o).length) delete s.f5[id]; save(); return !!(s.f5[id] && s.f5[id][i]); };
  const doc = (id) => s.docs[id] || null;
  const setDoc = (id, o) => { s.docs[id] = o; save(); };
  const tpl = id => s.tpl[id] || {};
  const setTpl = (id, k, v) => { (s.tpl[id] ||= {})[k] = v; save(); };
  const clearTpl = id => { delete s.tpl[id]; save(); };
  const sim = id => s.sim[id] || null;
  const setSim = (id, r) => { const o = s.sim[id]; s.sim[id] = { ...r, best: Math.max(r.score, o?.best || 0), runs: (o?.runs || 0) + 1, at: Date.now() }; touch(); save(); };
  const streak = () => { let n = 0; const d = new Date(); if (!s.act[dkey(d)]) d.setDate(d.getDate() - 1); while (s.act[dkey(d)]) { n++; d.setDate(d.getDate() - 1); } return n; };

  const exportJSON = () => JSON.stringify({ app: "production-mastery", v: 1, at: new Date().toISOString(), data: s }, null, 2);
  const importJSON = text => {
    const o = JSON.parse(text);
    if (o.app !== "production-mastery" || !o.data) throw new Error("Not a Production Mastery backup");
    s = Object.assign(blank(), o.data); s.settings = Object.assign(blank().settings, s.settings); save();
  };
  const reset = () => { s = blank(); save(); };

  return { get: () => s, save, theme, effective, setTheme, applyTheme, isSaved, toggleSaved, addRecent, studied, setStudied, f5, f5Toggle, doc, setDoc, tpl, setTpl, clearTpl, sim, setSim, streak, exportJSON, importJSON, reset };
})();
