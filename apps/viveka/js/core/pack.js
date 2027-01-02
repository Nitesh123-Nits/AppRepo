import { SUBS, DIMENSIONS } from './taxonomy.js';

/**
 * Checks a content pack. Used when building the bundled pack (complete: true) and before accepting one from a server,
 * so that a broken item can never reach the player.
 */
export function validatePack(pack, { complete = false } = {}) {
  const problems = [];
  const ids = new Set();
  const bad = (id, message) => problems.push(`${id}: ${message}`);
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const list = key => Array.isArray(pack?.[key]) ? pack[key] : [];
  const common = (x, minLevel = true) => {
    if (!text(x?.id)) return bad('?', 'missing id'), false;
    if (!/^[a-z0-9][a-z0-9.-]{1,60}$/.test(x.id)) bad(x.id, 'invalid id');
    if (ids.has(x.id)) bad(x.id, 'duplicate id');
    ids.add(x.id);
    if (minLevel && ![1, 2, 3, 4].includes(x.level)) bad(x.id, 'level must be 1 to 4');
    return true;
  };
  const options = (id, opts) => {
    if (!Array.isArray(opts) || opts.length < 2 || opts.length > 6) return bad(id, 'needs 2 to 6 options');
    if (opts.filter(o => o.ok === true).length !== 1) bad(id, 'needs exactly one correct option');
    if (new Set(opts.map(o => o.t)).size !== opts.length) bad(id, 'repeated option');
    if (!opts.every(o => text(o.t) && text(o.why))) bad(id, 'every option needs text and a reason');
  };

  for (const q of list('questions')) {
    if (!common(q)) continue;
    if (!SUBS[q.sub] || SUBS[q.sub].skill !== q.skill) bad(q.id, `unknown topic "${q.sub}"`);
    for (const key of ['title', 'text', 'goal', 'approach', 'use']) if (!text(q[key])) bad(q.id, `missing ${key}`);
    options(q.id, q.options);
  }
  for (const lab of list('labs')) {
    if (!common(lab)) continue;
    if (!text(lab.text) || !(lab.steps?.length >= 3)) bad(lab.id, 'needs a text and at least 3 steps');
    lab.steps?.forEach((s, i) => {
      const id = `${lab.id}.${i + 1}`;
      if (s.kind === 'choice') options(id, s.options);
      else if (s.kind === 'sort') { if (!s.rows?.length || s.rows.some(r => !(r.bin >= 0 && r.bin < s.bins.length))) bad(id, 'a row has no valid group'); }
      else if (s.kind === 'open') { if (!(s.points?.length >= 2)) bad(id, 'needs at least 2 points'); }
      else bad(id, `unknown step "${s.kind}"`);
    });
  }
  for (const sim of list('sims')) {
    if (!common(sim)) continue;
    const reached = new Set();
    const walk = (key, path) => {
      if (path.includes(key)) return bad(sim.id, `cycle at ${key}`);
      reached.add(key);
      if (sim.ends?.[key]) return;
      const node = sim.nodes?.[key];
      if (!node) return bad(sim.id, `missing node "${key}"`);
      if (node.choices.length < 1) bad(sim.id, `node "${key}" has no choices`);
      for (const c of node.choices) {
        if (!text(c.note) || Object.keys(DIMENSIONS).some(d => !(c.s?.[d] >= 0 && c.s[d] <= 3))) bad(sim.id, `bad choice in "${key}"`);
        walk(c.next, [...path, key]);
      }
    };
    walk('start', []);
    for (const key of [...Object.keys(sim.nodes ?? {}), ...Object.keys(sim.ends ?? {})]) if (!reached.has(key)) bad(sim.id, `"${key}" is never reached`);
  }
  for (const d of list('debates')) if (common(d) && !(d.for?.length >= 2 && d.against?.length >= 2)) bad(d.id, 'needs at least 2 points on each side');
  for (const c of list('creative')) if (common(c) && (!text(c.text) || SUBS[c.sub]?.skill !== 'creative' || !(c.target > 0) || !c.lenses?.length)) bad(c.id, 'incomplete creative prompt');
  for (const s of list('scenarios')) if (common(s) && (!text(s.text) || !SUBS[s.sub] || !(s.points?.length >= 3))) bad(s.id, 'incomplete scenario');
  for (const l of list('loops')) {
    if (!common(l)) continue;
    if (l.links.some((k, i) => k.to !== l.links[(i + 1) % l.links.length].from || !['+', '-'].includes(k.sign))) bad(l.id, 'links do not form a loop');
    const negative = l.links.filter(k => k.sign === '-').length;
    if (l.loop !== (negative % 2 ? 'B' : 'R')) bad(l.id, 'loop type does not match its signs');
  }

  if (complete) {
    for (const b of list('biases')) for (const key of ['what', 'everyday', 'work', 'decision', 'exercise']) if (!text(b[key])) bad(b.id, `missing ${key}`);
    for (const f of list('frameworks')) if (!text(f.problem) || !(f.steps?.length >= 4) || !(f.points?.length >= 3)) bad(f.id, 'incomplete framework');
    const counts = Map.groupBy ? Map.groupBy(list('questions'), q => q.sub) : new Map();
    for (const b of list('biases')) if (!(counts.get(b.id)?.length >= 3)) bad(b.id, 'needs 3 scenarios');
    for (const l of list('roadmap')) {
      for (const s of l.subs) if (!SUBS[s]) bad(l.id, `unknown topic "${s}"`);
      const pool = list('questions').filter(q => l.subs.includes(q.sub) && q.level >= l.min && q.level <= l.max);
      if (pool.length < 15) bad(l.id, `only ${pool.length} questions for its assessment`);
      if (l.lessons.length < 3) bad(l.id, 'needs 3 lessons');
    }
  }
  return problems;
}
