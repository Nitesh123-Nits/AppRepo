import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validatePack } from '../js/core/pack.js';
import { SUBS, DIFFICULTY } from '../js/core/taxonomy.js';
import { addDays, daysBetween, dayKey, rng } from '../js/core/util.js';
import { generate, fromId, syllogismConclusions } from '../js/core/generators.js';
import { ratings, scoreboard, calibration, streak, report, topics, adaptiveLevel } from '../js/core/scoring.js';
import { choose, dailyPlan, dailyChallenge, topicPractice, assessment, mixed } from '../js/core/scheduler.js';
import { roadmapState } from '../js/core/roadmap.js';
import { analyse, evaluateOpen, evaluateIdeas, needsHelp } from '../js/core/reasoning.js';
import { start, reply, splitClaim, debateReply, judgeDebate, STAGES, HELP_MESSAGE } from '../js/core/coach.js';
import { scorePath } from '../js/core/sims.js';
import { queueModel, stockModel, fishModel } from '../js/core/models.js';
import { mergeRecords, mergeLearning } from '../js/core/merge.js';

const pack = JSON.parse(readFileSync(new URL('../content/core.json', import.meta.url)));
const at = (day, h = 10) => new Date(...day.split('-').map((x, i) => i === 1 ? x - 1 : +x), h).toISOString();
const attempt = (o = {}) => ({ id: Math.random().toString(), item: 'x', kind: 'choice', skill: 'logic', sub: 'deductive', level: 2, score: 1, conf: 2, ms: 30000, at: at('2027-01-02'), ...o });

/* content */
test('the bundled pack is valid and large enough', () => {
  assert.deepEqual(validatePack(pack, { complete: true }), []);
  assert.ok(pack.questions.length >= 180);
  for (const skill of ['logic', 'critical', 'analysis', 'bias', 'problem', 'decision']) assert.ok(new Set(pack.questions.filter(q => q.skill === skill).map(q => q.level)).size >= 3, skill);
});
test('the right answer cannot be found by length', () => {
  const longest = pack.questions.filter(q => { const ok = q.options.find(o => o.ok).t.length; return q.options.every(o => o.ok || o.t.length < ok); }).length / pack.questions.length;
  assert.ok(longest < 0.5, `the right answer is the longest in ${Math.round(longest * 100)}%`);
});
test('no explanation refers to an option by position, because options are shuffled', () => {
  for (const q of pack.questions) for (const o of q.options) assert.ok(!/\b(option|answer) (one|two|three|four|[1-4])\b|\b(first|last|second|third) option\b/i.test(o.why), `${q.id}: ${o.why}`);
});
test('every simulation has one good end and the best path scores near 1', () => {
  for (const sim of pack.sims) {
    let best = 0, worst = 1;
    const walk = (key, picks) => { if (sim.ends[key]) { const s = scorePath(sim, picks); best = Math.max(best, s.score); worst = Math.min(worst, s.score); return; } sim.nodes[key].choices.forEach((c, i) => walk(c.next, [...picks, i])); };
    walk('start', []);
    assert.ok(best > 0.85, `${sim.id} best ${best}`); assert.ok(worst < 0.25, `${sim.id} worst ${worst}`);
  }
});
test('validation catches broken packs', () => {
  const q = structuredClone(pack.questions[0]);
  q.options.forEach(o => { o.ok = true; });
  assert.ok(validatePack({ questions: [q] })[0].includes('exactly one'));
  assert.ok(validatePack({ questions: [pack.questions[0], pack.questions[0]] })[0].includes('duplicate'));
  assert.ok(validatePack({ questions: [{ id: '<script>' }] }).length);
});

/* generators */
test('generated puzzles are well formed and can be rebuilt from their id', () => {
  for (const type of ['seq', 'syl', 'liar', 'ord', 'base']) for (let level = 1; level <= 4; level++) for (let seed = 1; seed <= 60; seed++) {
    const q = generate(type, level, seed);
    assert.equal(q.options.filter(o => o.ok).length, 1, q.id);
    assert.equal(new Set(q.options.map(o => o.t)).size, q.options.length, `${q.id} ${q.options.map(o => o.t)}`);
    assert.ok(q.options.length >= 3, `${q.id} has ${q.options.length} options`);
    assert.ok(q.options.every(o => o.why) && q.approach && q.goal && SUBS[q.sub].skill === q.skill, q.id);
    assert.ok(!/undefined|NaN/.test(JSON.stringify(q)), q.id);
    assert.deepEqual(fromId(q.id), q);
  }
});
test('syllogism solver agrees with textbook cases', () => {
  assert.deepEqual(syllogismConclusions([['A', 0, 1], ['A', 1, 2]]).valid, ['A', 'I']);
  assert.deepEqual(syllogismConclusions([['A', 0, 1], ['I', 1, 2]]).valid, []);
  assert.deepEqual(syllogismConclusions([['A', 0, 1], ['E', 1, 2]]).valid, ['E', 'O']);
  assert.deepEqual(syllogismConclusions([['I', 0, 1], ['E', 1, 2]]).valid, ['O']);
});
test('sequence answers obey the shown rule', () => {
  for (let seed = 1; seed < 80; seed++) {
    const q = generate('seq', 1, seed), t = q.text.split(', ').slice(0, -1).map(Number), answer = Number(q.options.find(o => o.ok).t);
    const add = t[1] - t[0] === t[2] - t[1];
    assert.equal(answer, add ? t.at(-1) + t[1] - t[0] : t.at(-1) * (t[1] / t[0]));
  }
});

/* scoring */
test('scores appear only after enough evidence', () => {
  assert.equal(scoreboard([]).overall, null);
  assert.equal(scoreboard(Array.from({ length: 4 }, (_, i) => attempt({ item: `q${i}` }))).skills[0].score, null);
  const many = ['logic', 'bias', 'analysis'].flatMap(skill => Array.from({ length: 6 }, (_, i) => attempt({ skill, item: `${skill}${i}` })));
  assert.ok(scoreboard(many).overall > 35);
});
test('hard questions move the rating more, and repeats hardly count', () => {
  const r = a => ratings(a).logic.rating;
  assert.ok(r([attempt({ level: 4 })]) > r([attempt({ level: 1 })]));
  assert.ok(r([attempt({ level: 1, score: 0 })]) < r([attempt({ level: 4, score: 0 })]));
  const once = r([attempt({ item: 'a' })]), twice = r([attempt({ item: 'a' }), attempt({ item: 'a', at: at('2027-01-03') })]);
  assert.ok(twice - once < (once - 35) * 0.3);
});
test('the rating reaches a level that fits a steady performer', () => {
  const r = rng(7); let list = [];
  for (let i = 0; i < 150; i++) { const level = adaptiveLevel(list, 'logic', 1); list = [...list, attempt({ item: `q${i}`, level, score: r.next() < [0, 1, .95, .6, .3][level] ? 1 : 0, at: at(addDays('2026-06-01', i)) })]; }
  assert.ok([2, 3].includes(adaptiveLevel(list, 'logic')), `level ${adaptiveLevel(list, 'logic')}`);
});
test('calibration finds overconfidence', () => {
  const c = calibration(Array.from({ length: 12 }, (_, i) => attempt({ conf: 3, score: i % 2 })));
  assert.equal(c.verdict, 'over'); assert.equal(c.rows[2].right, 0.5);
  assert.equal(calibration([attempt()]).verdict, null);
});
test('streak survives until the end of the next day', () => {
  const a = ['2026-12-30', '2026-12-31', '2027-01-01'].map(d => attempt({ at: at(d) }));
  assert.equal(streak(a, '2027-01-02').current, 3); assert.equal(streak(a, '2027-01-02').today, false);
  assert.equal(streak(a, '2027-01-03').current, 0); assert.equal(streak(a, '2027-01-03').best, 3);
});
test('reports compare equal periods', () => {
  const a = [attempt({ at: at('2027-01-02') }), attempt({ at: at('2026-12-27'), score: 0 }), attempt({ at: at('2026-12-26') })];
  const r = report(a, 7, '2027-01-02');
  assert.equal(r.now.exercises, 2); assert.equal(r.before.exercises, 1); assert.equal(r.trend.length, 7); assert.equal(r.now.accuracy, 0.5);
});
test('days handle month ends and leap years', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.equal(addDays('2028-02-28', 1), '2028-02-29'); assert.equal(daysBetween('2026-12-30', '2027-01-02'), 3); assert.equal(dayKey(new Date(2027, 0, 2, 23, 59)), '2027-01-02');
});

/* scheduling */
test('a day has seven different exercises that fit the person and change daily', () => {
  const plan = dailyPlan(pack, [], '2027-01-02', 1);
  assert.equal(Object.keys(plan).length, 7); assert.equal(new Set(Object.values(plan)).size, 7);
  const all = [...pack.questions, ...pack.scenarios, ...pack.creative];
  const level = id => (all.find(x => x.id === id) ?? fromId(id) ?? {}).level;
  assert.ok(['critical', 'bias', 'analysis'].every(s => level(plan[s]) <= 2));
  assert.notDeepEqual(dailyPlan(pack, [], '2027-01-03', 1), plan);
});
test('thirty days of practice bring few repeats', () => {
  let attempts = []; const seen = [];
  for (let i = 0; i < 25; i++) { const day = addDays('2027-01-02', i), p = dailyPlan(pack, attempts, day, 2); seen.push(p.critical, p.bias, p.analysis); attempts = attempts.concat([p.critical, p.bias, p.analysis].map(id => { const q = pack.questions.find(x => x.id === id); return attempt({ item: id, skill: q.skill, sub: q.sub, level: q.level, at: at(day) }); })); }
  assert.ok(new Set(seen).size > seen.length * 0.95, `${new Set(seen).size} of ${seen.length}`);
});
test('a missed question returns after a few days', () => {
  const items = pack.questions.filter(q => q.sub === 'deductive' && q.level === 2).concat(pack.questions.filter(q => q.sub === 'deductive' && q.level === 3));
  const missed = [attempt({ item: items[0].id, score: 0, at: at('2027-01-02') })];
  assert.equal(choose(items, 1, { attempts: missed, level: 2, today: '2027-01-06', random: rng(1) })[0].id, items[0].id);
  assert.notEqual(choose(items, 1, { attempts: missed, level: 2, today: '2027-01-03', random: rng(1) })[0].id, items[0].id);
});
test('the daily challenge is the same for everyone and hard', () => {
  assert.equal(dailyChallenge(pack, '2027-01-02').id, dailyChallenge(pack, '2027-01-02').id);
  assert.ok(dailyChallenge(pack, '2027-01-02').level >= 3);
  assert.ok(new Set(Array.from({ length: 30 }, (_, i) => dailyChallenge(pack, addDays('2027-01-02', i)).id)).size >= 28);
});
test('practice sets have the right size and no duplicates', () => {
  for (const sub of Object.keys(SUBS).filter(s => pack.questions.some(q => q.sub === s))) { const s = topicPractice(pack, [], [sub], 5, { level: 2, random: rng(3) }); assert.equal(new Set(s.map(x => x.id)).size, s.length); assert.ok(s.length >= 1, sub); }
  assert.equal(mixed(pack, [], 8, { random: rng(1) }).length, 8);
  for (const l of pack.roadmap) { const t = assessment(pack, [], l, { random: rng(2) }); assert.equal(new Set(t.map(x => x.id)).size, 10, l.id); assert.ok(t.every(q => l.subs.includes(q.sub) && q.level >= l.min && q.level <= l.max)); }
});
test('levels complete by ability and can be tested out of', () => {
  const s = roadmapState(pack.roadmap, { passed: { 'level-1': { score: 0.9 }, 'level-3': { score: 0.8 } }, assignments: new Set(['level-1']) });
  assert.deepEqual(s.slice(0, 3).map(x => x.state), ['done', 'current', 'ahead']); assert.equal(s[2].tested, true);
});

/* reasoning and coach */
test('the analysis finds reasoning moves and doubtful phrases', () => {
  const a = analyse('We should launch because the trial data shows 40% growth. However, it might fail if costs rise next year. Another option is a smaller launch.');
  assert.ok(a.signals.every(s => s.found), JSON.stringify(a.signals.filter(s => !s.found)));
  const types = t => analyse(t).flags.map(f => f.type);
  assert.ok(types('Everyone is doing it, obviously').includes('certainty')); assert.ok(types("We've already spent two years on this").includes('sunk'));
  assert.ok(types('Either we do it now or we never will').includes('dichotomy')); assert.ok(types('My doctor says it works').includes('authority'));
  assert.deepEqual(types('The train leaves at nine.'), []);
});
test('open answers are scored on coverage and reasoning, and short ones stay low', () => {
  const p = ['a', 'b', 'c', 'd'];
  assert.ok(evaluateOpen('Yes, sure.', p, [0, 1, 2, 3]).score < 0.35);
  const long = 'I would first compare the numbers from both months, because a fall could be seasonal. Another explanation is the new price. However, I am not sure, so I would ask ten customers and check again next month. In the long term we might lose the best customers, which means that waiting has a cost as well. If the data shows no pattern I would change my mind.';
  assert.ok(evaluateOpen(long, p, [0, 1, 2, 3]).score > 0.9); assert.ok(evaluateOpen(long, p, [0]).score < 0.6);
});
test('ideas count once and need variety', () => {
  assert.equal(evaluateIdeas(['Hat', 'hat ', 'boat', ''], 4).count, 2);
  assert.equal(evaluateIdeas(['tent', 'boat', 'lamp', 'fishing net'], 4, 2).score, 1);
});
test('the coach asks, never answers, and walks through the whole argument', () => {
  assert.deepEqual(splitClaim('I think this business will succeed because the product is good.'), { claim: 'this business will succeed', reason: 'the product is good' });
  let { state, say } = start('I think this business will succeed because the product is good.');
  assert.ok(say.at(-1).includes('?')); assert.equal(state.stage, 'evidence');
  let turns = 0;
  while (state.stage !== 'done' && turns++ < 30) { ({ state, say } = reply(state, `Well, answer number ${turns} mentions the customers we talked to in March.`)); if (state.stage !== 'done') assert.ok(say.some(s => s.includes('?')), say.join()); }
  assert.equal(state.stage, 'done'); for (const s of STAGES) assert.ok(state.notes[s], s);
});
test('the coach refuses to hand over an answer and offers a smaller step when stuck', () => {
  const s = start('We should rewrite our old system from scratch').state;
  assert.ok(reply(s, 'just tell me the answer').say[0].startsWith("I won't decide"));
  const first = reply(s, "I don't know"); assert.equal(first.state.stage, s.stage);
  assert.notEqual(reply(first.state, 'no idea').state.stage, s.stage);
});
test('the coach stops coaching when someone may be in danger', () => {
  assert.ok(needsHelp('I want to end my life')); assert.ok(!needsHelp('This deadline is killing me'));
  assert.deepEqual(reply(start('I think my job is going badly').state, 'sometimes I want to die').say, [HELP_MESSAGE]);
});
test('the sparring partner disagrees and moves to unanswered points', () => {
  const d = pack.debates[0], r1 = debateReply(d, 'for', 'Children need play and rest.');
  assert.ok(r1.say.length >= 2 && r1.made.length === 1);
  const r2 = debateReply(d, 'for', 'Children need play and rest.', r1.used); assert.notDeepEqual(r1.say, r2.say);
  const good = judgeDebate(d, 'for', ['Children need rest because studies show little benefit, although parents help some children at home and habits matter.'], 'Homework builds habits of independent work and shows parents what their child learns, and reading needs regular practice, which the school day alone cannot give to everyone in the class.');
  assert.ok(good.score > judgeDebate(d, 'for', ['Homework is bad.'], 'No.').score + 0.3);
});
/* systems and sync */
test('systems models show the intended behaviour', () => {
  assert.equal(queueModel({ arrivals: 30, a: 50, b: 20, c: 40 }).limit, 1); assert.equal(queueModel({ arrivals: 30, a: 50, b: 60, c: 40 }).limit, null);
  assert.ok(stockModel({ delay: 0, reaction: 50 }).steady); assert.ok(stockModel({ delay: 5, reaction: 60 }).swing > 100); assert.ok(stockModel({ delay: 5, reaction: 10 }).swing < stockModel({ delay: 5, reaction: 40 }).swing);
  assert.equal(fishModel({ harvest: 10 }).collapsed, -1); assert.ok(fishModel({ harvest: 20 }).collapsed > 0); assert.ok(fishModel({ harvest: 10 }).total > fishModel({ harvest: 25 }).total);
});
test('merging keeps both sides and prefers the newer edit', () => {
  const m = mergeRecords([{ id: 1, at: '1', updated: '5', text: 'new' }, { id: 2, at: '1' }], [{ id: 1, at: '1', updated: '3', text: 'old' }, { id: 3, at: '1' }]);
  assert.equal(m.length, 3); assert.equal(m.find(x => x.id === 1).text, 'new');
  const l = mergeLearning({ passed: { a: { score: .9 } }, daily: { '2027-01-01': { ids: {}, done: { logic: 1 } } } }, { passed: { a: { score: .8 } }, daily: { '2027-01-01': { ids: {}, done: { bias: 1 } } } });
  assert.equal(l.passed.a.score, .9); assert.deepEqual(Object.keys(l.daily['2027-01-01'].done).sort(), ['bias', 'logic']);
});
test('difficulty names exist', () => assert.equal(DIFFICULTY.length, 5));
