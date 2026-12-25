// Pure helpers for Mobile Mastery (no DOM): dates, streaks, progress, quiz scoring, search, backup validation.
// Loaded in the browser as globalThis.MMCore and in tests with require("../js/core.js").
globalThis.MMCore = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = n => String(n).padStart(2, "0");
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  // ---------- activity, streaks, goals ----------
  // act is { "YYYY-MM-DD": count }. A streak is consecutive active days ending today, or ending yesterday if today has no activity yet.
  const streak = (act, today = new Date()) => {
    let n = 0, d = new Date(today);
    if (!act[dkey(d)]) d = addDays(d, -1);
    while (act[dkey(d)]) { n++; d = addDays(d, -1); }
    return n;
  };
  const bestStreak = act => {
    const keys = Object.keys(act).filter(k => act[k] > 0).sort(); let best = 0, run = 0, prev = null;
    for (const k of keys) {
      const [y, m, dd] = k.split("-").map(Number); const cur = new Date(y, m - 1, dd);
      run = prev && dkey(addDays(prev, 1)) === k ? run + 1 : 1; prev = cur; if (run > best) best = run;
    }
    return best;
  };
  const lastDays = (n, today = new Date()) => Array.from({ length: n }, (_, i) => dkey(addDays(today, i - (n - 1))));
  // done is { lessonId: timestamp }
  const doneOn = (done, key) => Object.values(done).filter(ts => dkey(new Date(ts)) === key).length;
  const doneSince = (done, days, today = new Date()) => { const keys = new Set(lastDays(days, today)); return Object.values(done).filter(ts => keys.has(dkey(new Date(ts)))).length; };

  // ---------- progress ----------
  const pct = (a, b) => b ? Math.round((a / b) * 100) : 0;
  const lessonIds = (track, order, lessons) => order.filter(id => lessons[id].track === track.id);
  // Only written lessons count as learnable; outline-only modules are shown as "outline" and never as complete.
  const trackProgress = (track, MM, done) => {
    const ids = lessonIds(track, MM.order, MM.lessons);
    const topics = track.levels.reduce((n, l) => n + l.modules.reduce((m, x) => m + x.topics.length, 0), 0);
    const doneN = ids.filter(id => done[id]).length;
    return { lessons: ids.length, done: doneN, pct: ids.length ? pct(doneN, ids.length) : null, topics, written: ids.length > 0 };
  };
  const levelProgress = (track, level, MM, done) => {
    const ids = level.modules.filter(m => m.lesson).map(m => m.id);
    const doneN = ids.filter(id => done[id]).length;
    return { lessons: ids.length, done: doneN, pct: ids.length ? pct(doneN, ids.length) : null, complete: ids.length > 0 && ids.length === level.modules.length && doneN === ids.length };
  };
  const nextLesson = (MM, done, preferTrack) => {
    const open = MM.order.filter(id => !done[id]);
    return (preferTrack && open.find(id => MM.lessons[id].track === preferTrack)) || open[0] || null;
  };
  const milestones = (MM, done) => MM.tracks.flatMap(t => t.levels.map(l => ({ track: t.id, trackName: t.name, level: l.n, name: l.name, ...levelProgress(t, l, MM, done) }))).filter(m => m.lessons > 0);

  // ---------- quiz ----------
  const score = (quiz, answers) => { const correct = quiz.filter((q, i) => answers[i] === q.ans).length; return { correct, total: quiz.length, pct: pct(correct, quiz.length) }; };

  // ---------- search ----------
  const STOP = new Set("a an the of to in on for with and or is are was how what why when do does it its this that be as at by from into vs".split(" "));
  const stem = w => (w.length <= 4 || /^\d+$/.test(w)) ? w : w.replace(/ies$/, "y").replace(/(ing|ed|es|s)$/, "") || w;
  const tokens = s => (String(s || "").toLowerCase().match(/[a-z0-9][a-z0-9+#._-]*/g) || []).map(t => t.replace(/[._-]+$/, "")).filter(t => t && !STOP.has(t));
  const plain = md => String(md || "").replace(/```[\s\S]*?```/g, m => m.replace(/```\w*/g, " ")).replace(/[`*_>#|]/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");

  // One searchable doc per lesson section, interview question, exercise and outline topic.
  const buildDocs = MM => {
    const docs = [], tname = Object.fromEntries(MM.tracks.map(t => [t.id, t.name]));
    for (const L of Object.values(MM.lessons)) {
      docs.push({ type: "lesson", id: L.id, title: L.title, sub: tname[L.track], url: `#/l/${L.id}`, track: L.track, level: L.level, lesson: L.id, text: L.blurb + " " + L.objectives.join(" ") });
      L.sections.forEach((s, i) => docs.push({ type: "section", id: `${L.id}:${i}`, title: s.h, sub: L.title, url: `#/l/${L.id}?s=${i}`, track: L.track, level: L.level, lesson: L.id, text: plain(s.md) }));
      for (const q of L.interview) docs.push({ type: "interview", id: q.id, title: q.q, sub: `Interview · ${L.title}`, url: `#/practice/interview?id=${q.id}`, track: L.track, level: L.level, lesson: L.id, text: plain(q.short + " " + q.detail + " " + q.mistake + " " + q.follow.join(" ")) });
      for (const e of L.exercises) docs.push({ type: "exercise", id: e.id, title: e.title, sub: `Exercise · ${L.title}`, url: `#/practice/exercises?id=${e.id}`, track: L.track, level: L.level, lesson: L.id, text: plain(e.statement + " " + e.explain) });
    }
    for (const t of MM.tracks) for (const l of t.levels) for (const m of l.modules) for (const topic of m.topics)
      docs.push({ type: "topic", id: `${m.id}:${topic}`, title: topic, sub: `${t.name} · ${m.title}`, url: m.lesson ? `#/l/${m.id}` : `#/t/${t.id}`, track: t.id, level: l.n, lesson: m.lesson ? m.id : null, text: "" });
    return docs;
  };
  const buildIndex = docs => {
    const inv = new Map();
    docs.forEach((d, idx) => {
      for (const [text, w] of [[d.title, 8], [d.sub, 3], [d.text, 1]]) {
        for (const raw of tokens(text)) for (const t of new Set([raw, stem(raw)])) { let m = inv.get(t); if (!m) inv.set(t, m = new Map()); m.set(idx, (m.get(idx) || 0) + w); }
      }
    });
    return { docs, inv };
  };
  // filters: { track, level, type, status: "done"|"pending", saved: Set, done: {id:ts} }
  const search = (index, q, filters = {}, limit = 60) => {
    const base = tokens(q); if (!base.length) return [];
    const { docs, inv } = index, N = docs.length, scores = new Map(), hit = new Map();
    base.forEach((b, bi) => {
      const terms = new Set([b, stem(b)]);
      const keys = [];
      for (const t of terms) if (inv.has(t)) keys.push([t, 1]);
      if (b.length >= 3) for (const k of inv.keys()) if (!terms.has(k) && k.startsWith(b)) keys.push([k, .5]);
      for (const [k, kw] of keys) { const m = inv.get(k), idf = Math.log(1 + N / m.size); for (const [d, tw] of m) { scores.set(d, (scores.get(d) || 0) + Math.min(tw, 16) * idf * kw); (hit.get(d) || hit.set(d, new Set()).get(d)).add(bi); } }
    });
    const lq = String(q).toLowerCase().trim();
    let out = [...scores].filter(([d]) => hit.get(d).size === base.length).map(([d, s]) => {
      const doc = docs[d]; const title = doc.title.toLowerCase();
      return { doc, score: s + (title === lq ? 40 : title.includes(lq) ? 20 : 0) + (doc.type === "lesson" ? 4 : 0) };
    });
    const f = filters;
    out = out.filter(({ doc }) => (!f.track || doc.track === f.track) && (!f.level || doc.level === +f.level) && (!f.type || doc.type === f.type || (f.type === "lesson" && doc.type === "section"))
      && (!f.status || (f.status === "done") === !!(doc.lesson && f.done && f.done[doc.lesson])) && (!f.saved || (doc.lesson && f.saved.has(doc.lesson))));
    return out.sort((a, b) => b.score - a.score).slice(0, limit).map(r => r.doc);
  };
  // Wraps matching words in <mark>; everything else is HTML-escaped.
  const highlight = (text, q) => {
    const ts = [...new Set(tokens(q).flatMap(t => [t, stem(t)]))].filter(t => t.length >= 2).sort((a, b) => b.length - a.length);
    const safe = esc(text); if (!ts.length) return safe;
    return safe.replace(new RegExp("(" + ts.map(t => t.replace(/[.*+?^${}()|[\]\\#]/g, "\\$&")).join("|") + ")", "gi"), "<mark>$1</mark>");
  };
  const snippet = (text, q, len = 150) => {
    const t = String(text || "").replace(/\s+/g, " ").trim(); if (!t) return "";
    const low = t.toLowerCase(); let at = -1;
    for (const w of tokens(q)) { const i = low.indexOf(w); if (i >= 0 && (at < 0 || i < at)) at = i; }
    const start = Math.max(0, at < 0 ? 0 : at - 40);
    return (start ? "…" : "") + t.slice(start, start + len) + (start + len < t.length ? "…" : "");
  };

  // ---------- backup validation ----------
  // Accepts only data this app wrote; unknown lesson ids are dropped so a backup from an older build still imports.
  const sanitizeBackup = (obj, validIds) => {
    if (!obj || typeof obj !== "object" || obj.app !== "mobile-mastery" || !obj.data || typeof obj.data !== "object") throw new Error("This is not a Mobile Mastery backup");
    const d = obj.data, ok = id => validIds.has(id);
    const num = v => Number.isFinite(+v) ? +v : 0;
    const pickMap = (m, f) => Object.fromEntries(Object.entries(m && typeof m === "object" ? m : {}).filter(([k]) => f(k)));
    const s = d.settings && typeof d.settings === "object" ? d.settings : {};
    return {
      settings: { theme: ["system", "light", "dark"].includes(s.theme) ? s.theme : "system", daily: Math.min(10, Math.max(1, num(s.daily) || 1)), weekly: Math.min(50, Math.max(1, num(s.weekly) || 5)), focus: ["flutter", "rn", "swift"].includes(s.focus) ? s.focus : "flutter" },
      done: Object.fromEntries(Object.entries(pickMap(d.done, ok)).map(([k, v]) => [k, num(v)])),
      saved: (Array.isArray(d.saved) ? d.saved : []).filter(ok),
      recent: (Array.isArray(d.recent) ? d.recent : []).filter(ok).slice(0, 12),
      notes: Object.fromEntries(Object.entries(pickMap(d.notes, ok)).map(([k, v]) => [k, { t: String(v && v.t || "").slice(0, 20000), at: num(v && v.at) }]).filter(([, v]) => v.t)),
      quiz: Object.fromEntries(Object.entries(pickMap(d.quiz, ok)).map(([k, v]) => [k, { best: num(v && v.best), last: num(v && v.last), runs: num(v && v.runs), at: num(v && v.at) }])),
      ex: pickMap(d.ex, k => ok(k.split("-e")[0])), iq: pickMap(d.iq, k => ok(k.split("-i")[0])),
      act: Object.fromEntries(Object.entries(d.act && typeof d.act === "object" ? d.act : {}).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && num(v) > 0).map(([k, v]) => [k, num(v)])),
      hist: (Array.isArray(d.hist) ? d.hist : []).filter(h => h && ok(h.id) && typeof h.k === "string").slice(0, 200).map(h => ({ k: h.k.slice(0, 20), id: h.id, at: num(h.at) })),
    };
  };

  return { esc, dkey, addDays, streak, bestStreak, lastDays, doneOn, doneSince, pct, trackProgress, levelProgress, nextLesson, milestones, score, tokens, stem, buildDocs, buildIndex, search, highlight, snippet, sanitizeBackup };
})();
