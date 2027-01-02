import { SKILLS, SUBS, CONFIDENCE } from './taxonomy.js';
import { clamp, mean, sum, groupBy, dayKey, addDays, daysBetween } from './util.js';

/**
 * Scores describe performance inside this app's exercises and nothing else. They are not an IQ.
 * Each skill has a rating from 0 to 100 that moves like a chess rating: a hard question answered well moves it up more
 * than an easy one, and the steps shrink as evidence grows. Attempt: { item, kind, skill, sub, level, score 0..1, conf, ms, at }.
 */
const START = 35;
const DIFFICULTY_RATING = [0, 22, 42, 62, 82];
export const MIN_ATTEMPTS = 5;
const MIN_SKILLS = 3;
const REPEAT_DAYS = 30;
const weightOf = a => a.kind === 'choice' || a.kind === 'sort' || a.kind === 'loop' ? 1 : 0.5;   // written answers are partly self-marked

export function ratings(attempts) {
  const skills = Object.fromEntries(Object.keys(SKILLS).map(s => [s, { rating: START, n: 0, history: [] }]));
  const lastSeen = new Map();
  for (const a of [...attempts].sort((x, y) => x.at < y.at ? -1 : 1)) {
    const s = skills[a.skill];
    if (!s) continue;
    const day = dayKey(new Date(a.at));
    const seen = lastSeen.get(a.item);
    const repeat = seen && daysBetween(seen, day) < REPEAT_DAYS ? 0.2 : 1;
    lastSeen.set(a.item, day);
    const guess = a.kind === 'choice' ? 0.25 : 0;
    const expected = guess + (1 - guess) / (1 + 10 ** ((DIFFICULTY_RATING[a.level] - s.rating) / 32));
    const step = Math.max(4, 14 - s.n * 0.35);
    s.rating = clamp(s.rating + step * weightOf(a) * repeat * (a.score - expected), 0, 100);
    s.n++;
    s.history.push([day, s.rating]);
  }
  return skills;
}

/** The public view: a whole number once there is enough evidence, otherwise null. */
export function scoreboard(attempts) {
  const r = ratings(attempts);
  const skills = Object.entries(r).map(([id, s]) => ({ id, name: SKILLS[id], n: s.n, score: s.n >= MIN_ATTEMPTS ? Math.round(s.rating) : null, missing: Math.max(0, MIN_ATTEMPTS - s.n), level: difficultyFor(s.rating), history: s.history }));
  const known = skills.filter(s => s.score !== null);
  const sorted = [...known].sort((a, b) => b.score - a.score);
  return { skills, overall: known.length >= MIN_SKILLS ? Math.round(mean(known.map(s => s.score))) : null, needSkills: Math.max(0, MIN_SKILLS - known.length), strongest: sorted[0] ?? null, weakest: sorted.length > 1 ? sorted.at(-1) : null };
}
export const difficultyFor = rating => rating < 36 ? 1 : rating < 54 ? 2 : rating < 74 ? 3 : 4;
/** The difficulty to serve next: from the rating once there is evidence, before that from the person's own choice. */
export function adaptiveLevel(attempts, skill, startLevel = 1) {
  const s = ratings(attempts)[skill];
  return s && s.n >= 3 ? difficultyFor(s.rating) : startLevel;
}

export function accuracy(attempts) { return attempts.length ? sum(attempts.map(a => a.score)) / attempts.length : null; }

/** How often the person was right each time they said "guessing", "fairly sure" or "certain". */
export function calibration(attempts) {
  const rows = Object.entries(CONFIDENCE).map(([c, { name, claim }]) => {
    const xs = attempts.filter(a => a.conf === +c && a.kind === 'choice');
    return { conf: +c, name, claim, n: xs.length, right: xs.length ? xs.filter(a => a.score === 1).length / xs.length : null };
  });
  const rated = rows.filter(r => r.n);
  const n = sum(rated.map(r => r.n));
  if (n < 10) return { rows, n, verdict: null, gap: null };
  const gap = sum(rated.map(r => r.n * (r.claim - r.right))) / n;
  return { rows, n, gap, verdict: gap > 0.08 ? 'over' : gap < -0.08 ? 'under' : 'good' };
}

/** Topics sorted from weakest to strongest, using the latest attempts only, so that old mistakes fade. */
export function topics(attempts, { min = 3, recent = 12 } = {}) {
  return [...groupBy(attempts.filter(a => SUBS[a.sub]), a => a.sub)].map(([sub, xs]) => {
    const last = [...xs].sort((a, b) => a.at < b.at ? -1 : 1).slice(-recent);
    return { sub, name: SUBS[sub].name, skill: SUBS[sub].skill, n: last.length, accuracy: accuracy(last) };
  }).filter(t => t.n >= min).sort((a, b) => a.accuracy - b.accuracy);
}

export function streak(attempts, today = dayKey()) {
  const days = new Set(attempts.map(a => dayKey(new Date(a.at))));
  let day = days.has(today) ? today : addDays(today, -1), current = 0;
  while (days.has(day)) { current++; day = addDays(day, -1); }
  let best = 0, run = 0, previous = null;
  for (const d of [...days].sort()) { run = previous && addDays(previous, 1) === d ? run + 1 : 1; best = Math.max(best, run); previous = d; }
  return { current, best, today: days.has(today), days };
}

/** One period compared with the period of equal length before it. */
export function report(attempts, length, today = dayKey()) {
  const from = addDays(today, 1 - length), before = addDays(from, -length);
  const day = a => dayKey(new Date(a.at));
  const now = attempts.filter(a => day(a) >= from && day(a) <= today), past = attempts.filter(a => day(a) >= before && day(a) < from);
  const facts = xs => ({ exercises: xs.length, minutes: Math.round(sum(xs.map(a => Math.min(a.ms, 15 * 60000))) / 60000), days: new Set(xs.map(day)).size, accuracy: accuracy(xs.filter(a => a.kind === 'choice')), reasoning: accuracy(xs.filter(a => a.kind === 'open')) });
  const perSkill = Object.keys(SKILLS).map(id => ({ id, name: SKILLS[id], n: now.filter(a => a.skill === id).length, accuracy: accuracy(now.filter(a => a.skill === id)) }));
  const trend = Array.from({ length }, (_, i) => { const d = addDays(from, i), xs = now.filter(a => day(a) === d); return { day: d, n: xs.length, accuracy: accuracy(xs.filter(a => SKILLS[a.skill])) }; });
  return { from, to: today, now: facts(now), before: facts(past), perSkill, trend, topics: topics(now, { min: 2, recent: 50 }), calibration: calibration(now), untouched: perSkill.filter(s => !s.n).map(s => s.name) };
}
