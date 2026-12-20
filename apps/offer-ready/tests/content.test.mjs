// Integrity checks on the generated content bundle that the UI relies on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInContext(readFileSync(new URL("../js/content.js", import.meta.url), "utf8"), vm.createContext({ window }));
const C = window.OR_CONTENT;

test("every module has chapters and questions", () => {
  assert.equal(C.modules.length, 11);
  for (const m of C.modules) {
    assert.ok(m.chapters.length > 0, m.id);
    assert.ok(C.questions.some(q => q.module === m.id), m.id);
  }
});

test("every question has a quick answer and every DSA problem has a Java solution", () => {
  for (const q of C.questions) {
    assert.ok(q.sections.some(s => s.k === "quick"), q.id);
    if (q.type === "problem") assert.ok(q.sections.some(s => s.k === "code" && s.h.includes("class")), q.id);
  }
});

test("preparation lists are nested and sized as labelled", () => {
  const list = id => C.lists.find(l => l.id === id).ids;
  assert.equal(list("top50").length, 50);
  assert.equal(list("top75").length, 75);
  for (const id of list("top50")) assert.ok(list("top75").includes(id), id);
});

test("company practice sets reference existing questions and are not marked verified", () => {
  const ids = new Set(C.questions.map(q => q.id));
  assert.equal(C.companies.length, 18);
  for (const co of C.companies) for (const p of co.practice) assert.ok(ids.has(p), `${co.id}: ${p}`);
  assert.ok(C.questions.every(q => q.companies.length === 0 || q.source), "verified company tags need a source");
});

test("all 25 LLD problems, 25 HLD problems and 25 production scenarios are present", () => {
  const count = (m, t) => C.questions.filter(q => q.module === m && q.type === t).length;
  assert.equal(count("lld", "design"), 25);
  assert.equal(count("hld", "design"), 25);
  assert.equal(count("production", "scenario"), 25);
});

test("every DSA problem links to its LeetCode page", () => {
  for (const q of C.questions.filter(q => q.module === "dsa" && q.type === "problem")) assert.match(q.leetcode || "", /^[a-z0-9]+(-[a-z0-9]+)*$/, q.id);
});

test("building blocks chapter covers every category and illustrations are inlined", () => {
  const ch = C.chapters.find(c => c.id === "system-design-building-blocks");
  assert.ok(ch, "chapter exists");
  assert.equal(ch.questions.length, 14);
  const html = C.questions.map(q => q.sections.map(s => s.h).join("")).join("") + C.chapters.map(c => c.intro).join("");
  assert.ok((html.match(/<figure class="illus"><svg class="il"/g) || []).length >= 70);
  assert.ok(!html.includes("illus:"), "no unresolved illustration references");
});
