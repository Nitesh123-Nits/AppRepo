import { validatePack } from '../core/pack.js';
import { fromId } from '../core/generators.js';
import { SUBS } from '../core/taxonomy.js';
import { api } from './api.js';
import { store } from './store.js';
/** The content, loaded over HTTP as versioned packs: the bundled one first, then any that the connected server publishes. */
const EXTRA = ['questions', 'labs', 'sims', 'debates', 'creative', 'scenarios', 'loops'];
export const content = {
  pack: null, index: new Map(),
  async load() {
    const get = async f => { const r = await fetch(`content/${f}`); if (!r.ok) throw new Error(`content/${f}: ${r.status}`); return r.json(); };
    const { packs } = await get('manifest.json');
    this.pack = await get(packs[0].file);
    this.reindex();
  },
  /** Extra packs are an addition: if they fail or are invalid, the app carries on with what it has. */
  async loadExtra() {
    if (!store.account?.url) return 0;
    let added = 0;
    for (const { id } of await api.packs()) {
      const extra = (await api.pack(id)).content, problems = validatePack(extra);
      if (problems.length) { console.warn(`Pack ${id} ignored`, problems); continue; }
      for (const key of EXTRA) for (const x of extra[key] ?? []) if (!this.index.has(x.id)) { this.pack[key].push(x); this.index.set(x.id, x); added++; }
    }
    return added;
  },
  reindex() { this.index = new Map(EXTRA.flatMap(k => this.pack[k].map(x => [x.id, x]))); },
  /** Any exercise by id: a stored one, a generated puzzle, a reflection, a lab step or a framework problem. */
  item(id) {
    if (this.index.has(id)) return this.index.get(id);
    if (id.startsWith('gen:')) return fromId(id);
    if (id.startsWith('ref-')) { const r = this.pack.reflections.find(x => x.id === id); return r && { ...r, kind: 'reflect', title: 'Reflection', level: 1 }; }
    if (id.startsWith('fw-')) return this.frameworkTask(id.slice(3));
    const lab = /^(lab-.+)\.(\d+)$/.exec(id);
    return lab && this.index.has(lab[1]) ? this.labSteps(this.index.get(lab[1]))[lab[2] - 1] : null;
  },
  labSteps: lab => lab.steps.map((s, i) => ({ ...s, id: `${lab.id}.${i + 1}`, skill: 'critical', sub: 'case', level: lab.level, title: lab.title, passage: lab.text })),
  frameworkTask(id) { const f = this.pack.frameworks.find(x => x.id === id); return f && { id: `fw-${id}`, kind: 'open', skill: 'problem', sub: id, level: 2, title: f.name, text: f.problem, points: f.points, steps: f.steps }; },
  search(query) {
    const terms = query.toLowerCase().split(/\s+/).filter(t => t.length > 1);
    if (!terms.length) return [];
    const p = this.pack, rows = [
      ...p.biases.map(b => ['Bias', b.name, b.summary, `#/bias/${b.id}`, b.what]), ...p.frameworks.map(f => ['Method', f.name, f.summary, `#/method/${f.id}`, f.steps.join(' ')]),
      ...p.library.map(a => ['Article', a.title, a.blocks.find(b => b[0] === 'p')[1], `#/article/${a.id}`, a.blocks.map(b => b[1]).join(' ')]), ...p.fallacies.map(f => ['Fallacy', f.name, f.what, '#/fallacies', f.example]),
      ...p.roadmap.flatMap(l => l.lessons.map(s => ['Lesson', s.title, s.body[0], `#/lesson/${s.id}`, s.body.join(' ')])), ...p.labs.map(l => ['Case', l.title, l.text, `#/play/lab/${l.id}`, '']),
      ...p.sims.map(s => ['Decision', s.title, s.intro, `#/play/sim/${s.id}`, '']), ...p.debates.map(d => ['Debate', d.title, 'Argue one side, then the other.', `#/debate/${d.id}`, '']),
      ...p.scenarios.map(s => ['Scenario', s.title, s.text, `#/play/item/${s.id}`, '']), ...p.creative.map(c => ['Creative', c.title, c.text, `#/play/item/${c.id}`, '']),
      ...p.questions.map(q => ['Question', q.title, q.text, `#/play/item/${q.id}`, SUBS[q.sub].name]),
    ];
    return rows.map(r => { const title = r[1].toLowerCase(), all = `${title} ${r[2]} ${r[4]}`.toLowerCase(); return [terms.every(t => all.includes(t)) ? terms.filter(t => title.includes(t)).length * 5 + (r[0] === 'Question' ? 0 : 2) + 1 : 0, r]; })
      .filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 40).map(([, [type, title, text, href]]) => ({ type, title, text, href }));
  },
};
