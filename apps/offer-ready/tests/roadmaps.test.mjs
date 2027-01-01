// Every topic on every roadmap opens a question or chapter that exists.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInContext(readFileSync(new URL("../js/content.js", import.meta.url), "utf8"), vm.createContext({ window }));
const C = window.OR_CONTENT;
const pages = new Set([...C.questions.map(q => `#/q/${q.id}`), ...C.chapters.map(c => `#/c/${c.id}`)]);

test("each module has a roadmap and every topic leads to a real page", () => {
  let n = 0;
  for (const m of C.modules) {
    const stops = C.roadmaps[m.id];
    assert.ok(stops && stops.length >= 5, m.id);
    for (const s of stops) {
      assert.ok(pages.has(`#/c/${s.ch}`), `${m.id} › ${s.t}`);
      for (const [label, href] of [...s.must, ...s.deep]) { n++; assert.ok(pages.has(href), `${m.id} › ${label} → ${href}`); }
    }
  }
  assert.ok(n > 350);
});

test("the first chapter of each module carries the roadmap", () => {
  for (const m of C.modules) assert.ok(C.chapters.some(c => c.module === m.id && c.intro.includes(`data-rm="${m.id}"`)), m.id);
});
