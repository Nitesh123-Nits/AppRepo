// Checks code samples: Java must parse, C must compile, bash and Python must parse,
// and the algorithm samples (Introduction to Algorithms, Knuth, SICP...) must give right answers.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseBook } from './parse.mjs';
const out = join(tmpdir(), 'bookshelf-code'); rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'java'), { recursive: true });
const dir = new URL('../content/', import.meta.url); let bad = 0, n = 0;
const run = (cmd, args, input) => spawnSync(cmd, args, { input, encoding: 'utf8' });
const report = (id, r) => { if (r.status !== 0) { bad++; console.log(`FAIL ${id}\n${(r.stderr || r.stdout || String(r.error)).split('\n').filter(l => !l.startsWith('Picked up')).slice(0, 60).join('\n')}`); } };
for (const f of readdirSync(dir).filter(f => /^\d\d-.*\.txt$/.test(f)).sort()) {
  const book = parseBook(readFileSync(new URL(f, dir), 'utf8'), f);
  for (const c of book.chapters) c.code.forEach((s, i) => {
    const id = `${book.id}_${c.no}_${i}`; n++;
    if (s.lang === 'java') writeFileSync(join(out, 'java', id + '.txt'), s.text);
    else if (s.lang === 'c') report(id, run('gcc', ['-std=c11', '-D_POSIX_C_SOURCE=200809L', '-Wall', '-Wextra', '-Werror', '-Wno-unused-function', '-fsyntax-only', '-x', 'c', '-'], (/^typedef struct Node|Node \*/m.test(s.text) ? '#include <stddef.h>\ntypedef struct Node { struct Node *next, *prev; } Node;\n' : '') + s.text));
    else if (s.lang === 'bash') report(id, run('bash', ['-n'], s.text));
    else if (s.lang === 'python') report(id, run('python3', ['-c', 'import ast,sys; ast.parse(sys.stdin.read())'], s.text));
  });
}
report('java', run('java', [new URL('./ParseJava.java', import.meta.url).pathname, join(out, 'java')]));
report('algorithms', run('java', ['-ea', new URL('./RunAlgorithms.java', import.meta.url).pathname, join(out, 'java')]));
console.log(`${n} samples, ${bad} failing`); process.exit(bad ? 1 : 0);
