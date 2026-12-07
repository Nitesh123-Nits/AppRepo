// Glow & Grow storage. Small state (settings, checklist history, product status) in localStorage;
// progress entries and photos in IndexedDB. Everything stays on the device.
window.Store = (() => {
  const KEY = "gg.v1";
  const pad = n => String(n).padStart(2, "0");
  const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };

  const blank = () => ({ settings: { theme: "system", start: dkey(new Date()), flags: { minox: false, beardMinox: false, keto: false } }, days: {}, products: {} });
  let s;
  try { s = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch { s = blank(); }
  s.settings = Object.assign(blank().settings, s.settings || {});
  s.settings.flags = Object.assign(blank().settings.flags, s.settings.flags || {});
  s.days ||= {}; s.products ||= {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn("save failed", e); } };

  // ---------- Schedule ----------
  const weekNo = date => {
    const start = parse(s.settings.start);
    const diff = Math.floor((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 864e5);
    return diff < 0 ? 1 : Math.floor(diff / 7) + 1;
  };
  const isDue = (t, date) => {
    const w = weekNo(date), dow = date.getDay();
    if (t.flag && !s.settings.flags[t.flag]) return false;
    if (t.fromWeek && w < t.fromWeek) return false;
    if (t.untilWeek && w > t.untilWeek) return false;
    if (t.days && !t.days.includes(dow)) return false;
    if (t.id === "n-niacin" && w >= 5 && [2, 4, 6].includes(dow)) return false; // retinol nights
    return true;
  };
  const tasksFor = date => GG.tasks.filter(t => isDue(t, date));
  const doneMap = date => (s.days[dkey(date)]?.done) || {};
  const isDone = (id, date) => !!doneMap(date)[id];
  const toggle = (id, date) => {
    const k = dkey(date);
    s.days[k] ||= { done: {} };
    if (s.days[k].done[id]) delete s.days[k].done[id]; else s.days[k].done[id] = Date.now();
    save();
    return !!s.days[k].done[id];
  };
  const stats = (date, area) => {
    const due = tasksFor(date).filter(t => !t.optional && (!area || t.area === area));
    const dm = doneMap(date);
    const done = due.filter(t => dm[t.id]).length;
    return { done, total: due.length, pct: due.length ? Math.round(100 * done / due.length) : 0 };
  };
  const STREAK_MIN = 80;
  const streak = () => {
    const start = parse(s.settings.start);
    let d = new Date(); d.setHours(0, 0, 0, 0);
    if (stats(d).pct < STREAK_MIN) d.setDate(d.getDate() - 1); // today still in progress
    let n = 0;
    while (d >= start && stats(d).pct >= STREAK_MIN) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };
  const best = () => {
    const start = parse(s.settings.start); const d = new Date(start); const end = new Date(); end.setHours(0, 0, 0, 0);
    let run = 0, max = 0;
    while (d <= end) { if (stats(d).pct >= STREAK_MIN) { run++; max = Math.max(max, run); } else run = 0; d.setDate(d.getDate() + 1); }
    return max;
  };

  // ---------- Settings / products ----------
  const settings = () => s.settings;
  const setSetting = (k, v) => { s.settings[k] = v; save(); };
  const setFlag = (k, v) => { s.settings.flags[k] = v; save(); };
  const productStatus = id => s.products[id] || "";
  const setProductStatus = (id, v) => { if (v) s.products[id] = v; else delete s.products[id]; save(); };

  // ---------- IndexedDB: progress entries + photos ----------
  let dbp;
  const db = () => dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open("glowgrow", 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("entries", { keyPath: "id" }); d.createObjectStore("photos", { keyPath: "id" }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const tx = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const st = t.objectStore(store); const out = fn(st); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); }); };
  const all = store => tx(store, "readonly", st => st.getAll());
  const entries = async () => (await all("entries")).sort((a, b) => a.date.localeCompare(b.date));
  const saveEntry = e => tx("entries", "readwrite", st => st.put(e));
  const deleteEntry = async id => {
    await tx("entries", "readwrite", st => st.delete(id));
    const ph = (await all("photos")).filter(p => p.entry === id);
    await tx("photos", "readwrite", st => ph.forEach(p => st.delete(p.id)));
  };
  const savePhoto = (entry, slot, blob) => tx("photos", "readwrite", st => st.put({ id: `${entry}:${slot}`, entry, slot, blob }));
  const deletePhoto = (entry, slot) => tx("photos", "readwrite", st => st.delete(`${entry}:${slot}`));
  const photosFor = async entry => (await all("photos")).filter(p => p.entry === entry);
  const allPhotos = () => all("photos");

  // Resize a camera image to ≤1280 px JPEG so storage stays small.
  const shrink = file => new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error("encode failed")), "image/jpeg", .82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Could not read that image")); };
    img.src = url;
  });

  // ---------- Backup ----------
  const toDataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
  const exportAll = async (withPhotos = true) => {
    const photos = withPhotos ? await Promise.all((await allPhotos()).map(async p => ({ id: p.id, entry: p.entry, slot: p.slot, data: await toDataURL(p.blob) }))) : [];
    return JSON.stringify({ app: "glow-grow", version: 1, exported: new Date().toISOString(), state: s, entries: await entries(), photos });
  };
  const importAll = async text => {
    const j = JSON.parse(text);
    if (j.app !== "glow-grow") throw new Error("Not a Glow & Grow backup");
    s = Object.assign(blank(), j.state); save();
    for (const e of j.entries || []) await saveEntry(e);
    for (const p of j.photos || []) { const blob = await (await fetch(p.data)).blob(); await savePhoto(p.entry, p.slot, blob); }
  };
  const resetAll = async () => {
    localStorage.removeItem(KEY); s = blank(); save();
    await tx("entries", "readwrite", st => st.clear()); await tx("photos", "readwrite", st => st.clear());
  };

  return { dkey, parse, weekNo, isDue, tasksFor, isDone, toggle, stats, streak, best, STREAK_MIN, settings, setSetting, setFlag,
    productStatus, setProductStatus, entries, saveEntry, deleteEntry, savePhoto, deletePhoto, photosFor, allPhotos, shrink, exportAll, importAll, resetAll };
})();
