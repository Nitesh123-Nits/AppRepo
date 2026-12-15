// Validates Backend Forge content: topic format, unique ids, and that every roadmap covers every section exactly once.
// Usage: node apps/backend-forge/tools/validate.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dir = fileURLToPath(new URL('../js/', import.meta.url));
const ctx = { window: {} };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ['checklist.js', 'answers.js', 'roadmaps.js', 'guide.js', 'fde.js']) vm.runInContext(readFileSync(dir + f, 'utf8'), ctx, { filename: f });
const { domains, roadmaps, guide, answers } = ctx.BF;
const topicIds = new Set();

const errors = [];
const sections = new Map();
let topics = 0;
for (const d of domains) for (const s of d.sections) {
  if (sections.has(s.id)) errors.push(`duplicate section ${s.id}`);
  sections.set(s.id, s);
  if (!s.drill?.length) errors.push(`section ${s.id} has no drill`);
  const slugs = new Set();
  for (const t of s.topics) {
    topics++;
    const p = t.split('|');
    if (p.length !== 4 || !/^[a-z0-9-]+$/.test(p[0]) || !/^[123]$/.test(p[3]) || !p[1] || !p[2]) errors.push(`bad topic in ${s.id}: ${t}`);
    if (slugs.has(p[0])) errors.push(`duplicate topic ${s.id}.${p[0]}`);
    slugs.add(p[0]);
    topicIds.add(`${s.id}.${p[0]}`);
    const a = answers?.[`${s.id}.${p[0]}`];
    if (!Array.isArray(a) || a.length !== 3 || a.some(x => typeof x !== 'string' || !x.trim())) errors.push(`topic ${s.id}.${p[0]} needs a 3-part answer in answers.js`);
  }
}
const expectLen = { r30: 30, r60: 60, r180: 26, fde: 12 };
for (const r of roadmaps) {
  if (r.items.length !== expectLen[r.id]) errors.push(`${r.id} has ${r.items.length} entries, expected ${expectLen[r.id]}`);
  const seen = new Map();
  r.items.forEach((it, i) => {
    if (!it.t || !it.b) errors.push(`${r.id} #${i + 1} missing title or build task`);
    for (const id of it.s) {
      if (!sections.has(id)) errors.push(`${r.id} #${i + 1} unknown section ${id}`);
      if (seen.has(id)) errors.push(`${r.id}: ${id} appears in #${seen.get(id)} and #${i + 1}`);
      seen.set(id, i + 1);
    }
  });
  // Core roadmaps cover every core section; a track roadmap covers every section of its own track.
  const required = domains.filter(d => d.track === r.track).flatMap(d => d.sections.map(s => s.id));
  for (const id of required) if (!seen.has(id)) errors.push(`${r.id} never covers ${id}`);
}
for (const s of sections.values()) for (const x of s.qa || []) if (x.length !== 2 || !x[0].trim() || !x[1].trim()) errors.push(`section ${s.id} has a question without an answer`);
if (!guide?.length) errors.push('guide is empty');
for (const k of Object.keys(answers || {})) if (!topicIds.has(k)) errors.push(`answers.js has unknown topic ${k}`);

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`OK: ${domains.length} domains, ${sections.size} sections, ${topics} topics (all answered); roadmaps ${roadmaps.map(r => `${r.id}=${r.items.length}`).join(', ')} each cover every section; ${guide.length} guide chapters.`);
