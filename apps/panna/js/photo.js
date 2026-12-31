// Picture jobs for forms: exact pixel sizes, file size limits, photo sheets.
import { decodeImage, whiten } from './pdfops.js';
import { canvasBytes } from './dompdf.js';
import { fmtSize, jpegDpi, jpegPad, stem } from './core.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const LIMIT = 6000, kb = n => Math.floor(n * 1000); // forms count a KB as 1000 or 1024 bytes: 1000 satisfies both

/** The picture as a canvas, turned and cut to f.crop (fractions of the turned picture). */
export async function open(f) {
  const im = await decodeImage(new File([f.bytes], f.name)), W = im.width || im.naturalWidth, H = im.height || im.naturalHeight, t = (f.turn || 0) % 360, side = t % 180, k = Math.min(1, LIMIT / Math.max(W, H)), full = canvas((side ? H : W) * k, (side ? W : H) * k), g = full.getContext('2d');
  g.translate(full.width / 2, full.height / 2); g.rotate(t * Math.PI / 180); g.drawImage(im, -W * k / 2, -H * k / 2, W * k, H * k); im.close?.(); const c = f.crop; if (!c) return full;
  const out = canvas(c.w * full.width, c.h * full.height); out.getContext('2d').drawImage(full, -c.x * full.width, -c.y * full.height); return out;
}
/** Resized in halving steps, which keeps small results sharp. fit: 'cover' fills and trims, 'contain' fits on white. */
export function resize(src, w, h, { fit = 'cover', paper = '#fff' } = {}) {
  const k = (fit === 'cover' ? Math.max : Math.min)(w / src.width, h / src.height); let cur = src; while (k * src.width < cur.width / 2 && cur.width > 2 && cur.height > 2) { const n = canvas(cur.width / 2, cur.height / 2), g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, n.width, n.height); cur = n; }
  const out = canvas(w, h), g = out.getContext('2d'); if (paper) { g.fillStyle = paper; g.fillRect(0, 0, out.width, out.height); } g.imageSmoothingQuality = 'high'; const dw = src.width * k, dh = src.height * k; g.drawImage(cur, (out.width - dw) / 2, (out.height - dh) / 2, dw, dh); return out;
}
/** The best JPEG that is no larger than max KB. When the pixel size isn't fixed, it may shrink the picture instead of ruining it. */
export async function fitJpeg(src, { max, min = 0, fixed = false, dpi = 0 }) {
  if (max && min > max) throw new Error('The smallest size is larger than the largest size'); const limit = max ? kb(max) : Infinity; let c = resize(src, src.width, src.height), best = null;
  for (let round = 0; round < 24 && !best; round++) {
    let lo = fixed ? .05 : .45, hi = .95, b = await canvasBytes(c, 'image/jpeg', hi); if (b.length <= limit) { best = b; break; }
    b = await canvasBytes(c, 'image/jpeg', lo); if (b.length <= limit) { best = b; for (let i = 0; i < 7; i++) { const q = (lo + hi) / 2, t = await canvasBytes(c, 'image/jpeg', q); if (t.length <= limit) { best = t; lo = q; } else hi = q; } break; }
    if (fixed) throw new Error(`${c.width} × ${c.height} pixels can't fit in ${max} KB. Use fewer pixels or a higher limit`); if (Math.min(c.width, c.height) < 24) throw new Error(`${max} KB is too small for this picture`);
    const k = Math.max(.5, Math.min(.92, Math.sqrt(limit / b.length))); c = resize(src, c.width * k, c.height * k);
  }
  if (dpi) best = jpegDpi(best, dpi); if (min && best.length < min * 1024 && min * 1024 + 4 <= limit) best = jpegPad(best, min * 1024); // both ways of counting a KB
  return { bytes: best, w: c.width, h: c.height };
}
export const view = (bytes, type = 'image/jpeg') => { const i = new Image(); i.src = URL.createObjectURL(new Blob([bytes], { type })); i.alt = 'Result'; i.className = 'shot'; return i; };
const done = (f, r, tag, note = '') => ({ files: [{ name: `${stem(f.name)}-${tag}.jpg`, bytes: r.bytes }], before: f.bytes.length, note: `${r.w} × ${r.h} pixels, ${(r.bytes.length / 1024).toFixed(1)} KB. ${note}`.trim(), preview: view(r.bytes) });
const px = v => Math.round(+v) || 0, sane = (w, h) => { if (w < 1 || h < 1) throw new Error('Type a width and a height'); if (w > LIMIT || h > LIMIT) throw new Error(`Pictures can be at most ${LIMIT} pixels wide or high here`); };
const limitOf = o => { const n = +(o.kb === 'other' ? o.kbown : o.kb); if (!(n > 0)) throw new Error('Type the size limit in KB'); return n; };

export async function toKb(fs, o, c) {
  const max = limitOf(o), files = []; let note = '', shown, before = 0; if (o.exact) sane(px(o.w), px(o.h));
  for (const [i, f] of fs.entries()) { if (c.signal.aborted) throw new DOMException('', 'AbortError'); let s = await open(f); if (o.exact) s = resize(s, px(o.w), px(o.h)); const r = await fitJpeg(s, { max, min: +o.min || 0, fixed: o.exact }); files.push(...done(f, r, `${max}kb`).files); before += f.bytes.length; if (fs.length === 1) { note = done(f, r, '').note; shown = view(r.bytes); } c.progress((i + 1) / fs.length); }
  return { files, before, note, preview: shown };
}
export async function signature([f], o) { const w = px(o.w), h = px(o.h); sane(w, h); const max = limitOf(o); let s = await open(f); const k = Math.min(1, 1600 / Math.max(s.width, s.height)); if (k < 1) s = resize(s, s.width * k, s.height * k); if (o.clean !== 'off') whiten(s, o.clean === 'colour'); return done(f, await fitJpeg(resize(s, w, h, { fit: 'contain' }), { max, min: +o.min || 0, fixed: true }), 'signature', 'Check that the signature is easy to read before you upload it.'); }

export const PRINT = { '35x45': [35, 45], '51x51': [50.8, 50.8], '25x35': [25, 35], '33x48': [33, 48], '20x25': [20, 25] }, SHEET = { '4x6': [152.4, 101.6], a4: [210, 297], '5x7': [177.8, 127] };
export const grid = (W, H, w, h, gap = 3, edge = 4) => { const fit = (a, b) => Math.max(0, Math.floor((a - edge * 2 + gap) / (b + gap))), cols = fit(W, w), rows = fit(H, h); return { cols, rows, x: (W - cols * w - (cols - 1) * gap) / 2, y: (H - rows * h - (rows - 1) * gap) / 2, gap }; };
export async function passport([f], o) {
  const [w, h] = PRINT[o.size], mm = 300 / 25.4, one = resize(await open(f), w * mm, h * mm), single = await fitJpeg(one, { max: 0, fixed: true, dpi: 300 }), files = [], name = stem(f.name); let note = '', cv = one;
  if (o.sheet !== 'one') {
    const [W, H] = SHEET[o.sheet], g = grid(W, H, w, h); cv = canvas(W * mm, H * mm); const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); const want = Math.min(g.cols * g.rows, Math.max(1, px(o.count) || 1e3)); let n = 0;
    for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols && n < want; x++, n++) { const X = (g.x + x * (w + g.gap)) * mm, Y = (g.y + y * (h + g.gap)) * mm; c.drawImage(one, X, Y, w * mm, h * mm); if (o.lines) { c.strokeStyle = '#9aa'; c.lineWidth = 1.5; c.strokeRect(X - 1, Y - 1, w * mm + 2, h * mm + 2); } }
    const sheet = jpegDpi(await canvasBytes(cv, 'image/jpeg', .93), 300), doc = await (await import('./pdfops.js')).newDoc(), pt = 72 / 25.4, page = doc.addPage([W * pt, H * pt]); page.drawImage(await doc.embedJpg(sheet), { x: 0, y: 0, width: W * pt, height: H * pt });
    files.push({ name: `${name}-sheet.pdf`, bytes: new Uint8Array(await doc.save()) }, { name: `${name}-sheet.jpg`, bytes: sheet }); note = `${n} photos of ${w} × ${h} mm. Print at 100% or "Actual size", not "Fit to page".`;
  }
  files.push({ name: `${name}-photo.jpg`, bytes: single.bytes }); return { files, note: note || `${one.width} × ${one.height} pixels at 300 dpi.`, preview: view(jpegDpi(await canvasBytes(cv, 'image/jpeg', .85), 300)) };
}
export async function nameDate([f], o) {
  if (!o.name.trim()) throw new Error('Type the name first'); const s = await open(f), W = Math.min(1200, Math.max(400, s.width)), pic = resize(s, W, s.height * W / s.width), day = o.date ? o.date.split('-').reverse().join('-') : '', lines = [o.name.trim(), day && (o.label ? `${o.label} ${day}` : day)].filter(Boolean), strip = Math.round(W * (lines.length > 1 ? .2 : .115)), out = canvas(W, o.place === 'below' ? pic.height + strip : pic.height), g = out.getContext('2d');
  g.drawImage(pic, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, out.height - strip, W, strip); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle'; const row = strip / lines.length; lines.forEach((t, i) => { let z = row * .72; do g.font = `700 ${z}px "Panna Sans", "Panna Deva", Arial, sans-serif`; while (g.measureText(t).width > W * .94 && (z -= 1) > 8); g.fillText(t, W / 2, out.height - strip + row * (i + .52)); });
  return done(f, await fitJpeg(out, { max: limitOf(o) }), 'name-date');
}
export async function resizeTo([f], o) {
  const per = { px: 1, cm: +o.dpi / 2.54, mm: +o.dpi / 25.4, in: +o.dpi }[o.unit], s = await open(f); let w = Math.round(+o.w * per), h = Math.round(+o.h * per); if (!w && !h) throw new Error('Type a width or a height'); w ||= Math.round(h * s.width / s.height); h ||= Math.round(w * s.height / s.width); sane(w, h); const png = o.type === 'png', c = resize(s, w, h, { fit: o.fit, paper: png && o.fit === 'cover' ? null : '#fff' }), dpi = o.unit === 'px' ? 0 : +o.dpi;
  if (png) { const bytes = await canvasBytes(c); return { files: [{ name: `${stem(f.name)}-${w}x${h}.png`, bytes }], note: `${w} × ${h} pixels.`, preview: view(bytes, 'image/png') }; } return done(f, await fitJpeg(c, { fixed: true, dpi }), `${w}x${h}`, dpi ? `Prints at the size you asked for at ${dpi} dpi.` : '');
}
export async function convert(fs, o, c) {
  const type = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[o.type], files = []; let before = 0; for (const [i, f] of fs.entries()) { const s = await open(f), b = await canvasBytes(o.type === 'jpg' ? resize(s, s.width, s.height) : s, type, o.quality / 100); if (o.type === 'webp' && b[0] !== 0x52) throw new Error('This browser can\'t make WebP pictures. Use Chrome, Edge or Firefox'); files.push({ name: `${stem(f.name)}.${o.type}`, bytes: b }); before += f.bytes.length; c.progress((i + 1) / fs.length); }
  return { files, before, note: o.type === 'jpg' ? 'See-through areas are white, because JPEG has no transparency.' : '', preview: fs.length === 1 ? view(files[0].bytes, type) : undefined };
}
export async function cut([f], o) { const s = await open(f), png = f.kind === 'png', b = png ? await canvasBytes(s) : await canvasBytes(resize(s, s.width, s.height), 'image/jpeg', .94); return { files: [{ name: `${stem(f.name)}-cropped.${png ? 'png' : 'jpg'}`, bytes: b }], note: `${s.width} × ${s.height} pixels, ${fmtSize(b.length)}.`, preview: view(b, png ? 'image/png' : 'image/jpeg') }; }

/** PDFs and pictures → one PDF under a limit. Keeps real text when it can; otherwise pages become pictures. */
export async function pdfUnder(fs, o, c) {
  const ops = await import('./pdfops.js'), max = limitOf(o), limit = kb(max), parts = []; for (const f of fs) parts.push(f.kind === 'pdf' ? f.bytes : await ops.imagesToPdf([Object.assign(new File([f.bytes], f.name), { turn: f.turn })], { paper: 'a4', margin: 18 })); const before = fs.reduce((n, f) => n + f.bytes.length, 0);
  let whole = parts[0]; if (parts.length > 1) { const list = []; for (const [src, b] of parts.entries()) { const n = (await ops.sturdy(b)).getPageCount(); for (let page = 0; page < n; page++) list.push({ src, page }); } whole = await ops.assemble(parts, list, { signal: c.signal }); }
  const name = fs.length === 1 ? stem(fs[0].name) : 'documents', out = (bytes, note) => ({ files: [{ name: `${name}-${max}kb.pdf`, bytes }], before, note: `${(bytes.length / 1024).toFixed(1)} KB. ${note}`.trim() }); if (whole.length <= limit) return out(whole, 'It was already under the limit.');
  let step = 0; for (const level of ['light', 'balanced', 'strong']) { const b = await ops.compress(whole, { level, signal: c.signal }); c.progress(++step / 9); if (b.length <= limit) return out(b, ''); }
  for (const [dpi, quality] of [[130, .55], [110, .45], [90, .4], [72, .35], [60, .28], [50, .2]]) { const b = await ops.tidy(await ops.toPictures(whole, { dpi, quality, signal: c.signal })); c.progress(++step / 9); if (b.length <= limit) return out(b, `Pages were turned into pictures${dpi < 90 ? ' at low quality' : ''} to fit. Check that the text is readable.`); }
  throw new Error(`This can't get under ${max} KB and stay readable. Use fewer pages or a higher limit`);
}
