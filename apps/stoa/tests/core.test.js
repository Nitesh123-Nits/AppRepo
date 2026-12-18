// Unit tests for Stoa's pure helpers. Run: node --test apps/stoa/tests/*.test.js
const test = require("node:test"), assert = require("node:assert/strict");
require("../js/core.js");
const C = globalThis.StoaCore;

test("esc escapes html and tolerates null", () => {
  assert.equal(C.esc(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;"); assert.equal(C.esc(null), ""); assert.equal(C.esc(0), "0");
});

test("dkey formats local dates with padding", () => { assert.equal(C.dkey(new Date(2026, 0, 5)), "2026-01-05"); assert.equal(C.dkey(new Date(2026, 11, 18)), "2026-12-18"); });

test("daily pick is stable within a day and cycles through a list", () => {
  const arr = Array.from({ length: 40 }, (_, i) => i);
  assert.equal(C.pick(arr, "2026-12-18"), C.pick(arr, "2026-12-18"));
  const seen = new Set(); for (let i = 0; i < 40; i++) seen.add(C.pick(arr, `2026-${String(Math.floor(i / 28) + 1).padStart(2, "0")}-${String(i % 28 + 1).padStart(2, "0")}`));
  assert.ok(seen.size > 20, "a month of days shows many different items");
  assert.equal(C.pick([], "2026-12-18"), undefined);
  for (const n of [1, 5, 165]) { const i = C.pickIndex(n, "2020-02-29", 3); assert.ok(i >= 0 && i < n); }
  assert.notEqual(C.pickIndex(165, "2026-12-18", 0), C.pickIndex(165, "2026-12-19", 0));
});

test("day numbers are DST-safe (UTC based)", () => { assert.equal(C.dayNumber("2026-03-09") - C.dayNumber("2026-03-08"), 1); assert.equal(C.dayNumber("2026-11-02") - C.dayNumber("2026-11-01"), 1); });

test("reading time rounds and never drops below one minute", () => {
  assert.equal(C.readMins(["word ".repeat(10)]), 1); assert.equal(C.readMins(["word ".repeat(400)]), 2); assert.equal(C.readMins([]), 1); assert.equal(C.words("  a  b c "), 3);
});

test("search ranks title hits first and needs every term", () => {
  const items = [{ title: "Anger", text: "a brief madness", id: 1 }, { title: "Fear", text: "anger and fear", id: 2 }, { title: "Time", text: "nothing", id: 3 }];
  assert.deepEqual(C.search(items, "anger").map(x => x.id), [1, 2]);
  assert.deepEqual(C.search(items, "anger fear").map(x => x.id), [2]);
  assert.deepEqual(C.search(items, "a"), []); assert.deepEqual(C.search(items, ""), []); assert.deepEqual(C.search(items, "ANGER").map(x => x.id), [1, 2]);
  assert.equal(C.search(Array.from({ length: 100 }, (_, i) => ({ title: "x" + i, text: "anger" })), "anger", 5).length, 5);
});

test("prefs sanitising keeps good values and drops junk", () => {
  assert.deepEqual(C.prefs(null), { v: 2, theme: "dark", scale: 1, bm: [], last: "" });
  const p = C.prefs({ theme: "neon", scale: 7, bm: ["p1", "p1", "bad id!", 5, "1-1"], last: "../x" });
  assert.equal(p.theme, "dark"); assert.equal(p.scale, 1); assert.deepEqual(p.bm, ["p1", "1-1"]); assert.equal(p.last, "");
  assert.equal(C.prefs({ theme: "light", scale: 1.25, last: "m-angry" }).last, "m-angry"); assert.equal(C.prefs({ theme: "system" }).theme, "system");
  assert.equal(C.prefs({ bm: Array.from({ length: 900 }, (_, i) => "c" + i) }).bm.length, 500);
});
