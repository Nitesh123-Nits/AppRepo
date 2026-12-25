// Unit tests for Mobile Mastery's pure helpers. Run: node --test apps/mobile-mastery/tests/*.test.js
const test = require("node:test"), assert = require("node:assert/strict");
require("../js/core.js");
const C = globalThis.MMCore;

const day = (y, m, d) => new Date(y, m - 1, d, 12);
const MM = {
  tracks: [
    { id: "a", name: "Track A", levels: [
      { n: 1, name: "One", modules: [{ id: "a1", title: "A1", lesson: true, topics: ["Widgets", "Layout"] }, { id: "a2", title: "A2", lesson: true, topics: ["State"] }] },
      { n: 2, name: "Two", modules: [{ id: "a3", title: "A3", lesson: true, topics: ["Isolates"] }, { id: "a4", title: "A4", lesson: false, topics: ["Outline only"] }] }] },
    { id: "b", name: "Track B", levels: [{ n: 1, name: "One", modules: [{ id: "b1", title: "B1", lesson: false, topics: ["Hooks"] }] }] },
  ],
  order: ["a1", "a2", "a3"],
  lessons: {
    a1: { id: "a1", track: "a", level: 1, title: "Widgets and layout", blurb: "How widgets compose", objectives: ["Compose widgets"], sections: [{ h: "Row and Column", md: "A `Row` lays out children horizontally. <script>alert(1)</script>" }], interview: [{ id: "a1-i1", q: "What is a widget?", short: "A description of UI", detail: "Immutable configuration", mistake: "Thinking it is a view", follow: ["Element?"] }], exercises: [{ id: "a1-e1", title: "Build a card", statement: "Use Column", explain: "Because" }], quiz: [] },
    a2: { id: "a2", track: "a", level: 1, title: "State management", blurb: "setState and Riverpod", objectives: ["Pick a state tool"], sections: [{ h: "setState", md: "Rebuilds the subtree." }], interview: [], exercises: [], quiz: [] },
    a3: { id: "a3", track: "a", level: 2, title: "Isolates", blurb: "Parallel work", objectives: ["Use isolates"], sections: [{ h: "Spawning", md: "Isolate.run moves work off the UI thread." }], interview: [], exercises: [], quiz: [] },
  },
};

test("esc escapes html and tolerates null", () => {
  assert.equal(C.esc(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
  assert.equal(C.esc(null), ""); assert.equal(C.esc(0), "0");
});

test("streak counts consecutive days ending today or yesterday", () => {
  const act = { "2026-12-23": 1, "2026-12-24": 2, "2026-12-25": 1 };
  assert.equal(C.streak(act, day(2026, 12, 25)), 3);
  assert.equal(C.streak({ "2026-12-23": 1, "2026-12-24": 1 }, day(2026, 12, 25)), 2, "today still empty keeps yesterday's streak");
  assert.equal(C.streak({ "2026-12-20": 1 }, day(2026, 12, 25)), 0, "a gap breaks it");
  assert.equal(C.streak({}, day(2026, 12, 25)), 0);
});

test("bestStreak finds the longest run across month boundaries", () => {
  const act = { "2026-11-29": 1, "2026-11-30": 1, "2026-12-01": 1, "2026-12-02": 1, "2026-12-10": 1, "2026-12-11": 1 };
  assert.equal(C.bestStreak(act), 4); assert.equal(C.bestStreak({}), 0);
});

test("lastDays and doneSince use local calendar days", () => {
  assert.deepEqual(C.lastDays(3, day(2026, 1, 1)), ["2025-12-30", "2025-12-31", "2026-01-01"]);
  const done = { a1: day(2026, 12, 25).getTime(), a2: day(2026, 12, 20).getTime(), a3: day(2026, 12, 10).getTime() };
  assert.equal(C.doneSince(done, 7, day(2026, 12, 25)), 2);
  assert.equal(C.doneOn(done, "2026-12-25"), 1);
});

test("trackProgress counts only written lessons and never reports progress for outline-only tracks", () => {
  const a = C.trackProgress(MM.tracks[0], MM, { a1: 1 }), b = C.trackProgress(MM.tracks[1], MM, {});
  assert.deepEqual([a.lessons, a.done, a.pct, a.topics, a.written], [3, 1, 33, 5, true]);
  assert.equal(b.pct, null); assert.equal(b.written, false); assert.equal(b.topics, 1);
});

test("milestones are earned only when every module of a level is a finished lesson", () => {
  const m = C.milestones(MM, { a1: 1, a2: 1, a3: 1 });
  assert.equal(m.find(x => x.track === "a" && x.level === 1).complete, true);
  assert.equal(m.find(x => x.track === "a" && x.level === 2).complete, false, "level 2 has an outline-only module");
  assert.equal(m.some(x => x.track === "b"), false, "outline-only tracks have no milestones");
});

test("nextLesson prefers the focus track, then the first open lesson, then null", () => {
  assert.equal(C.nextLesson(MM, { a1: 1 }, "a"), "a2");
  assert.equal(C.nextLesson(MM, {}, "b"), "a1", "no lessons in b falls back to the first open lesson");
  assert.equal(C.nextLesson(MM, { a1: 1, a2: 1, a3: 1 }, "a"), null);
});

test("score counts correct answers", () => {
  const quiz = [{ ans: 1 }, { ans: 0 }, { ans: 2 }];
  assert.deepEqual(C.score(quiz, [1, 0, 0]), { correct: 2, total: 3, pct: 67 });
  assert.deepEqual(C.score(quiz, []), { correct: 0, total: 3, pct: 0 });
});

test("search ranks titles first, matches prefixes, requires every term and applies filters", () => {
  const idx = C.buildIndex(C.buildDocs(MM));
  assert.equal(C.search(idx, "isolates")[0].lesson, "a3");
  assert.ok(C.search(idx, "widg").some(d => d.lesson === "a1"), "prefix match");
  assert.equal(C.search(idx, "widgets zzzzqq").length, 0, "every term must match");
  assert.equal(C.search(idx, "").length, 0);
  assert.ok(C.search(idx, "widget", { type: "interview" }).every(d => d.type === "interview"));
  assert.ok(C.search(idx, "state", { track: "b" }).length === 0);
  assert.ok(C.search(idx, "isolates", { status: "done", done: { a3: 1 } }).length > 0);
  assert.equal(C.search(idx, "isolates", { status: "pending", done: { a3: 1 } }).length, 0);
  assert.ok(C.search(idx, "isolates", { saved: new Set(["a3"]) }).length > 0);
  assert.equal(C.search(idx, "isolates", { saved: new Set(["a1"]) }).length, 0);
  assert.ok(C.search(idx, "hooks").some(d => d.type === "topic" && d.track === "b"), "outline topics are searchable");
});

test("highlight marks matches and escapes everything else", () => {
  assert.equal(C.highlight("Use a Row <b>", "row"), "Use a <mark>Row</mark> &lt;b&gt;");
  assert.equal(C.highlight("<script>", "xyzzy"), "&lt;script&gt;");
  assert.equal(C.highlight("C++ and c#", "c++"), "<mark>C++</mark> and c#");
});

test("snippet centres on the first match and trims", () => {
  const s = C.snippet("x ".repeat(200) + "needle here " + "y ".repeat(200), "needle", 60);
  assert.ok(s.includes("needle") && s.startsWith("…") && s.endsWith("…"));
  assert.equal(C.snippet("", "a"), "");
});

test("sanitizeBackup rejects foreign files and drops unknown ids and bad values", () => {
  const ids = new Set(["a1", "a2"]);
  assert.throws(() => C.sanitizeBackup({ app: "paisa", data: {} }, ids), /not a Mobile Mastery backup/);
  assert.throws(() => C.sanitizeBackup(null, ids));
  const s = C.sanitizeBackup({ app: "mobile-mastery", data: {
    settings: { theme: "purple", daily: 99, weekly: 0, focus: "cobol" }, done: { a1: 5, zz: 1 }, saved: ["a1", "nope"], recent: ["a2", "x"],
    notes: { a1: { t: "hello", at: 1 }, a2: { t: "", at: 1 }, bad: { t: "x" } }, quiz: { a1: { best: 80, last: 60, runs: 2, at: 3 }, q: {} },
    ex: { "a1-e1": 1, "zz-e1": 1 }, iq: { "a1-i1": 1, "zz-i1": 1 }, act: { "2026-12-25": 2, "not-a-date": 3, "2026-12-24": 0 }, hist: [{ k: "done", id: "a1", at: 1 }, { k: "done", id: "zz", at: 1 }, null],
  } }, ids);
  assert.deepEqual(s.settings, { theme: "system", daily: 10, weekly: 5, focus: "flutter" });
  assert.deepEqual(Object.keys(s.done), ["a1"]); assert.deepEqual(s.saved, ["a1"]); assert.deepEqual(s.recent, ["a2"]);
  assert.deepEqual(Object.keys(s.notes), ["a1"]); assert.deepEqual(Object.keys(s.quiz), ["a1"]);
  assert.deepEqual(Object.keys(s.ex), ["a1-e1"]); assert.deepEqual(Object.keys(s.iq), ["a1-i1"]);
  assert.deepEqual(s.act, { "2026-12-25": 2 }); assert.equal(s.hist.length, 1);
});
