// Turns a laid-out piece of the page into a PDF with real, selectable text: reads where the browser put every line,
// then draws the same words with the same fonts at the same places.
import { lib } from './lib.js';
import { paginate } from './core.js';

const K = 0.75, FAMILIES = { 'Panna Sans': 'sans', 'Panna Serif': 'serif', 'Panna Mono': 'mono', 'Panna Office': 'office', 'Panna Deva': 'deva' };
const fontUrl = f => new URL(`../fonts/${f}.ttf`, import.meta.url).href, files = {};
export const fontBytes = f => files[f] ||= fetch(fontUrl(f)).then(r => { if (!r.ok) throw new Error('A font is missing'); return r.arrayBuffer(); });

/** Fonts for one PDF, embedded on first use. */
export class Fonts {
  constructor(L, doc) { this.L = L; this.doc = doc; this.made = {}; doc.registerFontkit(L.fontkit); }
  async get(family, bold, italic) {
    const base = FAMILIES[family] || 'sans', key = base + (base === 'deva' ? (bold ? '-b' : '') : bold || italic ? `-${bold ? 'b' : ''}${italic ? 'i' : ''}` : '');
    return this.made[key] ||= (async () => {
      const font = await this.doc.embedFont(await fontBytes(key), { subset: false, features: { liga: false, kern: false, clig: false } }), kit = font.embedder.font;
      return { font, has: new Set(font.getCharacterSet()), ascent: kit.ascent / kit.unitsPerEm, kit, widths: new Map(), w(t, size) { let n = this.widths.get(t); if (n === undefined) this.widths.set(t, n = font.widthOfTextAtSize(t, 1000) / 1000); return n * size; } };
    })();
  }
}

/** Invisible text over a picture of text, so that it can be searched and copied. Works letter by letter, so any script in the font will do. */
export function hiddenText(L, page, f, text, x, y, width, size) {
  const { font } = f, kit = font.embedder.font, cps = [...text].map(c => c.codePointAt(0)).filter(c => f.has.has(c)); if (!cps.length || !(width > 0) || !(size > 0)) return;
  let adv = 0, hex = ''; for (const c of cps) { const g = kit.glyphForCodePoint(c); adv += g.advanceWidth; hex += g.id.toString(16).padStart(4, '0'); }
  const natural = adv / kit.unitsPerEm * size, name = page.node.newFontDictionary(font.name, font.ref);
  page.pushOperators(L.pushGraphicsState(), L.beginText(), L.setTextRenderingMode(3), L.setFontAndSize(name, size), L.PDFOperator.of('Tz', [L.PDFNumber.of(natural > 0 ? Math.max(1, Math.min(1000, width / natural * 100)) : 100)]), L.setTextMatrix(1, 0, 0, 1, x, y), L.showText(L.PDFHexString.of(hex)), L.endText(), L.popGraphicsState());
}

const rgba = s => { const m = /rgba?\(([^)]+)\)/.exec(s); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return a > 0.01 ? { r: r / 255, g: g / 255, b: b / 255, a } : null; };
const graphemes = globalThis.Intl?.Segmenter ? (seg => s => [...seg.segment(s)].map(x => x.segment))(new Intl.Segmenter()) : s => [...s];
const px = s => parseFloat(s) || 0;

/** Reads an element's laid-out content into a flat list, top left = 0,0. */
export function collect(root) {
  const o = root.getBoundingClientRect(), items = [], keep = [], breaks = [], anchors = {}, heads = [], links = [];
  const box = r => ({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }), range = document.createRange();
  const walk = (el, deco, zone, href) => {
    const cs = getComputedStyle(el); if (cs.display === 'none' || el.classList.contains('no-pdf')) return;
    if (el.dataset.zone) zone = el.dataset.zone;
    const tag = el.tagName.toLowerCase(), r = box(el.getBoundingClientRect()), shown = cs.visibility !== 'hidden';
    if (el.id) anchors[el.id] ??= r.y; if (el.getAttribute('name')) anchors[el.getAttribute('name')] ??= r.y;
    if (el.classList.contains('pagebreak')) breaks.push(r.y);
    if (tag === 'a' && el.getAttribute('href')) href = el.getAttribute('href');
    if (/^h[1-6]$/.test(tag)) { heads.push({ level: +tag[1], text: el.textContent.trim(), y: r.y, zone }); let n = el.nextElementSibling; while (n && !n.getBoundingClientRect().height) n = n.nextElementSibling; keep.push([r.y, r.y + r.h + (n ? Math.max(0, n.getBoundingClientRect().top - o.top - r.y - r.h) + Math.min(n.getBoundingClientRect().height, 44) : 0)]); }
    if (['tr', 'pre', 'blockquote', 'figure'].includes(tag) || el.classList.contains('keep')) keep.push([r.y, r.y + r.h]);
    if (shown) {
      const rects = cs.display === 'inline' ? [...el.getClientRects()].map(box) : [r], fill = rgba(cs.backgroundColor), sides = ['Top', 'Right', 'Bottom', 'Left'].map(s => { const w = px(cs[`border${s}Width`]), c = rgba(cs[`border${s}Color`]), st = cs[`border${s}Style`]; return w && c && st !== 'none' && st !== 'hidden' ? { w, c, st } : null; });
      if (fill || sides.some(Boolean)) for (const q of rects) if (q.w > 0 && q.h >= 0) items.push({ k: 'box', zone, ...q, fill, sides, mid: cs.borderCollapse === 'collapse' && /^t[dh]$/.test(tag), radius: Math.min(px(cs.borderTopLeftRadius), q.h / 2, q.w / 2) });
      if (['img', 'canvas', 'svg'].includes(tag)) { if (r.w > 0.5 && r.h > 0.5) { const p = s => px(cs[s]); items.push({ k: 'img', zone, el, x: r.x + p('paddingLeft'), y: r.y + p('paddingTop'), w: r.w - p('paddingLeft') - p('paddingRight'), h: r.h - p('paddingTop') - p('paddingBottom') }); if (href) links.push({ href, ...r }); } return; }
    }
    const line = cs.textDecorationLine; if (line && line !== 'none') deco = { u: deco.u || line.includes('underline'), s: deco.s || line.includes('line-through') };
    const style = { size: px(cs.fontSize), family: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(), bold: +cs.fontWeight >= 600, italic: cs.fontStyle !== 'normal', color: rgba(cs.color), pre: /pre/.test(cs.whiteSpace), spaced: px(cs.letterSpacing), upper: cs.textTransform === 'uppercase', css: cs.fontFamily, raise: 0 };
    for (const n of el.childNodes) {
      if (n.nodeType === 1) walk(n, deco, zone, href);
      else if (n.nodeType === 3 && shown && style.color && style.size > 0.5 && n.data.length) {
        for (const m of n.data.matchAll(/\s+|\S+/g)) {
          const space = !m[0].trim(); if (space && !style.pre && !n.data.trim() && !el.closest('p,li,td,th,span,a,code,b,i,em,strong,h1,h2,h3,h4,h5,h6')) continue;
          range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
          const rs = [...range.getClientRects()].filter(q => q.width > 0.01); if (!rs.length) continue;
          const put = (t, q) => { if (space) t = style.pre ? t.replace(/\n/g, '') : ' '; if (!t) return; const b = box(q); items.push({ k: 'text', zone, t: style.upper ? t.toUpperCase() : t, ...b, st: style, deco, space }); if (href && b.w) links.push({ href, ...b }); };
          if (rs.length === 1 && !(space && /\n/.test(m[0]) && style.pre)) { put(m[0], rs[0]); continue; }
          if (space) { let from = m.index; for (const piece of m[0].split('\n')) { if (piece) { range.setStart(n, from); range.setEnd(n, from + piece.length); const q = range.getClientRects()[0]; if (q?.width) put(piece, q); } from += piece.length + 1; } continue; }
          let at = m.index, cur = '', last = null; // a long word split over lines
          for (const g of graphemes(m[0])) { range.setStart(n, at); range.setEnd(n, at += g.length); const q = range.getClientRects()[0]; if (!q) continue; if (last && Math.abs(q.top - last.top) > 2) { put(cur, last); cur = ''; last = null; } cur += g; last = last ? { left: last.left, top: last.top, width: q.right - last.left, height: last.height } : { left: q.left, top: q.top, width: q.width, height: q.height }; }
          if (last) put(cur, last);
        }
      }
    }
  };
  walk(root, { u: false, s: false }, 'body', null);
  return { items, keep, breaks, anchors, heads, links, width: o.width, height: o.height };
}

const sameStyle = (a, b) => a.st === b.st || (a.st.size === b.st.size && a.st.family === b.st.family && a.st.bold === b.st.bold && a.st.italic === b.st.italic && JSON.stringify(a.st.color) === JSON.stringify(b.st.color));

export async function svgToCanvas(svg, w, h, scale) {
  const c = svg.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', w * scale); c.setAttribute('height', h * scale); c.style.maxWidth = 'none'; if (!c.getAttribute('viewBox')) c.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c)); await img.decode();
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * scale); cv.height = Math.ceil(h * scale); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); return cv;
}
export const canvasBytes = async (cv, type = 'image/png', q) => { const b = await new Promise(r => cv.toBlob(r, type, q)); if (!b) throw new Error('This picture is too large for the device\'s memory'); return new Uint8Array(await b.arrayBuffer()); };

export class Builder {
  static async create(meta = {}) {
    const L = await lib('pdflib'), doc = await L.PDFDocument.create(), b = new Builder(); Object.assign(b, { L, doc, fonts: new Fonts(L, doc), pics: new Map(), dests: {}, todo: [], heads: [] });
    doc.setProducer('Panna'); doc.setCreator('Panna'); if (meta.title) doc.setTitle(meta.title, { showInWindowTitleBar: true }); return b;
  }
  color(c) { return this.L.rgb(c.r, c.g, c.b); }

  async picture(el, w, h) {
    const src = el.currentSrc || el.src;
    if (src && el.tagName === 'IMG' && this.pics.has(src)) return this.pics.get(src);
    let pic = null;
    try {
      if (el.tagName === 'IMG') {
        if (!el.naturalWidth) return null;
        if (/^(blob|data):/.test(src)) { const bytes = new Uint8Array(await (await fetch(src)).arrayBuffer()); try { if (bytes[0] === 0xff && bytes[1] === 0xd8 && !exifTurned(bytes)) pic = await this.doc.embedJpg(bytes); else if (bytes[0] === 0x89 && bytes.length < 3e6) pic = await this.doc.embedPng(bytes); } catch { /* drawn below */ } }
        if (!pic) { const vector = /svg/.test(src.slice(0, 40)) || el.dataset.vector, f = vector ? 3 * w / el.naturalWidth : Math.min(1, 3 * w / el.naturalWidth), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(el.naturalWidth * f)); cv.height = Math.max(1, Math.round(el.naturalHeight * f)); cv.getContext('2d').drawImage(el, 0, 0, cv.width, cv.height); pic = await this.doc.embedPng(await canvasBytes(cv)); }
      } else pic = await this.doc.embedPng(await canvasBytes(el.tagName === 'CANVAS' ? el : await svgToCanvas(el, w, h, Math.min(3, 4000 / Math.max(w, h)))));
    } catch (e) { console.warn('picture skipped', e); }
    if (src && el.tagName === 'IMG') this.pics.set(src, pic); return pic;
  }

  /** Text the embedded fonts don't have (emoji, other scripts) is drawn as a sharp picture. Hindi also gets hidden text behind it. */
  async glyphs(page, t, it, x, base) {
    const S = 4, st = it.st, key = [t, st.size, st.css, st.bold, st.italic, JSON.stringify(st.color)].join('|'), pad = st.size * 0.35;
    let g = this.pics.get(key);
    if (!g) {
      const font = `${st.italic ? 'italic ' : ''}${st.bold ? 700 : 400} ${st.size * S}px ${st.css}, "Panna Deva", sans-serif`, cv = document.createElement('canvas'), c = cv.getContext('2d'); c.font = font; const w = c.measureText(t).width / S;
      cv.width = Math.ceil((w + pad * 2) * S); cv.height = Math.ceil(st.size * 2 * S); c.font = font; const { r, g: gg, b, a } = st.color; c.fillStyle = `rgba(${r * 255},${gg * 255},${b * 255},${a})`; c.fillText(t, pad * S, st.size * 1.35 * S);
      g = { img: await this.doc.embedPng(await canvasBytes(cv)), w }; this.pics.set(key, g);
    }
    page.drawImage(g.img, { x: x - pad * K, y: base - st.size * 0.65 * K, width: (g.w + pad * 2) * K, height: st.size * 2 * K });
    if (/[\u0900-\u097f]/.test(t)) hiddenText(this.L, page, await this.fonts.get('Panna Deva', st.bold), t, x, base, g.w * K, st.size * K);
    return g.w;
  }

  async text(page, it, X, Y) {
    const { st } = it, f = await this.fonts.get(st.family, st.bold, st.italic), size = st.size * K, base = Y(it.y + Math.round(f.ascent * st.size)), opt = { size, font: f.font, color: this.color(st.color), opacity: st.color.a < 1 ? st.color.a : undefined };
    const known = g => [...g].every(c => f.has.has(c.codePointAt(0)));
    if (known(it.t)) {
      if (st.spaced) { let x = it.x; for (const c of it.t) { if (c.trim()) page.drawText(c, { ...opt, x: X(x), y: base }); x += f.w(c, st.size) + st.spaced; } }
      else page.drawText(it.t, { ...opt, x: X(it.x), y: base });
    } else {
      const parts = []; for (const g of graphemes(it.t)) { const ok = known(g) && !/[\ufe0f\u200d]/.test(g), l = parts.at(-1); if (l && l.ok === ok) l.t += g; else parts.push({ ok, t: g }); }
      const deva = await this.fonts.get('Panna Deva', st.bold); // ₹ is there, and needs no shaping
      let x = it.x; for (const p of parts) if (!p.ok && /^[₹\s]+$/.test(p.t)) { page.drawText(p.t, { ...opt, font: deva.font, x: X(x), y: base }); x += deva.w(p.t, st.size); } else if (p.ok) { if (p.t.trim()) page.drawText(p.t, { ...opt, x: X(x), y: base }); x += f.w(p.t, st.size); } else if (!/^[\s\u200b\u00ad\ufeff\ufe0f\u200d]+$/.test(p.t)) x += await this.glyphs(page, p.t, it, X(x), base);
    }
    if (it.deco.u || it.deco.s) { const thick = Math.max(0.5, size * 0.055), ln = y => page.drawLine({ start: { x: X(it.x), y }, end: { x: X(it.x + it.w), y }, thickness: thick, color: opt.color }); if (it.deco.u) ln(base - size * 0.13); if (it.deco.s) ln(base + size * 0.27); }
  }

  shape(page, it, X, Y, top, bottom) {
    const y0 = Math.max(it.y, top), y1 = Math.min(it.y + it.h, bottom); if (y1 < y0) return;
    const whole = y0 === it.y && y1 === it.y + it.h, x = X(it.x), w = it.w * K, h = (y1 - y0) * K, y = Y(y1), [t, r, b, l] = it.sides, even = t && r && b && l && t.w === r.w && t.w === l.w && t.w === b.w && t.st === 'solid', rad = whole ? it.radius * K : 0;
    if (rad > 0.7 && (even || !it.sides.some(Boolean))) {
      const d = even ? t.w * K / 2 : 0, R = rad, W = w - d * 2, H = h - d * 2, p = `M${R},0H${W - R}Q${W},0 ${W},${R}V${H - R}Q${W},${H} ${W - R},${H}H${R}Q0,${H} 0,${H - R}V${R}Q0,0 ${R},0Z`;
      page.drawSvgPath(p, { x: x + d, y: y + h - d, color: it.fill ? this.color(it.fill) : undefined, opacity: it.fill?.a ?? 1, borderColor: even ? this.color(t.c) : undefined, borderWidth: even ? t.w * K : 0 }); return;
    }
    if (it.fill && h > 0) page.drawRectangle({ x, y, width: w, height: h, color: this.color(it.fill), opacity: it.fill.a });
    const line = (s, a, z) => { const n = s.w * K, dash = s.st === 'dashed' ? [n * 3, n * 2] : s.st === 'dotted' ? [n, n] : undefined; if (s.st === 'double' && n >= 1.5) { const v = a.x === z.x, q = n / 3; for (const e of [-q, q]) page.drawLine({ start: v ? { x: a.x + e, y: a.y } : { x: a.x, y: a.y + e }, end: v ? { x: z.x + e, y: z.y } : { x: z.x, y: z.y + e }, thickness: q, color: this.color(s.c) }); } else page.drawLine({ start: a, end: z, thickness: n, color: this.color(s.c), opacity: s.c.a, dashArray: dash }); };
    const half = s => it.mid ? 0 : s.w * K / 2; // cells that share a border both draw it on the shared edge
    if (t && y0 === it.y) line(t, { x, y: y + h - half(t) }, { x: x + w, y: y + h - half(t) });
    if (b && y1 === it.y + it.h) line(b, { x, y: y + half(b) }, { x: x + w, y: y + half(b) });
    if (l) line(l, { x: x + half(l), y }, { x: x + half(l), y: y + h }); if (r) line(r, { x: x + w - half(r), y }, { x: x + w - half(r), y: y + h });
  }

  /** Words that sit next to each other in one style become one run of text, so copying from the PDF gives whole lines. */
  async join(items) {
    const out = [];
    for (const it of items) {
      const l = out.at(-1);
      if (it.k === 'text' && l?.k === 'text' && !it.st.spaced && Math.abs(l.y - it.y) < 0.8 && sameStyle(l, it) && l.deco.u === it.deco.u && l.deco.s === it.deco.s && l.zone === it.zone) {
        const f = await this.fonts.get(it.st.family, it.st.bold, it.st.italic);
        if (Math.abs(l.x + f.w(l.t, l.st.size) - it.x) < 0.7 && [...l.t].every(c => f.has.has(c.codePointAt(0)))) { l.t += it.t; l.w = it.x + it.w - l.x; l.space &&= it.space; continue; }
      }
      out.push(it.k === 'text' ? { ...it } : it);
    }
    return out.filter(i => !(i.k === 'text' && i.space && !i.deco.u));
  }

  /** Adds one laid-out element. frame (points): {w, h, top, right, bottom, left}. fixed = the element is a whole Word page with its own margins. */
  async add(root, frame, { fixed = false, progress = () => {}, signal } = {}) {
    const c = collect(root), items = await this.join(c.items), body = items.filter(i => i.zone === 'body'), H = (frame.h - frame.top - frame.bottom) / K, X = x => frame.left + x * K;
    const from = fixed ? frame.top / K : 0, end = Math.max(...body.map(i => i.y + i.h), from + 1), total = fixed ? end - from : Math.min(c.height, end + 1);
    const cuts = paginate(total, H, body.filter(i => i.k !== 'box').map(i => [i.y - from, i.y + i.h - from]), c.keep.filter(([a, b]) => b - a < H * 0.4).map(([a, b]) => [a - from, b - from]), c.breaks.map(b => b - from));
    const first = this.doc.getPageCount(), tops = [];
    for (let n = 0; n < cuts.length - 1; n++) {
      if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
      let top = cuts[n] + from; const bottom = cuts[n + 1] + from, last = n === cuts.length - 2, mine = body.filter(i => i.y < bottom - 0.5 && i.y + i.h > top + 0.5 || (last && i.y >= bottom - 0.5) || (i.k === 'box' && i.h < 1 && i.y >= top - 0.5 && i.y < bottom));
      if (n && !mine.some(i => i.y < top - 0.5)) { const t = Math.min(...mine.map(i => i.y)); if (t < Infinity) top = Math.max(top, t); } tops.push(top);
      if (!mine.length && !fixed && n) { tops.pop(); continue; }
      const page = this.doc.addPage([frame.w, frame.h]), Y = y => frame.h - frame.top - (y - top) * K;
      if (fixed) for (const zone of ['header', 'footer']) { const low = root.querySelector(':scope > footer'), shift = zone === 'footer' ? c.height - frame.h / K - (low ? Math.max(0, low.getBoundingClientRect().bottom - root.getBoundingClientRect().top - Math.max(...items.filter(i => i.zone === 'footer').map(i => i.y + i.h))) : 0) : 0, YZ = y => frame.h - (y - shift) * K; for (const i of items.filter(i => i.zone === zone)) { if (i.k === 'box') this.shape(page, i, X, YZ, -1e9, 1e9); else if (i.k === 'img') await this.image(page, i, X, YZ); else await this.text(page, { ...i, t: i.t.replace(/\ue001/g, () => String(this.doc.getPageCount())).replace(/\ue002/g, () => String(this.pageTotal || this.doc.getPageCount())) }, X, YZ); } }
      for (const i of mine) if (i.k === 'box') this.shape(page, i, X, Y, top, last ? 1e9 : bottom); else if (i.k === 'img') await this.image(page, i, X, Y); else await this.text(page, { ...i, t: i.t.replace(/[\ue001\ue002]/g, String(this.doc.getPageCount())) }, X, Y);
      for (const l of c.links) if (l.y + l.h / 2 >= top && (l.y + l.h / 2 < bottom || last)) this.todo.push({ page, rect: [X(l.x), Y(l.y + l.h), X(l.x + l.w), Y(l.y)], href: l.href });
      progress((n + 1) / (cuts.length - 1)); if (n % 5 === 4) await new Promise(r => setTimeout(r));
    }
    const place = y => { let n = 0; while (n + 1 < tops.length && y >= tops[n + 1] - 0.5) n++; return [first + n, Math.min(frame.h, frame.h - frame.top - (y - tops[n]) * K + 6)]; };
    for (const [id, y] of Object.entries(c.anchors)) this.dests[id] ??= place(y);
    for (const h of c.heads) if (h.text && h.zone === 'body') this.heads.push({ ...h, at: place(h.y) });
    return cuts.length - 1;
  }
  async image(page, it, X, Y) { const p = await this.picture(it.el, it.w, it.h); if (p) page.drawImage(p, { x: X(it.x), y: Y(it.y + it.h), width: it.w * K, height: it.h * K }); }

  /** Header, footer and page number lines in the margin. {n} and {total} are filled in. */
  async stamp({ footer, header, size = 9, color = { r: .4, g: .45, b: .43 }, margin = 26 }) {
    const f = await this.fonts.get('Panna Sans'), pages = this.doc.getPages();
    pages.forEach((p, i) => { for (const [text, y] of [[header, p.getHeight() - margin], [footer, margin - 4]]) if (text) { const t = [...text.replace('{n}', i + 1).replace('{total}', pages.length)].filter(c => f.has.has(c.codePointAt(0))).join(''); p.drawText(t, { x: (p.getWidth() - f.w(t, size)) / 2, y, size, font: f.font, color: this.color(color) }); } });
  }

  finishLinks() {
    const { L, doc } = this, ctx = doc.context, pages = doc.getPages(), dest = ([n, y]) => ctx.obj([pages[Math.min(n, pages.length - 1)].ref, 'XYZ', null, y, null]);
    for (const { page, rect, href } of this.todo) {
      const a = { Type: 'Annot', Subtype: 'Link', Rect: rect, Border: [0, 0, 0] };
      if (href.startsWith('#')) { let id = href.slice(1); try { id = decodeURIComponent(id); } catch { /* as written */ } const d = this.dests[id] || this.dests['user-content-' + id] || this.dests[id.toLowerCase()]; if (!d) continue; a.Dest = dest(d); }
      else if (/^(https?|mailto|tel):/i.test(href)) a.A = { Type: 'Action', S: 'URI', URI: L.PDFString.of(encodeURI(decodeSafe(href)).replace(/[()\\]/g, c => '%' + c.charCodeAt(0).toString(16))) };
      else continue;
      page.node.addAnnot(ctx.register(ctx.obj(a)));
    }
    if (this.heads.length > 1) { // bookmarks
      const root = { kids: [], level: 0 }, trail = [root]; for (const h of this.heads) { while (trail.at(-1).level >= h.level) trail.pop(); const n = { kids: [], level: h.level, h, ref: ctx.nextRef() }; trail.at(-1).kids.push(n); trail.push(n); }
      const top = ctx.nextRef(), count = n => n.kids.reduce((s, k) => s + 1 + count(k), 0);
      const emit = (n, ref) => n.kids.forEach((k, i) => { const o = { Title: L.PDFHexString.fromText(k.h.text.slice(0, 200)), Parent: ref, Dest: dest(k.h.at) }; if (i) o.Prev = n.kids[i - 1].ref; if (n.kids[i + 1]) o.Next = n.kids[i + 1].ref; if (k.kids.length) { o.First = k.kids[0].ref; o.Last = k.kids.at(-1).ref; o.Count = count(k); } ctx.assign(k.ref, ctx.obj(o)); emit(k, k.ref); });
      emit(root, top); ctx.assign(top, ctx.obj({ Type: 'Outlines', First: root.kids[0].ref, Last: root.kids.at(-1).ref, Count: count(root) })); doc.catalog.set(L.PDFName.of('Outlines'), top); doc.catalog.set(L.PDFName.of('PageMode'), L.PDFName.of('UseOutlines'));
    }
  }
  async bytes() { this.finishLinks(); return new Uint8Array(await this.doc.save()); }
}
const decodeSafe = s => { try { return decodeURI(s); } catch { return s; } };
/** JPEGs from phones can be stored sideways with a note to turn them; PDF viewers ignore that note. */
export function exifTurned(b) {
  for (let i = 2; i + 9 < b.length && b[i] === 0xff;) { const len = b[i + 2] << 8 | b[i + 3]; if (b[i + 1] === 0xe1 && b[i + 4] === 0x45) { const t = i + 10, le = b[t] === 0x49, u16 = o => le ? b[o] | b[o + 1] << 8 : b[o] << 8 | b[o + 1], n = u16(t + 8); for (let k = 0; k < n; k++) if (u16(t + 10 + k * 12) === 0x112) return u16(t + 18 + k * 12) > 1; return false; } if (b[i + 1] === 0xda) break; i += 2 + len; }
  return false;
}
