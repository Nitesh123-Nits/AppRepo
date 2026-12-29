const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, "..");
for (const f of ["books/power-1", "books/power-2", "figs", "books/war", "books/charm", "books/friends", "books/calm", "books/niti", "books/prince", "situations", "core"]) require(path.join(root, "js", f + ".js"));
const book = VB.books[0], C = VBCore;

test("48 complete chapters in order", () => {
  assert.equal(book.chapters.length, 48);
  assert.equal(new Set(book.chapters.map(c => c.t)).size, 48);
  book.chapters.forEach((c, i) => {
    assert.equal(c.n, i + 1);
    assert.ok(C.verdicts[c.v] && book.groups[c.g], `chapter ${c.n} rating or group`);
    assert.equal(c.ex.length, 2);
    assert.equal(c.use.length, 3);
    for (const k of ["t", "cap", "idea", "why", "back", "guard"]) assert.ok(c[k], `chapter ${c.n} ${k}`);
    for (const s of c.fig.split(";")) assert.match(s, /^([DO] [\d.]+ [\d.]+ [\d.]+|[LHF] M.+)$/, `chapter ${c.n} drawing`);
  });
});
test("every book is complete", () => {
  assert.deepEqual(VB.books.map(b => [b.key, b.chapters.length]), [["law", 48], ["war", 13], ["charm", 24], ["friends", 30], ["calm", 28], ["niti", 17], ["prince", 26]]);
  for (const b of VB.books) {
    assert.equal(new Set(b.chapters.map(c => c.t)).size, b.chapters.length, b.key + " titles");
    b.chapters.forEach((c, i) => {
      const at = `${b.key} ${i + 1}`;
      assert.ok(C.verdicts[c.v] && b.groups[c.g] && c.idea && c.guard && c.ex.length === 2 && c.use.length === 3, at);
      for (const s of C.figOf(c).split(";")) assert.match(s, /^([DO] [\d.]+ [\d.]+ [\d.]+|[LHF] M.+)$/, at + " drawing");
    });
  }
});
test("every drawing name exists and every situation links to real chapters", () => {
  for (const b of VB.books) for (const c of b.chapters) assert.ok(/ /.test(c.fig) || /^p\d+$/.test(c.fig) || VB.figs[c.fig], `${b.key} ${c.t}: ${c.fig}`);
  for (const s of VB.situations) {
    assert.equal(s.picks.length, 4, s.t);
    for (const [id] of s.picks) {
      const [key, n] = id.split("-");
      assert.ok(VB.books.find(b => b.key === key)?.chapters[n - 1], `${s.t}: ${id}`);
    }
  }
});
test("search needs every word", () => {
  assert.ok(C.search(book.chapters, "shivaji").some(c => c.n === 22));
  assert.equal(C.search(book.chapters, "shivaji zzz").length, 0);
});
for (const f of ["law", "war-niti", "charm", "carnegie", "prince", "ui"]) require(path.join(root, "js/hi", f + ".js"));
test("Hindi covers every chapter, book, group and situation", () => {
  const hi = C.buildHindi(VB.books, VB.hi), deva = /[\u0900-\u097f]/;
  assert.equal(hi.size, 186);
  for (const b of VB.books) {
    const x = VB.hi.books[b.key];
    for (const k of ["title", "author", "year", "blurb", "source"]) assert.ok(x[k], `${b.key} ${k}`);
    assert.equal(!!x.note, !!b.note);
    assert.deepEqual(Object.keys(x.groups), Object.keys(b.groups));
    for (const c of b.chapters) for (const s of [hi.get(c).t, hi.get(c).idea, ...hi.get(c).ex, ...hi.get(c).use, hi.get(c).guard]) assert.match(s, deva, `${b.key}: ${s}`);
  }
  assert.equal(VB.hi.situations.length, VB.situations.length);
  VB.hi.situations.forEach((s, i) => { assert.equal(s[2].length, 4); assert.equal(!!s[3], !!VB.situations[i].help); });
});
test("Hindi search ignores the dot below", () => {
  const hi = C.buildHindi(VB.books, VB.hi), find = q => C.search(book.chapters, q, c => hi.get(c)).length;
  assert.ok(find("इज़्ज़त") > 0);
  assert.equal(find("इज़्ज़त"), find("इज्जत"));
});
test("saved progress is sanitised", () => {
  assert.deepEqual(C.parseRead('[1,1,"2",99,3]', 48), [1, 3]);
  assert.deepEqual(C.parseRead("{bad", 48), []);
  assert.deepEqual(C.parseRead(null, 48), []);
  assert.equal(C.nextUnread([1, 2, 4], 48), 3);
});
test("service worker lists files that exist", () => {
  const list = eval(/FILES = (\[[\s\S]*?\]);/.exec(fs.readFileSync(path.join(root, "sw.js"), "utf8"))[1]);
  for (const f of list) assert.ok(fs.existsSync(path.join(root, f)), f);
});
