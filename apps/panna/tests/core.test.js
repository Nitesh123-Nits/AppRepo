import test from 'node:test';
import assert from 'node:assert/strict';
import { chunk, cleanName, colIndex, colName, diffWords, fmtSize, githubRaw, measure, paginate, parseRanges, serialDate, sniff, stripRepeats, structure, toMarkdown, toText, plain } from '../js/core.js';
const b = s => new TextEncoder().encode(s), it = (s, x, y, o = {}) => ({ s, x, y, w: s.length * (o.size || 10) * .5, size: 10, ...o }), page = (items, o = {}) => ({ width: 600, height: 800, items, images: [], rules: { h: [], v: [] }, ...o }), read = p => structure(p, measure([p]));

test('page ranges', () => {
  assert.deepEqual(parseRanges('1-3, 5', 6), [[0, 1, 2], [4]]); assert.deepEqual(parseRanges('4-', 6), [[3, 4, 5]]); assert.deepEqual(parseRanges('-2', 6), [[0, 1]]); assert.deepEqual(parseRanges('3-1', 3), [[2, 1, 0]]);
  for (const bad of ['', 'x', '0', '7', '2-9', '-']) assert.throws(() => parseRanges(bad, 6), Error, bad); assert.deepEqual(chunk(5, 2), [[0, 1], [2, 3], [4]]);
});
test('kinds of file come from the content, not the name', () => { assert.equal(sniff(b('%PDF-1.7'), 'a.txt'), 'pdf'); assert.equal(sniff(b('PK\x03\x04....'), 'a.docx'), 'docx'); assert.equal(sniff(b('# Hi'), 'README'), 'md'); assert.equal(sniff(new Uint8Array([0, 1, 2, 3, 4, 5]), 'a.md'), 'unknown'); assert.equal(sniff(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]), 'a.doc'), 'oldoffice'); });
test('names and sizes', () => { assert.equal(cleanName('a/b:c?.pdf'), 'a b c .pdf'); assert.equal(cleanName(''), 'document'); assert.equal(fmtSize(2048), '2.0 KB'); assert.equal(colName(27), 'AB'); assert.equal(colIndex('AB12'), 27); assert.equal(serialDate(46386), '30/12/2026'); });

test('pages never cut through a line, and headings stay with their text', () => {
  const lines = Array.from({ length: 50 }, (_, i) => [i * 20, i * 20 + 18]), cuts = paginate(1000, 305, lines);
  for (const c of cuts.slice(1, -1)) assert.ok(!lines.some(([a, z]) => a < c - .5 && z > c + .5), `cut at ${c}`); assert.ok(cuts.every((c, i) => !i || c - cuts[i - 1] <= 305.5));
  assert.equal(paginate(1000, 305, lines, [[280, 340]])[1], 280); assert.deepEqual(paginate(1000, 600, lines, [], [200]).slice(0, 2), [0, 200]);
  const tall = paginate(2000, 500, [[0, 1900]]); assert.ok(tall.length >= 5, 'something taller than a page is still split'); assert.deepEqual(paginate(100, 500, []), [0, 100]);
});

test('wrapped lines join into paragraphs, and short lines end them', () => {
  const long = 'x'.repeat(28), p = read(page([it(`${long} alpha ${long} beta ${long}`, 50, 100), it('and it ends here.', 50, 114), it('A new paragraph starts here and is long enough to reach the right hand edge of the page', 50, 128)]));
  assert.equal(p.length, 2); assert.match(plain(p[0].runs), /and it ends here\.$/);
});
test('headings, lists and code', () => {
  const p = read(page([it('Guide', 50, 60, { size: 20 }), it('Some ordinary text to set the body size, long enough.', 50, 90), it('• first', 60, 110), it('• second', 60, 124), it('– nested', 80, 138), it('1. one', 60, 170), it('int a = 1;', 60, 200, { mono: true }), it('if (a) {', 60, 214, { mono: true }), it('b();', 72, 228, { mono: true })])), md = toMarkdown(p);
  assert.equal(p[0].h, 1); assert.match(md, /^# Guide/); assert.match(md, /- first\n- second\n {3}- nested/); assert.match(md, /1\. one/); assert.match(md, /```\nint a = 1;\nif \(a\) \{\n {2}b\(\);\n```/);
});
test('tables with and without ruled lines', () => {
  const rows = [['Item', 'Qty', 'Price'], ['Pen', '4', '10.00'], ['Ink', '2', '99.00']], items = rows.flatMap((r, y) => r.map((s, x) => it(s, 60 + x * 100, 100 + y * 20)));
  const bare = read(page(items)); assert.equal(bare[0].type, 'table'); assert.deepEqual(bare[0].rows.map(r => r.map(c => plain(c.runs))), rows);
  const h = [86, 106, 126, 146].map(y => [55, 355, y]), v = [55, 155, 255, 355].map(x => [86, 146, x]), ruled = read(page(items, { rules: { h, v } })); assert.deepEqual(ruled[0].rows.map(r => r.map(c => plain(c.runs))), rows); assert.match(toMarkdown(ruled), /\| Pen \| 4 \| 10\.00 \|/);
});
test('two columns are read one after the other', () => { const items = []; for (let i = 0; i < 12; i++) items.push(it(`left ${i} ${'l'.repeat(36)}`, 50, 100 + i * 14), it(`right ${i} ${'r'.repeat(36)}`, 320, 100 + i * 14)); const t = toText(read(page(items))); assert.ok(t.indexOf('left 11') < t.indexOf('right 0')); });
test('repeated headers and footers are taken out once', () => { const ps = [1, 2, 3].map(n => page([it('Acme', 50, 30), it(`Body ${n}`, 50, 300), it(`Page ${n}`, 280, 780)])), r = stripRepeats(ps); assert.equal(r.header[0].text, 'Acme'); assert.equal(r.footer[0].text, 'Page \u0001'); assert.ok(ps.every(p => p.items.length === 1)); });
test('markdown special characters survive', () => { assert.match(toMarkdown([{ type: 'p', runs: [{ t: 'a*b_c [x] <y>' }] }]), /a\\\*b\\_c \\\[x\\\] \\<y\\>/); assert.match(toMarkdown([{ type: 'p', runs: [{ t: '1. not a list' }] }]), /^\\1|1\\?\./); });
test('word differences', () => { assert.deepEqual(diffWords('due in thirty days', 'due in fifteen days'), [{ op: ' ', t: 'due in' }, { op: '-', t: 'thirty' }, { op: '+', t: 'fifteen' }, { op: ' ', t: 'days' }]); assert.deepEqual(diffWords('', 'a'), [{ op: '+', t: 'a' }]); assert.deepEqual(diffWords('a b', 'a b'), [{ op: ' ', t: 'a b' }]); });
test('GitHub links', () => {
  assert.equal(githubRaw('github.com/a/b').tries[0], 'https://raw.githubusercontent.com/a/b/HEAD/README.md'); assert.equal(githubRaw('https://github.com/a/b/blob/main/docs/x.md').url, 'https://raw.githubusercontent.com/a/b/main/docs/x.md'); assert.equal(githubRaw('https://github.com/a/b/tree/dev/docs').url, 'https://raw.githubusercontent.com/a/b/dev/docs/README.md');
  assert.throws(() => githubRaw('http://example.com/x.md')); assert.throws(() => githubRaw('github.com/only'));
});

test('Base64 round trips, and explains bad input', async () => {
  const { toBase64, fromBase64 } = await import('../js/core.js'), all = Uint8Array.from({ length: 60000 }, (_, i) => i * 7 & 255); for (const o of [{}, { url: true }, { wrap: true }]) assert.deepEqual(fromBase64(toBase64(all, o)).bytes, all); assert.equal(toBase64(b('₹')), '4oK5');
  assert.equal(fromBase64('data:image/png;base64,iVBORw0KGgo=').mime, 'image/png'); for (const [t, m] of [['ab*c', /"\*"/], ['a', /cut short/], ['a=bc', /middle/], ['data:text/plain,hi', /isn't Base64/]]) assert.throws(() => fromBase64(t), m);
});
test('text differences by line and inside lines', async () => {
  const { diffLines, diffInside, unified } = await import('../js/core.js'), ops = (...a) => diffLines(...a).map(r => r.op + r.t);
  assert.deepEqual(ops('a\nb\nc', 'a\nx\nc'), [' a', '-b', '+x', ' c']); assert.deepEqual(ops('A  b\n', 'a b', { ignoreCase: true, ignoreSpace: true }), [' a b']); assert.deepEqual(ops('', 'a'), ['+a']); assert.deepEqual(ops('a\r\nb', 'a\nb'), [' a', ' b']);
  assert.deepEqual(diffInside('total = 10;', 'total = 12;')[1], [['total = ', false], ['12', true], [';', false]]); assert.equal(unified(diffLines('a\nb\n', 'a\nc\n'), 'x', 'y'), '--- x\n+++ y\n@@ -1,2 +1,2 @@\n a\n-b\n+c\n'); assert.equal(unified(diffLines('a', 'a')), '');
});
test('JPEG resolution and padding', async () => { const { jpegDpi, jpegPad, cropBox } = await import('../js/core.js'), j = new Uint8Array([255, 216, 255, 219, 0, 3, 1, 255, 217]), d = jpegDpi(j, 300); assert.deepEqual([...d.slice(13, 18)], [1, 1, 44, 1, 44]); assert.deepEqual([...jpegDpi(d, 200).slice(13, 18)], [1, 0, 200, 0, 200]); for (const n of [40, 65570, 200000]) { const p = jpegPad(d, n); assert.equal(p.length, n); assert.deepEqual([...p.slice(-7)], [...j.slice(-7)]); } const c = cropBox(1000, 500, 1); assert.ok(Math.abs(c.w * 1000 - c.h * 500) < 1e-9); });
test('every job has an address, a page and an icon', async () => { const { SLUGS } = await import('../js/slugs.js'), { CONTENT } = await import('../tools/content.mjs'), { art } = await import('../js/icons.js'); assert.deepEqual(Object.keys(SLUGS).sort(), Object.keys(CONTENT).sort()); assert.equal(new Set(Object.values(SLUGS)).size, Object.keys(SLUGS).length); for (const id of Object.keys(SLUGS)) assert.ok(id === 'read' || art(id) !== art('read'), id); });
