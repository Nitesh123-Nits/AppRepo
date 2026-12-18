// Stoa core: pure logic (dates, streaks, progress, daily picks, life weeks, search, backup sanitising). No DOM, so it runs in Node tests.
globalThis.StoaCore = (() => {
  const pad = n => String(n).padStart(2, "0");
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const valid = k => typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k) && dkey(parse(k)) === k;
  const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return dkey(d); };
  const daysBetween = (a, b) => Math.round((Date.UTC(...b.split("-").map((v, i) => i === 1 ? v - 1 : +v)) - Date.UTC(...a.split("-").map((v, i) => i === 1 ? v - 1 : +v))) / 864e5);
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const longDate = k => { const d = parse(k); return `${DAYS[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
  const shortDate = k => { const d = parse(k); return `${d.getDate()} ${MON[d.getMonth()]}`; };
  const weekday = k => parse(k).getDay();

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Deterministic daily pick: same item all day, a new one tomorrow; `salt` keeps different lists from moving in lockstep.
  const dayNumber = k => daysBetween("2024-01-01", k);
  const pick = (arr, k, salt = 0) => arr.length ? arr[(((dayNumber(k) * 7 + salt * 13) % arr.length) + arr.length) % arr.length] : undefined;
  const pickIndex = (len, k, salt = 0) => len ? (((dayNumber(k) * 7 + salt * 13) % len) + len) % len : 0;

  const wordCount = s => String(s || "").trim().split(/\s+/).filter(Boolean).length;
  const lessonWords = l => wordCount(l.idea) + wordCount((l.body || []).join(" ")) + wordCount(l.do) + wordCount(l.ask);
  const readMins = l => Math.max(2, Math.round(lessonWords(l) / 180));

  const allLessons = path => path.flatMap(m => m.lessons.map(l => ({ ...l, mid: m.id })));
  function progress(done, path) {
    const mods = path.map(m => { const d = m.lessons.filter(l => done[l.id]).length; return { id: m.id, done: d, total: m.lessons.length, complete: d === m.lessons.length }; });
    const total = mods.reduce((a, m) => a + m.total, 0), d = mods.reduce((a, m) => a + m.done, 0);
    return { done: d, total, pct: total ? d / total : 0, mods };
  }
  const nextLesson = (done, path) => allLessons(path).find(l => !done[l.id]) || null;

  // A day counts if the user did any part of the practice that day.
  const dayActive = d => !!(d && (d.intent || d.virtue || d.chalDone || (d.review && (d.review.well || d.review.better || d.review.undone || (d.review.rate && Object.keys(d.review.rate).length))) || d.stops));
  function streak(days, today) {
    let k = dayActive(days[today]) ? today : addDays(today, -1), n = 0;
    while (dayActive(days[k])) { n++; k = addDays(k, -1); }
    return n;
  }
  function bestStreak(days) {
    const keys = Object.keys(days).filter(k => valid(k) && dayActive(days[k])).sort();
    let best = 0, run = 0, prev = null;
    for (const k of keys) { run = prev && daysBetween(prev, k) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = k; }
    return best;
  }
  const VIRTUES = ["wisdom", "courage", "justice", "temperance"];
  function virtueAverages(days, today, span = 7) {
    const sums = Object.fromEntries(VIRTUES.map(v => [v, 0])), cnt = Object.fromEntries(VIRTUES.map(v => [v, 0]));
    let n = 0;
    for (let i = 0; i < span; i++) {
      const r = days[addDays(today, -i)]?.review?.rate; if (!r) continue;
      let any = false;
      for (const v of VIRTUES) { const x = Number(r[v]); if (x >= 1 && x <= 5) { sums[v] += x; cnt[v]++; any = true; } }
      if (any) n++;
    }
    const avg = Object.fromEntries(VIRTUES.map(v => [v, cnt[v] ? sums[v] / cnt[v] : 0]));
    return { avg, days: n };
  }
  function points(state, path) {
    const lessons = Object.keys(state.done || {}).length * 3;
    const days = Object.values(state.days || {}).filter(dayActive).length * 2;
    const entries = Object.values(state.entries || {}).reduce((a, l) => a + (Array.isArray(l) ? l.length : 0), 0);
    const disc = Object.values(state.discomfort || {}).reduce((a, l) => a + (Array.isArray(l) ? l.length : 0), 0);
    return lessons + days + entries + disc;
  }
  const RANKS = [[0, "Newcomer to the Porch"], [10, "Student of the Porch"], [30, "Practitioner"], [70, "Steady Hand"], [130, "Keeper of the Citadel"], [220, "Prokopton"], [350, "Seasoned Stoic"]];
  function rank(pts) {
    let i = 0; for (let j = 0; j < RANKS.length; j++) if (pts >= RANKS[j][0]) i = j;
    const next = RANKS[i + 1];
    return { title: RANKS[i][1], level: i + 1, next: next ? next[0] - pts : 0, nextTitle: next ? next[1] : null, pct: next ? (pts - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 };
  }

  // Life in weeks: weeks lived vs total for a nominal lifespan (a thinking tool, not a prediction).
  function lifeWeeks(dob, today, years = 90) {
    if (!valid(dob) || !valid(today) || dob > today) return null;
    const total = years * 52, lived = Math.min(total, Math.floor(daysBetween(dob, today) / 7));
    return { lived, total, left: total - lived, pct: lived / total, age: Math.floor(daysBetween(dob, today) / 365.2425) };
  }

  // Search across content. Items: {kind, id, title, text}. Simple scoring: title hits count more.
  function search(items, q, limit = 40) {
    const terms = String(q || "").toLowerCase().split(/\s+/).filter(t => t.length > 1);
    if (!terms.length) return [];
    const out = [];
    for (const it of items) {
      const t = (it.title || "").toLowerCase(), x = (it.text || "").toLowerCase();
      let s = 0;
      for (const w of terms) { if (t.includes(w)) s += 5; if (x.includes(w)) s += 1; else if (!t.includes(w)) { s = 0; break; } }
      if (s > 0) out.push({ ...it, score: s });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  // Backup validation: only known keys, clamped strings, valid date keys.
  const clip = (s, n = 4000) => String(s ?? "").slice(0, n);
  function sanitizeEntry(e) {
    if (!e || typeof e !== "object") return null;
    const v = {}; for (const [k, val] of Object.entries(e.v || {})) if (/^[a-z0-9]{1,12}$/i.test(k)) v[k] = clip(val, 3000);
    return { id: clip(e.id, 40) || String(Date.now()), ts: Number(e.ts) || Date.now(), v, after: e.after ? clip(e.after, 3000) : undefined };
  }
  function sanitizeBackup(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const out = { v: 1, theme: ["dark", "light", "system"].includes(raw.theme) ? raw.theme : "dark", scale: [1, 1.1, 1.2].includes(raw.scale) ? raw.scale : 1, name: clip(raw.name, 40), dob: valid(raw.dob) ? raw.dob : "", seen: !!raw.seen };
    out.done = {}; for (const [k, v] of Object.entries(raw.done || {})) if (/^\d{1,2}-\d{1,2}$/.test(k)) out.done[k] = Number(v) || 1;
    out.bm = Array.isArray(raw.bm) ? raw.bm.filter(x => typeof x === "string" && x.length < 40).slice(0, 500) : [];
    out.notes = {}; for (const [k, v] of Object.entries(raw.notes || {})) if (/^\d{1,2}-\d{1,2}$/.test(k)) out.notes[k] = clip(v);
    out.actDone = {}; for (const [k, v] of Object.entries(raw.actDone || {})) if (/^\d{1,2}-\d{1,2}$/.test(k) && v) out.actDone[k] = true;
    out.days = {};
    for (const [k, d] of Object.entries(raw.days || {})) {
      if (!valid(k) || !d || typeof d !== "object") continue;
      const r = d.review && typeof d.review === "object" ? d.review : null, rate = {};
      if (r && r.rate) for (const v of VIRTUES) { const x = Number(r.rate[v]); if (x >= 1 && x <= 5) rate[v] = x; }
      out.days[k] = { virtue: VIRTUES.includes(d.virtue) ? d.virtue : "", intent: clip(d.intent, 500), risk: clip(d.risk, 500), chal: Number.isInteger(d.chal) ? d.chal : 0, chalDone: !!d.chalDone, stops: Math.max(0, Math.min(99, Number(d.stops) || 0)),
        review: r ? { well: clip(r.well, 1500), better: clip(r.better, 1500), undone: clip(r.undone, 1500), grat: clip(r.grat, 1500), rate } : undefined };
    }
    out.entries = {}; for (const c of ["reframes", "premeds", "decisions", "setbacks", "tens", "losses"]) out.entries[c] = (Array.isArray(raw.entries?.[c]) ? raw.entries[c] : []).map(sanitizeEntry).filter(Boolean).slice(0, 300);
    out.controls = (Array.isArray(raw.controls) ? raw.controls : []).filter(c => c && typeof c.text === "string").map(c => ({ id: clip(c.id, 40) || String(Math.random()), text: clip(c.text, 200), bucket: ["mine", "partly", "not"].includes(c.bucket) ? c.bucket : "mine" })).slice(0, 200);
    out.discomfort = {}; for (const [k, a] of Object.entries(raw.discomfort || {})) if (/^[a-z]{2,12}$/.test(k) && Array.isArray(a)) out.discomfort[k] = a.filter(valid).slice(-400);
    out.charter = {}; for (const [k, v] of Object.entries(raw.charter || {})) if (/^[a-z]{2,12}$/.test(k)) out.charter[k] = clip(v, 1000);
    return out;
  }

  return { dkey, parse, valid, addDays, daysBetween, longDate, shortDate, weekday, esc, pick, pickIndex, dayNumber, wordCount, readMins, allLessons, progress, nextLesson, dayActive, streak, bestStreak, virtueAverages, points, rank, lifeWeeks, search, sanitizeBackup, VIRTUES, RANKS };
})();
