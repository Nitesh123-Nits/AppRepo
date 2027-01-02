// Builds content/core.json and content/manifest.json from the text files in tools/content, and validates every item.
//   node tools/build.mjs          write
//   node tools/build.mjs --check  fail if the committed files are out of date (CI)
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUBS, DOMAINS } from '../js/core/taxonomy.js';
import { validatePack } from '../js/core/pack.js';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..');
const read = name => readFileSync(join(here, 'content', `${name}.txt`), 'utf8');
const fail = message => { throw new Error(message); };
const split = (s, sep = ' | ') => s.split(sep).map(x => x.trim());

/** Splits a file into records: "== a | b | c" followed by its lines. */
function records(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    if (!line || line.startsWith('# ')) continue;
    if (line.startsWith('== ')) out.push({ head: split(line.slice(3)), lines: [] });
    else (out.at(-1) ?? fail(`Line before the first record: ${line}`)).lines.push(line);
  }
  return out;
}
/** "key: value" lines; a repeated key becomes a list. */
function fields(lines, lists = []) {
  const f = Object.fromEntries(lists.map(k => [k, []]));
  for (const line of lines) {
    const m = /^([a-z]+): (.+)$/.exec(line) ?? fail(`Expected "key: value", got: ${line}`);
    if (lists.includes(m[1])) f[m[1]].push(m[2]);
    else if (m[1] in f) fail(`Repeated key "${m[1]}": ${line}`);
    else f[m[1]] = m[2];
  }
  return f;
}
const option = line => {
  const at = line.indexOf(' :: ');
  if (at < 0) fail(`Option without an explanation: ${line}`);
  return { t: line.slice(2, at).trim(), why: line.slice(at + 4).trim(), ...(line[0] === '+' ? { ok: true } : {}) };
};
function chart(spec) {
  const [type, ...rest] = split(spec);
  const c = { type };
  for (const part of rest) {
    const key = /^(min|max|unit)=(.+)$/.exec(part);
    if (key) c[key[1]] = key[1] === 'unit' ? key[2] : Number(key[2]);
    else c.points = part.split(', ').map(p => { const [x, y] = p.split('='); return [x, Number(y)]; });
  }
  return c;
}

function questions(name) {
  return records(read(name)).map(({ head: [id, sub, level, title], lines }) => {
    const q = { id, kind: 'choice', skill: SUBS[sub]?.skill ?? fail(`${id}: unknown sub "${sub}"`), sub, level: +level, title, text: '', options: [] };
    for (const line of lines) {
      if (/^[+-] /.test(line)) q.options.push(option(line));
      else if (line.startsWith('O: ')) q.goal = line.slice(3);
      else if (line.startsWith('A: ')) q.approach = line.slice(3);
      else if (line.startsWith('U: ')) q.use = line.slice(3);
      else if (line.startsWith('chart: ')) q.chart = chart(line.slice(7));
      else q.text += (q.text ? '\n' : '') + line;
    }
    return q;
  });
}
function labs() {
  return records(read('labs')).map(({ head: [id, level, title, topic], lines }) => {
    const lab = { id, level: +level, title, topic, text: '', steps: [] };
    for (const line of lines) {
      const step = lab.steps.at(-1);
      if (line.startsWith('text: ')) lab.text = line.slice(6);
      else if (line.startsWith('pick: ')) lab.steps.push({ kind: 'choice', text: line.slice(6), options: [] });
      else if (line.startsWith('sort: ')) { const [text, ...bins] = split(line.slice(6)); lab.steps.push({ kind: 'sort', text, bins, rows: [] }); }
      else if (line.startsWith('write: ')) lab.steps.push({ kind: 'open', text: line.slice(7), points: [] });
      else if (line.startsWith('point: ')) step.points.push(line.slice(7));
      else if (line.startsWith('= ')) { const [t, bin] = split(line.slice(2), ' :: '); step.rows.push({ t, bin: step.bins.indexOf(bin) }); }
      else if (/^[+-] /.test(line)) step.options.push(option(line));
      else fail(`${id}: ${line}`);
    }
    return lab;
  });
}
const DIMS = { a: 'analysis', e: 'evidence', r: 'risk', o: 'options', l: 'longterm', u: 'uncertainty' };
function sims() {
  return records(read('sims')).map(({ head: [id, level, title, topic], lines }) => {
    const sim = { id, level: +level, title, topic, nodes: {}, ends: {} };
    let node;
    for (const line of lines) {
      if (line.startsWith('intro: ')) sim.intro = line.slice(7);
      else if (line.startsWith('node: ')) { const [key, text] = split(line.slice(6)); sim.nodes[key] = node = { text, choices: [] }; }
      else if (line.startsWith('end: ')) { const [key, text] = split(line.slice(5)); sim.ends[key] = text; }
      else if (line.startsWith('> ')) {
        const [t, next, scores, note] = split(line.slice(2));
        const s = {};
        for (const m of scores.matchAll(/([aerolu])(\d)/g)) s[DIMS[m[1]]] = +m[2];
        if (Object.keys(s).length !== 6) fail(`${id}: six scores needed in "${t}"`);
        node.choices.push({ t, next, s, note });
      } else fail(`${id}: ${line}`);
    }
    return sim;
  });
}
function debates() {
  return records(read('debates')).map(({ head: [id, level, title], lines }) => {
    const d = { id, level: +level, title, for: [], against: [] };
    for (const line of lines) {
      const m = /^(for|against): \[(.+?)\] (.+?) :: (.+)$/.exec(line) ?? fail(`${id}: ${line}`);
      d[m[1]].push({ keys: split(m[2], ', '), point: m[3], reply: m[4] });
    }
    return d;
  });
}
const lesson = s => { const i = s.indexOf(' | '); return { title: s.slice(0, i), body: s.slice(i + 3).split('\\n') }; };

const pack = {
  questions: ['q-logic', 'q-critical', 'q-analysis', 'q-bias', 'q-decide'].flatMap(questions),
  labs: labs(),
  sims: sims(),
  debates: debates(),
  creative: records(read('creative')).map(({ head: [id, sub, level, title], lines }) => {
    const f = fields(lines, ['lens']);
    return { id, kind: 'ideas', skill: 'creative', sub, level: +level, title, text: f.text, lenses: f.lens, target: +f.target };
  }),
  scenarios: records(read('scenarios')).map(({ head: [id, domain, level, title, sub], lines }) => {
    const f = fields(lines, ['point']);
    if (!DOMAINS[domain]) fail(`${id}: unknown domain ${domain}`);
    return { id, kind: 'open', skill: SUBS[sub]?.skill ?? fail(`${id}: unknown sub ${sub}`), sub, domain, level: +level, title, text: f.text, points: f.point };
  }),
  loops: records(read('loops')).map(({ head: [id, level, title, topic], lines }) => {
    const f = fields(lines, ['link']);
    const links = f.link.map(l => { const [pair, sign, why] = split(l); const [from, to] = split(pair, ' > '); return { from, to, sign, why }; });
    return { id, kind: 'loop', skill: 'analysis', sub: 'mapping', level: +level, title, topic, text: f.text, links, loop: f.loop, insight: f.insight };
  }),
  biases: records(read('biases')).map(({ head: [id, name, summary], lines }) => ({ id, name, summary, ...fields(lines, ['overcome']) })),
  frameworks: records(read('frameworks')).map(({ head: [id, name, summary], lines }) => {
    const { step, point, ...f } = fields(lines, ['step', 'point']);
    return { id, name, summary, ...f, steps: step, points: point };
  }),
  roadmap: records(read('roadmap')).map(({ head: [id, name, summary], lines }) => {
    const f = fields(lines, ['objective', 'lesson', 'point']);
    const [min, max] = f.range.split('-').map(Number);
    return { id, name, summary, objectives: f.objective, subs: split(f.subs, ', '), min, max, lessons: f.lesson.map((l, i) => ({ id: `${id}.${i + 1}`, ...lesson(l) })), assignment: f.assignment, points: f.point };
  }),
  library: records(read('library')).map(({ head: [id, title, minutes], lines }) => {
    const a = { id, title, minutes: +minutes, blocks: [], refs: [] };
    for (const line of lines) {
      const [, key, value] = /^(h|p|try|ref): (.+)$/.exec(line) ?? fail(`${id}: ${line}`);
      if (key === 'ref') a.refs.push(value); else a.blocks.push([key, value]);
    }
    return a;
  }),
  reflections: read('reflect').split('\n').filter(l => l && !l.startsWith('#')).map((text, i) => ({ id: `ref-${i + 1}`, text })),
  fallacies: read('fallacies').split('\n').filter(Boolean).map(l => { const [name, what, example, ask] = split(l); return { name, what, example, ask }; }),
};

const problems = validatePack(pack, { complete: true });
if (problems.length) fail(`Content problems:\n- ${problems.join('\n- ')}`);

const json = JSON.stringify(pack);
const version = createHash('sha256').update(json).digest('hex').slice(0, 12);
const manifest = JSON.stringify({ packs: [{ id: 'core', version, file: 'core.json' }] }) + '\n';
const files = { 'content/core.json': json + '\n', 'content/manifest.json': manifest };

// The offline worker lists every file of the app; its cache name changes whenever any of them does.
const walk = dir => readdirSync(join(app, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
const assets = ['index.html', 'manifest.webmanifest', ...['css', 'fonts', 'icons', 'js', 'content'].flatMap(walk)].sort();
const stamp = createHash('sha256');
for (const a of assets) stamp.update(a).update(files[a] ?? (existsSync(join(app, a)) ? readFileSync(join(app, a)) : ''));
files['sw.js'] = readFileSync(join(here, 'sw.template.js'), 'utf8').replace('__VERSION__', stamp.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(['./', ...assets]));

const stale = Object.entries(files).filter(([f, text]) => !existsSync(join(app, f)) || readFileSync(join(app, f), 'utf8') !== text).map(([f]) => f);
if (process.argv.includes('--check')) {
  if (stale.length) fail(`Out of date: ${stale.join(', ')}. Run: node tools/build.mjs`);
} else for (const f of stale) writeFileSync(join(app, f), files[f]);
console.log(Object.entries(pack).map(([k, v]) => `${k} ${v.length}`).join(', '), `| ${(json.length / 1024).toFixed(0)} KB, version ${version}`);
