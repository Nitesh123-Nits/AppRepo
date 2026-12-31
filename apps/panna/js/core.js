// Pure logic: no DOM, no libraries. Tested with node --test tests/core.test.js

export const MIME = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', md: 'text/markdown', txt: 'text/plain', html: 'text/html', zip: 'application/zip', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
export const PAPER = { a4: [595.28, 841.89], letter: [612, 792], legal: [612, 1008], a5: [419.53, 595.28], a3: [841.89, 1190.55] };

export const extOf = name => (/\.([a-z0-9]+)$/i.exec(name || '') || [, ''])[1].toLowerCase();
export const stem = name => (name || 'document').replace(/\.[a-z0-9]+$/i, '') || 'document';
export const cleanName = name => (name || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'document';
export const fmtSize = n => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB` : `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;

/** What a file really is: trusts its first bytes over its name. */
export function sniff(bytes, name = '') {
  const b = bytes, at = (s, o = 0) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0)), ext = extOf(name);
  for (let i = 0; i < Math.min(1024, b.length - 4); i++) if (b[i] === 37 && at('%PDF', i)) return 'pdf';
  if (at('PK')) return ['docx', 'xlsx'].includes(ext) ? ext : ({ docm: 'docx', dotx: 'docx', xlsm: 'xlsx' })[ext] || 'zip';
  if (b[0] === 0xd0 && b[1] === 0xcf) return 'oldoffice';
  if (b[0] === 0x89 && at('PNG', 1)) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (at('RIFF') && at('WEBP', 8)) return 'webp';
  if (at('GIF8')) return 'gif';
  if (at('BM') && ext === 'bmp') return 'bmp';
  if (['heic', 'heif', 'avif', 'svg'].includes(ext)) return ext;
  if (['html', 'htm', 'xhtml'].includes(ext)) return 'html';
  if (ext === 'csv') return 'csv';
  for (let i = 0; i < Math.min(2000, b.length); i++) if (b[i] === 0) return 'unknown';
  return 'md';
}
export const IMAGES = ['png', 'jpg', 'webp', 'gif', 'bmp', 'heic', 'heif', 'avif', 'svg'];

/** "1-3, 5, 8-" → groups of zero-based page indexes. Throws a message meant for the person. */
export function parseRanges(text, count) {
  const parts = String(text).split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
  if (!parts.length) throw new Error('Type the pages you want, for example 1-3, 5');
  return parts.map(p => {
    const m = /^(\d+)?\s*(-|–|to)?\s*(\d+)?$/i.exec(p);
    if (!m || (!m[1] && !m[3])) throw new Error(`"${p}" isn't a page or a range. Try 1-3, 5`);
    const a = m[1] ? +m[1] : 1, z = m[2] ? (m[3] ? +m[3] : count) : a;
    if (a < 1 || z < 1 || a > count || z > count) throw new Error(`"${p}" is outside this file, which has ${count} page${count === 1 ? '' : 's'}`);
    const out = []; if (a <= z) for (let i = a; i <= z; i++) out.push(i - 1); else for (let i = a; i >= z; i--) out.push(i - 1);
    return out;
  });
}
export const chunk = (count, size) => Array.from({ length: Math.ceil(count / size) }, (_, i) => Array.from({ length: Math.min(size, count - i * size) }, (_, j) => i * size + j));

/**
 * Where to cut a tall column into pages of height H. hard = [top, bottom] of things that must never be sliced (lines, pictures),
 * soft = things better kept whole (a heading with its text, a short code block), forced = page breaks the author asked for.
 */
export function paginate(total, H, hard, soft = [], forced = []) {
  const cuts = [0], stops = [...forced].sort((a, b) => a - b), fits = l => l.filter(([a, b]) => b - a > 0.5 && b - a <= H).sort((a, b) => a[0] - b[0]);
  const lines = fits(hard), all = fits([...hard, ...soft]);
  const settle = (list, y) => { for (let moved = true; moved;) { moved = false; for (const [a, b] of list) { if (a >= y - 0.5) break; if (b > y + 0.5) { y = a; moved = true; break; } } } return y; };
  for (let start = 0; ;) {
    const stop = stops.find(s => s > start + 1 && s <= start + H);
    let y;
    if (stop !== undefined && stop < total - 1) y = stop;
    else if (total - start <= H + 0.5) break;
    else {
      y = settle(all, start + H);
      if (y < start + H * 0.45) y = settle(lines, start + H);
      if (y <= start + 1) y = start + H;
    }
    cuts.push(y); start = y;
  }
  cuts.push(total);
  return cuts;
}

// ---------- text on a PDF page → structure ----------
// item: {s, x, y (baseline, from the top), w, size, b, i, mono}

export function toLines(items) {
  const lines = [];
  for (const it of [...items].filter(i => i.s !== '' && i.w >= 0).sort((a, b) => a.y - b.y || a.x - b.x)) {
    if (!it.s.trim()) continue;
    let line; for (let i = lines.length - 1; i >= 0 && !line; i--) if (near(lines[i], it)) line = lines[i];
    if (line) line.items.push(it); else lines.push(line = { y: it.y, size: it.size, items: [it] });
    const n = {}; for (const i of line.items) n[i.size] = (n[i.size] || 0) + i.s.trim().length; line.size = +Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]; line.y = line.items.find(i => i.size === line.size).y;
  }
  for (const l of lines) l.items.sort((a, b) => a.x - b.x);
  return lines.sort((a, b) => a.y - b.y);
  function near(l, it) { return Math.abs(l.y - it.y) < Math.max(l.size, it.size) * 0.38 && !l.items.some(o => Math.min(o.x + o.w, it.x + it.w) - Math.max(o.x, it.x) > Math.min(o.w, it.w) * 0.5); }
}

/** Cuts a line where there is a wide gap, so that table cells and newspaper columns come apart. */
export function toSegments(line) {
  const segs = []; let cur, end = 0;
  for (const it of line.items) {
    const gap = cur ? it.x - end : 0;
    if (!cur || gap > Math.max(it.size * (it.mono ? 3 : 1.3), 9)) { cur = { x: it.x, y: line.y, size: 0, runs: [] }; segs.push(cur); }
    else if (gap > it.size * 0.17 && !/\s$/.test(cur.runs.at(-1).t) && !/^\s/.test(it.s)) cur.runs.at(-1).t += it.mono ? ' '.repeat(Math.max(1, Math.round(gap / (it.size * 0.6)))) : ' ';
    const raised = it.size < line.size * 0.8 ? (it.y < line.y - line.size * 0.15 ? 'sup' : it.y > line.y + line.size * 0.05 ? 'sub' : null) : null;
    const last = cur.runs.at(-1), run = { t: it.s, b: !!it.b, i: !!it.i, code: !!it.mono, size: it.size }; if (raised) run[raised] = true; if (it.href) run.href = it.href;
    if (last && same(last, run)) last.t += run.t; else cur.runs.push(run);
    end = it.x + it.w; cur.r = end; cur.size = Math.max(cur.size, it.size);
  }
  return segs;
}
const same = (a, b) => a.b === b.b && a.i === b.i && a.code === b.code && a.href === b.href && !!a.sup === !!b.sup && !!a.sub === !!b.sub && Math.abs((a.size || 0) - (b.size || 0)) < 0.3;
export const plain = runs => runs.map(r => r.br ? '\n' : r.t || '').join('');

/** Ruled lines → grids. rules: {h:[[x0,x1,y]], v:[[y0,y1,x]]} */
export function toGrids({ h, v }) {
  const T = 3, segs = [...h.map(([a, b, y]) => ({ x0: a, x1: b, y0: y, y1: y })), ...v.map(([a, b, x]) => ({ x0: x, x1: x, y0: a, y1: b, v: 1 }))].slice(0, 4000);
  const group = segs.map((_, i) => i), find = i => group[i] === i ? i : (group[i] = find(group[i]));
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) { const a = segs[i], b = segs[j]; if (a.x0 <= b.x1 + T && b.x0 <= a.x1 + T && a.y0 <= b.y1 + T && b.y0 <= a.y1 + T) group[find(i)] = find(j); }
  const sets = {}; segs.forEach((s, i) => (sets[find(i)] ||= []).push(s));
  const uniq = l => l.sort((a, b) => a - b).filter((n, i, a) => !i || n - a[i - 1] > T);
  return Object.values(sets).map(set => {
    const ups = set.filter(s => s.v && s.y1 - s.y0 > 4), flats = set.filter(s => !s.v && s.x1 - s.x0 > 8), xs = uniq(ups.map(s => s.x0)), ys = uniq(flats.map(s => s.y0));
    return { xs, ys, ups };
  }).filter(g => g.xs.length >= 3 && g.ys.length >= 2 && (g.xs.length - 1) * (g.ys.length - 1) > 1);
}

const BULLET = /^\s*([•◦▪▫‣·●○■□➢➤✓✔\uf0b7\uf0a7\u2043]|[-–*](?=\s))\s*/, NUMBER = /^\s*(\(?(?:\d{1,3}|[a-z]|[ivx]{1,4})[.)](?=\s)|\d{1,2}(?=\t))\s+/i, MARKER = /^\s*([•◦▪▫‣·●○■□➢➤\uf0b7\uf0a7–*-]|\(?(\d{1,3}|[a-z]|[ivx]{1,4})[.)]?)\s*$/i;
const cutStart = (runs, n) => { const out = []; for (const r of runs) { if (n >= r.t.length) { n -= r.t.length; continue; } out.push({ ...r, t: r.t.slice(n) }); n = 0; } return out; };

/** One page of positioned text → blocks (headings, paragraphs, lists, tables, code). */
export function structure(page, stats) {
  const body = stats.body, blocks = [], grids = page.rules ? toGrids(page.rules) : [];
  let items = page.items;
  for (const g of grids) {
    const [x0, x1, y0, y1] = [g.xs[0] - 2, g.xs.at(-1) + 2, g.ys[0] - 2, g.ys.at(-1) + 2], inside = i => i.x + i.w / 2 > x0 && i.x + i.w / 2 < x1 && i.y - i.size * 0.3 > y0 && i.y - i.size * 0.3 < y1;
    const mine = items.filter(inside); if (!mine.length) continue;
    const rows = [];
    for (let r = 0; r < g.ys.length - 1; r++) {
      const cells = [], mid = (g.ys[r] + g.ys[r + 1]) / 2;
      for (let c = 0; c < g.xs.length - 1; c++) {
        const wall = c === 0 || g.ups.some(u => Math.abs(u.x0 - g.xs[c]) < 3 && u.y0 <= mid && u.y1 >= mid);
        const got = mine.filter(i => { const cx = i.x + Math.min(i.w / 2, 6), cy = i.y - i.size * 0.3; return cx >= g.xs[c] && cx < g.xs[c + 1] && cy >= g.ys[r] && cy < g.ys[r + 1]; });
        if (wall) cells.push({ items: got, span: 1, x: g.xs[c] }); else { cells.at(-1).items.push(...got); cells.at(-1).span++; }
      }
      if (cells.some(c => c.items.length) || g.ys[r + 1] - g.ys[r] > 8) rows.push(cells.map(c => ({ span: c.span, runs: cellRuns(c.items), align: side(c, g) })));
    }
    const wide = rows.length ? Math.max(...rows.map(r => r.length)) : 0;
    if (rows.length < 1 || wide < 2) continue;
    items = items.filter(i => !inside(i));
    blocks.push({ type: 'table', rows, y: g.ys[0], widths: g.xs.slice(1).map((x, i) => x - g.xs[i]), x: g.xs[0] });
  }
  const lines = toLines(items).map(l => ({ ...l, segs: toSegments(l) }));
  for (const zone of columns(lines, page.width)) blocks.push(...flow(zone, body, page, stats));
  for (const im of page.images || []) blocks.push({ type: 'p', runs: [{ img: im }], y: im.y, x: im.x, align: Math.abs(im.x + im.w / 2 - page.width / 2) < page.width * 0.05 && im.w < page.width * 0.8 ? 'center' : undefined });
  if (blocks.some(b => b.col)) return blocks.filter(b => !b.col).reduce((all, b) => { const at = all.findIndex(o => o.y > b.y && !o.col); if (at < 0) all.push(b); else all.splice(at, 0, b); return all; }, blocks.filter(b => b.col));
  return blocks.sort((a, b) => a.y - b.y);
}
const side = (c, g) => { const t = c.items.filter(i => i.s.trim()); if (!t.length) return undefined; const L = Math.min(...t.map(i => i.x)) - c.x, R = g.xs[g.xs.indexOf(c.x) + c.span] - Math.max(...t.map(i => i.x + i.w)); return L > 8 && Math.abs(L - R) < 4 ? 'center' : L > R + 6 ? 'right' : undefined; };
const cellRuns = items => { const out = []; toLines(items).forEach((l, i) => { for (const [j, s] of toSegments(l).entries()) { if ((i || j) && out.length) out.at(-1).t += ' '; out.push(...s.runs); } }); if (out.length) out.at(-1).t = out.at(-1).t.trimEnd(); return merge(out); };
export const merge = runs => runs.reduce((a, r) => { const l = a.at(-1); if (l && !r.img && !l.img && !r.br && !l.br && same(l, r)) l.t += r.t; else a.push({ ...r }); return a; }, []);

/** Two-column pages read left column first. */
function columns(lines, width) {
  const two = lines.filter(l => l.segs.length === 2), long = two.filter(l => l.segs.every(s => s.r - s.x > width * 0.27));
  if (long.length < 6 || long.length < two.length * 0.5) return [{ lines }];
  const mid = long.map(l => (l.segs[0].r + l.segs[1].x) / 2).sort((a, b) => a - b)[long.length >> 1];
  const gutter = long.filter(l => l.segs[0].r < mid && l.segs[1].x > mid).length; if (gutter < long.length * 0.8) return [{ lines }];
  const zones = []; let cur;
  for (const l of lines) {
    const crosses = l.segs.some(s => s.x < mid - 6 && s.r > mid + 6);
    if (crosses) { if (!cur || cur.two) zones.push(cur = { lines: [] }); cur.lines.push(l); continue; }
    if (!cur || !cur.two) { cur = { two: true, left: [], right: [] }; zones.push(cur); }
    const L = l.segs.filter(s => s.x < mid), R = l.segs.filter(s => s.x >= mid);
    if (L.length) cur.left.push({ ...l, size: Math.max(...L.map(s => s.size)), segs: L }); if (R.length) cur.right.push({ ...l, size: Math.max(...R.map(s => s.size)), segs: R });
  }
  return zones.flatMap(z => z.two ? [{ lines: z.left, col: 1 }, { lines: z.right, col: 1 }] : [{ ...z, col: 1 }]);
}

function flow({ lines, col }, body, page, stats) {
  const out = []; if (!lines.length) return out;
  const right = Math.max(...lines.map(l => l.segs.at(-1).r)), left = Math.min(...lines.map(l => l.segs[0].x));
  const push = b => { if (col) b.col = 1; out.push(b); return b; };
  let prev = null;
  for (let n = 0; n < lines.length; n++) {
    const l = lines[n], one = l.segs[0], next = lines[n + 1];
    // a table without lines: neighbouring rows whose cells start or end at the same places
    const listy = l.segs.length === 2 && MARKER.test(plain(one.runs)) && (!next || next.segs.length < 2 || MARKER.test(plain(next.segs[0].runs)));
    if (!listy && l.segs.length >= 2 && next && aligned(l, next)) {
      let m = n; const rows = [l]; while (lines[m + 1] && lines[m + 1].y - lines[m].y < l.size * 3.2 && (aligned(l, lines[m + 1]) || (lines[m + 1].segs.length >= 2 && aligned(lines[m], lines[m + 1])))) rows.push(lines[++m]);
      const stops = []; for (const s of rows.flatMap(r => r.segs)) { const hit = stops.find(c => s.x < c.r - 1 && s.r > c.x + 1); if (hit) { hit.x = Math.min(hit.x, s.x); hit.r = Math.max(hit.r, s.r); } else stops.push({ x: s.x, r: s.r }); } stops.sort((a, b) => a.x - b.x);
      if (rows.length >= 2 && stops.length >= 2 && !rows.every(r => r.segs.every(s => s.runs.every(k => k.code)))) {
        push({ type: 'table', y: l.y, x: left, bare: true, widths: stops.map((s, i) => (stops[i + 1]?.x ?? s.r + 6) - s.x), rows: rows.map(r => stops.map(c => ({ span: 1, runs: merge(r.segs.filter(s => s.x < c.r - 1 && s.r > c.x + 1).flatMap(s => s.runs)) }))) });
        prev = null; n = m; continue;
      }
    }
    const runs = merge(l.segs.flatMap((s, i) => i ? [{ ...s.runs[0], t: (s.runs[0].code ? ' '.repeat(Math.max(1, Math.round((s.x - l.segs[i - 1].r) / (s.size * 0.6)))) : '\t') + s.runs[0].t }, ...s.runs.slice(1)] : s.runs)), text = plain(runs), r = l.segs.at(-1).r;
    if (runs.every(k => k.code || !k.t.trim()) && text.trim()) {
      const pad = Math.max(0, Math.round((one.x - (prev?.type === 'code' ? prev.x : one.x)) / (one.size * 0.6)));
      if (prev?.type === 'code' && l.y - prev.last < one.size * 3) {
        if (one.x < prev.x - 1) { const d = Math.round((prev.x - one.x) / (one.size * 0.6)); prev.text = prev.text.replace(/^/gm, ' '.repeat(d)); prev.x = one.x; }
        prev.text += '\n'.repeat(Math.max(1, Math.round((l.y - prev.last) / (prev.step || one.size * 1.45)))) + ' '.repeat(pad) + text; prev.step ||= l.y - prev.last; prev.last = l.y;
      } else prev = push({ type: 'code', text, x: one.x, y: l.y, last: l.y });
      continue;
    }
    const level = headingLevel(l.size, body, stats, text), bullet = BULLET.exec(text), lone = !bullet && !level && loneNumber(l, out), number = lone || (!bullet && !level && NUMBER.exec(text)), gap = prev ? l.y - prev.last : 0;
    const first = (one.runs[0].t.trimStart().split(/\s/)[0] || '').length * l.size * 0.5;
    const joins = prev?.type === 'p' && !bullet && !number && Math.abs(prev.size - l.size) < l.size * 0.12 && gap > 0 && gap < l.size * (level ? 1.6 : 1.85) && (!prev.gap || gap < prev.gap * 1.25)
      && (level || prev.h ? prev.h === level && prev.bold === allBold(runs) : prev.end + first > right - l.size * 0.6 && !(prev.bold && prev.lines === 1 && !allBold(runs)))
      && (Math.abs(one.x - prev.tx) < l.size * 1.2 || Math.abs(one.x - prev.x) < l.size * 1.2 || (prev.align === 'center' && centred(one.x, r)) || (prev.lines === 1 && one.x < prev.x && !prev.list));
    if (joins) {
      const last = prev.runs.at(-1); if (/[a-z]-$/.test(last.t) && /^[a-z]/.test(text) && !/^\S+-/.test(text)) last.t = last.t.slice(0, -1); else if (!/\s$/.test(last.t)) last.t += ' ';
      prev.runs = merge([...prev.runs, ...runs]); prev.gap = gap; prev.last = l.y; prev.end = r; prev.lines++; if (prev.lines === 2 && !prev.list) prev.tx = one.x;
      continue;
    }
    prev = push({ type: 'p', runs, y: l.y, x: one.x, tx: one.x, last: l.y, end: r, size: l.size, lines: 1, bold: allBold(runs) });
    if (level) prev.h = level;
    if (bullet || number) {
      const cut = (bullet || number)[0], id = !!number; prev.runs = cutStart(runs, cut.length); prev.list = { ordered: id, marker: (bullet || number)[1], x: one.x, level: 0 };
      const same = out.filter(b => b.list && b !== prev).at(-1); const chain = same && l.y - same.last < l.size * 4 ? same.list.stops : [];
      const stops = chain.filter(x => x < one.x - l.size * 0.6); prev.list.stops = [...stops, one.x]; prev.list.level = stops.length;
      const w = one.runs[0].t.length > cut.length ? cut.trimEnd().length * l.size * 0.5 + l.size * 0.3 : l.size * 1.4; prev.tx = one.x + w; prev.gap = 0;
    } else if (centred(one.x, r)) prev.align = 'center';
    else if (r > right - 2 && one.x > left + (right - left) * 0.5) prev.align = 'right';
  }
  return out;
  function centred(x, r) { const L = Math.max(0, x - left), R = Math.max(0, right - r); return !col && L > (right - left) * 0.08 && Math.abs((x + r) / 2 - page.width / 2) < page.width * 0.02 && Math.abs(L - R) < (right - left) * 0.25; }
}
/** "1" standing apart from its text, with no dot: a list item if it starts or continues a count. */
const loneNumber = (l, out) => { const [a, b] = l.items.filter(i => i.s.trim()), t = a?.s.trim(); if (!b || !/^\d{1,2}$/.test(t) || b.x - a.x - a.w < a.size * 0.45) return null; const before = out.filter(o => o.list?.ordered).at(-1); return t === '1' || (before && +before.list.marker === t - 1 && l.y - before.last < l.size * 4) ? [t + ' ', t] : null; };
const allBold = runs => runs.every(r => r.b || !r.t.trim());
const aligned = (a, b) => { const hits = b.segs.filter(s => a.segs.some(t => Math.abs(t.x - s.x) < 3 || Math.abs(t.r - s.r) < 3 || Math.abs((t.x + t.r) / 2 - (s.x + s.r) / 2) < 3)).length; return b.segs.length >= 2 && hits >= 2 && hits >= Math.min(a.segs.length, b.segs.length) * 0.6; };
const headingLevel = (size, body, stats, text) => { if (size < body * 1.12 || text.length > 200 || !/[\p{L}\p{N}]/u.test(text)) return undefined; const i = stats.heads.findIndex(h => Math.abs(h - size) < 0.6); return i < 0 ? undefined : Math.min(6, i + 1); };

export function measure(pages) {
  const count = {}; for (const p of pages) for (const i of p.items) if (i.s.trim()) { const k = Math.round(i.size * 2) / 2; count[k] = (count[k] || 0) + i.s.length * (i.mono ? 0.2 : 1); }
  const body = +(Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || 11);
  const heads = Object.keys(count).map(Number).filter(s => s >= body * 1.12).sort((a, b) => b - a).reduce((a, s) => (a.length && a.at(-1) - s < 0.8 ? a : [...a, s]), []).slice(0, 6);
  return { body, heads };
}

/** Lines that repeat at the top or bottom of most pages are headers and footers: taken out of the text, returned once. */
export function stripRepeats(pages) {
  const found = { header: null, footer: null }; if (pages.length < 2) return found;
  for (const [where, inZone] of [['header', (p, y) => y < p.height * 0.09], ['footer', (p, y) => y > p.height * 0.92]]) {
    const seen = {}; pages.forEach((p, n) => toLines(p.items.filter(i => inZone(p, i.y))).forEach(l => { const t = plain(toSegments(l).flatMap((s, i) => i ? [{ t: '\t' }, ...s.runs] : s.runs)).trim(), key = t.replace(/\d+/g, '#'); (seen[key] ||= []).push({ n, t, l }); }));
    for (const [key, hits] of Object.entries(seen)) if (new Set(hits.map(h => h.n)).size >= Math.max(2, pages.length * 0.6)) {
      for (const h of hits) { const drop = new Set(h.l.items); pages[h.n].items = pages[h.n].items.filter(i => !drop.has(i)); }
      const same = hits.filter(h => h.t === hits[0].t).length === hits.length, off = hits.map(h => +(h.t.match(/\d+/g) || []).find(d => +d > 0) - h.n), counted = !same && off.every(o => o === off[0]);
      found[where] ||= []; found[where].push(same ? { text: hits[0].t } : counted ? { text: hits[0].t.replace(String(off[0] + hits[0].n), '\u0001'), page: true } : { text: key.replace(/#/g, '') });
    }
  }
  return found;
}

// ---------- structure → Markdown ----------
const esc = s => s.replace(/([\\`*_[\]<>])/g, '\\$1').replace(/^(\s*)([#+-]|\d+[.)])(?=\s)/, '$1\\$2');
export function runsToMd(runs) {
  return merge(runs).map(r => {
    if (r.br) return '  \n'; if (r.img) return `![${r.img.alt || 'Image'}](${r.img.src || 'image'})`;
    const [, a, t, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec((r.t || '').replace(/\t/g, ' ')); if (!t) return a + z;
    let s = r.code ? '`' + t + '`' : esc(t); if (!r.code) { if (r.b && r.i) s = `***${s}***`; else if (r.b) s = `**${s}**`; else if (r.i) s = `*${s}*`; } if (r.s) s = `~~${s}~~`; if (r.sup) s = `<sup>${s}</sup>`; if (r.sub) s = `<sub>${s}</sub>`;
    if (r.href) s = `[${s}](${r.href})`; return a + s + z;
  }).join('');
}
export function toMarkdown(blocks) {
  const out = []; let list = false; const counts = [];
  for (const b of blocks) {
    if (b.type === 'break') continue;
    if (b.list) {
      const pad = '   '.repeat(b.list.level); if (!list) counts.length = 0; counts.length = Math.min(counts.length, b.list.level + 1); if (b.list.ordered) counts[b.list.level] = (counts[b.list.level] || 0) + 1;
      const task = b.list.task === undefined ? '' : b.list.task ? '[x] ' : '[ ] ';
      out.push((list ? '' : '\n') + `${pad}${b.list.ordered ? `${counts[b.list.level]}.` : '-'} ${task}${runsToMd(b.runs).trim()}`); list = true; continue;
    }
    list = false;
    if (b.type === 'hr') out.push('\n---');
    else if (b.type === 'code') { const f = /```/.test(b.text) ? '````' : '```'; out.push(`\n${f}${b.lang || ''}\n${b.text.replace(/\s+$/, '')}\n${f}`); }
    else if (b.type === 'table') {
      const cell = c => runsToMd(c.runs || []).replace(/\s*\n\s*/g, '<br>').replace(/\|/g, '\\|').trim() || ' ', wide = Math.max(...b.rows.map(r => r.reduce((n, c) => n + (c.span || 1), 0)));
      const row = r => { const c = r.flatMap(x => [cell(x), ...Array((x.span || 1) - 1).fill(' ')]); while (c.length < wide) c.push(' '); return `| ${c.join(' | ')} |`; };
      out.push('\n' + row(b.rows[0]), `|${' --- |'.repeat(wide)}`, ...b.rows.slice(1).map(row));
    } else {
      const t = (b.h ? runsToMd(b.runs.map(r => ({ ...r, b: false }))) : runsToMd(b.runs)).trim(); if (!t) continue;
      out.push('\n' + (b.h ? '#'.repeat(b.h) + ' ' + t.replace(/\s*\n\s*/g, ' ') : b.quote ? t.replace(/^/gm, '> ') : t));
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
export const toText = blocks => blocks.map(b => b.type === 'table' ? b.rows.map(r => r.map(c => plain(c.runs || [])).join('\t')).join('\n') : b.type === 'code' ? b.text : b.type === 'p' ? (b.list ? '  '.repeat(b.list.level) + (b.list.ordered ? b.list.marker || '-' : '-') + ' ' : '') + plain(b.runs) : '').filter(s => s.trim()).join('\n\n') + '\n';

/** Word-by-word difference: [{op:' '|'-'|'+', t}] */
export function diffWords(a, b) {
  const A = a.match(/\S+/g) || [], B = b.match(/\S+/g) || [], out = [];
  const add = (op, t) => { const l = out.at(-1); if (l && l.op === op) l.t += ' ' + t; else out.push({ op, t }); };
  let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) add(' ', A[s++]);
  let ea = A.length, eb = B.length; const tail = []; while (ea > s && eb > s && A[ea - 1] === B[eb - 1]) { tail.unshift(A[--ea]); eb--; }
  const X = A.slice(s, ea), Y = B.slice(s, eb), n = X.length, m = Y.length;
  if (n * m > 25e6) { if (n) add('-', X.join(' ')); if (m) add('+', Y.join(' ')); }
  else {
    const W = m + 1, L = new Uint16Array((n + 1) * W); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = X[i] === Y[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
    let i = 0, j = 0; while (i < n && j < m) if (X[i] === Y[j]) { add(' ', X[i++]); j++; } else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) add('-', X[i++]); else add('+', Y[j++]);
    while (i < n) add('-', X[i++]); while (j < m) add('+', Y[j++]);
  }
  for (const t of tail) add(' ', t);
  return out;
}

/** A pasted GitHub address → where the raw file and its relative links live. */
export function githubRaw(url) {
  let u; try { u = new URL(/^https?:/i.test(url.trim()) ? url.trim() : 'https://' + url.trim()); } catch { throw new Error('That isn\'t a web address'); }
  if (/^raw\.githubusercontent\.com$/i.test(u.hostname)) return { url: u.href, base: u.href, name: decodeURIComponent(u.pathname.split('/').pop()) };
  if (!/^(www\.)?github\.com$/i.test(u.hostname)) { if (u.protocol !== 'https:') throw new Error('Use a link that starts with https'); return { url: u.href, base: u.href, name: decodeURIComponent(u.pathname.split('/').pop()) || 'README.md' }; }
  const [owner, repo, kind, ref, ...path] = u.pathname.split('/').filter(Boolean); if (!owner || !repo) throw new Error('Paste a link to a repository or a Markdown file');
  const root = `https://raw.githubusercontent.com/${owner}/${repo.replace(/\.git$/, '')}/`, file = kind === 'blob' && path.length;
  const dir = kind === 'tree' && path.length ? path.join('/') + '/' : '', at = kind === 'blob' || kind === 'tree' ? ref : 'HEAD';
  return file ? { url: `${root}${at}/${path.join('/')}`, base: `${root}${at}/${path.join('/')}`, name: decodeURIComponent(path.at(-1)) } : { url: `${root}${at}/${dir}README.md`, base: `${root}${at}/${dir}README.md`, name: `${repo}-README.md`, tries: ['README.md', 'readme.md', 'Readme.md', 'README.markdown'].map(f => `${root}${at}/${dir}${f}`) };
}

/** Excel serial day number → text for the common date formats. */
export function serialDate(n, time) { const d = new Date(Math.round((n - 25569) * 86400000)), p = x => String(x).padStart(2, '0'), day = `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; return n < 1 ? `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : time ? `${day} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : day; }
export const colName = n => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
export const colIndex = ref => [...ref.replace(/\d+/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

// ---------- JPEG files ----------
/** Writes the print resolution into a JPEG, adding the JFIF header if the file has none. */
export function jpegDpi(b, dpi) { const d = [1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255]; if (b[2] === 0xff && b[3] === 0xe0 && b[6] === 0x4a) { const o = b.slice(); o.set(d, 13); return o; } const o = new Uint8Array(b.length + 18); o.set([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, ...d, 0, 0]); o.set(b.subarray(2), 20); return o; }
/** Grows a JPEG to exactly size bytes with empty comments, for forms that refuse files that are too small. The picture is unchanged. */
export function jpegPad(b, size) { let need = size - b.length; if (need <= 0) return b; need = Math.max(4, need); const parts = []; while (need > 0) { let n = Math.min(need, 65537); if (need - n > 0 && need - n < 4) n -= 4; const s = new Uint8Array(n).fill(32); s[0] = 0xff; s[1] = 0xfe; s[2] = (n - 2) >> 8; s[3] = (n - 2) & 255; parts.push(s); need -= n; } const o = new Uint8Array(b.length + parts.reduce((a, p) => a + p.length, 0)); o.set(b.subarray(0, 2)); let at = 2; if (b[2] === 0xff && b[3] === 0xe0) { const n = 2 + (b[4] << 8 | b[5]); o.set(b.subarray(2, 2 + n), 2); at += n; } const head = at; for (const p of parts) { o.set(p, at); at += p.length; } o.set(b.subarray(head), at); return o; }
/** The largest box of a given shape (width / height) inside a W × H picture, as fractions. */
export function cropBox(W, H, ratio) { if (!ratio) return { x: .04, y: .04, w: .92, h: .92 }; const w = Math.min(1, H * ratio / W), h = Math.min(1, W / ratio / H); return { x: (1 - w) / 2, y: (1 - h) / 3, w, h }; }

// ---------- Base64 ----------
export function toBase64(bytes, { url = false, wrap = false } = {}) { let s = ''; for (let i = 0; i < bytes.length; i += 24573) s += btoa(String.fromCharCode(...bytes.subarray(i, i + 24573))); if (url) s = s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return wrap ? s.replace(/.{76}(?=.)/g, '$&\n') : s; }
/** Accepts standard and URL-safe Base64, line breaks, missing padding and data: addresses. Returns { bytes, mime }. */
export function fromBase64(text) {
  let s = text.trim(), mime = ''; const d = /^data:([^,]*),/i.exec(s); if (d) { if (!/;base64$/i.test(d[1])) throw new Error('This data address isn\'t Base64'); mime = d[1].split(';')[0]; s = s.slice(d[0].length); } s = s.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const bad = /[^A-Za-z0-9+/=]/.exec(s); if (bad) throw new Error(`"${bad[0]}" can't appear in Base64 (character ${bad.index + 1})`); s = s.replace(/=+$/, ''); if (s.includes('=')) throw new Error('There is a "=" in the middle. It can only be at the end'); if (s.length % 4 === 1) throw new Error('This Base64 is cut short: a character is missing');
  const bin = atob(s), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return { bytes: out, mime };
}

// ---------- comparing text line by line ----------
/** [{op:' '|'-'|'+', t, a, b}] where a and b are line numbers in the two texts. */
export function diffLines(a, b, { ignoreCase = false, ignoreSpace = false } = {}) {
  const lines = s => { const l = s.replace(/\r\n?/g, '\n').split('\n'); if (l.at(-1) === '') l.pop(); return l; }, key = s => { if (ignoreSpace) s = s.replace(/\s+/g, ' ').trim(); return ignoreCase ? s.toLowerCase() : s; }, A = lines(a), B = lines(b), ka = A.map(key), kb = B.map(key), out = [];
  let s = 0, ea = A.length, eb = B.length; while (s < ea && s < eb && ka[s] === kb[s]) s++; while (ea > s && eb > s && ka[ea - 1] === kb[eb - 1]) { ea--; eb--; }
  const same = (i, j) => out.push({ op: ' ', t: B[j], a: i + 1, b: j + 1 }), del = i => out.push({ op: '-', t: A[i], a: i + 1 }), add = j => out.push({ op: '+', t: B[j], b: j + 1 }), n = ea - s, m = eb - s; for (let i = 0; i < s; i++) same(i, i);
  if (n * m > 25e6) { for (let i = s; i < ea; i++) del(i); for (let j = s; j < eb; j++) add(j); }
  else { const W = m + 1, L = new Uint16Array((n + 1) * W); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = ka[s + i] === kb[s + j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]); let i = 0, j = 0; while (i < n && j < m) if (ka[s + i] === kb[s + j]) same(s + i++, s + j++); else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) del(s + i++); else add(s + j++); while (i < n) del(s + i++); while (j < m) add(s + j++); }
  for (let i = ea, j = eb; i < A.length; i++, j++) same(i, j); return out;
}
/** Changed parts inside a pair of lines: [[text, changed]] for each side. Words and spaces are kept as typed. */
export function diffInside(a, b) {
  const X = a.match(/\s+|[\p{L}\p{N}\p{M}_]+|[^\s\p{L}\p{N}\p{M}_]/gu) || [], Y = b.match(/\s+|[\p{L}\p{N}\p{M}_]+|[^\s\p{L}\p{N}\p{M}_]/gu) || [], n = X.length, m = Y.length; if (n * m > 4e5) return [[[a, true]], [[b, true]]];
  const W = m + 1, L = new Uint16Array((n + 1) * W), l = [], r = [], put = (o, t, c) => { const z = o.at(-1); if (z && z[1] === c) z[0] += t; else o.push([t, c]); }; for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = X[i] === Y[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  let i = 0, j = 0; while (i < n && j < m) if (X[i] === Y[j]) { put(l, X[i++], false); put(r, Y[j++], false); } else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) put(l, X[i++], true); else put(r, Y[j++], true); while (i < n) put(l, X[i++], true); while (j < m) put(r, Y[j++], true);
  return L[0] / Math.max(1, Math.min(n, m)) < .3 ? [[[a, true]], [[b, true]]] : [l, r];
}
/** The differences as a patch that git apply and patch understand. */
export function unified(rows, nameA = 'before.txt', nameB = 'after.txt', around = 3) {
  const hot = rows.map((r, i) => r.op === ' ' ? -1 : i).filter(i => i >= 0); if (!hot.length) return ''; const groups = []; for (const i of hot) { const g = groups.at(-1), from = Math.max(0, i - around), to = Math.min(rows.length - 1, i + around); if (g && from <= g[1] + 1) g[1] = to; else groups.push([from, to]); }
  return `--- ${nameA}\n+++ ${nameB}\n` + groups.map(([f, t]) => { const part = rows.slice(f, t + 1), before = rows.slice(0, f), ca = part.filter(r => r.op !== '+').length, cb = part.filter(r => r.op !== '-').length, sa = before.filter(r => r.op !== '+').length, sb = before.filter(r => r.op !== '-').length; return `@@ -${ca ? sa + 1 : sa},${ca} +${cb ? sb + 1 : sb},${cb} @@\n` + part.map(r => r.op + r.t).join('\n'); }).join('\n') + '\n';
}
