import { rng, dayKey, daysBetween, clamp } from './util.js';
import { adaptiveLevel, topics } from './scoring.js';
import { generate, GENERATED_SUBS } from './generators.js';

const REVIEW_AFTER = 3;   // days before a missed question comes back

function history(attempts) {
  const h = new Map();
  for (const a of attempts) { const o = h.get(a.item); if (!o || a.at > o.at) h.set(a.item, a); }
  return h;
}
/**
 * Picks items for one person: near their level first, then missed ones that are due for review, then unseen ones,
 * then weak topics. Repeats come last, the oldest first. Within a pick, topics are mixed.
 */
export function choose(items, n, { attempts, level, today = dayKey(), random = rng(`${today}`), exclude = new Set() }) {
  const seen = history(attempts), weak = new Map(topics(attempts).map(t => [t.sub, t.accuracy]));
  const score = it => {
    const last = seen.get(it.id);
    let s = -Math.abs(it.level - level) * 3 + random.next() * 2;
    if (last) {
      const age = daysBetween(dayKey(new Date(last.at)), today);
      s += last.score < 1 && age >= REVIEW_AFTER ? 3 : -12 + Math.min(age, 120) / 15;
    }
    if (weak.has(it.sub)) s += (1 - weak.get(it.sub)) * 2;
    return s;
  };
  const ranked = items.filter(it => !exclude.has(it.id)).map(it => [score(it), it]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const out = [], used = new Map();
  const cap = Math.max(1, Math.ceil(n / Math.max(1, new Set(ranked.map(i => i.sub)).size)));
  for (const it of ranked) { if (out.length === n) break; if ((used.get(it.sub) ?? 0) < cap) { out.push(it); used.set(it.sub, (used.get(it.sub) ?? 0) + 1); } }
  for (const it of ranked) { if (out.length === n) break; if (!out.includes(it)) out.push(it); }
  return out;
}

export const DAILY_SLOTS = [
  { id: 'critical', name: 'Critical thinking' }, { id: 'logic', name: 'Logic puzzle' }, { id: 'analysis', name: 'Analysis' }, { id: 'decision', name: 'A real decision' },
  { id: 'bias', name: 'Spot the bias' }, { id: 'creative', name: 'Creative exercise' }, { id: 'reflection', name: 'Reflection' },
];
/** Seven items for a day. The result is stored the first time, so it does not change while the person works through it. */
export function dailyPlan(pack, attempts, today, startLevel) {
  const level = skill => adaptiveLevel(attempts, skill, startLevel);
  const one = (items, skill, slot) => choose(items, 1, { attempts, level: level(skill), today, random: rng(`${today}${slot}`) })[0].id;
  const q = skill => pack.questions.filter(x => x.skill === skill);
  const random = rng(`${today}daily`);
  // Every third day the logic slot is a freshly generated puzzle.
  const logicLevel = level('logic');
  const logic = random.int(0, 2) === 0 ? generate(random.pick(['seq', 'syl', 'liar', 'ord']), logicLevel, random.int(1, 999999)).id : one(q('logic'), 'logic', 'logic');
  const decisions = [...q('decision'), ...q('problem'), ...pack.scenarios];
  return {
    critical: one(q('critical'), 'critical', 'critical'), logic, analysis: one(q('analysis'), 'analysis', 'analysis'), decision: one(decisions, 'decision', 'decision'),
    bias: one(q('bias'), 'bias', 'bias'), creative: one(pack.creative, 'creative', 'creative'),
    reflection: pack.reflections[Math.abs(daysBetween('2026-01-01', today)) % pack.reflections.length].id,
  };
}
/** The same challenge for everybody on a given day. */
export function dailyChallenge(pack, today) {
  const hard = pack.questions.filter(q => q.level >= 3).sort((a, b) => a.id < b.id ? -1 : 1);
  const i = Math.abs(daysBetween('2026-01-01', today));
  return rng(`challenge${Math.floor(i / hard.length)}`).shuffle(hard)[i % hard.length];
}

/** Mixed practice across skills. */
export function mixed(pack, attempts, n, { startLevel = 1, minLevel = 0, skills = ['logic', 'critical', 'analysis', 'bias', 'problem', 'decision'], random = rng(Date.now()) } = {}) {
  const out = [], order = random.shuffle(skills);
  for (let i = 0; out.length < n; i++) {
    const skill = order[i % order.length], level = clamp(adaptiveLevel(attempts, skill, startLevel), Math.max(1, minLevel), 4);
    const pool = pack.questions.filter(q => q.skill === skill);
    out.push(...choose(pool, 1, { attempts, level, random, exclude: new Set(out.map(x => x.id)) }));
  }
  return out;
}
/** Practice inside some topics. Where puzzles can be generated, fresh ones are mixed in, so it never runs dry. */
export function topicPractice(pack, attempts, subs, n, { level, random = rng(Date.now()) }) {
  const pool = pack.questions.filter(q => subs.includes(q.sub));
  const types = subs.flatMap(s => GENERATED_SUBS[s] ?? []);
  const seen = new Set(attempts.map(a => a.item));
  const unseen = pool.filter(q => !seen.has(q.id)).length;
  const fresh = types.length ? Math.min(n, Math.max(subs.length === 1 ? Math.ceil(n * 0.6) : Math.ceil(n * 0.25), n - unseen)) : 0;
  const made = Array.from({ length: fresh }, () => generate(random.pick(types), level, random.int(1, 999999)));
  return random.shuffle([...choose(pool, n - fresh, { attempts, level, random }), ...made]);
}
/** Ten questions for a level's assessment, in its difficulty range, preferring ones not seen before. */
export function assessment(pack, attempts, def, { n = 10, random = rng(Date.now()) } = {}) {
  const pool = pack.questions.filter(q => def.subs.includes(q.sub) && q.level >= def.min && q.level <= def.max);
  return random.shuffle(choose(pool, n, { attempts, level: Math.round((def.min + def.max) / 2), random }));
}
