import assert from "node:assert/strict";
import { test } from "node:test";
import { artLines, faceAt, FACE, type ArtKind } from "../lib/art";
import { CATEGORIES, NAV } from "../lib/categories";
import { CASES, INDEX, TOPIC, TOPICS, inCategory, validate } from "../lib/content-core";
import { CHALLENGES, PATHS } from "../lib/data/daily";
import { MCQ } from "../lib/data/quiz";
import { EI_ITEMS, MINI_IPIP } from "../lib/data/scales";
import { SIMS, SPOT } from "../lib/data/scenarios";
import { meanScores } from "../components/lab/Questionnaires";
import { reply } from "../components/lab/Decisions";
import { parseBlocks, toTopic } from "../lib/parse";
import { searchTopics } from "../lib/search";
import { mergeLibrary, streak, today } from "../lib/store";

test("content has no broken links, duplicates or missing sections", () => assert.deepEqual(validate(), []));
test("every subject has topics and every navigation target exists", () => {
  for (const c of CATEGORIES) assert.ok(inCategory(c.slug).length >= 9, `${c.slug} has ${inCategory(c.slug).length}`);
  for (const n of NAV.filter((x) => x.href.startsWith("/category/"))) assert.ok(CATEGORIES.some((c) => n.href === `/category/${c.slug}/`));
});
test("every topic grades its evidence and admits at least one uncertain claim", () => { for (const t of TOPICS) { assert.ok(t.ev.length >= 3, t.slug); assert.ok(t.ev.some((e) => e.grade !== "solid"), t.slug); assert.ok(t.mech.length >= 4 && t.mech.length <= 5, t.slug); assert.ok(t.words > 200, t.slug); } });
test("quizzes, simulations, challenges and paths point at real topics", () => {
  for (const s of [...MCQ, ...SPOT, ...CHALLENGES].map((x) => x.topic).concat(SIMS.flatMap((x) => x.topics), PATHS.flatMap((p) => p.steps.map((x) => x.slug)))) assert.ok(TOPIC[s], s);
  for (const q of MCQ) assert.ok(q.options[q.answer], q.q);
  assert.ok(CASES.length >= 12);
});
test("every simulation can be finished from every reachable scene", () => {
  for (const s of SIMS) {
    const seen = new Set<string>(), walk = (id: string, path: string[]): void => { assert.ok(!path.includes(id) || path.length < 12, `${s.id} loops`); const sc = s.scenes[id]; assert.ok(sc, `${s.id}: ${id}`); if (seen.has(id)) return; seen.add(id); assert.ok(sc.end || sc.choices?.length, `${s.id}: ${id} is a dead end`); sc.choices?.forEach((c) => walk(c.to, [...path, id])); };
    walk(s.start, []); assert.equal(seen.size, Object.keys(s.scenes).length, `${s.id} has unreachable scenes`);
  }
});
test("parser reports authoring mistakes", () => {
  assert.throws(() => parseBlocks("text first"), /before the first/); assert.throws(() => parseBlocks("# a | A\n- x"), /outside a list/); assert.throws(() => parseBlocks("# a | A\nsum: x\nsum: y"), /twice/);
  assert.throws(() => toTopic(parseBlocks("# a | A | human | 1 | mixed\nsum: x")[0]), /missing def/);
});
test("search finds topics by title, synonym and prefix", () => {
  const first = (q: string) => searchTopics(INDEX, q)[0]?.slug;
  assert.equal(first("gaslighting"), "gaslighting"); assert.equal(first("narcissist"), "narcissistic-patterns"); assert.equal(first("mbti"), "personality-types"); assert.equal(first("dopamine"), "reward-systems"); assert.equal(first("breakup"), "breakups"); assert.equal(first("jeal"), "jealousy");
  assert.deepEqual(searchTopics(INDEX, "zzzz"), []);
});
test("questionnaire scoring reverses negative items", () => {
  assert.equal(MINI_IPIP.length, 20); for (const f of "EACNO") assert.equal(MINI_IPIP.filter((i) => i.f === f).length, 4);
  assert.deepEqual(MINI_IPIP.map((x, i) => (x.rev ? i + 1 : 0)).filter(Boolean), [6, 7, 8, 9, 10, 15, 16, 17, 18, 19, 20]);
  const high = meanScores(MINI_IPIP, MINI_IPIP.map((i) => (i.rev ? 1 : 5))); assert.deepEqual(high, { E: 5, A: 5, C: 5, N: 5, O: 5 }); assert.equal(EI_ITEMS.length, 16);
});
test("dilemma partners follow their strategies", () => { assert.equal(reply("Tit for tat", ["C", "D"], 2), "D"); assert.equal(reply("Tit for tat", ["D", "C"], 2), "C"); assert.equal(reply("Grudger", ["D", "C", "C"], 3), "D"); assert.equal(reply("Hustler", ["C", "C"], 2), "D"); });
test("merging two devices never loses data and keeps the newer record", () => {
  const base = { bookmarks: ["a"], read: { a: 1 }, recent: ["a"], boxes: { x: { box: 1, due: 5 } }, results: {}, days: ["2026-01-02"], done: [] };
  const m = mergeLibrary(base, { bookmarks: ["b", "a"], read: { a: 3, b: 2 }, boxes: { x: { box: 3, due: 2 } }, days: ["2026-01-01"] });
  assert.deepEqual(m.bookmarks, ["a", "b"]); assert.deepEqual(m.read, { a: 3, b: 2 }); assert.equal(m.boxes.x.box, 1); assert.deepEqual(m.days, ["2026-01-01", "2026-01-02"]);
});
test("streak counts back from today or yesterday", () => { const d = (n: number) => { const x = new Date(); x.setDate(x.getDate() - n); return today(x); }; assert.equal(streak([d(0), d(1), d(2)]), 3); assert.equal(streak([d(1), d(2)]), 2); assert.equal(streak([d(2)]), 0); });
test("drawings are finite, repeatable and different per topic", () => {
  for (const k of new Set<ArtKind>(CATEGORIES.map((c) => c.art))) { assert.ok(artLines(k, "a").flat(2).every(Number.isFinite), k); assert.deepEqual(artLines(k, "a"), artLines(k, "a")); assert.notDeepEqual(artLines(k, "a"), artLines(k, "b"), k); }
  for (const [y, x] of FACE) assert.ok(Math.abs(faceAt(y) - x) < 1e-6);
});
