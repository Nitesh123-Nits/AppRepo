// Validates the content in tools/content/*.txt and writes js/content.js.  Usage: node apps/kamai/tools/build.mjs
// Every idea's start-up budget must fall inside its cost range and its sample month inside its income range,
// so the numbers shown on cards, in the budget table and in the calculator can never disagree.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTORS, JOBSECTORS, SKILLS, WHO, PLACES, MODES, LICENCES, QUALS, SCHEMES, SCAMS, STEPS, SIDE, GLOSSARY, checked } from './guide.mjs';

import { WGROUPS, WTEAM, WJOBS, WSAFE, WSHG, WSCHEMES, WOMEN, STATES, KINDS, KIND_OF } from './women.mjs';
import { COLLECTIONS, MONTHS, RESOURCES, TEMPLATES } from './extra.mjs';

const here = dirname(fileURLToPath(import.meta.url)), dir = join(here, 'content');
const errors = [], err = (id, m) => errors.push(`${id}: ${m}`);
const list = s => (s || '').trim() === '-' ? [] : (s || '').split(',').map(x => x.trim()).filter(Boolean);
const semi = s => s.split(/\s*;\s*/).map(x => x.trim()).filter(Boolean);
const range = (id, s) => { const m = /^(\d+)-(\d+)$/.exec((s || '').trim()); if (!m || +m[1] > +m[2]) { err(id, `bad range "${s}"`); return [0, 0]; } return [+m[1], +m[2]]; };
const kv = line => Object.fromEntries(line.split('|').map(p => p.trim()).map(p => [p[0], p.slice(1).trim()]));

function blocks(file) {
  return readFileSync(join(dir, file), 'utf8').split(/^# /m).slice(1).map(b => {
    const [head, ...rows] = b.trim().split('\n'); const f = { steps: [] };
    for (const r of rows) { if (!r.trim()) continue; const k = r[0], v = r.slice(2).trim(); if (r[1] !== ' ') err(head, `bad line "${r}"`); if (k === '1') f.steps.push(v); else if (k === 'q' && v.includes(' | ')) (f.q ??= []).push(v); else if (f[k]) err(head, `duplicate "${k}"`); else f[k] = v; }
    return { head: head.split('|').map(x => x.trim()), f };
  });
}
const need = (id, f, keys) => keys.forEach(k => { if (!f[k]) err(id, `missing "${k}"`); });
const inSet = (id, vals, set, what) => vals.forEach(v => { if (!(v in set)) err(id, `unknown ${what} "${v}"`); });

const ideas = readdirSync(dir).filter(f => /^\d/.test(f)).sort().flatMap(blocks).map(({ head: [id, name, sector], f }) => {
  need(id, f, ['m', 'c', 'd', 'y', 'b', 'u', 'f', 'l', 'x', 'g']);
  const m = kv('m ' + f.m), c = kv('c ' + f.c), cost = range(id, c.c), income = range(id, c.i);
  const budget = semi(f.b).map(x => { const i = x.lastIndexOf('='); return [x.slice(0, i), +x.slice(i + 1)]; });
  const [unit, price, vc, qty, fixed] = f.u.split('|').map((x, i) => i ? +x : x.trim());
  if ([price, vc, qty, fixed].some(Number.isNaN)) err(id, 'bad unit line');
  const total = budget.reduce((s, b) => s + b[1], 0), profit = Math.round(qty * (price - vc) - fixed);
  if (!(total >= cost[0] && total <= cost[1])) err(id, `budget ${total} outside cost ${cost}`);
  if (!(profit >= income[0] && profit <= income[1])) err(id, `profit ${profit} outside income ${income}`);
  const o = { id, name, sector, modes: list(m.m), place: list(m.p), hours: range(id, m.h), setup: +m.s, risk: +m.r, skills: list(m.k), who: list(m.w), cost, income,
    what: f.d, why: f.y, budget, unit: { name: unit, price, vc, qty, fixed }, steps: f.steps, first: f.f, lic: list(f.l), risks: semi(f.x), grow: f.g };
  if (!(sector in SECTORS)) err(id, `unknown sector ${sector}`);
  inSet(id, o.modes, MODES, 'mode'); inSet(id, o.place, PLACES, 'place'); inSet(id, o.skills, SKILLS, 'skill'); inSet(id, o.who, WHO, 'who'); inSet(id, o.lic, LICENCES, 'licence');
  if (o.modes.includes('side') && o.hours[0] > 25) err(id, 'side ideas must be possible in 25 hours a week');
  if (o.steps.length < 4) err(id, 'needs 4 steps'); if (o.risks.length < 3) err(id, 'needs 3 risks'); if (![1, 2, 3].includes(o.risk)) err(id, 'risk 1-3'); if (!(o.setup > 0)) err(id, 'setup weeks');
  return o;
});
const jobs = blocks('jobs.txt').map(({ head: [id, name, sector, type], f }) => {
  need(id, f, ['q', 'd', 'y', 'a', 'x', 'g']); const q = kv('q ' + f.q);
  if (!(sector in JOBSECTORS)) err(id, `unknown job sector ${sector}`); inSet(id, [q.q], QUALS, 'qualification');
  if (!['gov', 'private', 'trade'].includes(type)) err(id, 'job type'); if (f.steps.length < 3) err(id, 'needs 3 steps');
  return { id, name, sector, type, qual: q.q, pay: range(id, q.p), later: range(id, q.l), months: range(id, q.t), what: f.d, why: f.y, steps: f.steps, where: f.a, watch: semi(f.x), grow: f.g };
});
// Playbooks: deep plans attached to ideas that already exist.
for (const { head: [id], f } of blocks('playbooks.txt')) {
  const idea = ideas.find(i => i.id === id); if (!idea) { err(id, 'playbook for an unknown idea'); continue; }
  if (idea.book) err(id, 'duplicate playbook'); need(id, f, ['p', 's', 'b', 'q']);
  const weeks = f.steps.map(s => s.split(/\s*\|\s*/)); if (weeks.length !== 4 || weeks.some(w => w.length !== 2)) err(id, 'playbook needs 4 stages');
  const prices = semi(f.p || '').map(x => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; }); if (prices.length < 3 || prices.some(p => !p[0] || !p[1])) err(id, 'bad price menu');
  const faq = [].concat(f.q || []).map(x => x.split(/\s*\|\s*/)); if (faq.length !== 3 || faq.some(q => q.length !== 2)) err(id, 'playbook needs 3 questions');
  idea.book = { weeks, prices, script: f.s, source: f.b, faq };
}
const known = new Set(ideas.map(i => i.id));
for (const c of [...WGROUPS, { id: 'team', ids: WTEAM }]) c.ids.forEach(x => { if (!known.has(x)) err('women ' + c.id, `unknown idea "${x}"`); else { const w = ideas.find(i => i.id === x).who; if (!w.includes('women')) w.unshift('women'); } });
WJOBS.forEach(x => { if (!jobs.some(j => j.id === x)) err('women', `unknown job "${x}"`); });
const ALLSCHEMES = [...SCHEMES.map(s => ({ ...s, kind: KIND_OF[s.id], ...(WOMEN[s.id] && { w: WOMEN[s.id] }) })), ...WSCHEMES];
for (const s of ALLSCHEMES) if (!s.kind || s.kind.some(k => !(k in KINDS))) err(s.id, 'scheme needs a known kind');
for (const c of [...COLLECTIONS, ...MONTHS]) c.ids.forEach(x => { if (!known.has(x)) err(c.id || 'month', `unknown idea "${x}"`); });
if (MONTHS.length !== 12) err('months', 'needs 12');
for (const set of [ideas, jobs]) { const seen = new Set(); set.forEach(x => { if (seen.has(x.id)) err(x.id, 'duplicate id'); seen.add(x.id); }); }
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const data = { SECTORS, JOBSECTORS, SKILLS, WHO, PLACES, MODES, LICENCES, QUALS, SCHEMES: ALLSCHEMES, SCAMS, STEPS, SIDE, GLOSSARY, WGROUPS, WTEAM, WJOBS, WSAFE, WSHG, STATES, KINDS, COLLECTIONS, MONTHS, RESOURCES, TEMPLATES, checked, ideas, jobs };
writeFileSync(join(here, '../js/content.js'), `// Generated by tools/build.mjs. Edit tools/content/*.txt or tools/guide.mjs instead.\nconst DATA = ${JSON.stringify(data)};\nif (typeof module !== "undefined") module.exports = DATA;\n`);
console.log(`${ideas.length} ideas, ${ideas.filter(i => i.book).length} playbooks, ${jobs.length} career paths written`);
