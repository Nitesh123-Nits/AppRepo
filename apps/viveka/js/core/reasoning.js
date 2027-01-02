import { clamp } from './util.js';
/**
 * Reads a written answer for the moves of good reasoning. This is pattern matching, not understanding: it can see that
 * evidence or an alternative is mentioned, never whether it is right. The app says so wherever it shows the result.
 */
const words = text => text.trim().split(/\s+/).filter(Boolean);
const SIGNALS = {
  reason: { name: 'Gives reasons', re: /\b(because|since|so that|therefore|which means|as a result|due to|the reason|this suggests|that is why|hence|leads? to)\b/i, ask: 'What is your reason? Finish the sentence "…because…".' },
  evidence: { name: 'Uses evidence', re: /\b(data|evidence|measur\w*|record(s|ed)?|numbers?|figures?|percent|percentage|survey|stud(y|ies)|compar\w*|test(s|ed|ing)?|trial|experiment|count(ed)?|log(s|ged)?|observ\w*|check(s|ed|ing)?|ask(ed|ing)?|for example|for instance)\b|\d+\s?%|₹\s?\d|\b\d{2,}\b/i, ask: 'What have you seen, counted or checked that supports this?' },
  alternatives: { name: 'Considers alternatives', re: /\b(alternativ\w*|another (reason|explanation|option|way|possibility|cause)|other (reasons?|explanations?|options?|ways?|possibilit\w+|causes?)|instead|either|or (maybe|perhaps)|could also|might also|on the other hand|option [abc123]|a third)\b/i, ask: 'What is one other option or explanation?' },
  uncertainty: { name: 'Shows uncertainty', re: /\b(might|may|maybe|perhaps|probably|possibly|likely|unlikely|unsure|not sure|uncertain|don't know|do not know|depends?|unless|if|assum\w*|roughly|about \d|guess|confiden\w*)\b/i, ask: 'How sure are you, and what would change your mind?' },
  consequences: { name: 'Looks ahead', re: /\b(long[- ]term|short[- ]term|later|eventually|over time|in the future|next (month|year|week)|years?|months?|consequences?|side effects?|then (they|people|we|it)|would (cause|lead|mean)|afterwards|risk\w*|worst case|what if)\b/i, ask: 'And then what? What happens in a year, and what could go wrong?' },
  counter: { name: 'Meets the other side', re: /\b(however|although|though|but|even if|despite|admittedly|critics?|someone (could|might)|one could argue|they (would|might) say|to be fair|objection|downside|drawback|against this|trade-?offs?)\b/i, ask: 'What would a sensible person say against this?' },
};
export const SIGNAL_NAMES = Object.fromEntries(Object.entries(SIGNALS).map(([k, v]) => [k, v.name]));

const FLAGS = [
  { type: 'absolute', name: 'Absolute claims', re: /\b(always|never|everyone|everybody|no one|nobody|all (?:of )?(?:the )?\w+|every \w+|impossible|nothing ever|completely)\b/i, ask: p => `You say "${p}". Can you think of one exception?` },
  { type: 'certainty', name: 'Certainty without support', re: /\b(obviously|clearly|of course|definitely|certainly|without (?:a )?doubt|undoubtedly|guaranteed?|everyone knows|it goes without saying|100%)\b/i, ask: p => `What stands behind "${p}"? If someone did not find it so, what would you show them?` },
  { type: 'popularity', name: 'Relying on what others think', re: /\b(most people (?:think|say|believe|agree|do)|everyone (?:is|says|does|thinks|agrees|uses)|so many people|millions of people|popular opinion|people say)\b/i, ask: p => `"${p}": did they check, or did they follow one another?` },
  { type: 'authority', name: 'Relying on authority', re: /\b(experts? (?:say|agree|believe)|(?:my )?(?:boss|teacher|doctor|professor|manager|father|mother|uncle) (?:says|said|told|thinks)|scientists say|according to|studies show|research shows)\b/i, ask: p => `You rely on "${p}". What is that based on, and would others in the field agree?` },
  { type: 'anecdote', name: 'One case as proof', re: /\b(my friend|a friend of mine|i know (?:someone|a guy|a person|people)|i once|last time|in my experience|my (?:cousin|neighbour|neighbor|brother|sister) )\b/i, ask: () => 'That is one experience. How typical is it, and how could you find out?' },
  { type: 'dichotomy', name: 'Only two options', re: /\b(either\b.{3,60}\bor\b|only two (?:options|choices|ways)|no other (?:option|choice|way)|the only (?:option|choice|way)|no choice)\b/i, ask: () => 'You describe a limited choice. What would a third option look like?' },
  { type: 'sunk', name: 'Counting past costs', re: /\b(already (?:spent|invested|put|paid|worked|given)|come (?:so|this) far|(?:so much|too much) (?:time|money|effort)(?: already)?|waste (?:of )?(?:all )?(?:that|the|my|our))\b/i, ask: () => 'You mention what has already been spent. If you started fresh today, would you still choose this?' },
  { type: 'motive', name: 'Guessing motives', re: /\b((?:he|she|they)(?:'s| is| are|'re)? (?:just |only |simply |obviously )?(?:jealous|lazy|selfish|trying to|doesn't care|don't care|want(?:s)? to (?:hurt|harm|annoy)|hates?|careless|stupid))\b/i, ask: p => `You say "${p}". What situation could explain the same behaviour?` },
  { type: 'prediction', name: 'Predictions without a range', re: /\b(will (?:definitely |surely |certainly )?(?:succeed|fail|work|win|lose|grow|rise|fall|happen|be (?:a )?(?:success|failure|fine|great|better|worse)))\b/i, ask: p => `"${p}": how likely is that, in percent? And how often did similar things turn out that way?` },
  { type: 'cause', name: 'Cause assumed from timing', re: /\b((?:since|after|ever since|as soon as) (?:we|i|they|he|she|the)\b.{3,70}\b(?:better|worse|rose|fell|increased|decreased|improved|dropped|stopped|started))\b/i, ask: () => 'One thing came after the other. What else changed in that time?' },
  { type: 'vague', name: 'Vague words', re: /\b(better|good|bad|quality|success(?:ful)?|efficient|fair|soon|a lot|improve(?:d)?)\b/i, ask: p => `What exactly do you mean by "${p}"? How would we notice it or measure it?` },
];
export const FLAG_NAMES = Object.fromEntries(FLAGS.map(f => [f.type, f.name]));

export function analyse(text) {
  const signals = Object.entries(SIGNALS).map(([id, s]) => { const m = s.re.exec(text); return { id, name: s.name, found: Boolean(m), phrase: m?.[0] ?? null, ask: s.ask }; });
  const flags = FLAGS.flatMap(f => { const m = f.re.exec(text); return m ? [{ type: f.type, name: f.name, phrase: m[0].trim(), ask: f.ask(m[0].trim()) }] : []; });
  return { words: words(text).length, signals, flags };
}

export const MIN_WORDS = 25;
/**
 * Scores an open answer: how many of the expected considerations the person says they covered (60%), and how many
 * reasoning moves are visible in the text (40%). Short answers cannot reach a full score.
 */
export function evaluateOpen(text, points, covered) {
  const a = analyse(text);
  const coverage = points.length ? covered.length / points.length : 1;
  const visible = a.signals.filter(s => s.found).length;
  const moves = Math.min(1, visible / 4);
  const depth = clamp(a.words / 60, 0.4, 1);
  return { ...a, coverage, score: Math.round((0.6 * coverage + 0.4 * moves) * depth * 100) / 100, next: a.signals.filter(s => !s.found).slice(0, 2) };
}

/** Scores a list of ideas by number, by variety of wording and by how many directions were tried. */
export function evaluateIdeas(ideas, target, lensesUsed = 0) {
  const clean = [...new Set(ideas.map(i => i.trim().toLowerCase()).filter(i => i.length > 2))];
  const starts = new Set(clean.map(i => i.replace(/^(use it as|make|a|an|the|to)\s+/g, '').split(/\s+/)[0]));
  const fluency = Math.min(1, clean.length / target);
  const variety = clean.length ? starts.size / clean.length : 0;
  return { count: clean.length, fluency, variety, score: Math.round(Math.min(1, 0.7 * fluency + 0.2 * variety * fluency + 0.1 * Math.min(1, lensesUsed / 2)) * 100) / 100 };
}

/** Words that suggest someone may be in danger. The coach then stops coaching and points to people who can help. */
const CRISIS = /\b(kill(?:ing)? myself|end(?:ing)? my life|suicid\w*|want to die|don't want to live|do not want to live|better off dead|hurt(?:ing)? myself|harm(?:ing)? myself|self[- ]harm|no reason to live)\b/i;
export const needsHelp = text => CRISIS.test(text);
