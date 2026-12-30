// Everything that takes a PDF and gives back a PDF.
import { lib, openPdf, qpdf, recognise } from './lib.js';
import { Fonts, canvasBytes, hiddenText, exifTurned } from './dompdf.js';
import { ocrItems, pageCanvas } from './convert.js';

const stop = s => { if (s?.aborted) throw new DOMException('Stopped', 'AbortError'); }, breathe = () => new Promise(r => setTimeout(r));
export const loadDoc = async bytes => (await lib('pdflib')).PDFDocument.load(bytes, { updateMetadata: false });
export const newDoc = async () => (await lib('pdflib')).PDFDocument.create();
const save = async d => new Uint8Array(await d.save());

/** Opens for editing. Damaged files are rebuilt by qpdf first. */
export async function sturdy(bytes) { try { const d = await loadDoc(bytes); d.getPageCount(); return d; } catch { return loadDoc(await qpdf(['/in.pdf', '/out.pdf'], { 'in.pdf': bytes })); } }

/** The page as it is seen: its visible size after rotation, and the matrix that takes seen coordinates (origin bottom left) into the page's own. */
export function view(page) {
  const { x, y, width: W, height: H } = page.getCropBox(), r = ((page.getRotation().angle % 360) + 360) % 360, m = r === 90 ? [0, 1, -1, 0, W, 0] : r === 180 ? [-1, 0, 0, -1, W, H] : r === 270 ? [0, -1, 1, 0, 0, H] : [1, 0, 0, 1, 0, 0]; m[4] += x; m[5] += y;
  return { w: r % 180 ? H : W, h: r % 180 ? W : H, m, r };
}
export async function within(L, page, fn, extra) { const v = view(page); page.pushOperators(L.pushGraphicsState(), L.concatTransformationMatrix(...v.m)); if (extra) page.pushOperators(L.concatTransformationMatrix(...extra)); await fn(v); page.pushOperators(L.popGraphicsState()); }
export const hex = c => { const n = parseInt(c.slice(1), 16); return { r: (n >> 16) / 255, g: (n >> 8 & 255) / 255, b: (n & 255) / 255 }; };

/** Any text in any script: letters where the fonts have them, a sharp picture otherwise. */
export async function label(L, doc, fonts, page, text, { x, y, size, color = '#000000', family = 'Panna Sans', bold, italic, opacity = 1 }) {
  const f = await fonts.get(family, bold, italic), c = hex(color);
  if (/₹/.test(text) && text !== '₹' && !/[\u0900-\u097f]/.test(text)) { let at = x; for (const part of text.split(/(₹)/).filter(Boolean)) at += await label(L, doc, fonts, page, part, { x: at, y, size, color, family: part === '₹' ? 'Panna Deva' : family, bold, italic, opacity }); return at - x; }
  if ([...text].every(ch => f.has.has(ch.codePointAt(0)))) { page.drawText(text, { x, y, size, font: f.font, color: L.rgb(c.r, c.g, c.b), opacity }); return f.w(text, size); }
  const S = Math.min(8, 1600 / size), cv = document.createElement('canvas'), g = cv.getContext('2d'), font = `${italic ? 'italic ' : ''}${bold ? 700 : 400} ${size * S}px "${family}", "Panna Deva", sans-serif`; g.font = font; const w = g.measureText(text).width / S; cv.width = Math.ceil((w + size * .4) * S); cv.height = Math.ceil(size * 1.9 * S); g.font = font; g.fillStyle = color; g.fillText(text, size * .2 * S, size * 1.3 * S);
  page.drawImage(await doc.embedPng(await canvasBytes(cv)), { x: x - size * .2, y: y - size * .6, width: w + size * .4, height: size * 1.9, opacity }); if (/[\u0900-\u097f]/.test(text)) hiddenText(L, page, await fonts.get('Panna Deva', bold), text, x, y, w, size); return w;
}
export async function labelWidth(fonts, text, size, family = 'Panna Sans', bold, italic) { const f = await fonts.get(family, bold, italic); if ([...text].every(ch => f.has.has(ch.codePointAt(0)))) return f.w(text, size); const g = document.createElement('canvas').getContext('2d'); g.font = `${italic ? 'italic ' : ''}${bold ? 700 : 400} ${size}px "${family}", "Panna Deva", sans-serif`; return g.measureText(text).width; }

/** New PDF from a list of {src: bytes index, page} | {blank:[w,h]}, each with an extra turn. */
export async function assemble(files, list, { progress = () => {}, signal } = {}) {
  const L = await lib('pdflib'), out = await L.PDFDocument.create(), docs = {}; let done = 0;
  for (let i = 0; i < list.length;) {
    stop(signal); if (list[i].blank) { out.addPage(list[i].blank); i++; done++; continue; }
    const s = list[i].src; let j = i; while (j < list.length && !list[j].blank && list[j].src === s) j++;
    const d = docs[s] ||= await sturdy(files[s]), got = await out.copyPages(d, list.slice(i, j).map(p => p.page));
    got.forEach((p, k) => { const t = list[i + k].turn; if (t) p.setRotation(L.degrees((p.getRotation().angle + t + 360) % 360)); out.addPage(p); }); done += j - i; progress(done / list.length); i = j; await breathe();
  } return save(out);
}

export async function decodeImage(file) { try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { const u = URL.createObjectURL(file), i = new Image(); i.src = u; try { await i.decode(); return i; } catch { throw new Error(`"${file.name}" isn't a picture this device can open${/hei[cf]$/i.test(file.name) ? '. Save HEIC photos as JPEG first' : ''}`); } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); } } }

/** Evens out the light on a photographed page: every spot is divided by the brightness of the paper around it. */
export function whiten(cv, colour) {
  const w = cv.width, h = cv.height, g = cv.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, w, h), p = d.data, S = Math.max(8, Math.round(Math.max(w, h) / 48)), gw = Math.ceil(w / S), gh = Math.ceil(h / S), bg = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const v = []; for (let j = y * S; j < Math.min(h, (y + 1) * S); j += 2) for (let i = x * S; i < Math.min(w, (x + 1) * S); i += 2) { const o = (j * w + i) * 4; v.push(p[o] * .3 + p[o + 1] * .59 + p[o + 2] * .11); } v.sort((a, b) => a - b); bg[y * gw + x] = v[Math.floor(v.length * .85)] || 255; }
  const sm = new Float32Array(bg); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let m = 0, s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const v = bg[Math.min(gh - 1, Math.max(0, y + j)) * gw + Math.min(gw - 1, Math.max(0, x + i))]; m = Math.max(m, v); s += v; n++; } sm[y * gw + x] = (m + s / n) / 2; }
  for (let y = 0; y < h; y++) { const fy = Math.max(0, Math.min(gh - 1.001, y / S - .5)), y0 = fy | 0, ty = fy - y0, y1 = Math.min(gh - 1, y0 + 1); for (let x = 0; x < w; x++) { const fx = Math.max(0, Math.min(gw - 1.001, x / S - .5)), x0 = fx | 0, tx = fx - x0, x1 = Math.min(gw - 1, x0 + 1), b = (sm[y0 * gw + x0] * (1 - tx) + sm[y0 * gw + x1] * tx) * (1 - ty) + (sm[y1 * gw + x0] * (1 - tx) + sm[y1 * gw + x1] * tx) * ty, k = 255 / Math.max(40, b), o = (y * w + x) * 4, f = v => { v = Math.min(1, v * k / 255); v = v > .82 ? 1 : v < .25 ? v * .55 : (v - .25) / .57 * .8625 + .1375; return v * 255; }; if (colour) { p[o] = f(p[o]); p[o + 1] = f(p[o + 1]); p[o + 2] = f(p[o + 2]); } else p[o] = p[o + 1] = p[o + 2] = f(p[o] * .3 + p[o + 1] * .59 + p[o + 2] * .11); } }
  g.putImageData(d, 0, 0); return cv;
}

export async function imagesToPdf(files, { paper = 'fit', margin = 0, clean = 'off', progress = () => {}, signal } = {}) {
  const { PAPER } = await import('./core.js'), out = await newDoc(); let n = 0;
  for (const f of files) {
    stop(signal); const raw = new Uint8Array(await f.arrayBuffer()), jpg = raw[0] === 0xff && raw[1] === 0xd8 && !exifTurned(raw) && !f.turn; let pic, w, h;
    if (jpg && clean === 'off') try { pic = await out.embedJpg(raw); w = pic.width; h = pic.height; } catch { /* redrawn */ }
    if (!pic) { const im = await decodeImage(f), W = im.width || im.naturalWidth, H = im.height || im.naturalHeight, t = (f.turn || 0) % 360, k = Math.min(1, 3500 / Math.max(W, H)), cv = document.createElement('canvas'); cv.width = Math.round((t % 180 ? H : W) * k); cv.height = Math.round((t % 180 ? W : H) * k); const g = cv.getContext('2d'); if (raw[0] === 0xff || clean !== 'off') { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); } g.translate(cv.width / 2, cv.height / 2); g.rotate(t * Math.PI / 180); g.drawImage(im, -W * k / 2, -H * k / 2, W * k, H * k); if (clean !== 'off') whiten(cv, clean === 'colour'); const small = raw[0] === 0x89 && clean === 'off'; pic = small ? await out.embedPng(await canvasBytes(cv)) : await out.embedJpg(await canvasBytes(cv, 'image/jpeg', .86)); w = cv.width; h = cv.height; }
    if (paper === 'fit') { const k = Math.min(1, 1190 / Math.max(w, h), 595 / Math.min(w, h)), p = out.addPage([w * k + margin * 2, h * k + margin * 2]); p.drawImage(pic, { x: margin, y: margin, width: w * k, height: h * k }); }
    else { let [pw, ph] = PAPER[paper]; if (w > h) [pw, ph] = [ph, pw]; const k = Math.min((pw - margin * 2) / w, (ph - margin * 2) / h), p = out.addPage([pw, ph]); p.drawImage(pic, { x: (pw - w * k) / 2, y: (ph - h * k) / 2, width: w * k, height: h * k }); }
    progress(++n / files.length); await breathe();
  } return save(out);
}

export async function numbers(bytes, { place = 'bottom-center', format = '{n}', start = 1, skip = 0, size = 10, color = '#333333' }) {
  const L = await lib('pdflib'), doc = await sturdy(bytes), fonts = new Fonts(L, doc), pages = doc.getPages(), total = pages.length - skip, [v, h] = place.split('-');
  for (const [i, p] of pages.entries()) { if (i < skip) continue; const t = format.replace(/\{n\}/g, i - skip + start).replace(/\{total\}/g, total + start - 1); await within(L, p, async s => { const w = await labelWidth(fonts, t, size); await label(L, doc, fonts, p, t, { x: h === 'left' ? 36 : h === 'right' ? s.w - 36 - w : (s.w - w) / 2, y: v === 'top' ? s.h - 24 - size : 24, size, color }); }); }
  return save(doc);
}

export async function watermark(bytes, { kind = 'text', text = 'DRAFT', image, color = '#c0392b', opacity = .2, size = 60, angle = 45, tile = false, pages: only }) {
  const L = await lib('pdflib'), doc = await sturdy(bytes), fonts = new Fonts(L, doc); let pic; if (kind === 'image') { const im = await decodeImage(image), cv = document.createElement('canvas'), k = Math.min(1, 1600 / Math.max(im.width, im.height)); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); pic = await doc.embedPng(await canvasBytes(cv)); }
  for (const [i, p] of doc.getPages().entries()) { if (only && !only.has(i)) continue; const s = view(p); let sz = size, w = pic ? size * 4 : await labelWidth(fonts, text, sz, 'Panna Sans', true), h = pic ? w * pic.height / pic.width : sz; const a = angle * Math.PI / 180, room = Math.min(s.w / Math.max(.01, Math.abs(Math.cos(a))), s.h / Math.max(.01, Math.abs(Math.sin(a)))) * .92; if (w > room) { const k = room / w; sz *= k; w *= k; h *= k; }
    const spots = []; if (tile) { const dx = w * 1.35 + 40, dy = Math.max(h * 3.2, 110); for (let y = dy / 2, r = 0; y < s.h + dy; y += dy, r++) for (let x = (r % 2 ? 0 : dx / 2); x < s.w + dx; x += dx) spots.push([x, y]); } else spots.push([s.w / 2, s.h / 2]);
    for (const [x, y] of spots) await within(L, p, async () => { if (pic) p.drawImage(pic, { x: -w / 2, y: -h / 2, width: w, height: h, opacity }); else await label(L, doc, fonts, p, text, { x: -w / 2, y: -sz * .35, size: sz, color, opacity, bold: true }); }, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x, y]); }
  return save(doc);
}

/** inset = {top,right,bottom,left} as fractions of the page as seen. */
export async function crop(bytes, inset, only) { const doc = await sturdy(bytes); for (const [i, p] of doc.getPages().entries()) { if (only && !only.has(i)) continue; const { x, y, width: W, height: H } = p.getCropBox(), { r } = view(p), sides = ['top', 'right', 'bottom', 'left'], at = k => inset[sides[(sides.indexOf(k) + r / 90) % 4]], l = at('left') * W, b = at('bottom') * H, w = W - l - at('right') * W, h = H - b - at('top') * H; p.setCropBox(x + l, y + b, w, h); p.setMediaBox(x + l, y + b, w, h); } return save(doc); }

export const protect = (bytes, { password, print = true, copy = true, edit = true }) => { const owner = print && copy && edit ? password : [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(36)).join(''); return qpdf(['--encrypt', `--user-password=${password}`, `--owner-password=${owner}`, '--bits=256', ...(print ? [] : ['--print=none']), ...(copy ? [] : ['--extract=n']), ...(edit ? [] : ['--modify=none']), '--', '/in.pdf', '/out.pdf'], { 'in.pdf': bytes }); };
export const unlock = (bytes, password = '') => qpdf([`--password=${password}`, '--decrypt', '/in.pdf', '/out.pdf'], { 'in.pdf': bytes });
export const tidy = bytes => qpdf(['--object-streams=generate', '--recompress-flate', '--compression-level=9', '/in.pdf', '/out.pdf'], { 'in.pdf': bytes });

export async function repair(bytes) {
  let out = null, how = 'rebuilt', want = 0; try { const p = await openPdf(bytes); want = p.numPages; p.loadingTask.destroy(); } catch { /* unreadable as it is */ }
  try { out = await qpdf(['/in.pdf', '/out.pdf'], { 'in.pdf': bytes }); if ((await loadDoc(out)).getPageCount() < Math.max(1, want)) out = null; } catch { out = null; }
  if (!out) try { const d = await loadDoc(bytes); if (d.getPageCount() >= Math.max(1, want)) { out = await save(d); (await openPdf(out)).loadingTask.destroy(); } } catch { out = null; }
  if (!out) { let p; try { p = await openPdf(bytes); if (!p.numPages) throw 0; } catch { throw new Error('Too much of this file is missing to rebuild it. Try downloading or copying it again'); } p.loadingTask.destroy(); out = await toPictures(bytes, { dpi: 170 }); how = 'pictures'; }
  return { bytes: out, how };
}

/** Every page as a JPEG picture: used for the smallest files, and to make sure removed content is really gone. */
export async function toPictures(bytes, { dpi = 110, quality = .6, only, paint, progress = () => {}, signal } = {}) {
  const L = await lib('pdflib'), pdf = await openPdf(bytes), out = await L.PDFDocument.create(), src = only ? await sturdy(bytes) : null;
  try { for (let i = 0; i < pdf.numPages; i++) { stop(signal); if (only && !only.has(i)) { const [p] = await out.copyPages(src, [i]); out.addPage(p); } else { const page = await pdf.getPage(i + 1), v = page.getViewport({ scale: 1 }), c = await pageCanvas(page, dpi / 72); if (paint) paint(i, c.getContext('2d'), c.width / v.width); const p = out.addPage([v.width, v.height]); p.drawImage(await out.embedJpg(await canvasBytes(c, 'image/jpeg', quality)), { x: 0, y: 0, width: v.width, height: v.height }); page.cleanup(); } progress((i + 1) / pdf.numPages); } }
  finally { pdf.loadingTask.destroy(); } return save(out);
}

const unpredict = (d, colors, bpc, cols) => { const bpp = Math.max(1, colors * bpc >> 3), row = Math.ceil(colors * bpc * cols / 8), rows = Math.floor(d.length / (row + 1)), o = new Uint8Array(rows * row); for (let y = 0; y < rows; y++) { const t = d[y * (row + 1)]; for (let x = 0; x < row; x++) { const v = d[y * (row + 1) + 1 + x], a = x >= bpp ? o[y * row + x - bpp] : 0, b = y ? o[(y - 1) * row + x] : 0, c = x >= bpp && y ? o[(y - 1) * row + x - bpp] : 0; let p = 0; if (t === 1) p = a; else if (t === 2) p = b; else if (t === 3) p = (a + b) >> 1; else if (t === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } o[y * row + x] = v + p; } } return o; };
export async function compress(bytes, { level = 'balanced', progress = () => {}, signal } = {}) {
  if (level === 'smallest') { const out = await toPictures(bytes, { dpi: 100, quality: .5, progress, signal }); return out; }
  const [max, q] = { light: [2400, .82], balanced: [1500, .68], strong: [1000, .5] }[level], L = await lib('pdflib'), doc = await sturdy(bytes), ctx = doc.context, N = s => L.PDFName.of(s), all = ctx.enumerateIndirectObjects().filter(([, o]) => o instanceof L.PDFRawStream && o.dict.get(N('Subtype')) === N('Image')), masks = new Set(); let done = 0;
  for (const [, o] of all) { const m = o.dict.get(N('SMask')); if (m) masks.add(String(m)); }
  for (const [ref, o] of all) {
    stop(signal); progress(++done / all.length * .9); try {
      const d = o.dict, get = k => d.lookup(N(k)), w = get('Width')?.asNumber(), h = get('Height')?.asNumber(), bpc = get('BitsPerComponent')?.asNumber(), f = get('Filter'), filter = f instanceof L.PDFArray ? (f.size() === 1 ? f.lookup(0) : null) : f; if (masks.has(String(ref)) || get('ImageMask') || get('Mask') || get('Decode') || !w || !h || w * h < 10000 || o.contents.length < 8000) continue;
      let cs = get('ColorSpace'), comps = 0; if (cs === N('DeviceRGB') || cs === N('CalRGB')) comps = 3; else if (cs === N('DeviceGray')) comps = 1; else if (cs instanceof L.PDFArray && cs.lookup(0) === N('ICCBased')) comps = cs.lookup(1).dict.lookup(N('N')).asNumber(); if (comps !== 1 && comps !== 3) continue;
      const k = Math.min(1, max / Math.max(w, h)), cv = document.createElement('canvas'); let bmp;
      if (filter === N('DCTDecode')) bmp = await createImageBitmap(new Blob([o.contents], { type: 'image/jpeg' }));
      else if (filter === N('FlateDecode') && bpc === 8) { let px = new Uint8Array(await new Response(new Blob([o.contents]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); const pr = get('DecodeParms'), pred = pr?.lookup?.(N('Predictor'))?.asNumber?.() ?? 1; if (pred >= 10) px = unpredict(px, comps, 8, w); else if (pred !== 1) continue; if (px.length < w * h * comps) continue; const id = new ImageData(w, h); for (let i = 0, j = 0; j < w * h * 4; i += comps, j += 4) { id.data[j] = px[i]; id.data[j + 1] = px[i + (comps === 3 ? 1 : 0)]; id.data[j + 2] = px[i + (comps === 3 ? 2 : 0)]; id.data[j + 3] = 255; } bmp = await createImageBitmap(id); } else continue;
      cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k)); const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close?.(); const j = await canvasBytes(cv, 'image/jpeg', q); if (j.length > o.contents.length * .92) continue;
      const nd = d.clone(ctx); for (const [key, v] of Object.entries({ Width: L.PDFNumber.of(cv.width), Height: L.PDFNumber.of(cv.height), BitsPerComponent: L.PDFNumber.of(8), ColorSpace: N('DeviceRGB'), Filter: N('DCTDecode'), Length: L.PDFNumber.of(j.length) })) nd.set(N(key), v); nd.delete(N('DecodeParms')); ctx.assign(ref, L.PDFRawStream.of(nd, j));
    } catch (e) { console.warn('picture left as it was', e); } await breathe();
  }
  let out = await save(doc); try { const t = await tidy(out); if (t.length < out.length) out = t; } catch { /* keep */ } progress(1); return out;
}

/** Adds an invisible, searchable text layer to scanned pages. */
export async function addOcr(bytes, { langs = 'eng', all = false, progress = () => {}, signal } = {}) {
  const L = await lib('pdflib'), pdf = await openPdf(bytes), doc = await sturdy(bytes), fonts = new Fonts(L, doc); let read = 0, words = 0;
  try { for (let i = 0; i < pdf.numPages; i++) { stop(signal); const page = await pdf.getPage(i + 1), has = (await page.getTextContent()).items.reduce((s, t) => s + (t.str || '').trim().length, 0); if (all || has < 12) { const v = page.getViewport({ scale: 1 }), c = await pageCanvas(page, 220 / 72), items = ocrItems(await recognise(c, langs), v.width / c.width), p = doc.getPage(i); read++; words += items.length; await within(L, p, async s => { for (const t of items) hiddenText(L, p, await fonts.get(/[\u0900-\u097f]/.test(t.s) ? 'Panna Deva' : 'Panna Sans'), t.s + ' ', t.x, s.h - t.y, t.w * (1 + 1 / t.s.length), t.size); }); } page.cleanup(); progress((i + 1) / pdf.numPages); } } finally { pdf.loadingTask.destroy(); }
  return { bytes: await save(doc), read, words };
}

export async function formFields(bytes) {
  const L = await lib('pdflib'), doc = await sturdy(bytes), form = doc.getForm(); return form.getFields().map(f => { const name = f.getName(), o = { name, locked: f.isReadOnly(), need: f.isRequired() }; if (f instanceof L.PDFTextField) return { ...o, kind: f.isMultiline() ? 'area' : 'text', value: f.getText() || '', max: f.getMaxLength() }; if (f instanceof L.PDFCheckBox) return { ...o, kind: 'check', value: f.isChecked() }; if (f instanceof L.PDFDropdown || f instanceof L.PDFOptionList) return { ...o, kind: 'select', options: f.getOptions(), value: f.getSelected()[0] || '' }; if (f instanceof L.PDFRadioGroup) return { ...o, kind: 'select', options: f.getOptions(), value: f.getSelected() || '' }; return null; }).filter(f => f && !f.locked);
}
export async function fillForm(bytes, values, flatten) {
  const L = await lib('pdflib'), doc = await sturdy(bytes), form = doc.getForm(), fonts = new Fonts(L, doc), { font, has } = await fonts.get('Panna Sans');
  for (const [name, v] of Object.entries(values)) { const f = form.getField(name); if (f instanceof L.PDFTextField) { const bad = [...v].find(c => c !== '\n' && !has.has(c.codePointAt(0))); if (bad) throw new Error(`This form can't hold the character "${bad}" (in ${name}). Use the Edit tool to write it on the page instead`); f.setText(v || undefined); } else if (f instanceof L.PDFCheckBox) v ? f.check() : f.uncheck(); else if (v) f.select(v); else f.clear?.(); }
  form.updateFieldAppearances(font); if (flatten) form.flatten({ updateFieldAppearances: false }); return new Uint8Array(await doc.save({ updateFieldAppearances: false }));
}

/** Writes the editor's marks into the PDF. marks: {pageIndex: [mark]} in points from the top left of the page as seen. */
export async function applyMarks(bytes, marks) {
  const L = await lib('pdflib'), doc = await sturdy(bytes), fonts = new Fonts(L, doc), pics = new Map();
  for (const [n, list] of Object.entries(marks)) { const page = doc.getPage(+n); if (list.length) await within(L, page, async s => { for (const m of list) {
    const c = m.color && hex(m.color), col = c && L.rgb(c.r, c.g, c.b);
    if (m.k === 'cover' || m.k === 'text' && m.cover) { const r = m.cover || m, f = hex(r.color || m.fill || '#ffffff'); page.drawRectangle({ x: r.x, y: s.h - r.y - r.h, width: r.w, height: r.h, color: L.rgb(f.r, f.g, f.b) }); }
    if (m.k === 'text') { let y = s.h - m.y - m.size * .93; for (const t of m.text.split('\n')) { if (t.trim()) await label(L, doc, fonts, page, t, { ...m, x: m.x, y }); y -= m.size * 1.25; } }
    else if (m.k === 'high') page.drawRectangle({ x: m.x, y: s.h - m.y - m.h, width: m.w, height: m.h, color: col, opacity: .4, blendMode: L.BlendMode.Multiply });
    else if (m.k === 'box') page.drawRectangle({ x: m.x, y: s.h - m.y - m.h, width: m.w, height: m.h, borderColor: col, borderWidth: m.size });
    else if (m.k === 'line') page.drawLine({ start: { x: m.x, y: s.h - m.y }, end: { x: m.x + m.w, y: s.h - m.y - m.h }, thickness: m.size, color: col });
    else if (m.k === 'pen') page.drawSvgPath(penPath(m.pts), { x: 0, y: s.h, borderColor: col, borderWidth: m.size, borderLineCap: L.LineCapStyle.Round });
    else if (m.k === 'image') { let p = pics.get(m.src); if (!p) { const b = new Uint8Array(await (await fetch(m.src)).arrayBuffer()); p = b[0] === 0x89 ? await doc.embedPng(b) : await doc.embedJpg(b); pics.set(m.src, p); } page.drawImage(p, { x: m.x, y: s.h - m.y - m.h, width: m.w, height: m.h }); }
  } }); } return save(doc);
}
export const penPath = p => { const r = n => Math.round(n * 100) / 100; if (p.length < 3) return `M${r(p[0][0])},${r(p[0][1])}L${r((p[1] || p[0])[0] + .01)},${r((p[1] || p[0])[1])}`; let d = `M${r(p[0][0])},${r(p[0][1])}`; for (let i = 1; i < p.length - 1; i++) d += `Q${r(p[i][0])},${r(p[i][1])} ${r((p[i][0] + p[i + 1][0]) / 2)},${r((p[i][1] + p[i + 1][1]) / 2)}`; return d + `L${r(p.at(-1)[0])},${r(p.at(-1)[1])}`; };
