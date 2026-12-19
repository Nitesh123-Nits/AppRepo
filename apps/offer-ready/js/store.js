// Offer Ready local store: progress, notes, revision schedule, mock history and settings.
// Local-first: everything lives in localStorage and works offline. When a sync server is configured
// (Settings), the same records are merged with the Spring Boot backend, newest-change-wins per question.
(function () {
  "use strict";
  const KEY = "offer-ready:v1";
  const DAY = 86400000;
  const today = () => new Date().toISOString().slice(0, 10);
  const blank = () => ({
    items: {},          // id -> { s: status, bm, hard, note, srs: { due, ivl, ease, reps, lapses }, seen, u: updatedAt }
    mocks: [],          // { id, at, kind, company, results: [{ id, rating, secs, hit, of }], u }
    daily: {},          // date -> [ids]
    last: null,         // last opened question id
    settings: { theme: "dark", target: { dsa: 2, java: 2, spring: 1, backend: 1, design: 1, production: 1 }, server: "", token: "", user: "", lastSync: 0 },
    streak: { days: [] },
  });
  let db;
  try { db = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch { db = blank(); }
  db.settings = Object.assign(blank().settings, db.settings);
  db.settings.target = Object.assign(blank().settings.target, db.settings.target);

  const listeners = new Set();
  let saveT = 0;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn("save failed", e); } }, 60);
    listeners.forEach(f => f());
  }
  function touchDay() { const d = today(); if (!db.streak.days.includes(d)) { db.streak.days.push(d); db.streak.days = db.streak.days.slice(-400); } }

  const STATUS = { ns: "Not started", ip: "In progress", done: "Completed", rev: "Needs revision" };
  const item = id => db.items[id] || {};
  function patch(id, p) {
    const cur = db.items[id] || {};
    db.items[id] = Object.assign({}, cur, p, { u: Date.now() });
    touchDay();
    save();
    queueSync();
    return db.items[id];
  }

  // ---- spaced repetition (SM-2, simplified) ----
  // rating: 1 missed, 2 partial, 3 good, 4 nailed
  function review(id, rating) {
    const it = item(id);
    const s = Object.assign({ ivl: 0, ease: 2.5, reps: 0, lapses: 0 }, it.srs || {});
    if (rating <= 1) { s.reps = 0; s.lapses++; s.ivl = 1; s.ease = Math.max(1.3, s.ease - 0.2); }
    else if (rating === 2) { s.reps = Math.max(0, s.reps); s.ivl = Math.max(1, Math.round((s.ivl || 1) * 1.2)); s.ease = Math.max(1.3, s.ease - 0.15); }
    else {
      s.reps++;
      s.ivl = s.reps === 1 ? (rating === 4 ? 4 : 2) : s.reps === 2 ? (rating === 4 ? 10 : 6) : Math.round(s.ivl * s.ease * (rating === 4 ? 1.3 : 1));
      if (rating === 4) s.ease = Math.min(3, s.ease + 0.1);
    }
    s.due = new Date(Date.now() + s.ivl * DAY).toISOString().slice(0, 10);
    s.last = rating;
    const st = rating <= 2 ? "rev" : (it.s === "rev" ? "done" : it.s || "done");
    return patch(id, { srs: s, s: st === "ns" || st === "ip" ? "done" : st });
  }
  const isDue = id => { const s = item(id).srs; return !!(s && s.due && s.due <= today()); };

  function setStatus(id, s) {
    const p = { s };
    if (s === "rev" && !(item(id).srs && item(id).srs.due)) p.srs = Object.assign({ ivl: 1, ease: 2.5, reps: 0, lapses: 0 }, item(id).srs, { due: today() });
    return patch(id, p);
  }

  function addMock(m) { m.u = Date.now(); db.mocks.unshift(m); db.mocks = db.mocks.slice(0, 200); for (const r of m.results) if (r.rating) review(r.id, r.rating); touchDay(); save(); queueSync(); }

  function streak() {
    const set = new Set(db.streak.days);
    let n = 0; const d = new Date();
    if (!set.has(today())) d.setDate(d.getDate() - 1);
    while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  // ---- sync with the Spring Boot backend (optional) ----
  let syncT = 0, syncing = false;
  function queueSync() { if (!db.settings.server || !db.settings.token) return; clearTimeout(syncT); syncT = setTimeout(sync, 2500); }
  async function api(path, opts = {}) {
    const base = db.settings.server.replace(/\/+$/, "");
    const res = await fetch(base + path, Object.assign({}, opts, { headers: Object.assign({ "Content-Type": "application/json" }, db.settings.token ? { Authorization: "Bearer " + db.settings.token } : {}, opts.headers || {}) }));
    if (res.status === 401) { db.settings.token = ""; save(); throw new Error("Signed out: please sign in again"); }
    const body = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) throw new Error((body && (body.message || body.detail || body.title)) || `HTTP ${res.status}`);
    return body;
  }
  async function auth(kind, email, password, name) {
    const r = await api(`/api/auth/${kind}`, { method: "POST", body: JSON.stringify(kind === "register" ? { email, password, displayName: name || email.split("@")[0] } : { email, password }) });
    db.settings.token = r.accessToken; db.settings.user = r.email; save();
    await sync();
    return r;
  }
  function signOut() { db.settings.token = ""; db.settings.user = ""; db.settings.lastSync = 0; save(); }
  async function sync() {
    if (syncing || !db.settings.server || !db.settings.token) return null;
    syncing = true;
    try {
      const since = db.settings.lastSync || 0;
      const skew = 5 * 60 * 1000; // client and server clocks differ: resend a small overlap, the server ignores older versions
      const items = Object.entries(db.items).filter(([, v]) => (v.u || 0) > since - skew).map(([id, v]) => ({
        questionId: id, status: v.s || "ns", bookmarked: !!v.bm, difficult: !!v.hard, note: v.note || "",
        srsDue: v.srs && v.srs.due || null, srsInterval: v.srs && v.srs.ivl || 0, srsEase: v.srs && v.srs.ease || 2.5, srsReps: v.srs && v.srs.reps || 0, srsLapses: v.srs && v.srs.lapses || 0,
        updatedAt: v.u || 0 }));
      const mocks = db.mocks.filter(m => (m.u || 0) > since - skew).map(m => ({ clientId: m.id, kind: m.kind, company: m.company || null, startedAt: m.at, results: m.results.map(r => ({ questionId: r.id, rating: r.rating || 0, seconds: r.secs || 0, pointsHit: r.hit || 0, pointsTotal: r.of || 0 })) }));
      const r = await api("/api/progress/sync", { method: "POST", body: JSON.stringify({ since, items, mocks }) });
      for (const x of r.items || []) {
        const cur = db.items[x.questionId];
        if (cur && (cur.u || 0) >= x.updatedAt) continue;
        db.items[x.questionId] = { s: x.status, bm: x.bookmarked, hard: x.difficult, note: x.note || "", u: x.updatedAt,
          srs: x.srsDue ? { due: x.srsDue, ivl: x.srsInterval, ease: x.srsEase, reps: x.srsReps, lapses: x.srsLapses } : undefined };
      }
      const known = new Set(db.mocks.map(m => m.id));
      for (const m of r.mocks || []) if (!known.has(m.clientId)) db.mocks.push({ id: m.clientId, at: m.startedAt, kind: m.kind, company: m.company, u: r.serverTime,
        results: m.results.map(x => ({ id: x.questionId, rating: x.rating, secs: x.seconds, hit: x.pointsHit, of: x.pointsTotal })) });
      db.mocks.sort((a, b) => b.at - a.at);
      db.settings.lastSync = r.serverTime;
      save();
      return r;
    } finally { syncing = false; }
  }

  function exportJson() { return JSON.stringify({ app: "offer-ready", v: 1, at: new Date().toISOString(), data: Object.assign({}, db, { settings: Object.assign({}, db.settings, { token: "" }) }) }, null, 1); }
  function importJson(text) {
    const j = JSON.parse(text);
    if (j.app !== "offer-ready" || !j.data || !j.data.items) throw new Error("Not an Offer Ready backup");
    const keep = db.settings;
    db = Object.assign(blank(), j.data);
    db.settings = Object.assign(blank().settings, j.data.settings, { token: keep.token, server: keep.server, user: keep.user });
    save();
  }
  function reset() { const s = db.settings; db = blank(); db.settings = Object.assign(blank().settings, { theme: s.theme, server: s.server }); save(); }

  window.ORStore = {
    get db() { return db; }, STATUS, item, patch, setStatus, review, isDue, addMock, streak, today, save,
    on: f => (listeners.add(f), () => listeners.delete(f)),
    sync, auth, signOut, api, exportJson, importJson, reset,
  };
})();
