// Run: node --test apps/muftpedia/tests/*.test.js
const test = require("node:test"), assert = require("node:assert/strict");
const C = require("../js/core.js"), D = require("../js/content.js"), ix = C.index(D.topics);
const top = (q, n = 3) => C.search(ix, q).topics.slice(0, n).map(t => t.id);

test("everyday questions reach the right topic", () => {
  for (const [q, id] of [["how to earn money online", "side-hustle"], ["do farming", "farming-basics"], ["communication skill", "conversation"], ["graphic designing", "graphic-design"], ["stage fear", "public-speaking"], ["health tips", "nutrition"], ["spring boot", "java-spring"], ["chatgpt", "ai-basics"], ["work from home", "remote-jobs"],
    ["upi fraud", "avoid-scams"], ["mandi price", "farm-schemes-prices"], ["insomnia", "sleep"], ["cv", "resume"], ["learn coding", "start-programming"], ["sql", "databases-sql"], ["guitar", "guitar-piano"], ["loan for business", "funding-schemes"], ["leetcode", "dsa"], ["sarkari naukri", "government-jobs"]]) assert.ok(top(q, 6).includes(id), `${q}: ${top(q, 6)}`);
});
test("one typo still works, nonsense finds nothing", () => {
  assert.ok(top("pyhton").includes("python")); assert.ok(top("fotography").length || top("photografy").includes("photography")); assert.ok(top("medtation").includes("yoga-meditation"));
  assert.equal(top("zzxxqq").length, 0); assert.equal(top("").length, 0); assert.equal(top("!!!").length, 0);
});
test("search finds single resources by name", () => { assert.equal(C.search(ix, "lichess").links[0].title, "Lichess"); assert.ok(C.search(ix, "khan academy").links.length > 3); });
test("every topic is found by its own name", () => { for (const t of D.topics) assert.ok(top(t.name, 3).includes(t.id), `${t.name}: ${top(t.name)}`); });
test("routes round trip", () => {
  assert.deepEqual(C.route("#t-python"), { view: "t", id: "python" }); assert.deepEqual(C.route("#c-code"), { view: "c", id: "code" }); assert.equal(C.route("#nope").view, "home"); assert.equal(C.route("").view, "home"); assert.equal(C.route("#az").view, "az");
  assert.equal(C.findHash("Bee  Keeping!"), "find-bee-keeping"); assert.equal(C.findHash("खेती"), "");
});
test("untrusted text and links are made safe", () => {
  assert.equal(C.esc(`<img onerror="x">'`), "&lt;img onerror=&quot;x&quot;&gt;&#39;"); assert.equal(C.safeUrl("javascript:alert(1)"), ""); assert.equal(C.safeUrl("nonsense"), ""); assert.equal(C.safeUrl(" https://a.in/x "), "https://a.in/x");
  assert.equal(C.plain('a <span class="m">b</span> &amp; &quot;c&quot;'), 'a b & "c"');
});
test("saved data survives junk and merges without loss", () => {
  assert.deepEqual(C.clean(null), C.EMPTY()); assert.deepEqual(C.clean({ saved: { "javascript:1": { title: "x" } }, own: [{ url: "x" }, null], steps: { "a:1": 1, "<b>": 1 } }), { ...C.EMPTY(), steps: { "a:1": 1 } });
  const a = { saved: { "https://a.in/": { title: "A" } }, own: [{ topic: "python", title: "T", url: "https://b.in/" }] }, m = C.merge(a, { ...a, saved: { "https://c.in/": { title: "C" } } });
  assert.equal(Object.keys(m.saved).length, 2); assert.equal(m.own.length, 1);
});
test("shuffle keeps everything and repeats for the same seed", () => { const a = D.topics.map(t => t.id), s = C.shuffled(a, 7); assert.deepEqual([...s].sort(), [...a].sort()); assert.deepEqual(s, C.shuffled(a, 7)); assert.notDeepEqual(s, C.shuffled(a, 8)); });
test("live sources read real response shapes", () => {
  const w = C.SOURCES.wikipedia.read({ continue: { sroffset: 8 }, query: { search: [{ title: "C++/A b", snippet: 'The <span class="searchmatch">bee</span> &amp; hive' }] } }); assert.deepEqual(w, { items: [{ title: "C++/A b", url: "https://en.wikipedia.org/wiki/C%2B%2B/A_b", note: "The bee & hive" }], more: true });
  const o = C.SOURCES.openlibrary.read({ numFound: 9, docs: [{ key: "/works/OL1W", title: "Bees", author_name: ["A", "B", "C"], first_publish_year: 1900 }, { key: "//evil" }] }, 0); assert.equal(o.items.length, 1); assert.equal(o.items[0].note, "A and B, 1900"); assert.ok(o.more);
  assert.equal(C.SOURCES.questions.read({ items: [{ title: "Why &quot;x&quot;?", link: "https://a.b/1", answer_count: 1, score: 3 }], has_more: false }).items[0].note, "1 answer, 3 votes");
  assert.equal(C.SOURCES.github.read({ total_count: 0, items: [{ full_name: "a/b", html_url: "https://github.com/a/b", description: null }] }, 0).items[0].note, "");
  for (const s of Object.values(C.SOURCES)) { assert.deepEqual(s.read({}, 0).items, []); assert.ok(C.safeUrl(s.url("a&b", 0, "diy"))); assert.ok(C.safeUrl(s.page("a&b", "diy"))); }
  assert.deepEqual(C.interleave([[1, 4], [2], [3, 5, 6]]), [1, 2, 3, 4, 5, 6]);
});
test("content: see-also links resolve and nothing is thin", () => { const ids = new Set(D.topics.map(t => t.id)); for (const t of D.topics) { assert.ok(t.related.length >= 4 && t.related.every(r => ids.has(r)), t.id); assert.ok(t.intro.length > 60, t.id); } });
