// Backend Forge storage: everything lives in localStorage on the device. Export/import moves it between phone and web.
window.Store = (() => {
  const KEY = "bf.v1";
  const pad = n => String(n).padStart(2, "0");
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const blank = () => ({ settings: { theme: "light" }, topics: {}, road: { active: null, starts: {}, done: {}, built: {} }, activity: {} });

  let s;
  try { s = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch { s = blank(); }
  const b = blank();
  s.settings = Object.assign(b.settings, s.settings || {});
  s.topics ||= {}; s.activity ||= {};
  s.road = Object.assign(b.road, s.road || {});
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn("save failed", e); } };
  const touch = () => { const k = dkey(); s.activity[k] = (s.activity[k] || 0) + 1; };

  // ---------- Index over the content ----------
  const topics = [], byId = {}, sectionById = {}, domainOfSection = {};
  for (const d of BF.domains) for (const sec of d.sections) {
    sectionById[sec.id] = sec; domainOfSection[sec.id] = d; sec.items = [];
    for (const raw of sec.topics) {
      const [slug, title, detail, level] = raw.split("|");
      const t = { id: `${sec.id}.${slug}`, title, detail, level: +level, sec, dom: d };
      topics.push(t); byId[t.id] = t; sec.items.push(t);
    }
  }

  // ---------- Topic status: 0 to learn · 1 learning · 2 mastered ----------
  const st = id => s.topics[id]?.st || 0;
  const setSt = (id, v) => {
    const r = s.topics[id] ||= {};
    r.st = v; r.at = Date.now(); if (v) r.rv ||= Date.now();
    if (!v && !r.note) delete s.topics[id];
    touch(); save();
  };
  const cycle = id => { const v = (st(id) + 1) % 3; setSt(id, v); return v; };
  const note = id => s.topics[id]?.note || "";
  const setNote = (id, text) => { const r = s.topics[id] ||= { st: 0 }; r.note = text.slice(0, 4000); if (!r.st && !r.note) delete s.topics[id]; save(); };
  const reviewed = (id, ok) => {
    const r = s.topics[id] ||= { st: 1 };
    // Two "Got it" answers in a row promote Learning to Mastered; "Shaky" drops Mastered back to Learning.
    r.rv = Date.now(); r.n = (r.n || 0) + 1; r.ok = ok ? (r.ok || 0) + 1 : 0;
    if (!r.st) r.st = 1;
    let promoted = false;
    if (!ok && r.st === 2) r.st = 1;
    else if (ok && r.st === 1 && r.ok >= 2) { r.st = 2; r.at = Date.now(); promoted = true; }
    touch(); save();
    return promoted;
  };

  const statsOf = list => {
    let m = 0, l = 0;
    for (const t of list) { const v = st(t.id); if (v === 2) m++; else if (v === 1) l++; }
    const n = list.length;
    return { n, m, l, todo: n - m - l, pct: n ? Math.round(100 * (m + l * 0.4) / n) : 0, mpct: n ? Math.round(100 * m / n) : 0 };
  };
  const sectionTopics = ids => ids.flatMap(id => sectionById[id]?.items || []);

  // Review queue: learning first, then mastered, least recently reviewed first.
  const reviewQueue = (includeNew = false) => {
    const pool = topics.filter(t => st(t.id) > 0 || includeNew);
    return pool.sort((a, b) => (st(a.id) - st(b.id)) || ((s.topics[a.id]?.rv || 0) - (s.topics[b.id]?.rv || 0)));
  };

  // ---------- Roadmaps ----------
  const roadmap = id => BF.roadmaps.find(r => r.id === id);
  const start = (rid, date = dkey()) => { s.road.starts[rid] = date; s.road.active = rid; s.road.done[rid] ||= {}; s.road.built[rid] ||= {}; touch(); save(); };
  const setActive = rid => { s.road.active = rid; save(); };
  const stop = rid => { delete s.road.starts[rid]; delete s.road.done[rid]; delete s.road.built[rid]; if (s.road.active === rid) s.road.active = null; save(); };
  // Index of the entry due today (0-based), or -1 before start; clamps to last.
  const todayIndex = rid => {
    const r = roadmap(rid), st0 = s.road.starts[rid];
    if (!r || !st0) return -1;
    const days = Math.floor((parse(dkey()) - parse(st0)) / 864e5);
    if (days < 0) return -1;
    return Math.min(r.items.length - 1, r.unit === "Week" ? Math.floor(days / 7) : days);
  };
  const entryDone = (rid, i) => !!s.road.done[rid]?.[i];
  const toggleEntry = (rid, i) => { const m = s.road.done[rid] ||= {}; if (m[i]) delete m[i]; else m[i] = Date.now(); touch(); save(); return !!m[i]; };
  const built = (rid, i) => !!s.road.built[rid]?.[i];
  const toggleBuilt = (rid, i) => { const m = s.road.built[rid] ||= {}; if (m[i]) delete m[i]; else m[i] = Date.now(); touch(); save(); return !!m[i]; };
  const roadStats = rid => { const r = roadmap(rid); const d = Object.keys(s.road.done[rid] || {}).length; return { done: d, n: r.items.length, pct: Math.round(100 * d / r.items.length) }; };
  const dateOf = (rid, i) => { const r = roadmap(rid), st0 = s.road.starts[rid]; if (!st0) return null; const d = parse(st0); d.setDate(d.getDate() + (r.unit === "Week" ? 7 * i : i)); return d; };

  // ---------- Streak: consecutive days with any activity ----------
  const streak = () => {
    const d = parse(dkey()); let n = 0;
    if (!s.activity[dkey(d)]) d.setDate(d.getDate() - 1);
    while (s.activity[dkey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };

  // ---------- Settings & backup ----------
  const theme = () => s.settings.theme;
  const setTheme = t => { s.settings.theme = t; save(); };
  const exportAll = () => JSON.stringify({ app: "backend-forge", version: 1, exported: new Date().toISOString(), state: s }, null, 1);
  const importAll = text => {
    const j = JSON.parse(text);
    if (j.app !== "backend-forge" || !j.state?.topics) throw new Error("Not a Backend Forge backup");
    s = Object.assign(blank(), j.state); s.road = Object.assign(blank().road, s.road || {}); save();
  };
  const resetAll = () => { s = blank(); save(); };

  return { dkey, parse, topics, byId, sectionById, domainOfSection, st, setSt, cycle, note, setNote, reviewed, statsOf, sectionTopics, reviewQueue,
    roadmap, start, stop, setActive, active: () => s.road.active, startDate: rid => s.road.starts[rid], todayIndex, entryDone, toggleEntry, built, toggleBuilt,
    roadStats, dateOf, streak, theme, setTheme, exportAll, importAll, resetAll, lastReview: id => s.topics[id]?.rv };
})();
