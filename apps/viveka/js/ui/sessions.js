import { content } from '../data/content.js';
import { store } from '../data/store.js';
import { startSession } from './player.js';
import { mixed, topicPractice, assessment, dailyChallenge, choose, DAILY_SLOTS } from '../core/scheduler.js';
import { adaptiveLevel, scoreboard } from '../core/scoring.js';
import { rng, dayKey } from '../core/util.js';
import { PASS } from '../core/roadmap.js';
import { html, percent } from './html.js';

/** Builds the exercise list for every way of practising. */
const base = () => ({ startLevel: store.settings.startLevel || 1 });
const level = skill => adaptiveLevel(store.attempts, skill, base().startLevel);
const pickOne = (items, skill) => choose(items, 1, { attempts: store.attempts, level: level(skill), random: rng(Date.now()) })[0];

export const MODES = [
  { id: 'quick', name: 'Quick practice', text: 'Four mixed questions, about 5 minutes.' },
  { id: 'deep', name: 'Deep thinking', text: 'One case taken apart step by step, about 20 minutes.' },
  { id: 'challenge', name: 'Daily challenge', text: 'One hard question, the same for everyone today.' },
  { id: 'timed', name: 'Timed reasoning', text: 'Eight questions against the clock.' },
  { id: 'untimed', name: 'Untimed reasoning', text: 'Four questions. You explain your thinking before you see the answer.' },
  { id: 'expert', name: 'Expert challenge', text: 'A hard case, a long decision and an open problem.' },
  { id: 'interview', name: 'Interview practice', text: 'Situations and logic questions with a running clock.' },
  { id: 'reflection', name: 'Reflection', text: 'Look at your own thinking patterns.' },
];
export function startMode(id) {
  const pack = content.pack, a = store.attempts, again = () => startMode(id), options = { title: MODES.find(m => m.id === id).name, mode: id, back: '#/train', again };
  if (id === 'reflection') { location.hash = '#/patterns'; return; }
  if (id === 'quick') return startSession(mixed(pack, a, 4, base()), options);
  if (id === 'timed') return startSession(mixed(pack, a, 8, base()), { ...options, seconds: 90 });
  if (id === 'untimed') return startSession(mixed(pack, a, 4, { ...base(), minLevel: 2 }), { ...options, explain: true });
  if (id === 'challenge') return startSession([dailyChallenge(pack, dayKey())], { ...options, back: '#/' });
  if (id === 'deep') return startSession(content.labSteps(nextLab(1)), options);
  if (id === 'expert') return startSession([...content.labSteps(nextLab(3)), { ...pickOne(pack.sims.filter(s => s.level >= 3), 'decision'), ...simKind }, pickOne(pack.scenarios.filter(s => s.level === 4), 'decision')], options);
  const open = d => pickOne(pack.scenarios.filter(s => s.domain === d), 'decision');
  const logic = mixed(pack, a, 2, { ...base(), minLevel: 2, skills: ['logic', 'analysis'] });
  return startSession([open('engineering'), logic[0], open('workplace'), logic[1], open('leadership')], { ...options, clock: true });
}
const simKind = { kind: 'sim', skill: 'decision', sub: 'simulation' };
/** The easiest case at or above a level that has not been worked on, otherwise the one done longest ago. */
export function nextLab(min) {
  const last = new Map(); for (const x of store.attempts) if (x.item.startsWith('lab-')) last.set(x.item.split('.')[0], x.at);
  return content.pack.labs.filter(l => l.level >= min).sort((x, y) => (last.get(x.id) ?? '').localeCompare(last.get(y.id) ?? '') || x.level - y.level)[0];
}
export function startTopics(subs, title, back, chosenLevel, n = 6) {
  const skill = content.pack.questions.find(q => subs.includes(q.sub))?.skill, l = chosenLevel || level(skill);
  startSession(topicPractice(content.pack, store.attempts, subs, n, { level: l }), { title, back, mode: 'topic', again: () => startTopics(subs, title, back, chosenLevel, n) });
}
export function startDaily(slot) {
  const day = dayKey(), plan = store.daily(content.pack, day), item = content.item(plan.ids[slot]), name = DAILY_SLOTS.find(s => s.id === slot).name;
  startSession([item], { title: name, back: '#/', mode: 'daily', onDone: async results => { await store.finishDaily(slot, results[0].score, day); } });
}
export function startAssessment(def) {
  startSession(assessment(content.pack, store.attempts, def), {
    title: `Assessment: ${def.name}`, back: `#/level/${def.id}`, mode: 'assessment', exam: true,
    onDone: async results => {
      const score = results.reduce((x, r) => x + r.score, 0) / results.length, ok = score >= PASS;
      if (ok) await store.updateLearning(l => { if (!l.passed[def.id] || l.passed[def.id].score < score) l.passed[def.id] = { score, at: new Date().toISOString() }; });
      return html`<p class="note">${ok ? `Passed. You needed ${percent(PASS)}.` : `You need ${percent(PASS)} to pass. Practise the topics below and try again: the next assessment uses other questions.`}</p>`;
    },
  });
}
export function startAssignment(def) {
  startSession([{ id: `task-${def.id}`, kind: 'open', skill: 'critical', sub: 'case', level: def.max, title: `Assignment: ${def.name}`, text: def.assignment, points: def.points }], { title: 'Assignment', back: `#/level/${def.id}`, mode: 'assignment', assignment: def.id });
}
/** Links such as #/play/lab/lab-1, #/play/sim/sim-offers or #/play/item/log-ded-1. */
export function startLink(kind, id) {
  const x = content.item(id) ?? content.index.get(id), back = { lab: '#/m/critical', sim: '#/decide' }[kind] ?? (history.length > 1 ? sessionStorage.getItem('viveka.from') : null) ?? '#/train';
  if (!x) return false;
  startSession(kind === 'lab' ? content.labSteps(x) : kind === 'sim' ? [{ ...x, ...simKind }] : [x], { title: x.title, back, mode: kind });
  return true;
}
export const overview = () => scoreboard(store.attempts);
