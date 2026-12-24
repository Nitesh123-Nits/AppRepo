// Content format: one .txt file per book. See content/README.md.
export function parseBook(text, file) {
  const book = { chapters: [] };
  let ch = null, part = '', code = null, diagram = null;
  const fail = (n, m) => { throw new Error(`${file}:${n + 1}: ${m}`); };
  const pair = (n, s) => { const i = s.indexOf(' :: '); if (i < 0) fail(n, 'expected "name :: text"'); return [s.slice(0, i).trim(), s.slice(i + 4).trim()]; };
  text.split('\n').forEach((line, n) => {
    if (code) { if (line.startsWith('```')) { ch.code.push({ ...code, text: code.lines.join('\n') }); delete ch.code.at(-1).lines; code = null; } else code.lines.push(line); return; }
    if (line.startsWith('```')) { const [lang, ...t] = line.slice(3).trim().split(' '); code = { lang, title: t.join(' '), lines: [] }; return; }
    if (line.startsWith('| ')) { if (!diagram) fail(n, 'diagram row without D:'); diagram.rows.push(parseLane(line.slice(2), n, fail)); return; }
    diagram = null;
    if (!line.trim()) return;
    if (line.startsWith('@')) { const i = line.indexOf(' '); book[line.slice(1, i)] = line.slice(i + 1).trim(); return; }
    if (line.startsWith('## ')) { part = line.slice(3).trim(); return; }
    if (line.startsWith('# ')) {
      const [no, title] = line.slice(2).split(' | ');
      if (!title) fail(n, 'chapter heading needs "# no | title"');
      ch = { no: no.trim(), title: title.trim(), part, summary: [], depth: [], concepts: [], principles: [], examples: [], realWorld: [], code: [], diagrams: [], takeaways: [], questions: [], revision: [], unavailable: '' };
      book.chapters.push(ch); return;
    }
    const m = /^([A-Z]): (.*)$/.exec(line);
    if (!m || !ch) fail(n, `cannot parse "${line.slice(0, 60)}"`);
    const [, tag, v] = m;
    if (tag === 'S') ch.summary.push(v);
    else if (tag === 'C') { const [name, t] = pair(n, v); ch.concepts.push({ name, text: t }); }
    else if (tag === 'P') ch.principles.push(v);
    else if (tag === 'E') ch.examples.push(v);
    else if (tag === 'R') ch.realWorld.push(v);
    else if (tag === 'D') { diagram = { title: v, rows: [] }; ch.diagrams.push(diagram); }
    else if (tag === 'K') ch.takeaways.push(v);
    else if (tag === 'Q') { const [q, a] = pair(n, v); ch.questions.push({ q, a }); }
    else if (tag === 'N') ch.revision.push(v);
    else if (tag === 'U') ch.unavailable = v;
    else fail(n, `unknown tag ${tag}`);
  });
  if (code) throw new Error(`${file}: unclosed code fence`);
  return book;
}
// "A -> B -[label]-> C"  =>  [{text:'A'},{label:'',text:'B'},{label:'label',text:'C'}]
function parseLane(s, n, fail) {
  const out = []; let rest = s.trim(), label = '';
  const re = / -(?:\[([^\]]+)\]-)?> /;
  for (;;) {
    const m = re.exec(rest);
    const text = (m ? rest.slice(0, m.index) : rest).trim();
    if (!text) fail(n, 'empty diagram node');
    out.push({ label, text });
    if (!m) return out;
    label = m[1] ?? ''; rest = rest.slice(m.index + m[0].length);
  }
}
export function problems(book) {
  const out = [];
  for (const c of book.chapters) {
    if (c.unavailable) continue;
    const need = (k, min) => { if (c[k].length < min) out.push(`${book.id} ch ${c.no}: ${k} has ${c[k].length}, needs ${min}`); };
    need('summary', 1); need('depth', 2);
    const words = c.depth.join(' ').split(/\s+/).length; if (words < 75) out.push(`${book.id} ch ${c.no}: depth has ${words} words, needs 75`);
    need('concepts', 3); need('principles', 2); need('examples', 1); need('realWorld', 1); need('takeaways', 2); need('questions', 2); need('revision', 2);
    for (const d of c.diagrams) if (!d.rows.length) out.push(`${book.id} ch ${c.no}: empty diagram`);
  }
  return out;
}

/** depth/NN.txt: "# no" followed by one paragraph per line, the longer explanation shown after the summary. */
export function addDepth(book, text) {
  const out = []; let ch = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('# ')) { ch = book.chapters.find(c => c.no === line.slice(2).trim()); if (!ch) out.push(`${book.id}: depth for unknown chapter ${line}`); }
    else if (line.trim() && ch) ch.depth.push(line.trim());
  }
  return out;
}
