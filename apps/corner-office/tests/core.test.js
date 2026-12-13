const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const CO = require("../js/core.js");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const scripts = [...html.matchAll(/src="(js\/content\/[^"]+)"/g)].map(m => m[1]);
globalThis.CO = CO;
for (const s of scripts) require(path.join(root, s));

test("every content file is loaded by the page and cached offline", () => {
  const files = fs.readdirSync(path.join(root, "js/content")).map(f => "js/content/" + f);
  assert.deepStrictEqual([...scripts].sort(), files.sort());
  const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  for (const f of files) assert.ok(sw.includes(`"${path.basename(f, ".js")}"`), f);
});

test("every section has topics and every topic has content", () => {
  for (const s of CO.SECTIONS) assert.ok(CO.topics.some(t => t.section === s.id), s.id);
  for (const t of CO.topics) assert.ok(t.blocks.length, t.title);
  assert.ok(CO.topics.length > 100);
});

test("each interview question has at least two sample answers", () => {
  for (const t of CO.topics.filter(CO.isQuestion)) {
    if (t.group === "How the managerial round works") continue;
    assert.ok(t.blocks.filter(b => b.type === "say").length >= 2, t.title);
  }
});

test("search and hike calculator", () => {
  assert.match(CO.search("notice period")[0].title, /notice period/i);
  assert.deepStrictEqual(CO.search(""), []);
  assert.deepStrictEqual(CO.hike(1200000, 1500000), { percent: 25, monthly: 25000 });
  assert.strictEqual(CO.hike(0, 10), null);
});

test("uses the same audio player as the other apps", () => {
  const mine = fs.readFileSync(path.join(root, "js/listen.js"), "utf8");
  const shared = fs.readFileSync(path.join(root, "../devstop/js/listen.js"), "utf8");
  const added = mine.slice(mine.indexOf("  // Corner Office:"), mine.indexOf("  window.Listen = {"));
  assert.strictEqual(mine.replace(added, "").replace("    playAt, play: playQueue, get isOpen() { return P.open; },\n", ""), shared);
});
