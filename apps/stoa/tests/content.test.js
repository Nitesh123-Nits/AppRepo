// Content integrity for the library: ids, shelves, links, illustrations, quotes. Run: node --test apps/stoa/tests/*.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const dir = path.join(__dirname, "..", "js");
for (const f of ["path1", "path2", "path3", "situations", "library", "ch-stoic", "ch-philosophy", "ch-people", "ch-power", "ch-mind", "library2", "data"]) require(path.join(dir, f + ".js"));
const D = globalThis.STOA, L = D.lib;
const src = ["art.js", "art2.js"].map(f => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
const scenes = new Set([...src.matchAll(/^    (\w+)\(id\) \{/gm)].map(m => m[1])); scenes.add("hero");
const words = s => String(s).trim().split(/\s+/).length;

test("chapter ids are unique and every shelf is populated", () => {
  assert.equal(new Set(L.chapters.map(c => c.id)).size, L.chapters.length);
  assert.deepEqual(L.shelves.map(s => s.id), ["stoic", "stoicdepth", "philosophies", "people", "power", "mind", "wealth", "moment"]);
  assert.equal(L.shelves.reduce((n, s) => n + s.count, 0), L.chapters.length);
  for (const s of L.shelves) { assert.ok(s.count >= 6, s.id); assert.ok(scenes.has(s.art), "shelf art " + s.art); assert.ok(s.blurb && s.tag); }
  assert.equal(L.shelfById.stoic.groups.length, 12);
});

test("every chapter has the fields the reader needs", () => {
  for (const c of L.chapters) {
    assert.ok(c.t && c.sub && c.body.length >= 4, c.id);
    assert.ok(scenes.has(c.art), `${c.id} art ${c.art}`);
    assert.ok(L.shelfById[c.shelf], c.id);
    assert.ok(c.body.every(p => typeof p === "string" && p.length > 2), c.id + " body");
  }
});

test("long-form chapters are genuinely detailed", () => {
  const long = L.chapters.filter(c => !["stoic", "moment"].includes(c.shelf));
  assert.equal(long.length, 58);
  for (const c of long) {
    const w = words(c.body.join(" "));
    assert.ok(w >= 300, `${c.id} has only ${w} words`);
    assert.ok(c.body.filter(p => p.startsWith("## ")).length >= 2, c.id + " has subheadings");
    assert.ok(c.pts.length >= 3 && c.pts.length <= 5, c.id + " key ideas");
    assert.ok(c.real && c.real.length > 60, c.id + " in real life");
  }
  assert.ok(L.chapters.reduce((n, c) => n + words(c.body.join(" ")), 0) > 27000);
});

test("every chapter that has a quote has a complete one", () => {
  for (const c of L.chapters) if (c.q) { assert.ok(c.q.t && c.q.by && c.q.ref, c.id); assert.ok(words(c.q.t) <= 40, c.id + " quote length"); }
  for (const c of L.chapters.filter(c => !["moment"].includes(c.shelf))) assert.ok(c.q, c.id + " has a quote");
});

test("stoic course is 12 modules of 4 lessons", () => {
  assert.equal(D.path.length, 12); assert.ok(D.path.every(m => m.lessons.length === 4)); assert.equal(L.shelfById.stoic.ids.length, 48);
  for (const g of L.shelfById.stoic.groups) assert.equal(g.ids.length, 4);
});

test("situations link to real lessons and have all sections", () => {
  assert.equal(new Set(D.situations.map(s => s.id)).size, D.situations.length);
  for (const s of D.situations) { assert.ok(L.byId[s.lesson], s.id); assert.equal(s.steps.length, 3, s.id); assert.ok(s.feel && s.move && s.say && s.avoid, s.id); }
  for (const c of L.chapters.filter(c => c.shelf === "moment")) assert.ok(!c.link || L.byId[c.link], c.id);
});

test("quote cards are unique, categorised and drawn from known scenes", () => {
  assert.ok(L.quotes.length >= 160); assert.equal(new Set(L.quotes.map(q => q.id)).size, L.quotes.length);
  const cats = new Set(L.cats.map(c => c.id)); cats.delete("all");
  for (const q of L.quotes) { assert.ok(q.t && q.by && q.ref, q.id); assert.ok(cats.has(q.c), q.id + " category " + q.c); }
  for (const c of cats) { assert.ok(L.quotes.filter(q => q.c === c).length >= 7, c); for (const a of L.catArt[c]) assert.ok(scenes.has(a), "catArt " + a); }
  assert.equal(new Set(L.quotes.map(q => q.t.toLowerCase())).size, L.quotes.length);
});

test("thinkers, glossary and reading list are complete", () => {
  assert.ok(D.people.length >= 28); assert.equal(new Set(D.people.map(p => p.id)).size, D.people.length);
  for (const p of D.people) { assert.ok(p.name && p.dates && p.role && p.line && p.story.length > 120 && p.ideas.length >= 3 && p.learn && p.read && p.bust, p.id); }
  assert.ok(D.glossary.length >= 65); assert.equal(new Set(D.glossary.map(g => g.w)).size, D.glossary.length); assert.ok(D.glossary.every(g => g.w && g.d));
  assert.ok(D.reading.primary.length >= 6 && D.reading.modern.length >= 4 && D.reading.more.length >= 15);
});

test("no em dashes or placeholder text in content", () => {
  const all = JSON.stringify([D.path, D.situations, D.ch, D.people, D.glossary, D.quotes, D.quotes2, D.reading]);
  assert.ok(!all.includes("\u2014"), "em dash found"); assert.ok(!/lorem|\bTODO\b|\bTBD\b|XXX/i.test(all));
});
