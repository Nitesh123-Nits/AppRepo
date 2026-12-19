// Unit tests for the local store (spaced repetition, status rules, backup round trip).
// Run: node --test apps/offer-ready/tests
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function loadStore() {
  const mem = new Map();
  const window = {};
  const ctx = vm.createContext({
    window, console, setTimeout: (f) => f(), clearTimeout() {}, Date, JSON, Math, Object, Set, fetch: undefined,
    localStorage: { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) },
  });
  vm.runInContext(readFileSync(new URL("../js/store.js", import.meta.url), "utf8"), ctx);
  return window.ORStore;
}
const daysFromToday = d => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };

test("a missed answer is due tomorrow and needs revision", () => {
  const S = loadStore();
  const it = S.review("two-sum", 1);
  assert.equal(it.s, "rev");
  assert.equal(it.srs.due, daysFromToday(1));
  assert.equal(it.srs.lapses, 1);
});

test("good answers grow the interval; nailed grows it faster", () => {
  const S = loadStore();
  S.review("a", 3); const g2 = S.review("a", 3);
  S.review("b", 4); const n2 = S.review("b", 4);
  assert.equal(g2.s, "done");
  assert.ok(n2.srs.ivl > g2.srs.ivl, `nailed ${n2.srs.ivl} should exceed good ${g2.srs.ivl}`);
  assert.equal(S.isDue("a"), false);
});

test("marking for revision schedules it for today", () => {
  const S = loadStore();
  S.setStatus("lru-cache", "rev");
  assert.equal(S.isDue("lru-cache"), true);
});

test("mock results feed the schedule and history", () => {
  const S = loadStore();
  S.addMock({ id: "m1", at: Date.now(), kind: "dsa", results: [{ id: "3sum", rating: 2 }, { id: "two-sum", rating: 4 }] });
  assert.equal(S.db.mocks.length, 1);
  assert.equal(S.item("3sum").s, "rev");
  assert.equal(S.item("two-sum").s, "done");
});

test("backup export/import round trip keeps progress but never the token", () => {
  const S = loadStore();
  S.patch("two-sum", { s: "done", bm: true, note: "hash map complement" });
  S.db.settings.token = "secret-token";
  const backup = S.exportJson();
  assert.ok(!backup.includes("secret-token"));
  S.reset();
  assert.equal(S.item("two-sum").s, undefined);
  S.importJson(backup);
  assert.equal(S.item("two-sum").note, "hash map complement");
  assert.throws(() => S.importJson('{"app":"other"}'));
});
