import { rng } from './util.js';

/**
 * Endless logic practice. Every puzzle is solved by exhaustive search while it is being made, so its answer is proven,
 * and its id ("gen:<type>:<level>:<seed>") is enough to rebuild it later.
 */
const NAMES = ['Asha', 'Ben', 'Chitra', 'Dev', 'Esha', 'Farid'];
const item = (r, type, level, seed, q) => ({
  id: `gen:${type}:${level}:${seed}`, kind: 'choice', level, generated: true, ...q, options: r.shuffle(q.options),
});
const numericOptions = (answer, wrong, format = String) => {
  const seen = new Set([answer]);
  const options = [{ t: format(answer), ok: true, why: 'This follows the rule exactly.' }];
  for (const [value, why] of wrong) if (!seen.has(value) && options.length < 4) { seen.add(value); options.push({ t: format(value), why }); }
  return options;
};

/* ---------- number sequences ---------- */
function sequence(level, seed) {
  const r = rng(`seq${level}${seed}`);
  const kinds = {
    1: ['add', 'double'], 2: ['growing', 'alternate'], 3: ['two', 'affine'], 4: ['fib', 'squares'],
  }[level];
  const kind = r.pick(kinds);
  const a = r.int(2, 12), d = r.int(3, 9), e = r.int(2, 5);
  let t, rule, trap;
  if (kind === 'add') { t = Array.from({ length: 6 }, (_, i) => a + d * i); rule = `Each term is ${d} more than the one before.`; trap = t[4] + d + 1; }
  if (kind === 'double') { const m = r.pick([2, 3]); t = Array.from({ length: 6 }, (_, i) => a * m ** i); rule = `Each term is ${m} times the one before.`; trap = t[4] + (t[4] - t[3]); }
  if (kind === 'growing') { t = [a]; for (let i = 0; i < 5; i++) t.push(t[i] + d + e * i); rule = `The gaps grow by ${e} each time: ${t.slice(1).map((x, i) => x - t[i]).join(', ')}.`; trap = t[4] + (t[4] - t[3]); }
  if (kind === 'alternate') { t = [a + 10]; for (let i = 0; i < 6; i++) t.push(i % 2 ? t[i] - e : t[i] + d + e); rule = `The steps alternate: add ${d + e}, then subtract ${e}.`; trap = t[5] - (t[5] - t[4]); }
  if (kind === 'two') { const b = r.int(30, 50); t = Array.from({ length: 8 }, (_, i) => i % 2 ? b - e * ((i - 1) / 2) : a + d * (i / 2)); rule = `Two threads are mixed. Odd positions rise by ${d}, even positions fall by ${e}.`; trap = t[6] + d; }
  if (kind === 'affine') { t = [a]; for (let i = 0; i < 5; i++) t.push(t[i] * 2 + e); rule = `Double the term and add ${e}.`; trap = t[4] * 2; }
  if (kind === 'fib') { t = [a, a + e]; for (let i = 0; i < 5; i++) t.push(t[i] + t[i + 1]); rule = 'Each term is the sum of the two before it.'; trap = t[5] + (t[5] - t[4]); }
  if (kind === 'squares') { t = Array.from({ length: 6 }, (_, i) => (i + e) ** 2 - a); rule = `Each term is a square minus ${a}: ${e}² − ${a}, ${e + 1}² − ${a}, and so on.`; trap = t[4] + (t[4] - t[3]); }
  const answer = t.at(-1), shown = t.slice(0, -1);
  return item(r, 'seq', level, seed, {
    skill: 'logic', sub: 'sequence', title: 'What comes next?', text: `${shown.join(', ')}, ?`,
    goal: 'Find the rule, not just a number that looks right.',
    options: numericOptions(answer, [
      [trap, 'This repeats or stretches the last step without following the full rule.'],
      [answer + e, 'Close, but the rule gives a smaller number.'], [answer - e, 'Close, but the rule gives a larger number.'],
      [answer + d + e + 1, 'No rule that fits all the earlier terms gives this.'], [answer + 1, 'One too many.'],
    ]),
    approach: `${rule} Write the gaps underneath first. If they make no sense, try ratios, or every second term.`,
    use: 'Telling steady growth from accelerating growth.',
  });
}

/* ---------- syllogisms, checked against every possible arrangement of the groups ---------- */
const TERMS = [
  ['painters', 'night owls', 'chess players'], ['invoices', 'urgent items', 'disputed items'], ['orchids', 'imported plants', 'rare plants'],
  ['trainees', 'cyclists', 'early risers'], ['reports', 'drafts', 'confidential papers'], ['cafés', 'family businesses', 'award winners'],
];
const say = { A: (x, y) => `All ${x} are ${y}.`, E: (x, y) => `No ${x} are ${y}.`, I: (x, y) => `Some ${x} are ${y}.`, O: (x, y) => `Some ${x} are not ${y}.` };
// A "world" says which of the 7 kinds of thing exist; bit i of a kind says whether it belongs to group i.
const KINDS = [1, 2, 3, 4, 5, 6, 7];
const holds = (form, x, y, world) => {
  const both = world.some(k => k >> x & 1 && k >> y & 1), only = world.some(k => k >> x & 1 && !(k >> y & 1));
  return { A: !only, E: !both, I: both, O: only }[form];
};
// Every group has at least one member, as in everyday speech.
const WORLDS = Array.from({ length: 127 }, (_, m) => KINDS.filter((_, i) => (m + 1) >> i & 1)).filter(w => [0, 1, 2].every(g => w.some(k => k >> g & 1)));
export function syllogismConclusions(premises) {
  const worlds = WORLDS.filter(w => premises.every(([f, x, y]) => holds(f, x, y, w)));
  return { worlds, valid: ['A', 'E', 'I', 'O'].filter(f => worlds.length && worlds.every(w => holds(f, 0, 2, w))) };
}
function syllogism(level, seed) {
  const r = rng(`syl${level}${seed}`);
  const terms = r.shuffle(r.pick(TERMS));
  const wantNone = level > 1 && r.next() < (level === 4 ? 0.5 : 0.35);
  for (;;) {
    const forms = level === 1 ? ['A', 'E'] : ['A', 'E', 'I', 'O'];
    const p1 = [r.pick(forms), ...(level < 3 || r.next() < 0.5 ? [0, 1] : [1, 0])], p2 = [r.pick(forms), ...(level < 2 || r.next() < 0.5 ? [1, 2] : [2, 1])];
    const { worlds, valid } = syllogismConclusions([p1, p2]);
    if (!worlds.length) continue;
    // "All" also makes "some" true here. Ask for the strongest conclusion, and never offer the weaker true one.
    const best = valid.find(f => f === 'A' || f === 'E') ?? valid[0];
    if (wantNone ? best : !best) continue;
    const name = i => terms[i], state = ([f, x, y]) => say[f](name(x), name(y));
    const rows = ['A', 'E', 'I', 'O'].filter(f => f === best || !valid.includes(f)).map(f => {
      if (f === best) return { t: say[f](name(0), name(2)), ok: true, why: 'There is no way to arrange the groups that makes both statements true and this one false.' };
      const w = worlds.find(x => !holds(f, 0, 2, x));
      const counter = f === 'A' || f === 'O' ? w.find(k => k & 1 && (f === 'A' ? !(k >> 2 & 1) : true)) : w.find(k => k & 1 && k >> 2 & 1);
      const why = {
        A: `The statements allow ${name(0)} that are not ${name(2)}${counter >> 1 & 1 ? `, even among the ${name(1)}` : ''}.`,
        E: `The statements allow ${name(0)} that are also ${name(2)}.`,
        I: `The statements allow a world in which ${name(0)} and ${name(2)} do not overlap at all.`,
        O: `The statements allow a world in which every one of the ${name(0)} belongs to the ${name(2)}.`,
      }[f];
      return { t: say[f](name(0), name(2)), why };
    });
    rows.push({ t: `None of these must be true.`, ...(best ? { why: 'One of the conclusions is forced by the two statements.' } : { ok: true, why: `The ${name(1)} do not link the other two groups firmly enough. Each conclusion can be made false.` }) });
    return item(r, 'syl', level, seed, {
      skill: 'logic', sub: 'syllogism', title: 'What must follow?', text: `${state(p1)} ${state(p2)}\nEach group has at least one member. Which conclusion must be true?`,
      goal: 'Accept only what the statements force.', options: rows,
      approach: `Draw a circle for each group and try to make the conclusion false. The ${name(1)} are the only link between the other two groups, so ask how firmly they connect them.`,
      use: 'Customer segments, access rules and any "all" or "some" statement.',
    });
  }
}

/* ---------- truth-tellers and liars ---------- */
function liars(level, seed) {
  const r = rng(`liar${level}${seed}`);
  const n = Math.min(4, Math.max(2, level)), people = r.shuffle(NAMES).slice(0, n);
  const list = names => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  const make = speaker => {
    const other = r.pick([...Array(n).keys()].filter(i => i !== speaker)), third = r.pick([...Array(n).keys()].filter(i => i !== other));
    return r.pick([
      { text: `${people[other]} is a liar.`, test: w => !w[other] },
      { text: `${people[other]} tells the truth.`, test: w => w[other] },
      ...(n > 2 ? [
        { text: `Exactly one of us is a liar.`, test: w => w.filter(x => !x).length === 1 },
        { text: `${third === speaker ? 'I' : people[third]} and ${people[other]} are of the same kind.`, test: w => w[third] === w[other] },
      ] : [{ text: `${people[other]} and I are of different kinds.`, test: w => w[speaker] !== w[other] }]),
      ...(level > 2 ? [{ text: `At least two of us are liars.`, test: w => w.filter(x => !x).length >= 2 }] : []),
    ]);
  };
  const worlds = Array.from({ length: 2 ** n }, (_, m) => people.map((_, i) => Boolean(m >> i & 1)));
  for (;;) {
    const claims = people.map((_, i) => make(i));
    if (new Set(claims.map(c => c.text)).size < n) continue;
    const clash = w => claims.findIndex((c, i) => c.test(w) !== w[i]);
    const fits = worlds.filter(w => clash(w) < 0);
    if (fits.length !== 1) continue;
    const describe = w => { const t = people.filter((_, i) => w[i]); return t.length === 0 ? 'Nobody' : t.length === n ? (n === 2 ? 'Both of them' : 'All of them') : t.length === 1 ? `Only ${t[0]}` : list(t); };
    const wrong = r.shuffle(worlds.filter(w => w !== fits[0])).slice(0, 3);
    return item(r, 'liar', level, seed, {
      skill: 'logic', sub: 'contradiction', title: 'Truth-tellers and liars',
      text: `Truth-tellers always tell the truth and liars always lie.\n${claims.map((c, i) => `${people[i]}: "${c.text}"`).join('\n')}\nWho tells the truth?`,
      goal: 'Assume, follow the consequences, and look for the clash.',
      options: [{ t: describe(fits[0]), ok: true, why: 'Every statement then fits the person who made it. No other combination works.' },
        ...wrong.map(w => { const i = clash(w); return { t: describe(w), why: `Then ${people[i]} would be a ${w[i] ? 'truth-teller making a false' : 'liar making a true'} statement, which is impossible.` }; })],
      approach: `Assume that ${people[0]} tells the truth and follow what each statement then says. At the first clash, reverse the assumption. Only one combination survives.`,
      use: 'Conflicting reports, where you test which accounts can hold at the same time.',
    });
  }
}

/* ---------- orderings ---------- */
function ordering(level, seed) {
  const r = rng(`ord${level}${seed}`);
  const n = level < 3 ? 4 : 5, people = NAMES.slice(0, n);
  const perms = xs => xs.length < 2 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map(p => [x, ...p]));
  const all = perms(people), truth = r.pick(all);
  const pos = (p, x) => p.indexOf(x);
  const clues = r.shuffle(people.flatMap(a => people.filter(b => b !== a).flatMap(b => [
    { text: `${a} finished before ${b}.`, test: p => pos(p, a) < pos(p, b) },
    { text: `${a} finished directly after ${b}.`, test: p => pos(p, a) === pos(p, b) + 1 },
    { text: `${a} and ${b} did not finish next to each other.`, test: p => Math.abs(pos(p, a) - pos(p, b)) > 1 },
  ])).concat(people.map(a => ({ text: `${a} did not finish ${pos(truth, a) === 0 ? 'last' : 'first'}.`, test: p => pos(p, a) !== (pos(truth, a) === 0 ? n - 1 : 0) }))).filter(c => c.test(truth)));
  let left = all; const used = [];
  for (const c of clues) { const next = left.filter(c.test); if (next.length < left.length) { used.push(c); left = next; } if (left.length === 1) break; }
  // Drop any clue that the others already imply, so that each one is needed.
  for (const c of [...used]) { const rest = used.filter(x => x !== c); if (all.filter(p => rest.every(x => x.test(p))).length === 1) used.splice(used.indexOf(c), 1); }
  const place = r.int(1, n - 2), label = ['first', 'second', 'third', 'fourth', 'fifth'][place];
  return item(r, 'ord', level, seed, {
    skill: 'logic', sub: 'deductive', title: 'The finishing order',
    text: `${people.join(', ')} ran a race. There were no ties.\n${used.map(c => c.text).join('\n')}\nWho finished ${label}?`,
    goal: 'Combine clues until only one order is possible.',
    options: r.shuffle(people).filter(x => x !== truth[place]).slice(0, 3).map(x => ({ t: x, why: `In the only order that fits every clue, ${x} finished ${['first', 'second', 'third', 'fourth', 'fifth'][pos(truth, x)]}.` }))
      .concat({ t: truth[place], ok: true, why: `The only order that fits is ${truth.join(', ')}.` }),
    approach: 'Start with the clue that leaves the fewest positions ("directly after"). Write the possible places for each person and cross them out.',
    use: 'Scheduling and planning with dependencies.',
  });
}

/* ---------- base rates ---------- */
function baseRate(level, seed) {
  const r = rng(`base${level}${seed}`);
  const [thing, group, flag] = r.pick([['a fraudulent payment', 'payments', 'the fraud filter flags it'], ['a faulty part', 'parts', 'the scanner flags it'], ['a spam message', 'messages', 'the filter flags it'], ['a carrier of the gene', 'people', 'the test is positive']]);
  const N = 1000, bad = level < 3 ? r.pick([50, 100, 200]) : r.pick([5, 10, 20]), caught = r.pick(level < 3 ? [80, 100] : [80, 90, 100]), falseRate = r.pick(level < 3 ? [10, 20] : [5, 10]);
  const hit = bad * caught / 100, alarm = (N - bad) * falseRate / 100, answer = Math.round(100 * hit / (hit + alarm));
  const pct = x => `About ${x}%`;
  return item(r, 'base', level, seed, {
    skill: 'analysis', sub: 'statistics', title: 'How worried should you be?',
    text: `Of 1,000 ${group}, ${bad} are really cases of ${thing}. The check catches ${caught}% of them, but it also wrongly flags ${falseRate}% of the others.\nYou pick one at random, and ${flag}. How likely is it to be ${thing}?`,
    goal: 'Use the base rate instead of the accuracy of the test.',
    options: numericOptions(answer, [
      [caught === 100 ? 100 - falseRate : caught, 'This is how well the check performs. It is not how often a flag is right.'],
      [bad / 10, 'This is the chance before the check. A flag raises it.'],
      [Math.min(99, answer + 25), 'The false alarms are more numerous than this suggests.'], [Math.max(1, Math.round(answer / 2)), 'Count the flagged cases again: this is too low.'],
    ], pct),
    approach: `Count heads in 1,000. Real cases flagged: ${hit}. Others flagged by mistake: ${falseRate}% of ${N - bad} = ${Math.round(alarm * 10) / 10}. So ${hit} of ${Math.round((hit + alarm) * 10) / 10} flags are right, about ${answer}%.`,
    use: 'Alerts, screening, fraud checks and security alarms.',
  });
}

const TYPES = { seq: sequence, syl: syllogism, liar: liars, ord: ordering, base: baseRate };
const MIN_LEVEL = { liar: 2, base: 2 };
export const GENERATED_SUBS = { sequence: ['seq'], syllogism: ['syl'], contradiction: ['liar'], deductive: ['ord'], statistics: ['base'] };
export function generate(type, level, seed) { return TYPES[type](Math.max(level, MIN_LEVEL[type] ?? 1), seed); }
export function fromId(id) {
  const [, type, level, seed] = /^gen:([a-z]+):([1-4]):(\d+)$/.exec(id) ?? [];
  return TYPES[type] ? generate(type, +level, +seed) : null;
}
