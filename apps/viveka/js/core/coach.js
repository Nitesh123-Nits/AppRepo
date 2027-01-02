import { analyse, needsHelp } from './reasoning.js';
import { hash } from './util.js';

/**
 * The offline thinking coach: a Socratic dialogue that asks one question at a time, built from what the person wrote.
 * It walks through the stages below, but anything doubtful in the last message (an absolute, a guess about motives…)
 * is questioned first. It never gives an answer. With a server, the AI coach follows the same method (see api.coach).
 */
export const STAGES = ['claim', 'reasons', 'evidence', 'assumptions', 'alternatives', 'counter', 'falsify', 'test', 'restate'];
export const STAGE_NAMES = { claim: 'Claim', reasons: 'Reasons', evidence: 'Evidence', assumptions: 'Assumptions', alternatives: 'Alternatives', counter: 'Objections', falsify: 'What would change my mind', test: 'Next test', restate: 'Where I stand now' };

const COUNTEREXAMPLES = [
  [/\b(business|start-?up|company|product|customers?|sell|market)\b/i, ['Plenty of good products have failed because nobody heard of them, or because the price did not cover the cost. What makes this case different?', 'Betamax was widely considered better than VHS and lost. What besides quality decides here?']],
  [/\b(hire|hiring|candidate|interview|recruit|team member)\b/i, ['Some people interview brilliantly and struggle in the job, and the reverse. What have you seen them actually do?']],
  [/\b(ai|automation|software|app|code|rewrite|microservices?|architecture|framework|technology)\b/i, ['Many rewrites took twice as long as planned and brought back old bugs. What would make this one different?', 'A technology can be excellent and wrong for a team of this size. What does yours need?']],
  [/\b(invest\w*|shares?|stocks?|crypto|savings?|loan|property)\b/i, ['People who were equally sure have lost money on similar ideas. What did they overlook that you have checked?']],
  [/\b(diet|exercise|sleep|health|vitamins?|weight)\b/i, ['Many people feel better after any change at all, for a while. How would you tell this effect from a real one?']],
  [/\b(study|studying|exam|learn|learning|school|college|degree|course)\b/i, ['Some people work many hours and remember little. What matters besides the time spent?']],
  [/\b(job|career|salary|offer|promotion|boss|manager|resign|quit)\b/i, ['Someone in your position chose the opposite and is content with it. What might they have weighed differently?']],
  [/\b(friend|partner|family|parents?|relationship|marriage)\b/i, ['How would the other person describe the same situation? Which part would they consider unfair?']],
];
const QUESTIONS = {
  reasons: ['What is your main reason for thinking so?', 'What makes you believe that? Give me the strongest reason first.'],
  evidence: ['What evidence supports that reason? What have you seen yourself, and what have you only heard?', 'If I doubted that, what could you show me?'],
  assumptions: ['For your reason to lead to your conclusion, something else has to be true. What is it?', 'What are you taking for granted here that you have not checked?'],
  alternatives: ['What other explanation or option would fit the same facts?', 'Suppose you could not choose this. What would be your second choice, and why is it only second?'],
  counter: ['What would an intelligent person who disagrees with you say? Put it as strongly as you can.'],
  falsify: ['What would you have to find out to change your mind? Be as specific as you can.', 'Which single fact would make your conclusion wrong?'],
  test: ['How could you check your shakiest assumption cheaply, this week?', 'What is the smallest step that would teach you something before you commit?'],
  restate: ['Now say your view again in one or two sentences. What has changed, and how sure are you in percent?'],
};
const EMPTY = /^(i )?(don'?t know|dont know|no idea|not sure|idk|nothing|none|no|yes|ok|okay|maybe|hm+)\W*$/i;
const WANTS_ANSWER = /\b(just tell me|give me the answer|what(?:'s| is) the (?:right |correct )?answer|you tell me|what should i do|what do you think)\b/i;
const SMALLER = {
  reasons: 'Then start smaller: when did you first think so? What had just happened?',
  evidence: 'That is useful to know. What could you look at, or whom could you ask, to find out?',
  assumptions: 'Try this: imagine that your plan fails although your reason was right. What was missing?',
  alternatives: 'Borrow a pair of eyes: what would your most cautious friend suggest? And your boldest?',
  counter: 'Think of a real person who would disagree. What matters to them that you have not mentioned?',
  falsify: 'Picture yourself a year from now saying "I was wrong". What did you discover?',
  test: 'What could you find out in one hour, with one phone call or one search?',
  restate: 'Complete this: "I think that…, mainly because…, unless…"',
};

export const HELP_MESSAGE = 'This sounds much bigger than a thinking exercise, and I am glad that you said it. I am a simple program and not the right help for this. Please talk to someone now: a person you trust, or a doctor. If you might act on these thoughts, call your local emergency number. In India, Tele-MANAS answers day and night on 14416. Elsewhere, findahelpline.com lists lines by country. Is there someone who can be with you right now?';

const quote = s => s.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
const clip = (s, n = 110) => s.length > n ? `${s.slice(0, s.lastIndexOf(' ', n))}…` : s;
/** "A because B" gives { claim: A, reason: B }. */
export function splitClaim(text) {
  const t = quote(text.replace(/^(i (?:really )?(?:think|believe|feel|guess)(?: that)?|in my opinion,?|imo)\s+/i, ''));
  const m = /^(.{5,}?)[,;]?\s+(?:because|since|as)\s+(.{5,})$/i.exec(t);
  return m ? { claim: m[1].trim(), reason: m[2].trim() } : { claim: t, reason: null };
}

export function start(text) {
  const state = { stage: 'claim', notes: {}, flags: [], asked: [], log: [] };
  return reply(state, text);
}

/** Returns the next state and what the coach says. `say` is a list of short messages. */
export function reply(previous, text) {
  const state = structuredClone(previous);
  state.log.push({ who: 'you', text });
  const done = say => { for (const s of say) state.log.push({ who: 'coach', text: s }); return { state, say }; };
  if (needsHelp(text)) { state.paused = true; return done([HELP_MESSAGE]); }
  const pick = xs => xs[hash(state.notes.claim ?? text) % xs.length];
  const say = [];

  if (state.stage === 'claim') {
    if (text.trim().split(/\s+/).length < 4) return done(['Give me a full sentence: what do you believe, or what do you have to decide?']);
    if (/\?\s*$/.test(text)) return done([`That is a question, so you probably have a first hunch. What is your tentative answer, and why?`]);
    const { claim, reason } = splitClaim(text);
    state.notes.claim = claim;
    if (reason) state.notes.reasons = reason;
    state.stage = reason ? 'evidence' : 'reasons';
    const flag = nextFlag(state, text);
    say.push(reason ? `So your claim is "${clip(claim)}", and your reason is "${clip(reason)}".` : `So your claim is "${clip(claim)}".`);
    say.push(flag ? flag.ask : reason ? `Suppose the reason is true. Is that enough on its own to make the claim true? What supports it?` : pick(QUESTIONS.reasons));
    return done(say);
  }
  if (state.stage === 'done') return done(['We have been through the whole argument. Start a new one when you like, or continue with this one in your journal.']);

  if (WANTS_ANSWER.test(text) && text.split(/\s+/).length < 14) return done([`I won't decide for you: you would have an answer, but not your own. ${SMALLER[state.stage]}`]);
  if (EMPTY.test(text.trim())) { state.stuck = (state.stuck ?? 0) + 1; if (state.stuck < 2) return done([SMALLER[state.stage]]); say.push('Let us leave that open. An honest gap is worth noting.'); state.notes[state.stage] ??= '(still open)'; }
  else {
    state.notes[state.stage] = state.notes[state.stage] && state.notes[state.stage] !== '(still open)' ? `${state.notes[state.stage]} / ${quote(text)}` : quote(text);
    const flag = nextFlag(state, text);
    // One follow-up at most in each stage, so the conversation keeps moving.
    if (flag && state.probed !== state.stage && state.stage !== 'restate') { state.probed = state.stage; return done([flag.ask]); }
  }
  state.stuck = 0;
  const next = STAGES[STAGES.indexOf(state.stage) + 1];
  if (!next) {
    state.stage = 'done';
    const a = analyse(state.log.filter(l => l.who === 'you').map(l => l.text).join(' '));
    state.missing = a.signals.filter(s => !s.found).map(s => s.name);
    const open = STAGES.filter(s => !state.notes[s] || state.notes[s] === '(still open)').map(s => STAGE_NAMES[s].toLowerCase());
    say.push('Good. Below is your argument as you built it.' + (open.length ? ` Still open: ${open.join(', ')}.` : ' You have thought about every part of it.'));
    return done(say);
  }
  state.stage = next;
  if (next === 'counter') {
    const match = COUNTEREXAMPLES.find(([re]) => re.test(state.notes.claim));
    say.push(match ? pick(match[1]) : pick(QUESTIONS.counter));
  } else say.push(pick(QUESTIONS[next]));
  return done(say);
}
function nextFlag(state, text) {
  const flag = analyse(text).flags.find(f => !state.flags.includes(f.type));
  if (flag) state.flags.push(flag.type);
  return flag;
}

/* ---------- debate ---------- */
/** The sparring partner answers with the strongest point that has not been dealt with yet, and never agrees just to please. */
export function debateReply(topic, side, text, used = []) {
  const mine = topic[side], theirs = topic[side === 'for' ? 'against' : 'for'];
  const mentions = (p, t) => p.keys.some(k => new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(t));
  const a = analyse(text);
  const made = mine.filter(p => mentions(p, text));
  const say = [];
  const hit = made.find(p => !used.includes(p.point));
  if (hit) { say.push(hit.reply); used = [...used, hit.point]; }
  const counter = theirs.find(p => !used.includes(p.point) && !mentions(p, text)) ?? theirs.find(p => !used.includes(p.point));
  if (counter) { say.push(`And here is what you have not dealt with: ${counter.point.charAt(0).toLowerCase()}${counter.point.slice(1)}`); used = [...used, counter.point]; }
  const flag = a.flags.find(f => f.type !== 'vague') ?? null;
  if (flag) say.push(flag.ask);
  if (!a.signals.find(s => s.id === 'evidence').found) say.push('So far this is an assertion. What evidence would persuade someone who is undecided?');
  if (!say.length) say.push('That is well argued. Now attack your own weakest sentence before I do.');
  return { say: say.slice(0, 3), used, made: made.map(p => p.point), flags: a.flags };
}
export function judgeDebate(topic, side, turns, steelman) {
  const mine = turns.join('\n'), a = analyse(mine), s = analyse(steelman);
  const mentions = (p, t) => p.keys.some(k => t.toLowerCase().includes(k));
  const other = topic[side === 'for' ? 'against' : 'for'];
  const parts = [
    { name: 'Reasons given', value: Math.min(1, topic[side].filter(p => mentions(p, mine)).length / 2 * 0.6 + (a.signals[0].found ? 0.4 : 0)) },
    { name: 'Evidence', value: a.signals.find(x => x.id === 'evidence').found ? 1 : 0.2 },
    { name: 'Answering objections', value: Math.min(1, (a.signals.find(x => x.id === 'counter').found ? 0.5 : 0) + other.filter(p => mentions(p, mine)).length * 0.25) },
    { name: 'Clean reasoning', value: Math.max(0, 1 - a.flags.filter(f => f.type !== 'vague').length * 0.25) },
    { name: 'Fairness to the other side', value: Math.min(1, other.filter(p => mentions(p, steelman)).length / 2 * 0.6 + Math.min(1, s.words / 40) * 0.4) },
  ];
  return { parts, score: Math.round(parts.reduce((x, p) => x + p.value, 0) / parts.length * 100) / 100, flags: a.flags, missed: other.filter(p => !mentions(p, steelman) && !mentions(p, mine)).map(p => p.point) };
}
