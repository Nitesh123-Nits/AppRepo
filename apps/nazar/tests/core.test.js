const test = require("node:test"), assert = require("node:assert/strict"), C = require("../js/core.js");
const near = (a, b, e) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);
const rand = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32 - 0.5;
const unit = r => C.normalize(Float32Array.from({ length: C.DIM }, r));

test("int8 rows keep cosine similarity", () => {
  const r = rand(7), q = unit(r), rows = Array.from({ length: 20 }, () => unit(r)), m = new Int8Array(20 * C.DIM);
  rows.forEach((v, i) => m.set(C.quantize(v), i * C.DIM)); const s = C.scan(q, m, C.norms(m, C.DIM));
  rows.forEach((v, i) => near(s[i], C.dot(q, v), 0.01));
});
test("quantize clips instead of wrapping", () => assert.deepEqual([...C.quantize([1, -1, 0])], [127, -127, 0]));
test("topK sorts, limits and filters", () => {
  const s = Float32Array.from([1, 5, 3, 4, 2]);
  assert.deepEqual(C.topK(s, 3).map(h => h.i), [1, 3, 2]); assert.deepEqual(C.topK(s, 9, i => i % 2 === 0).map(h => h.i), [2, 4, 0]); assert.deepEqual(C.topK([], 3), []);
});
test("classify gives probabilities and the person gate uses them", () => {
  const e = i => { const v = new Float32Array(4); v[i] = 1; return v; }, a = [{ kind: "person", v: e(0) }, { kind: "place", v: e(1) }, { kind: "person", v: e(2) }];
  const p = C.classify(e(0), a); near(p.person + p.place, 1, 1e-6); assert.ok(C.isPerson(p)); assert.ok(!C.isPerson(C.classify(e(1), a)));
});
test("fuse weighs names by kind", () => { const f = C.fuse([0.5, 0.5], [0.3, 0.3], ["place", "plant"], { place: 2, plant: 0.5 }, 0.2); near(f[0], 0.7, 1e-6); near(f[1], 0.55, 1e-6); });
const items = [{ n: "Taj Mahal", s: "India", d: "marble mausoleum in Agra" }, { n: "Mahal", s: "India", d: "" }, { n: "Rosé wine glass", s: "", d: "" }, { n: "Rose", s: "Rosa", d: "" }];
test("best takes the closest photo of each entry", () => assert.deepEqual([...C.best([1, 5], [3, 2, 9], [0, 1, 0])], [9, 5]));
test("verdict follows the lead, not the score", () => { const v = (...s) => C.verdict(s.map((x, i) => ({ i, s: x }))); assert.equal(v(0.9, 0.8), "strong"); assert.equal(v(0.9, 0.86), "possible"); assert.equal(v(1.5, 1.49), "weak"); assert.equal(v(1), "weak"); });
test("name search: all words needed, names first, accents ignored", () => {
  assert.equal(C.lexical("taj mahal", items)[0].i, 0); assert.equal(C.lexical("mahal", items)[0].i, 1); assert.equal(C.lexical("agra", items)[0].i, 0);
  assert.deepEqual(C.lexical("rose", items).map(h => h.i), [3, 2]); assert.deepEqual(C.lexical("taj rose", items), []); assert.deepEqual(C.lexical("  ", items), []);
});
test("rank fusion prefers entries both lists agree on", () => assert.equal(C.rrf([[{ i: 1 }, { i: 2 }], [{ i: 3 }, { i: 2 }]])[0].i, 2));
test("crop box stays inside the picture and above the minimum", () => {
  const full = { x: 0, y: 0, w: 1, h: 1 }, ok = b => assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1.0001 && b.y + b.h <= 1.0001 && b.w >= 0.1199 && b.h >= 0.1199, JSON.stringify(b));
  for (const h of ["nw", "ne", "sw", "se", "move"]) for (const d of [-3, -0.3, 0.3, 3]) ok(C.dragBox(full, h, d, d));
  const b = C.dragBox(full, "nw", 0.25, 0.5); assert.deepEqual(b, { x: 0.25, y: 0.5, w: 0.75, h: 0.5 }); near(C.dragBox(b, "move", -1, -1).x, 0, 1e-9);
});
test("the shipped index is complete and has no people", { skip: !require("node:fs").existsSync(`${__dirname}/../index/catalog.json`) }, () => {
  const fs = require("node:fs"), c = JSON.parse(fs.readFileSync(`${__dirname}/../index/catalog.json`)), bin = fs.statSync(`${__dirname}/../index/vectors.bin`);
  assert.equal(c.model, C.MODEL); assert.equal(c.dtype, C.DTYPE); const owner = c.owner || []; assert.equal(bin.size, (2 * c.items.length + owner.length) * C.DIM); assert.ok(owner.every(o => c.items[o]));
  assert.ok(C.KINDS.every(k => c.items.filter(x => x.k === k).length > 150)); assert.ok(c.anchors.some(a => a.kind === "person"));
  for (const x of c.items) { assert.ok(x.n && x.w && C.KINDS.includes(x.k) && /^https:\/\//.test(x.i) && /^https:\/\//.test(x.u), JSON.stringify(x)); }
});
