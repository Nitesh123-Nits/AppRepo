// PDF and HTML → blocks (paragraphs, lists, tables, code, pictures) → Word, Excel, Markdown.
import { lib, openPdf, pdfjs, recognise } from './lib.js';
import { measure, structure, stripRepeats, merge, plain, colName } from './core.js';
import { canvasBytes, svgToCanvas } from './dompdf.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export async function pageCanvas(page, scale, max = 5000) { const v = page.getViewport({ scale: 1 }), s = Math.min(scale, max / Math.max(v.width, v.height)), vp = page.getViewport({ scale: s }), c = canvas(vp.width, vp.height), g = c.getContext('2d', { alpha: false }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await page.render({ canvasContext: g, canvas: c, viewport: vp }).promise; return c; }

const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const object = (page, name) => new Promise(ok => { const t = setTimeout(() => ok(null), 4000); (name.startsWith('g_') ? page.commonObjs : page.objs).get(name, o => { clearTimeout(t); ok(o); }); });

/** Text with positions, ruled lines and pictures of one page. */
export async function readPage(page, { images = true, rules = true } = {}) {
  const { OPS, Util } = await pdfjs(), vp = page.getViewport({ scale: 1 }), out = { width: vp.width, height: vp.height, items: [], rules: { h: [], v: [] }, images: [] };
  const ops = images || rules ? await page.getOperatorList() : null, tc = await page.getTextContent({ includeMarkedContent: false }), fonts = {};
  for (const it of tc.items) {
    if (!it.str) continue; const m = Util.transform(vp.transform, it.transform), size = Math.hypot(m[2], m[3]); if (!(size > 0.5) || Math.abs(m[1]) > Math.abs(m[0]) * 0.1) continue;
    const f = fonts[it.fontName] ||= (() => { let n = '', o = null; try { if (page.commonObjs.has(it.fontName)) o = page.commonObjs.get(it.fontName); n = o?.name || ''; } catch { /* unnamed */ } const st = tc.styles[it.fontName]; return { b: /bold|black|heavy|semibold|demi/i.test(n) || !!o?.bold || !!o?.black, i: /italic|oblique/i.test(n) || !!o?.italic, mono: /mono|courier|consol|menlo|code/i.test(n) || st?.fontFamily === 'monospace' }; })();
    out.items.push({ s: it.str, x: m[4], y: m[5], w: it.width * vp.scale, size: Math.round(size * 10) / 10, ...f });
  }
  const links = (await page.getAnnotations()).filter(a => a.subtype === 'Link' && a.url).map(a => { const [x0, y0] = vp.convertToViewportPoint(a.rect[0], a.rect[1]), [x1, y1] = vp.convertToViewportPoint(a.rect[2], a.rect[3]); return { u: a.url, x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1) }; });
  if (links.length) for (const i of out.items) { const cy = i.y - i.size * 0.3, l = links.find(l => cy > l.y0 && cy < l.y1 && i.x + i.w / 2 > l.x0 && i.x + i.w / 2 < l.x1); if (l) i.href = l.u; }
  if (!ops) return out;
  let ctm = vp.transform, wide = 1; const stack = [], at = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]];
  const edge = (a, b) => { const [x0, y0] = a, [x1, y1] = b; if (Math.abs(y0 - y1) < 1 && Math.abs(x0 - x1) > 6) out.rules.h.push([Math.min(x0, x1), Math.max(x0, x1), (y0 + y1) / 2]); else if (Math.abs(x0 - x1) < 1 && Math.abs(y0 - y1) > 4) out.rules.v.push([Math.min(y0, y1), Math.max(y0, y1), (x0 + x1) / 2]); };
  const stroke = new Set([OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]), paints = new Set([...stroke, OPS.fill, OPS.eoFill]);
  for (let n = 0; n < ops.fnArray.length; n++) {
    const fn = ops.fnArray[n], a = ops.argsArray[n];
    if (fn === OPS.save) stack.push([ctm, wide]); else if (fn === OPS.restore) [ctm, wide] = stack.pop() || [ctm, wide];
    else if (fn === OPS.transform) ctm = mul(ctm, a); else if (fn === OPS.setLineWidth) wide = a[0];
    else if (fn === OPS.paintFormXObjectBegin) { stack.push([ctm, wide]); if (a[0]) ctm = mul(ctm, a[0]); } else if (fn === OPS.paintFormXObjectEnd) [ctm, wide] = stack.pop() || [ctm, wide];
    else if (fn === OPS.constructPath && rules && paints.has(a[0])) {
      const p = a[1]?.[0]; if (!p || p.length > 4000) continue; const line = stroke.has(a[0]); let subs = [], cur = null;
      for (let i = 0; i < p.length;) { const op = p[i++]; if (op === 0) { cur = [at(p[i], p[i + 1])]; subs.push(cur); i += 2; } else if (op === 1) { cur?.push(at(p[i], p[i + 1])); i += 2; } else if (op === 2) { if (cur) cur.curved = true; cur?.push(at(p[i + 4], p[i + 5])); i += 6; } else if (op === 3) { if (cur) cur.curved = true; cur?.push(at(p[i + 2], p[i + 3])); i += 4; } else { if (cur) cur.closed = true; } }
      for (const s of subs) { if (s.curved) continue; const xs = s.map(q => q[0]), ys = s.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        if (!line) { if (y1 - y0 < 2.2 && x1 - x0 > 6) edge([x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]); else if (x1 - x0 < 2.2 && y1 - y0 > 4) edge([(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]); }
        else for (let i = 0; i < s.length - (s.closed ? 0 : 1); i++) edge(s[i], s[(i + 1) % s.length]); }
    } else if (images && (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject)) {
      const [x0, y0] = at(0, 0), [x1, y1] = at(1, 1), box = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) }; if (box.w < 6 || box.h < 6 || out.images.length > 60) continue;
      const o = fn === OPS.paintImageXObject ? await object(page, a[0]) : a[0]; if (!o) continue; const c = canvas(o.width, o.height), g = c.getContext('2d');
      if (o.bitmap) g.drawImage(o.bitmap, 0, 0); else if (o.data) { const d = g.createImageData(o.width, o.height), s = o.data, px = o.width * o.height; if (s.length === px * 4) d.data.set(s); else if (s.length === px * 3) for (let i = 0, j = 0; i < s.length; i += 3, j += 4) { d.data[j] = s[i]; d.data[j + 1] = s[i + 1]; d.data[j + 2] = s[i + 2]; d.data[j + 3] = 255; } else { const row = (o.width + 7) >> 3; for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) { const v = s[y * row + (x >> 3)] & (128 >> (x & 7)) ? 255 : 0, j = (y * o.width + x) * 4; d.data[j] = d.data[j + 1] = d.data[j + 2] = v; d.data[j + 3] = 255; } } g.putImageData(d, 0, 0); } else continue;
      out.images.push({ ...box, canvas: c });
    }
  }
  return out;
}

/** Recognised words of a picture as positioned text. k = points per pixel. */
export function ocrItems(data, k) {
  const items = []; for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) { const heights = l.words.map(w => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b), size = Math.max(5, Math.min(l.rowAttributes?.rowHeight ? l.rowAttributes.rowHeight * k * 0.75 : 1e9, heights[heights.length >> 1] * k * 1.25)); for (const w of l.words) if (w.text.trim() && w.confidence > 25) items.push({ s: w.text, x: w.bbox.x0 * k, y: (l.baseline ? l.baseline.y0 + (l.baseline.y1 - l.baseline.y0) * ((w.bbox.x0 - l.baseline.x0) / Math.max(1, l.baseline.x1 - l.baseline.x0)) : w.bbox.y1) * k, w: (w.bbox.x1 - w.bbox.x0) * k, size: Math.round(size) }); }
  return items;
}

/** Whole PDF → { blocks, header, footer, size, scans }. ocr = languages to read scanned pages with, or null. */
export async function pdfToBlocks(bytes, { ocr = null, images = true, progress = () => {}, signal } = {}) {
  const pdf = await openPdf(bytes), pages = [], scans = [];
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
      const page = await pdf.getPage(n); let p = await readPage(page, { images });
      if (p.items.reduce((s, i) => s + i.s.trim().length, 0) < 12) { // a scan
        const c = await pageCanvas(page, 200 / 72); scans.push(n);
        if (ocr) { const d = await recognise(c, ocr); p = { ...p, items: ocrItems(d, p.width / c.width), rules: { h: [], v: [] }, images: [] }; }
        if (!p.items.length && images) p.images = [{ x: 0, y: 0, w: p.width, h: p.height, canvas: c, whole: true }];
      }
      page.cleanup(); pages.push(p); progress(n / pdf.numPages);
    }
  } finally { pdf.destroy?.() ?? pdf.loadingTask?.destroy(); }
  const repeats = stripRepeats(pages), stats = measure(pages), blocks = [], box = pages.flatMap(p => p.items);
  for (const [i, p] of pages.entries()) { const b = structure(p, stats), last = blocks.at(-1); if (i) { const f = b[0]; if (last?.type === 'p' && f?.type === 'p' && !f.h && !f.list && !last.h && !last.list && /[a-z,]$/i.test(plain(last.runs).trim()) && /^[a-z]/.test(plain(f.runs).trim())) { last.runs = merge([...last.runs, { ...last.runs.at(-1), t: ' ' }, ...f.runs]); b.shift(); blocks.push({ type: 'break', soft: true }); } else blocks.push({ type: 'break' }); } blocks.push(...b); }
  for (const b of blocks) for (const r of b.runs || []) if (r.img?.canvas) { const c = r.img.canvas; r.img = { w: r.img.w, h: r.img.h, whole: r.img.whole, alt: '', type: r.img.whole ? 'jpg' : 'png', data: r.img.whole ? await canvasBytes(c, 'image/jpeg', .85) : await canvasBytes(c) }; }
  const w = pages[0]?.width || 595, h = pages[0]?.height || 842, left = box.length ? Math.max(28, Math.min(...box.map(i => i.x))) : 40, right = box.length ? Math.max(28, w - Math.max(...box.map(i => i.x + i.w))) : 40;
  return { blocks, ...repeats, stats, size: { w, h }, margin: { left: Math.min(left, 90), right: Math.min(right, 90, Math.max(left, 28)), top: 54, bottom: 50 }, scans, pages: pages.length };
}

// ---------- HTML → blocks ----------
export async function htmlToBlocks(root) {
  const out = [], INLINE = new Set(['a', 'b', 'strong', 'i', 'em', 'u', 's', 'del', 'strike', 'code', 'kbd', 'samp', 'span', 'sup', 'sub', 'br', 'img', 'small', 'mark', 'ins', 'svg', 'label', 'abbr', 'q', 'cite', 'var', 'font', 'tt', 'time']);
  const image = async (el, max = 470) => {
    try {
      if (el.tagName === 'IMG') { const b = new Uint8Array(await (await fetch(el.currentSrc || el.src)).arrayBuffer()), W = el.naturalWidth, H = el.naturalHeight; if (!W) return null; const shown = el.getBoundingClientRect().width || W, w = Math.min(max, shown * 0.75), h = w * H / W, jpg = b[0] === 0xff && b[1] === 0xd8, png = b[0] === 0x89; if (jpg || png) return { w, h, alt: el.alt, type: jpg ? 'jpg' : 'png', data: b, src: el.dataset.from }; const f = el.dataset.vector ? 2.5 * w / W : 1, c = canvas(W * f, H * f); c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); return { w, h, alt: el.alt, type: 'png', data: await canvasBytes(c), src: el.dataset.from }; }
      const r = el.getBoundingClientRect(), w = Math.min(max, r.width * 0.75); return { w, h: w * r.height / r.width, alt: 'Diagram', type: 'png', data: await canvasBytes(await svgToCanvas(el, r.width, r.height, 2.5)) };
    } catch { return null; }
  };
  const runs = async (nodes, st = {}) => {
    const rs = [];
    for (const n of nodes) {
      if (n.nodeType === 3) { const t = st.pre ? n.data : n.data.replace(/\s+/g, ' '); if (t) rs.push({ t, ...st }); continue; } if (n.nodeType !== 1) continue;
      const g = n.tagName.toLowerCase(), s = { ...st }; if (n.classList.contains('mark') || n.classList.contains('tick') || n.classList.contains('footnote-backref')) continue;
      if (g === 'br') { rs.push({ br: true }); continue; } if (g === 'img' || g === 'svg') { const i = await image(n); if (i) rs.push({ img: i, href: st.href }); continue; }
      if (g === 'b' || g === 'strong' || g === 'th') s.b = true; if (g === 'i' || g === 'em' || g === 'cite') s.i = true; if (g === 'u' || g === 'ins') s.u = true; if (['s', 'del', 'strike'].includes(g)) s.s = true; if (['code', 'kbd', 'samp', 'tt'].includes(g)) s.code = true; if (g === 'sup') s.sup = true; if (g === 'sub') s.sub = true;
      if (g === 'a' && n.getAttribute('href')) { const h = n.getAttribute('href'); if (/^(https?|mailto|tel):/i.test(h)) s.href = h; } rs.push(...await runs(n.childNodes, s));
    } return rs;
  };
  const trim = rs => { rs = merge(rs); while (rs.length && rs[0].t !== undefined && !rs[0].t.trimStart()) rs.shift(); while (rs.length && rs.at(-1).t !== undefined && !rs.at(-1).t.trimEnd()) rs.pop(); if (rs[0]?.t) rs[0].t = rs[0].t.trimStart(); if (rs.at(-1)?.t) rs.at(-1).t = rs.at(-1).t.trimEnd(); return rs; };
  const align = el => { const a = el.getAttribute?.('align') || (el.closest?.('[align=center]') ? 'center' : getComputedStyle(el).textAlign); return ['center', 'right', 'justify'].includes(a) ? a : undefined; };
  let lists = 0;
  const walk = async (el, ctx) => {
    let loose = []; const flush = async () => { if (loose.length) { const r = trim(await runs(loose)); if (r.length) { out.push({ type: 'p', runs: r, align: align(el), ...ctx, ...(ctx.used ? { list: undefined, cont: ctx.list?.level } : {}) }); if (ctx.list) ctx.used = true; } loose = []; } };
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 3 || (n.nodeType === 1 && INLINE.has(n.tagName.toLowerCase()) && !n.querySelector('p,div,table,ul,ol,pre,h1,h2,h3'))) { loose.push(n); continue; } if (n.nodeType !== 1) continue; await flush();
      const g = n.tagName.toLowerCase(), h = /^h([1-6])$/.exec(g);
      if (h) { const r = trim(await runs(n.childNodes)); if (r.length) out.push({ type: 'p', h: +h[1], runs: r, align: align(n) }); }
      else if (g === 'p') { const r = trim(await runs(n.childNodes, n.classList.contains('alert-title') ? { b: true } : {})); if (r.length) { out.push({ type: 'p', runs: r, align: align(n), ...ctx, ...(ctx.used ? { list: undefined, cont: ctx.list?.level } : {}) }); if (ctx.list) ctx.used = true; } }
      else if (g === 'ul' || g === 'ol') { const id = ctx.list && ctx.listTag === g ? ctx.list.id : ++lists, level = ctx.list ? ctx.list.level + 1 : 0; for (const li of n.children) if (li.tagName === 'LI') { const c = { ...ctx, listTag: g, used: false, list: { ordered: g === 'ol', level, id, start: +n.getAttribute('start') || 1, task: li.classList.contains('task') ? !!li.dataset.task : undefined } }; await walk(li, c); } else if (['UL', 'OL'].includes(li.tagName)) await walk(n.ownerDocument.createDocumentFragment().appendChild(li.parentNode), ctx); }
      else if (g === 'pre') out.push({ type: 'code', text: n.textContent.replace(/\n$/, ''), lang: (/language-(\S+)/.exec(n.querySelector('code')?.className || '') || [])[1] });
      else if (g === 'blockquote') await walk(n, { ...ctx, quote: true });
      else if (g === 'hr') out.push({ type: 'hr' });
      else if (g === 'table') { const rows = []; for (const tr of n.rows) { const cells = []; for (const td of tr.cells) cells.push({ span: td.colSpan, rows: td.rowSpan, head: td.tagName === 'TH', align: align(td), runs: trim(await runs(td.childNodes, td.tagName === 'TH' ? { b: true } : {})) }); rows.push(cells); } if (rows.length) out.push({ type: 'table', rows }); }
      else if (n.classList.contains('pagebreak')) out.push({ type: 'break' });
      else if (g === 'summary') { const r = trim(await runs(n.childNodes, { b: true })); if (r.length) out.push({ type: 'p', runs: r }); }
      else if (n.classList.contains('diagram')) { const s = n.querySelector('svg'), i = s && await image(s); if (i) out.push({ type: 'p', runs: [{ img: i }], align: 'center', diagram: n.dataset.code }); }
      else if (g !== 'script' && g !== 'style') await walk(n, ctx);
    } await flush();
  };
  await walk(root, {}); return { blocks: out, size: { w: 595.28, h: 841.89 }, margin: { left: 64, right: 64, top: 60, bottom: 60 }, scans: [] };
}

// ---------- blocks → Word ----------
export async function blocksToDocx(model, { title = '', font = 'Calibri' } = {}) {
  const D = await lib('docx'), tw = n => Math.round(n * 20), numbering = [], width = model.size.w - model.margin.left - model.margin.right, base = model.stats ? Math.max(8, Math.min(13, model.stats.body)) : 11;
  const line = { style: D.BorderStyle.SINGLE, size: 4, color: 'BFC9C4' }, none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const make = (rs, o = {}) => {
    const out = []; let link = null, bag = [];
    const end = () => { if (link) out.push(new D.ExternalHyperlink({ link, children: bag })); else out.push(...bag); bag = []; link = null; };
    for (const r of rs) {
      if ((r.href || null) !== link) { end(); link = r.href || null; }
      if (r.br) { bag.push(new D.TextRun({ break: 1 })); continue; }
      if (r.img) { const f = Math.min(1, (o.max || width) / r.img.w, (model.size.h - model.margin.top - model.margin.bottom - 24) / r.img.h); bag.push(new D.ImageRun({ type: r.img.type, data: r.img.data, transformation: { width: Math.max(1, Math.round(r.img.w * f / 0.75)), height: Math.max(1, Math.round(r.img.h * f / 0.75)) }, altText: { name: 'Picture', title: r.img.alt || '', description: r.img.alt || '' } })); continue; }
      const own = model.stats && r.size && !o.h && Math.abs(r.size - model.stats.body) > 0.6 ? Math.round(r.size * 2) : undefined, parts = (r.t || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').split('\t');
      bag.push(new D.TextRun({ children: parts.flatMap((p, i) => i ? [new D.Tab(), p] : [p]), bold: r.b && !(o.h && model.stats) || undefined, italics: r.i || undefined, strike: r.s || undefined, underline: r.u || r.href ? {} : undefined, superScript: r.sup || undefined, subScript: r.sub || undefined, color: r.href ? '0B6B8A' : undefined, size: r.sup || r.sub ? undefined : own, ...(r.code ? { font: 'Consolas', shading: { type: D.ShadingType.CLEAR, fill: 'EEF2F0' } } : {}) }));
    } end(); return out;
  };
  const H = [D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3, D.HeadingLevel.HEADING_4, D.HeadingLevel.HEADING_5, D.HeadingLevel.HEADING_6], A = { center: D.AlignmentType.CENTER, right: D.AlignmentType.RIGHT, justify: D.AlignmentType.JUSTIFIED }, body = []; let brk = false, run = null, before = null;
  const listRef = l => { const key = l.id !== undefined ? `${l.id}` : (run && before?.list ? run : `p${numbering.length}`); if (l.id === undefined) run = key; let n = numbering.find(x => x.key === key && (l.id !== undefined || x.kinds[l.level] === undefined || x.kinds[l.level] === l.ordered)); if (!n) { n = { key, reference: `list${numbering.length}`, kinds: {}, start: l.start || 1 }; numbering.push(n); } n.kinds[l.level] = l.ordered; return n.reference; };
  for (const b of model.blocks) {
    const pageBreakBefore = brk || undefined; if (b.type === 'break') { if (!b.soft) brk = true; continue; } brk = false;
    if (b.type === 'p') {
      const o = { children: make(b.runs, b), pageBreakBefore, alignment: A[b.align], spacing: { after: b.list ? 60 : 140, ...(b.runs.some(r => r.img) ? {} : { line: 276, lineRule: D.LineRuleType.AUTO }) } };
      if (b.h) { o.heading = H[b.h - 1]; o.spacing = { before: body.length ? 260 : 0, after: 110 }; }
      if (b.list && b.list.task === undefined) o.numbering = { reference: listRef(b.list), level: Math.min(8, b.list.level) }; else if (b.list) { o.children.unshift(new D.TextRun({ text: `${b.list.task ? '☑' : '☐'}  `, font: 'Segoe UI Symbol' })); o.indent = { left: 360 * (b.list.level + 1), hanging: 320 }; }
      else if (b.cont !== undefined) o.indent = { left: 720 + 360 * b.cont }; else if (model.stats && !b.align && !b.h && b.x - model.margin.left > 14 && b.x < width * 0.6) o.indent = { left: tw(b.x - model.margin.left) };
      if (b.quote) { o.border = { left: { style: D.BorderStyle.SINGLE, size: 18, color: '0B7A5B', space: 10 } }; o.indent = { left: (o.indent?.left || 0) + 240 }; } body.push(new D.Paragraph(o));
    } else if (b.type === 'code') { b.text.split('\n').forEach((t, i, all) => body.push(new D.Paragraph({ pageBreakBefore: i ? undefined : pageBreakBefore, keepLines: true, children: [new D.TextRun({ text: t || ' ', font: 'Consolas', size: 18 })], shading: { type: D.ShadingType.CLEAR, fill: 'EEF2F0' }, indent: { left: 120, right: 120 }, spacing: { before: 0, after: 0, line: 250, lineRule: D.LineRuleType.AUTO } }))); body.push(new D.Paragraph({ spacing: { after: 60, line: 200, lineRule: D.LineRuleType.AUTO } })); }
    else if (b.type === 'hr') body.push(new D.Paragraph({ pageBreakBefore, border: { bottom: { ...line, size: 8 } }, spacing: { after: 200 } }));
    else if (b.type === 'table') {
      const cols = Math.max(...b.rows.map(r => r.reduce((n, c) => n + (c.span || 1), 0))); let w = b.widths?.length === cols ? b.widths : null;
      if (!w) { const need = Array(cols).fill(4); for (const r of b.rows) { let i = 0; for (const c of r) { if ((c.span || 1) === 1) need[i] = Math.max(need[i], Math.min(48, plain(c.runs || []).length)); i += c.span || 1; } } w = need; }
      const sum = w.reduce((a, n) => a + n, 0), total = b.widths && model.stats ? Math.min(width, Math.max(sum, 60)) : width; w = w.map(n => tw(n / sum * total)); if (pageBreakBefore) body.push(new D.Paragraph({ pageBreakBefore, spacing: { after: 0, line: 20, lineRule: D.LineRuleType.EXACT } }));
      const edge = b.bare ? none : line, borders = { top: edge, bottom: edge, left: edge, right: edge };
      body.push(new D.Table({ width: { size: tw(total), type: D.WidthType.DXA }, columnWidths: w, layout: D.TableLayoutType.FIXED, rows: b.rows.map((r, ri) => { let i = 0; const cells = r.map(c => { const span = c.span || 1, cw = w.slice(i, i + span).reduce((a, n) => a + n, 0); i += span; return new D.TableCell({ columnSpan: span > 1 ? span : undefined, rowSpan: c.rows > 1 ? c.rows : undefined, width: { size: cw, type: D.WidthType.DXA }, borders, margins: { top: 50, bottom: 50, left: b.bare ? 40 : 100, right: b.bare ? 40 : 100 }, shading: c.head ? { type: D.ShadingType.CLEAR, fill: 'E3EEE8' } : undefined, children: [new D.Paragraph({ alignment: A[c.align], spacing: { after: 0 }, children: make(c.runs || [], { max: cw / 20 - 12 }) })] }); }); if (i < cols && !r.some(c => c.rows > 1) && !b.rows.slice(0, ri).some(p => p.some(c => c.rows > 1))) cells.push(new D.TableCell({ columnSpan: cols - i > 1 ? cols - i : undefined, borders, children: [new D.Paragraph('')] })); return new D.TableRow({ cantSplit: true, tableHeader: ri === 0 && r.every(c => c.head), children: cells }); }) }), new D.Paragraph({ spacing: { after: 120, line: 200, lineRule: D.LineRuleType.AUTO } }));
    } before = b;
  }
  const strip = z => z && new D[z === model.header ? 'Header' : 'Footer']({ children: z.map(l => new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ size: 17, color: '66736D', children: l.text.split('\u0001').flatMap((t, i) => i ? [D.PageNumber.CURRENT, t] : [t]) })] })) });
  const sz = Math.round(base * 2), hs = model.stats?.heads || [], hstyle = i => ({ run: { size: Math.round((hs[i] || [20, 16, 13.5, 12, 11, 11][i]) * 2), bold: true, color: '10261F', font }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true } });
  const doc = new D.Document({ title, creator: 'Panna', styles: { default: { document: { run: { font, size: sz } }, heading1: hstyle(0), heading2: hstyle(1), heading3: hstyle(2), heading4: hstyle(3), heading5: hstyle(4), heading6: hstyle(5) } },
    numbering: { config: numbering.map(n => ({ reference: n.reference, levels: Array.from({ length: 9 }, (_, l) => ({ level: l, start: l ? 1 : n.start, format: n.kinds[l] ? D.LevelFormat.DECIMAL : D.LevelFormat.BULLET, text: n.kinds[l] ? `%${l + 1}.` : ['•', '◦', '▪'][l % 3], alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 360 * (l + 1) + 120, hanging: 320 } } } })) })) },
    sections: [{ properties: { page: { size: { width: tw(Math.min(model.size.w, model.size.h)), height: tw(Math.max(model.size.w, model.size.h)), orientation: model.size.w > model.size.h ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT }, margin: Object.fromEntries(Object.entries(model.margin).map(([k, v]) => [k, tw(v)])) } }, headers: model.header ? { default: strip(model.header) } : undefined, footers: model.footer ? { default: strip(model.footer) } : undefined, children: body.length ? body : [new D.Paragraph('')] }] });
  return new Uint8Array(await (await D.Packer.toBlob(doc)).arrayBuffer());
}

// ---------- blocks → Excel ----------
export async function blocksToXlsx(model, { tablesOnly = false } = {}) {
  const JSZip = (await lib('zip')).default, z = new JSZip(), e = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), sheets = []; let cur = { name: 'Page 1', rows: [] }, page = 1, tables = 0; const next = () => { if (cur.rows.length) sheets.push(cur); };
  for (const b of model.blocks) {
    if (b.type === 'break') { next(); cur = { name: `Page ${++page}`, rows: [] }; continue; }
    if (b.type === 'table') { tables++; if (cur.rows.length) cur.rows.push([]); for (const r of b.rows) cur.rows.push(r.flatMap(c => [{ t: plain(c.runs || []).trim(), b: (c.runs || []).length && c.runs.every(x => x.b) }, ...Array((c.span || 1) - 1).fill({ t: '' })])); cur.rows.push([]); }
    else if (!tablesOnly) { const t = b.type === 'code' ? b.text.split('\n') : [plain(b.runs || [])]; for (const s of t) if (s.trim()) cur.rows.push(s.split('\t').map(x => ({ t: x.trim(), b: !!b.h }))); }
  } next(); if (!sheets.length) sheets.push({ name: 'Page 1', rows: [[{ t: '' }]] });
  const number = t => { const neg = /^\(.*\)$/.test(t), s = t.replace(/^[(₹$€£\s]+|[)\s]+$/g, ''); if (!/^-?(\d{1,3}(,\d{2,3})+|\d{1,15})(\.\d+)?%?$/.test(s) || /^-?0\d/.test(s)) return null; const n = +s.replace(/[,%]/g, ''); return { v: (neg ? -n : n) / (s.endsWith('%') ? 100 : 1), s: s.endsWith('%') ? 2 : s.includes(',') ? (s.includes('.') ? 4 : 3) : 0 }; };
  z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  z.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${M}" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${e(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`);
  sheets.forEach((s, i) => { const wide = []; s.rows.forEach(r => { if (r.length > 1) r.forEach((c, j) => wide[j] = Math.max(wide[j] || 9, Math.min(55, (c.t || '').length + 2))); }); z.file(`xl/worksheets/sheet${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${M}">${wide.length ? `<cols>${Array.from(wide, (w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w || 9}" customWidth="1"/>`).join('')}</cols>` : ''}<sheetData>${s.rows.map((r, y) => `<row r="${y + 1}">${r.map((c, x) => { if (!c.t) return ''; const ref = colName(x) + (y + 1), n = number(c.t); return n ? `<c r="${ref}" s="${n.s || (c.b ? 1 : 0)}"><v>${n.v}</v></c>` : `<c r="${ref}" t="inlineStr"${c.b ? ' s="1"' : ''}><is><t xml:space="preserve">${e(c.t)}</t></is></c>`; }).join('')}</row>`).join('')}</sheetData></worksheet>`); });
  return { bytes: new Uint8Array(await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })), tables };
}
