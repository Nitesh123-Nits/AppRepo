// The DSA sheets the UI relies on: sizes, links and LeetCode metadata.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
for (const f of ["content", "sheets"]) vm.runInContext(readFileSync(new URL(`../js/${f}.js`, import.meta.url), "utf8"), vm.createContext({ window }));
const { lc, sheets } = window.OR_SHEETS, C = window.OR_CONTENT;
const items = id => sheets.find(s => s.id === id).groups.flatMap(g => g.items);

test("the four sheets are complete", () => {
  assert.deepEqual([...sheets.map(s => [s.id, items(s.id).length].join(":"))], ["special:130", "babbar:448", "striver:402", "neetcode:150"]);
  assert.equal(items("neetcode").filter(i => i.s).length, 75);
});

test("every problem has a working-shaped link and a title", () => {
  for (const s of sheets) for (const it of items(s.id)) {
    assert.ok(it.lc || it.u, `${s.id}: ${it.t}`);
    assert.ok(it.t || lc[it.lc][1]);
    if (it.lc) assert.ok(lc[it.lc][0] > 0 && ["Easy", "Medium", "Hard"].includes(lc[it.lc][2]), it.lc);
  }
});

test("the special sheet has no repeats and gives a key idea for each problem", () => {
  const sp = items("special");
  assert.equal(new Set(sp.map(i => i.lc)).size, sp.length);
  assert.ok(sp.every(i => i.n && i.n.length > 15));
});

test("LeetCode numbers and difficulty agree with the app's own problems", () => {
  for (const q of C.questions) if (q.leetcode && lc[q.leetcode]) {
    if (q.lc) assert.equal(lc[q.leetcode][0], q.lc, q.leetcode);
    assert.equal(lc[q.leetcode][2], q.level, q.leetcode);
  }
});
