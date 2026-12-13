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

test("audio segments cover the title and every block in short chunks", () => {
  for (const t of CO.topics) {
    const segs = CO.segments(t);
    assert.ok(segs.every(s => s.text && s.text.length <= 220), t.title);
    assert.deepStrictEqual([...new Set(segs.map(s => s.block))], [-1, ...t.blocks.map((_, i) => i)], t.title);
  }
});

test("chunks keeps all words, even in a very long sentence", () => {
  const text = "word ".repeat(120).trim() + ". Next one.";
  const out = CO.chunks(text, 100);
  assert.ok(out.every(c => c.length <= 100));
  assert.strictEqual(out.join(" "), text);
});

test("search and hike calculator", () => {
  assert.match(CO.search("notice period")[0].title, /notice period/i);
  assert.deepStrictEqual(CO.search(""), []);
  assert.deepStrictEqual(CO.hike(1200000, 1500000), { percent: 25, monthly: 25000 });
  assert.strictEqual(CO.hike(0, 10), null);
});

test("always offers three female and three male voices that sound different", () => {
  const phone = ["en-in-x-ena-local", "en-in-x-ena-network", "en-in-x-enc-local", "en-in-x-end-local", "en-in-x-ene-local", "en-us-x-sfg-local"]
    .map(id => ({ id, name: id, lang: id.startsWith("en-in") ? "en-IN" : "en-US", offline: id.endsWith("local") }));
  for (const device of [phone, [{ id: "only", name: "Default", lang: "en-US" }], []]) {
    const slots = CO.assignVoices(device);
    assert.deepStrictEqual(slots.map(s => s.id), ["f1", "f2", "f3", "m1", "m2", "m3"]);
    assert.strictEqual(new Set(slots.map(s => `${s.voice?.id}|${s.pitch}`)).size, 6);
  }
  const slots = CO.assignVoices(phone);
  assert.deepStrictEqual(slots.map(s => s.voice.id), ["en-in-x-ena-local", "en-in-x-enc-local", "en-us-x-sfg-local", "en-in-x-end-local", "en-in-x-ene-local", "en-in-x-end-local"]);
  assert.ok(slots.every(s => s.real));
});

test("tone and sentence type change pitch and speed within limits", () => {
  const slot = CO.VOICES[0];
  const [natural, , , lively] = CO.TONES;
  const say = { voice: "a", text: "Yes." };
  assert.deepStrictEqual(CO.delivery(say, slot, natural, 1), { pitch: 1, rate: 1 });
  assert.ok(CO.delivery({ voice: "a", text: "Why?" }, slot, natural, 1).pitch > 1);
  assert.ok(CO.delivery(say, slot, lively, 1).rate > 1);
  assert.ok(CO.delivery(say, slot, lively, 3).rate <= 2);
});
