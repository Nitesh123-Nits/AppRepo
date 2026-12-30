// The PDF reader and page editor. Marks are kept in points from the top left of each page and written into the file on saving.
import { $, h, ic, iconBtn, sheet, toast, busy, friendly, lazy, ask } from './ui.js';
import { openPdf } from './lib.js';
import { pageCanvas, readPage } from './convert.js';
import { toLines, toSegments, plain } from './core.js';
import { applyMarks, toPictures, penPath, decodeImage } from './pdfops.js';
import { canvasBytes } from './dompdf.js';

const NS = 'http://www.w3.org/2000/svg', sv = (t, a = {}, ...k) => { const e = document.createElementNS(NS, t); for (const [n, v] of Object.entries(a)) if (v !== undefined) e.setAttribute(n, v); e.append(...k); return e; };
const FONTS = { 'Panna Sans': 'Sans', 'Panna Serif': 'Serif', 'Panna Mono': 'Mono', 'Panna Office': 'Office' };
const TOOLS = [['move', 'move', 'Move'], ['words', 'edit', 'Change text'], ['text', 'text', 'Add text'], ['high', 'high', 'Highlight'], ['pen', 'pen', 'Draw'], ['sign', 'sign', 'Sign'], ['image', 'image', 'Picture'], ['cover', 'cover', 'Cover'], ['redact', 'redact', 'Redact'], ['box', 'box', 'Box'], ['line', 'line', 'Line']];
const HINT = { move: 'Tap something you added to move, resize or delete it', words: 'Tap a line to change it', text: 'Tap where the text should go', high: 'Drag across the text', pen: 'Draw with a finger or mouse', cover: 'Drag a box to hide what is under it', redact: 'Drag a box over private details', box: 'Drag to draw a box', line: 'Drag to draw a line', sign: 'Tap where the signature should go', image: 'Tap where the picture should go' };
const COLORS = ['#111111', '#b3261e', '#0b57d0', '#0a7a55', '#f5b82e'];

export async function mountEditor(root, doc, { start, onSave, setActions }) {
  const pdf = await openPdf(doc.bytes), marks = {}, past = [], ahead = [], pages = []; let tool = 'move', zoom = 1, color = '#111111', width = 2, picked = null, stamp = null, dirty = false, dead = false;
  const scroller = h('div.pages-scroll'), stack = h('div.stack'), tray = h('div.tray'), hint = h('p.hint', { role: 'status' }), bar = h('div.tools', { role: 'toolbar', 'aria-label': 'Editing tools' }); scroller.append(stack); root.append(scroller, h('div.dock', null, tray, hint, bar));
  const undo = iconBtn('undo', 'Undo', () => step(past, ahead)), redo = iconBtn('redo', 'Redo', () => step(ahead, past)), saveBtn = h('button.go.small', { onclick: save }, 'Save');
  setActions([undo, redo, saveBtn]);
  const snap = () => JSON.stringify(marks), keep = () => { past.push(snap()); if (past.length > 80) past.shift(); ahead.length = 0; dirty = true; refresh(); };
  function step(from, to) { if (!from.length) return; to.push(snap()); const m = JSON.parse(from.pop()); for (const k of Object.keys(marks)) delete marks[k]; Object.assign(marks, m); picked = null; pages.forEach(draw); refresh(); }
  function refresh() { undo.disabled = !past.length; redo.disabled = !ahead.length; dirty = past.length > 0 && Object.values(marks).some(l => l.length); saveBtn.disabled = !dirty; }

  for (let n = 0; n < pdf.numPages; n++) {
    const page = await pdf.getPage(n + 1), v = page.getViewport({ scale: 1 }), el = h('div.leaf', { style: `aspect-ratio:${v.width}/${v.height};--w:${v.width}` }), svg = sv('svg', { viewBox: `0 0 ${v.width} ${v.height}`, class: 'ink' }), p = { n, page, el, svg, w: v.width, h: v.height, done: 0 }; el.append(svg); el.setAttribute('aria-label', `Page ${n + 1}`); stack.append(el); pages.push(p); if (n % 20 === 19) await new Promise(r => setTimeout(r));
    const io = new IntersectionObserver(es => { p.near = es.at(-1).isIntersecting; if (p.near) paint(p); else if (p.cv) { p.cv.remove(); p.cv = null; p.done = 0; } }, { root: scroller, rootMargin: '1200px 0px' }); io.observe(el); p.io = io; bind(p);
  }
  async function paint(p) { const want = Math.min(4, p.el.clientWidth / p.w * Math.min(3, devicePixelRatio || 1)); if (!want || (p.done && Math.abs(p.done - want) / want < .12) || p.busy) return; p.busy = true; try { const c = await pageCanvas(p.page, want, 4200); if (dead) return; c.className = 'pic'; p.cv?.remove(); p.el.prepend(c); p.cv = c; p.done = want; } catch (e) { if (!dead) console.error(e); } finally { p.busy = false; } }
  const relayout = () => { stack.style.setProperty('--zoom', zoom); clearTimeout(relayout.t); relayout.t = setTimeout(() => pages.filter(p => p.near).forEach(paint), 180); };
  const zoomTo = (z, cx = scroller.clientWidth / 2, cy = scroller.clientHeight / 2) => { z = Math.max(1, Math.min(5, z)); if (z === zoom) return; const k = z / zoom, x = scroller.scrollLeft + cx, y = scroller.scrollTop + cy; zoom = z; stack.style.setProperty('--zoom', zoom); scroller.scrollLeft = x * k - cx; scroller.scrollTop = y * k - cy; relayout(); };
  let pinch = null; const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  scroller.addEventListener('touchstart', e => { if (e.touches.length === 2) { pinch = { d: gap(e.touches), z: zoom }; live = null; } }, { passive: true });
  scroller.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2) { e.preventDefault(); const b = scroller.getBoundingClientRect(); zoomTo(pinch.z * gap(e.touches) / pinch.d, (e.touches[0].clientX + e.touches[1].clientX) / 2 - b.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - b.top); } }, { passive: false });
  scroller.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; }); scroller.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); const b = scroller.getBoundingClientRect(); zoomTo(zoom * (e.deltaY < 0 ? 1.12 : .89), e.clientX - b.left, e.clientY - b.top); } }, { passive: false });
  const onResize = () => relayout(); addEventListener('resize', onResize);
  root.append(h('div.zoomers', null, iconBtn('plus', 'Zoom in', () => zoomTo(zoom * 1.35)), iconBtn('minus', 'Zoom out', () => zoomTo(zoom / 1.35))));

  // ---------- drawing the marks ----------
  function draw(p) {
    p.svg.replaceChildren();
    for (const [i, m] of (marks[p.n] || []).entries()) {
      const g = sv('g', { class: 'mk', 'data-i': i }), r = (x, y, w, h, a) => sv('rect', { x, y, width: Math.max(0, w), height: Math.max(0, h), ...a });
      if (m.cover) g.append(r(m.cover.x, m.cover.y, m.cover.w, m.cover.h, { fill: m.cover.color }));
      if (m.k === 'text') m.text.split('\n').forEach((t, k) => { const e = sv('text', { x: m.x, y: m.y + m.size * .93 + k * m.size * 1.25, 'font-size': m.size, fill: m.color, 'font-family': `"${m.family}", "Panna Deva", sans-serif`, 'font-weight': m.bold ? 700 : 400, 'font-style': m.italic ? 'italic' : 'normal' }); e.textContent = t; g.append(e); });
      else if (m.k === 'cover' || m.k === 'redact') g.append(r(m.x, m.y, m.w, m.h, { fill: m.k === 'redact' ? '#000' : m.color })); else if (m.k === 'high') g.append(r(m.x, m.y, m.w, m.h, { fill: m.color, 'fill-opacity': .4, style: 'mix-blend-mode:multiply' }));
      else if (m.k === 'box') g.append(r(m.x, m.y, m.w, m.h, { fill: 'transparent', stroke: m.color, 'stroke-width': m.size })); else if (m.k === 'line') g.append(sv('line', { x1: m.x, y1: m.y, x2: m.x + m.w, y2: m.y + m.h, stroke: m.color, 'stroke-width': m.size, 'stroke-linecap': 'butt' }));
      else if (m.k === 'pen') g.append(sv('path', { d: penPath(m.pts), fill: 'none', stroke: m.color, 'stroke-width': m.size, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); else if (m.k === 'image') g.append(sv('image', { href: m.src, x: m.x, y: m.y, width: m.w, height: m.h, preserveAspectRatio: 'none' }));
      p.svg.append(g);
    }
    if (tool === 'words') for (const s of p.lines || []) p.svg.append(sv('rect', { class: 'line-hit', x: s.x - 1.5, y: s.top, width: s.r - s.x + 3, height: s.bottom - s.top, rx: 1.5, 'data-l': s.id }));
    if (picked?.p === p && marks[p.n]?.[picked.i]) { const b = bounds(marks[p.n][picked.i], p.svg.querySelector(`[data-i="${picked.i}"]`)), u = p.w / p.el.clientWidth; p.svg.append(sv('rect', { class: 'frame', x: b.x - 3 * u, y: b.y - 3 * u, width: b.w + 6 * u, height: b.h + 6 * u, 'stroke-width': 1.6 * u })); if (marks[p.n][picked.i].k !== 'pen') p.svg.append(sv('circle', { class: 'grip', cx: b.x + b.w + 3 * u, cy: b.y + b.h + 3 * u, r: 9 * u, 'stroke-width': 2 * u })); }
  }
  const bounds = (m, g) => { if (m.k === 'text') { const b = [...(g?.querySelectorAll('text') || [])].map(t => t.getBBox()); return { x: m.x, y: m.y, w: Math.max(8, ...b.map(q => q.width)), h: m.text.split('\n').length * m.size * 1.25 }; } if (m.k === 'pen') { const xs = m.pts.map(q => q[0]), ys = m.pts.map(q => q[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; } return { x: Math.min(m.x, m.x + m.w), y: Math.min(m.y, m.y + m.h), w: Math.abs(m.w), h: Math.abs(m.h) }; };
  const add = (p, m) => { keep(); (marks[p.n] ||= []).push(m); picked = ['image'].includes(m.k) || m.k === 'text' ? { p, i: marks[p.n].length - 1 } : null; refresh(); draw(p); options(); };

  let live = null;
  function bind(p) {
    const s = p.svg, at = e => { const b = s.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * p.w, (e.clientY - b.top) / b.height * p.h]; };
    s.addEventListener('touchstart', e => { if (e.touches.length === 1 && e.target.closest?.('.grip, .mk') && (tool === 'move' || e.target.matches('.grip'))) e.preventDefault(); }, { passive: false });
    s.addEventListener('pointerdown', e => {
      if (e.button || pinch || !e.isPrimary) return; const [x, y] = at(e), hit = e.target.closest?.('.mk');
      if (tool === 'move' || (picked?.p === p && e.target.matches('.grip'))) {
        if (e.target.matches('.grip') && picked) { live = { p, m: marks[p.n][picked.i], mode: 'size', x, y, was: snap(), from: { ...marks[p.n][picked.i] } }; s.setPointerCapture(e.pointerId); e.preventDefault(); return; }
        if (hit) { const i = +hit.dataset.i, old = picked?.p; picked = { p, i }; if (old && old !== p) draw(old); const m = marks[p.n][i]; live = { p, m, mode: 'drag', x, y, was: snap(), from: { ...m, pts: m.pts?.map(q => [...q]) } }; s.setPointerCapture(e.pointerId); draw(p); options(); e.preventDefault(); return; }
        if (picked) { const q = picked.p; picked = null; draw(q); options(); } return;
      }
      if (['high', 'cover', 'redact', 'box', 'line', 'pen'].includes(tool)) { const c = tool === 'cover' ? paper(p, x, y) : tool === 'high' ? (color === '#111111' ? '#f5b82e' : color) : color; const m = tool === 'pen' ? { k: 'pen', pts: [[x, y]], color, size: width } : { k: tool, x, y, w: 0, h: 0, color: c, size: width }; live = { p, m, mode: 'new', x, y, was: snap() }; (marks[p.n] ||= []).push(m); s.setPointerCapture(e.pointerId); e.preventDefault(); draw(p); }
    });
    s.addEventListener('pointermove', e => { if (!live || live.p !== p || pinch) return; let [x, y] = at(e); const { m, mode } = live, dx = x - live.x, dy = y - live.y; live.moved ||= Math.hypot(dx, dy) > 2;
      if (mode === 'new') { x = Math.max(0, Math.min(p.w, x)); y = Math.max(0, Math.min(p.h, y)); if (m.k === 'pen') m.pts.push([x, y]); else { m.w = x - live.x; m.h = y - live.y; if (m.k !== 'line') { m.x = Math.min(x, live.x); m.y = Math.min(y, live.y); m.w = Math.abs(m.w); m.h = Math.abs(m.h); } } }
      else if (mode === 'drag' && live.moved) { if (m.pts) m.pts = live.from.pts.map(q => [q[0] + dx, q[1] + dy]); else { m.x = live.from.x + dx; m.y = live.from.y + dy; } }
      else if (mode === 'size') { const f = live.from; if (m.k === 'image') { const k = Math.max(.08, (f.w + dx) / f.w); m.w = f.w * k; m.h = f.h * k; } else if (m.k === 'text') m.size = Math.round(Math.max(4, f.size + dy / m.text.split('\n').length * .8) * 2) / 2; else { m.w = f.w + dx; m.h = f.h + dy; if (m.k !== 'line') { m.w = Math.max(4, m.w); m.h = Math.max(4, m.h); } } } draw(p); });
    const end = e => { if (!live || live.p !== p) return; const l = live; live = null; const m = l.m, small = l.mode === 'new' && (m.k === 'pen' ? m.pts.length < 2 : m.k === 'line' ? Math.hypot(m.w, m.h) < 3 : m.w < 3 || m.h < 3); if (small || (e.type === 'pointercancel' && l.mode === 'new')) { const list = marks[p.n], i = list.indexOf(m); if (i >= 0) list.splice(i, 1); } else if (l.mode === 'new' || l.moved) { past.push(l.was); ahead.length = 0; } refresh(); draw(p); options(); }; s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
    s.addEventListener('click', async e => { const [x, y] = at(e), line = e.target.closest?.('.line-hit');
      if (tool === 'words' && line) return changeLine(p, p.lines[+line.dataset.l]);
      if (tool === 'text') { const m = await textDialog({ k: 'text', text: '', size: 12, color, family: 'Panna Sans' }, 'Add text'); if (m) add(p, { ...m, x, y: y - m.size * .6 }); }
      if ((tool === 'image' || tool === 'sign') && stamp) { const w = Math.min(p.w * (tool === 'sign' ? .28 : .4), stamp.w), hh = w * stamp.h / stamp.w; add(p, { k: 'image', src: stamp.src, x: Math.max(0, Math.min(p.w - w, x - w / 2)), y: Math.max(0, Math.min(p.h - hh, y - hh / 2)), w, h: hh }); choose('move'); } });
    s.addEventListener('dblclick', () => { const m = picked?.p === p && marks[p.n][picked.i]; if (m?.k === 'text') retext(); });
  }
  const sample = (p, x, y, w, h) => { const c = p.cv; if (!c) return null; const k = c.width / p.w, X = Math.max(0, Math.round(x * k)), Y = Math.max(0, Math.round(y * k)), W = Math.max(1, Math.min(c.width - X, Math.round(w * k))), H = Math.max(1, Math.min(c.height - Y, Math.round(h * k))); return c.getContext('2d').getImageData(X, Y, W, H).data; }, hexOf = a => '#' + a.map(n => Math.round(n).toString(16).padStart(2, '0')).join('');
  const inkAndPaper = (p, x, y, w, h) => { const d = sample(p, x, y, w, h); if (!d) return ['#111111', '#ffffff']; const n = {}; for (let i = 0; i < d.length; i += 4) { const k = `${d[i] >> 2},${d[i + 1] >> 2},${d[i + 2] >> 2}`; (n[k] ||= [0, d[i], d[i + 1], d[i + 2]])[0]++; } const all = Object.values(n).sort((a, b) => b[0] - a[0]), bg = all[0].slice(1); let ink = [17, 17, 17], far = -1; for (const q of all) { const f = Math.hypot(q[1] - bg[0], q[2] - bg[1], q[3] - bg[2]); if (f > far) { far = f; ink = q.slice(1); } } return [hexOf(ink), hexOf(bg)]; }, paper = (p, x, y) => inkAndPaper(p, x - 4, y - 4, 8, 8)[1];

  async function findLines(p) { if (p.lines) return; p.lines = []; const { items } = await readPage(p.page, { images: false, rules: false }); let id = 0; for (const l of toLines(items)) for (const s of toSegments(l)) { const r = s.runs[0], f = l.items.find(i => i.x >= s.x - .5); p.lines.push({ id: id++, x: s.x, r: s.r, y: l.y, size: s.size, top: l.y - s.size * .95, bottom: l.y + s.size * .27, text: plain(s.runs).trim(), b: r.b, i: r.i, mono: f?.mono }); } if (tool === 'words') draw(p); }
  async function changeLine(p, s) { const [ink, bg] = inkAndPaper(p, s.x, s.top, s.r - s.x, s.bottom - s.top); const m = await textDialog({ k: 'text', text: s.text, size: s.size, color: ink, family: s.mono ? 'Panna Mono' : 'Panna Sans', bold: s.b, italic: s.i }, 'Change text', true); if (!m || m.text === s.text && m.size === s.size && m.color === ink && !!m.bold === !!s.b) return; p.lines = p.lines.filter(q => q !== s); p.lines.forEach((q, i) => q.id = i); const cover = { x: s.x - .8, y: s.top, w: s.r - s.x + 1.6, h: s.bottom - s.top, color: bg }; m.text.trim() ? add(p, { ...m, x: s.x, y: s.y - m.size * .93, cover }) : add(p, { k: 'cover', ...cover, w: cover.w, was: true }); if (m.text.trim()) { picked = null; draw(p); options(); } }
  async function retext() { const { p, i } = picked, m = await textDialog({ ...marks[p.n][i] }, 'Change text'); if (m) { keep(); marks[p.n][i] = m; draw(p); options(); } }
  function textDialog(m, title, replacing) {
    return sheet(title, close => { const t = h('textarea', { value: m.text, rows: replacing ? 2 : 3, 'aria-label': 'Text' }), size = h('input', { type: 'number', value: m.size, min: 4, max: 200, step: .5 }), col = h('input', { type: 'color', value: m.color }), fam = h('select', null, Object.entries(FONTS).map(([k, v]) => h('option', { value: k, selected: k === m.family }, v))), b = h('input', { type: 'checkbox', checked: !!m.bold }), i = h('input', { type: 'checkbox', checked: !!m.italic }); setTimeout(() => t.focus());
      return h('form', { onsubmit: e => { e.preventDefault(); if (!t.value.trim() && !replacing) return close(); close({ ...m, text: t.value.replace(/\s+$/, ''), size: Math.max(4, +size.value || 12), color: col.value, family: fam.value, bold: b.checked, italic: i.checked }); } }, t, h('div.pair', null, h('label', null, 'Size', size), h('label', null, 'Font', fam), h('label', null, 'Colour', col)), h('div.pair', null, h('label.check', null, b, 'Bold'), h('label.check', null, i, 'Italic')), h('div.acts', null, h('button.go', { type: 'submit' }, replacing ? 'Change' : 'Add')), replacing && h('p.fine', null, 'Leave it empty to hide the line.')); });
  }

  // ---------- toolbars ----------
  function options() {
    tray.replaceChildren(); const m = picked && marks[picked.p.n]?.[picked.i]; hint.textContent = m ? '' : HINT[tool];
    if (m) { tray.append(m.k === 'text' && h('button.alt.small', { onclick: retext }, 'Edit'), iconBtn('copy', 'Repeat', () => { const { p } = picked, c = JSON.parse(JSON.stringify(m)); delete c.cover; if (c.pts) c.pts = c.pts.map(q => [q[0] + 12, q[1] + 12]); else { c.x += 12; c.y += 12; } add(p, c); }), iconBtn('trash', 'Delete', () => { keep(); const { p, i } = picked; marks[p.n].splice(i, 1); picked = null; if (m.cover) p.lines = null, findLines(p); refresh(); draw(p); options(); })); [...tray.childNodes].forEach(n => n.nodeType === 3 && n.remove()); }
    if (['text', 'high', 'pen', 'box', 'line'].includes(tool)) tray.append(h('div.swatches', { role: 'radiogroup', 'aria-label': 'Colour' }, COLORS.map(c => h('button.sw' + (c === color ? '.on' : ''), { style: `--c:${c}`, role: 'radio', 'aria-checked': String(c === color), 'aria-label': { '#111111': 'Black', '#b3261e': 'Red', '#0b57d0': 'Blue', '#0a7a55': 'Green', '#f5b82e': 'Yellow' }[c], onclick: () => { color = c; options(); } }))));
    if (['pen', 'box', 'line'].includes(tool)) tray.append(h('input', { type: 'range', min: .5, max: 14, step: .5, value: width, 'aria-label': 'Thickness', oninput: e => width = +e.target.value }));
    if (tool === 'sign' || tool === 'image') tray.append(h('button.alt.small', { onclick: () => choose(tool, true) }, tool === 'sign' ? 'New signature' : 'Another picture'));
    tray.hidden = !tray.childNodes.length;
  }
  async function choose(t, fresh) {
    if (t === 'sign') { const saved = fresh ? null : stored(); stamp = saved || await signature(); if (!stamp) return tool === t ? choose('move') : undefined; } if (t === 'image') { stamp = await pickImage(); if (!stamp) return tool === t ? choose('move') : undefined; }
    tool = t; const old = picked?.p; if (t !== 'move') { picked = null; } root.dataset.tool = t; [...bar.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === t))); bar.querySelector(`[data-t=${t}]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (t === 'words') { pages.forEach(p => { if (p.near) findLines(p); }); scroller.addEventListener('scroll', seek, { passive: true }); } if (old && t !== 'move') draw(old); pages.filter(p => p.lines || p === old).forEach(draw); options();
    if (t === 'words') setTimeout(() => { if (tool === 'words' && pages.filter(p => p.near && p.lines).length && !pages.some(p => p.lines?.length)) hint.textContent = 'This page is a picture, so its text can\'t be changed. Use Cover and Add text'; }, 1500);
  }
  const seek = () => { if (tool === 'words') pages.forEach(p => { if (p.near && !p.lines) findLines(p); }); };
  for (const [id, icon, name] of TOOLS) bar.append(h('button.tool', { 'data-t': id, 'aria-pressed': 'false', onclick: () => choose(id) }, ic(icon), h('span', null, name)));

  const stored = () => { try { return JSON.parse(localStorage.getItem('panna-sign')); } catch { return null; } };
  const pickImage = () => new Promise(ok => { const i = h('input', { type: 'file', accept: 'image/*' }); i.addEventListener('cancel', () => ok(null)); i.onchange = async () => { try { const im = await decodeImage(i.files[0]), k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok({ src: c.toDataURL(/jpe?g/.test(i.files[0].type) ? 'image/jpeg' : 'image/png', .9), w: c.width * .6, h: c.height * .6 }); } catch (e) { toast(friendly(e), true); ok(null); } }; i.click(); });
  async function signature() {
    const out = await sheet('Your signature', close => { const cv = h('canvas.pad', { width: 1200, height: 480, 'aria-label': 'Draw your signature here' }), g = cv.getContext('2d'); let pts = null, any = false, ink = '#13294b'; const typed = h('input', { type: 'text', placeholder: 'Or type your name', 'aria-label': 'Type your name', maxLength: 40 });
      const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 1200, (e.clientY - b.top) / b.height * 480]; }; cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts = [at(e)]; if (typed.value) { typed.value = ''; g.clearRect(0, 0, 1200, 480); } }; cv.onpointermove = e => { if (!pts) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = at(q), l = pts.at(-1); g.strokeStyle = ink; g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(5, 11 - Math.hypot(p[0] - l[0], p[1] - l[1]) * .12); g.beginPath(); g.moveTo(...l); g.lineTo(...p); g.stroke(); pts.push(p); any = true; } }; cv.onpointerup = cv.onpointercancel = () => pts = null;
      typed.oninput = () => { g.clearRect(0, 0, 1200, 480); any = !!typed.value.trim(); g.fillStyle = ink; let s = 210; do g.font = `italic ${s}px "Segoe Script", "Bradley Hand", "Dancing Script", "Panna Serif", cursive`; while (g.measureText(typed.value).width > 1120 && (s -= 8) > 30); g.textAlign = 'center'; g.fillText(typed.value, 600, 290); };
      return [cv, typed, h('div.acts', null, h('button.go', { onclick: () => { if (!any) return toast('Draw or type your signature first'); close(trim(cv)); } }, 'Use this'), h('button.alt', { onclick: () => { g.clearRect(0, 0, 1200, 480); typed.value = ''; any = false; } }, 'Clear'), h('button.alt', { onclick: async () => { const p = await pickImage(); if (p) close(p); } }, 'Upload a picture')), h('p.fine', null, 'It is kept on this device for next time. This is a picture of your signature, not a certificate-based digital signature.')]; });
    if (out) try { localStorage.setItem('panna-sign', JSON.stringify(out)); } catch { /* not kept */ } return out;
  }
  function trim(cv) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let a = cv.width, b = cv.height, c = 0, e = 0; for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 8) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); e = Math.max(e, y); } const o = document.createElement('canvas'); o.width = c - a + 9; o.height = e - b + 9; o.getContext('2d').drawImage(cv, 4 - a, 4 - b); return { src: o.toDataURL(), w: o.width * .3, h: o.height * .3 }; }

  async function save() {
    const list = Object.values(marks).flat(), covered = new Set(Object.entries(marks).filter(([, l]) => l.some(m => m.cover || m.k === 'cover')).map(([n]) => +n)), red = new Set(Object.entries(marks).filter(([, l]) => l.some(m => m.k === 'redact')).map(([n]) => +n)); if (!list.length) return; let wipe = false;
    if (covered.size) { const a = await sheet('Save changes', close => [h('p', null, 'You covered or replaced some text. The old text is hidden, but still inside the file, where someone with the right software could find it.'), h('div.acts.stack', null, h('button.go', { onclick: () => close('keep') }, 'Save and keep text selectable'), h('button.alt', { onclick: () => close('wipe') }, 'Remove it for good: those pages become pictures'))]); if (!a) return; wipe = a === 'wipe'; }
    const out = await busy('Saving your changes', async ({ progress, signal }) => { let b = await applyMarks(doc.bytes, marks); progress(.4); const only = new Set([...red, ...(wipe ? covered : [])]); if (only.size) b = await toPictures(b, { only, dpi: 200, quality: .85, signal, progress: p => progress(.4 + p * .6), paint: (n, g, k) => { g.fillStyle = '#000'; for (const m of marks[n] || []) if (m.k === 'redact') g.fillRect(m.x * k, m.y * k, m.w * k, m.h * k); } }); return b; }); if (out) { past.length = 0; dirty = false; onSave(out, red.size ? 'redacted' : start === 'sign' ? 'signed' : 'edited', red.size ? `${red.size} page${red.size > 1 ? 's were' : ' was'} turned into a picture, so the blacked-out details are gone.` : ''); }
  }
  refresh(); options(); await choose('move'); if (start) choose(start);
  return { dirty: () => dirty && past.length > 0, destroy() { dead = true; removeEventListener('resize', onResize); pages.forEach(p => p.io.disconnect()); pdf.loadingTask.destroy(); } };
}
