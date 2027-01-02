import { DIMENSIONS } from './taxonomy.js';
import { mean } from './util.js';

/** Scores a path through a decision: each dimension compared with the best choice that was available at each step. */
export function scorePath(sim, picks) {
  let key = 'start';
  const got = {}, best = {}, steps = [];
  for (const index of picks) {
    const node = sim.nodes[key], choice = node.choices[index];
    for (const d of Object.keys(DIMENSIONS)) { got[d] = (got[d] ?? 0) + choice.s[d]; best[d] = (best[d] ?? 0) + Math.max(...node.choices.map(c => c.s[d])); }
    steps.push({ text: node.text, choice });
    key = choice.next;
  }
  const dims = Object.entries(DIMENSIONS).map(([id, name]) => ({ id, name, value: best[id] ? got[id] / best[id] : null }));
  const known = dims.filter(d => d.value !== null);
  return { dims, steps, end: sim.ends[key] ?? null, at: key, score: known.length ? Math.round(mean(known.map(d => d.value)) * 100) / 100 : 0 };
}
export const countEnds = sim => Object.keys(sim.ends).length;
