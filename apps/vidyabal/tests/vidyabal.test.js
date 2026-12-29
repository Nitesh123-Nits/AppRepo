const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, "..");
for (const f of ["books/power-1", "books/power-2", "core"]) require(path.join(root, "js", f + ".js"));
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
test("search needs every word", () => {
  assert.ok(C.search(book.chapters, "shivaji").some(c => c.n === 22));
  assert.equal(C.search(book.chapters, "shivaji zzz").length, 0);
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
