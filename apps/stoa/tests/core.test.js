// Unit tests for Stoa's pure logic. Run: node --test apps/stoa/tests/*.test.js
const test = require("node:test"), assert = require("node:assert/strict");
require("../js/core.js");
const C = globalThis.StoaCore;

test("date helpers are DST-safe and validate", () => {
  assert.equal(C.addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(C.addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(C.daysBetween("2026-03-07", "2026-03-09"), 2);
  assert.equal(C.daysBetween("2026-11-01", "2026-11-02"), 1); // across a US DST change
  assert.ok(C.valid("2026-12-18")); assert.ok(!C.valid("2026-02-30")); assert.ok(!C.valid("18-12-2026")); assert.ok(!C.valid(null));
  assert.equal(C.longDate("2026-12-18"), "Friday, 18 Dec 2026");
});

test("esc escapes html", () => { assert.equal(C.esc(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;"); assert.equal(C.esc(null), ""); });

test("daily pick is stable within a day and moves across days", () => {
  const arr = Array.from({ length: 40 }, (_, i) => i);
  assert.equal(C.pick(arr, "2026-12-18"), C.pick(arr, "2026-12-18"));
  const seen = new Set(Array.from({ length: 40 }, (_, i) => C.pick(arr, C.addDays("2026-01-01", i))));
  assert.equal(seen.size, 40); // 7 is coprime with 40, so a full cycle shows every item once
  assert.equal(C.pick([], "2026-12-18"), undefined);
  assert.ok(C.pickIndex(5, "2020-01-01") >= 0 && C.pickIndex(5, "2020-01-01") < 5);
});

const path = [{ id: "a", lessons: [{ id: "1-1" }, { id: "1-2" }] }, { id: "b", lessons: [{ id: "2-1" }] }];
test("progress and next lesson", () => {
  assert.deepEqual(C.progress({}, path).mods.map(m => m.done), [0, 0]);
  const p = C.progress({ "1-1": 1, "1-2": 1 }, path);
  assert.equal(p.done, 2); assert.equal(p.total, 3); assert.ok(p.mods[0].complete && !p.mods[1].complete);
  assert.equal(C.nextLesson({ "1-1": 1 }, path).id, "1-2");
  assert.equal(C.nextLesson({ "1-1": 1, "1-2": 1, "2-1": 1 }, path), null);
});

test("streak counts consecutive active days, allows today to be empty", () => {
  const act = { intent: "x" };
  const days = { "2026-12-15": act, "2026-12-16": act, "2026-12-17": act };
  assert.equal(C.streak(days, "2026-12-18"), 3);          // today not started yet: streak still alive
  days["2026-12-18"] = act; assert.equal(C.streak(days, "2026-12-18"), 4);
  assert.equal(C.streak(days, "2026-12-25"), 0);           // a missed day breaks it
  assert.equal(C.streak({ "2026-12-18": {} }, "2026-12-18"), 0); // an empty day is not activity
  assert.equal(C.bestStreak({ "2026-01-01": act, "2026-01-02": act, "2026-01-04": act, "2026-01-05": act, "2026-01-06": act }), 3);
});

test("virtue averages ignore invalid and missing ratings", () => {
  const days = { "2026-12-18": { review: { rate: { wisdom: 4, courage: 2 } } }, "2026-12-17": { review: { rate: { wisdom: 2, justice: 9 } } }, "2026-12-01": { review: { rate: { wisdom: 5 } } } };
  const r = C.virtueAverages(days, "2026-12-18", 7);
  assert.equal(r.avg.wisdom, 3); assert.equal(r.avg.courage, 2); assert.equal(r.avg.justice, 0); assert.equal(r.days, 2);
});

test("rank grows with points", () => {
  assert.equal(C.rank(0).level, 1); assert.ok(C.rank(0).next > 0);
  assert.equal(C.rank(70).title, "Steady Hand"); assert.equal(C.rank(9999).next, 0);
  const p = C.points({ done: { a: 1, b: 1 }, days: { x: { intent: "i" } }, entries: { reframes: [1, 2] }, discomfort: { cold: ["d1"] } });
  assert.equal(p, 6 + 2 + 2 + 1);
});

test("life weeks", () => {
  const w = C.lifeWeeks("2000-01-01", "2026-01-01");
  assert.equal(w.age, 26); assert.equal(w.total, 4680); assert.equal(w.left, w.total - w.lived); assert.ok(w.lived > 1350 && w.lived < 1380);
  assert.equal(C.lifeWeeks("2030-01-01", "2026-01-01"), null); assert.equal(C.lifeWeeks("bad", "2026-01-01"), null);
  assert.equal(C.lifeWeeks("1900-01-01", "2026-01-01").lived, 4680); // capped at the nominal lifespan
});

test("search ranks title hits and requires every term", () => {
  const items = [{ title: "Anger", text: "a brief madness", id: 1 }, { title: "Fear", text: "anger and fear", id: 2 }, { title: "Time", text: "nothing", id: 3 }];
  const r = C.search(items, "anger"); assert.deepEqual(r.map(x => x.id), [1, 2]);
  assert.deepEqual(C.search(items, "anger fear").map(x => x.id), [2]);
  assert.deepEqual(C.search(items, "a"), []); assert.deepEqual(C.search(items, ""), []);
});

test("backup sanitising drops junk and keeps good data", () => {
  assert.equal(C.sanitizeBackup(null), null); assert.equal(C.sanitizeBackup([]), null);
  const out = C.sanitizeBackup({ theme: "neon", scale: 3, name: "x".repeat(99), dob: "2026-02-30", done: { "1-1": 5, evil: 1 }, bm: ["L:1-1", 5], notes: { "1-1": "ok", "../x": "no" },
    days: { "2026-12-18": { virtue: "courage", intent: "go", review: { well: "w", rate: { wisdom: 9, courage: 3 } }, stops: 500 }, bogus: { intent: "x" } },
    entries: { reframes: [{ id: "e1", ts: 1, v: { event: "e", "bad key!": "z" } }, null], other: [1] }, controls: [{ text: "t", bucket: "zzz" }, { nope: 1 }], discomfort: { cold: ["2026-12-18", "nope"], "BAD": ["2026-12-18"] }, charter: { who: "me", "x y": "no" } });
  assert.equal(out.theme, "dark"); assert.equal(out.scale, 1); assert.equal(out.name.length, 40); assert.equal(out.dob, "");
  assert.deepEqual(Object.keys(out.done), ["1-1"]); assert.deepEqual(out.bm, ["L:1-1"]); assert.deepEqual(Object.keys(out.notes), ["1-1"]);
  assert.deepEqual(Object.keys(out.days), ["2026-12-18"]); assert.equal(out.days["2026-12-18"].review.rate.wisdom, undefined); assert.equal(out.days["2026-12-18"].review.rate.courage, 3); assert.equal(out.days["2026-12-18"].stops, 99);
  assert.equal(out.entries.reframes.length, 1); assert.deepEqual(Object.keys(out.entries.reframes[0].v), ["event"]); assert.equal(out.entries.other, undefined);
  assert.equal(out.controls.length, 1); assert.equal(out.controls[0].bucket, "mine");
  assert.deepEqual(out.discomfort, { cold: ["2026-12-18"] }); assert.deepEqual(out.charter, { who: "me" });
});
