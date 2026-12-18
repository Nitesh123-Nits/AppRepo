// Content integrity: every lesson, link, tool and illustration reference must resolve. Run: node --test apps/stoa/tests/*.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const dir = path.join(__dirname, "..", "js");
for (const f of ["path1", "path2", "path3", "situations", "library", "tools"]) require(path.join(dir, f + ".js"));
const D = globalThis.STOA;
const art = fs.readFileSync(path.join(dir, "art.js"), "utf8");
const sceneNames = new Set([...art.matchAll(/^    (\w+)\(id\) \{/gm)].map(m => m[1]));
const iconNames = new Set([...art.matchAll(/^    (\w+): '</gm)].map(m => m[1]));
const lessons = D.path.flatMap(m => m.lessons);

test("12 modules with 4 lessons each and unique ids", () => {
  assert.equal(D.path.length, 12); assert.ok(D.path.every(m => m.lessons.length === 4));
  assert.equal(new Set(lessons.map(l => l.id)).size, lessons.length); assert.equal(new Set(D.path.map(m => m.id)).size, 12);
  D.path.forEach((m, i) => { assert.equal(m.n, i + 1); m.lessons.forEach((l, j) => assert.equal(l.id, `${m.n}-${j + 1}`)); });
});

test("every lesson is complete, with a quote and a reference", () => {
  for (const l of lessons) {
    assert.ok(l.t && l.idea && l.do && l.ask, l.id);
    assert.ok(l.body.length >= 3 && l.body.every(p => p.length > 80), l.id + " body");
    assert.ok(l.q.t && l.q.by && l.q.ref, l.id + " quote");
    assert.ok(l.q.t.split(/\s+/).length <= 40, l.id + " quote is a short paraphrase");
  }
});

test("scenes and icons referenced by content exist", () => {
  for (const m of D.path) assert.ok(sceneNames.has(m.art), "scene " + m.art);
  for (const s of D.situations) assert.ok(iconNames.has(s.icon), "icon " + s.icon);
  for (const t of D.tools) assert.ok(iconNames.has(t.icon), "icon " + t.icon);
  for (const n of ["sun", "path", "sos", "practice", "library", "gear", "search", "check", "chevron", "back", "bookmark", "quote", "download", "upload", "trash", "flag", "lens", "book", "star", "wave"]) assert.ok(iconNames.has(n), "icon " + n);
});

test("situations and tools link to real lessons", () => {
  const ids = new Set(lessons.map(l => l.id));
  assert.equal(new Set(D.situations.map(s => s.id)).size, D.situations.length);
  for (const s of D.situations) { assert.ok(ids.has(s.lesson), s.id); assert.equal(s.steps.length, 3, s.id); assert.ok(s.feel && s.move && s.say && s.avoid, s.id); }
  for (const t of D.tools) assert.ok(ids.has(t.lesson), t.id);
});

test("tools are well formed", () => {
  assert.equal(new Set(D.tools.map(t => t.id)).size, D.tools.length);
  for (const t of D.tools) {
    assert.ok(["guided", "form", "custom"].includes(t.kind), t.id);
    if (t.kind === "guided") assert.ok(t.steps.length >= 3 && t.steps.every(s => s.title && s.text), t.id);
    if (t.kind === "form") { assert.ok(t.coll && t.fields.length >= 3, t.id); assert.equal(new Set(t.fields.map(f => f.k)).size, t.fields.length); assert.ok(t.fields.every(f => /^[a-z0-9]{1,12}$/i.test(f.k)), t.id + " keys"); assert.equal(t.fields[0].type === "choice", false, t.id + " first field is free text"); }
  }
  const colls = new Set(D.tools.filter(t => t.coll).map(t => t.coll));
  const core = require("../js/core.js"); const out = globalThis.StoaCore.sanitizeBackup({ entries: Object.fromEntries([...colls].map(c => [c, [{ id: "a", ts: 1, v: { a: "b" } }]])) });
  for (const c of colls) assert.equal(out.entries[c].length, 1, "backup keeps " + c);
  assert.equal(D.charterFields.length, 10);
});

test("library content is present", () => {
  assert.ok(D.people.length >= 12 && D.people.every(p => p.name && p.story && p.ideas.length >= 3 && p.bust));
  assert.equal(new Set(D.people.map(p => p.id)).size, D.people.length);
  assert.ok(D.glossary.length >= 35 && D.glossary.every(g => g.w && g.d));
  assert.ok(D.quotes.length >= 40 && D.quotes.every(q => q.t && q.by && q.ref));
  assert.ok(D.challenges.length >= 30); assert.equal(D.virtues.length, 4); assert.equal(D.weekdayThemes.length, 7);
  assert.ok(D.challenges.every(c => D.virtues.some(v => v.id === c.v)));
  assert.ok(D.reading.primary.length >= 6 && D.reading.modern.length >= 5);
});

test("no em dashes or placeholder text slipped into content", () => {
  const all = JSON.stringify([D.path, D.situations, D.people, D.glossary, D.quotes, D.challenges, D.tools, D.reading]);
  assert.ok(!all.includes("\u2014"), "em dash found");
  assert.ok(!/lorem|TODO|TBD|XXX/i.test(all));
});
