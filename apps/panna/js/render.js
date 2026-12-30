// Files → laid-out HTML: Markdown, HTML, Word, Excel and CSV. Everything untrusted goes through DOMPurify.
import { lib, mermaid } from './lib.js';
import { PAPER, colIndex, serialDate } from './core.js';

const slug = s => s.trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '').replace(/\s/g, '-');
export const escHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let md;
async function parser() {
  if (md) return md;
  const { MarkdownIt, footnote, emoji, hljs } = await lib('markdown');
  md = new MarkdownIt({ html: true, linkify: true, highlight: (s, lang) => { const l = lang.split(/[\s{,]/)[0]; return l && hljs.getLanguage(l) ? hljs.highlight(s, { language: l, ignoreIllegals: true }).value : ''; } }).use(footnote).use(emoji);
  const fence = md.renderer.rules.fence; md.renderer.rules.fence = (t, i, ...a) => /^mermaid\b/.test(t[i].info.trim()) ? `<div class="diagram keep" data-code="${encodeURIComponent(t[i].content)}"></div>` : fence(t, i, ...a);
  return md;
}
export async function clean(html, extra = {}) { const P = (await lib('purify')).default; return P.sanitize(html, { FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe', 'video', 'audio', 'object', 'embed'], FORBID_ATTR: ['style', 'srcset'], ADD_ATTR: ['data-code', 'target'], RETURN_DOM_FRAGMENT: true, ...extra }); }

/** README text → GitHub-style HTML inside `el`. base = address that relative links and pictures start from. */
export async function renderMarkdown(el, text, { base } = {}) {
  const m = await parser(); text = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); let front = ''; text = text.replace(/^---\n([\s\S]*?)\n---\n/, (_, f) => { front = f; return ''; });
  const html = m.render(text.replace(/<!--\s*page-?break\s*-->/gi, '\n<div class="pagebreak"></div>\n')), body = await clean(html);
  const box = document.createElement('div'); box.append(body);
  if (front && /^\w[\w-]*:/m.test(front)) { const t = front.match(/^title:\s*["']?(.+?)["']?\s*$/m); if (t && !box.querySelector('h1')) { const h = document.createElement('h1'); h.textContent = t[1]; box.prepend(h); } }
  const used = {}; for (const h of box.querySelectorAll('h1,h2,h3,h4,h5,h6')) { let s = slug(h.textContent) || 'section'; if (used[s] !== undefined) s += `-${++used[s]}`; used[s] ??= 0; h.id ||= s; }
  for (const li of box.querySelectorAll('li')) { const t = document.createTreeWalker(li, 4).nextNode(), k = t && /^\s*\[([ xX])\]\s+/.exec(t.data); if (k && (t.parentNode === li || t.parentNode.parentNode === li)) { t.data = t.data.slice(k[0].length); const on = k[1] !== ' '; li.classList.add('task'); li.dataset.task = on ? 1 : ''; const i = document.createElement('span'); i.className = 'tick'; i.innerHTML = `<svg viewBox="0 0 16 16" width="13" height="13" aria-label="${on ? 'done' : 'to do'}"><rect x="1" y="1" width="14" height="14" rx="3" fill="${on ? '#0b7a5b' : '#fff'}" stroke="${on ? '#0b7a5b' : '#8a9a93'}" stroke-width="1.5"/>${on ? '<path d="M4 8.3l2.7 2.7L12 5.4" fill="none" stroke="#fff" stroke-width="2"/>' : ''}</svg>`; t.parentNode.insertBefore(i, t); } }
  for (const list of box.querySelectorAll('ol,ul')) { let n = +(list.getAttribute('start') || 1), deep = 0; for (let p = list.parentElement; p; p = p.parentElement) if (p.tagName === 'UL') deep++; for (const li of list.children) if (li.tagName === 'LI' && !li.classList.contains('task')) { const s = document.createElement('span'); s.className = 'mark'; s.textContent = list.tagName === 'OL' ? `${li.value > 0 && li.hasAttribute('value') ? n = li.value : n}.` : ['•', '◦', '▪'][Math.min(deep, 2)]; n++; li.prepend(s); } }
  for (const q of box.querySelectorAll('blockquote')) { const p = q.querySelector('p'), k = p && /^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i.exec(p.textContent); if (k) { const t = document.createTreeWalker(p, 4).nextNode(); t.data = t.data.replace(/^\s*\[![A-Za-z]+\]\s*/, ''); q.classList.add('alert', k[1].toLowerCase()); const h = document.createElement('p'); h.className = 'alert-title'; h.textContent = k[1][0].toUpperCase() + k[1].slice(1).toLowerCase(); q.prepend(h); if (!p.textContent.trim() && !p.children.length) p.remove(); } }
  for (const a of box.querySelectorAll('a[href]')) { const h = a.getAttribute('href'); if (!h.startsWith('#')) { if (base && !/^[a-z]+:/i.test(h)) try { a.href = new URL(h, base).href.replace(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\//, 'https://github.com/$1/$2/blob/'); } catch { /* leave it */ } a.target = '_blank'; a.rel = 'noopener noreferrer'; } }
  await Promise.all([...box.querySelectorAll('img')].map(async i => { let s = i.getAttribute('src') || ''; if (base && !/^(https?|data|blob):/i.test(s)) try { s = new URL(s.replace(/^\//, './'), base).href; } catch { /* broken */ } s = s.replace(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/(?:blob|raw)\//, 'https://raw.githubusercontent.com/$1/$2/'); if (/^(https?|data|blob):/i.test(s)) i.src = s; else gone(i); i.addEventListener('error', () => gone(i), { once: true }); }));
  for (const t of box.querySelectorAll('table')) { const w = document.createElement('div'); w.className = 'scroll'; t.replaceWith(w); w.append(t); }
  for (const c of box.querySelectorAll('pre')) c.innerHTML = c.innerHTML.replace(/\t/g, '    ').replace(/\n(<\/code>)?$/, '$1');
  el.replaceChildren(...box.childNodes);
  const ds = [...el.querySelectorAll('.diagram')]; if (ds.length) try { const mm = await mermaid(); for (const [i, d] of ds.entries()) try { const { svg } = await mm.render(`mm${Date.now()}_${i}`, decodeURIComponent(d.dataset.code)); d.innerHTML = svg; const s = d.firstElementChild, v = s.viewBox.baseVal; s.style.maxWidth = '100%'; s.setAttribute('width', v.width); s.removeAttribute('height'); } catch (e) { document.querySelectorAll('body > [id^=dmm]').forEach(x => x.remove()); raw(d); } } catch { ds.forEach(raw); }
}
const raw = d => { const p = document.createElement('pre'), c = document.createElement('code'); c.textContent = decodeURIComponent(d.dataset.code).trimEnd(); p.append(c); d.replaceWith(p); };
const gone = i => { const s = document.createElement('span'); s.className = 'noimg'; s.textContent = i.alt || 'Picture not available'; i.replaceWith(s); };

/** Waits for pictures, and pulls ones from other sites into memory so that they can go into a file. */
export async function settle(el) {
  await Promise.all([...el.querySelectorAll('img')].map(async i => {
    const s = i.currentSrc || i.src;
    if (/^https?:/.test(s) && !s.startsWith(location.origin)) try { const r = await fetch(s, { mode: 'cors', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(12000) }); if (!r.ok) throw 0; const b = await r.blob(); if (/svg/.test(b.type)) i.dataset.vector = 1; i.src = URL.createObjectURL(b); } catch { return gone(i); }
    try { await i.decode(); } catch { gone(i); }
  }));
  await document.fonts.ready; await Promise.all(['400', '700', 'italic 400', 'italic 700'].flatMap(w => ['Panna Sans', 'Panna Serif', 'Panna Mono', 'Panna Office'].map(f => document.fonts.load(`${w} 16px "${f}"`))).concat(document.fonts.load('16px "Panna Deva"', 'अ'), document.fonts.load('700 16px "Panna Deva"', 'अ')));
}

/** An off-screen sheet of the exact paper width. */
export function bench(widthPt, cls) { const host = document.createElement('div'); host.className = 'bench'; const el = document.createElement('div'); el.className = `doc ${cls || ''}`; el.style.width = `${widthPt / 0.75}px`; host.append(el); document.body.append(host); return { el, done: () => host.remove() }; }

// ---------- Word ----------
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', kids = (n, t) => n ? [...n.children].filter(c => c.localName === t && c.namespaceURI === W) : [], kid = (n, ...p) => p.reduce((x, t) => kids(x, t)[0], n), val = n => n?.getAttributeNS(W, 'val');
const roman = n => [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
const letters = n => { const l = String.fromCharCode(97 + (n - 1) % 26); return l.repeat(Math.ceil(n / 26)); };
const count = (f, n) => ({ lowerLetter: letters(n), upperLetter: letters(n).toUpperCase(), lowerRoman: roman(n), upperRoman: roman(n).toUpperCase(), decimalZero: String(n).padStart(2, '0'), none: '' })[f] ?? String(n);
const SYMBOL = { '\uf0b7': '•', '\uf0a7': '▪', '\uf0d8': '►', '\uf0fc': '✓', '\uf076': '❖', '\uf02d': '–', o: '◦', '·': '•', '§': '▪', 'Ø': '►', 'ü': '✓' };

/** Writes list numbers and page-number fields into the document as plain text, where the PDF writer can see them. */
export async function prepareDocx(bytes) {
  const { JSZip } = await lib('office'); let zip; try { zip = await JSZip.loadAsync(bytes); } catch { throw new Error('This Word file is damaged and can\'t be opened'); }
  if (!zip.file('word/document.xml')) throw new Error('This isn\'t a Word document');
  const read = async p => zip.file(p) ? new DOMParser().parseFromString(await zip.file(p).async('string'), 'application/xml') : null, write = (p, d) => zip.file(p, new XMLSerializer().serializeToString(d));
  const num = await read('word/numbering.xml'), styles = await read('word/styles.xml'), defs = {}, st = {};
  for (const s of styles?.getElementsByTagNameNS(W, 'style') || []) st[s.getAttributeNS(W, 'styleId')] = s;
  if (num) { const abs = {}; for (const a of num.getElementsByTagNameNS(W, 'abstractNum')) abs[a.getAttributeNS(W, 'abstractNumId')] = a;
    for (const n of num.getElementsByTagNameNS(W, 'num')) { const id = n.getAttributeNS(W, 'numId'), a = abs[val(kid(n, 'abstractNumId'))], lv = {}; for (const l of kids(a, 'lvl')) lv[l.getAttributeNS(W, 'ilvl')] = l; const start = {}; for (const o of kids(n, 'lvlOverride')) { const i = o.getAttributeNS(W, 'ilvl'); if (kid(o, 'lvl')) lv[i] = kid(o, 'lvl'); if (kid(o, 'startOverride')) start[i] = +val(kid(o, 'startOverride')); } defs[id] = { lv, start, key: val(kid(n, 'abstractNumId')) }; } }
  const fromStyle = id => { for (let s = st[id], n = 0; s && n < 12; s = st[val(kid(s, 'basedOn'))], n++) { const p = kid(s, 'pPr', 'numPr'); if (p) return { p, id }; } return null; }, counts = {}, seen = {};
  const el = (d, t) => d.createElementNS(W, 'w:' + t);
  const fields = d => { // PAGE / NUMPAGES → marks replaced while drawing
    const mark = (i, kind) => /^\s*PAGE\b/i.test(i) ? '\ue001' : /^\s*(NUMPAGES|SECTIONPAGES)\b/i.test(i) ? '\ue002' : null;
    for (const f of [...d.getElementsByTagNameNS(W, 'fldSimple')]) { const m = mark(f.getAttributeNS(W, 'instr') || ''); if (m) { const t = f.getElementsByTagNameNS(W, 't'); [...t].forEach((x, i) => x.textContent = i ? '' : m); } }
    for (const p of d.getElementsByTagNameNS(W, 'p')) { let instr = null, m = null, result = false, wrote = false; for (const r of p.getElementsByTagNameNS(W, 'r')) for (const c of [...r.children]) { if (c.localName === 'fldChar') { const k = c.getAttributeNS(W, 'fldCharType'); if (k === 'begin') { instr = ''; result = wrote = false; } else if (k === 'separate') { m = mark(instr || ''); result = true; } else { if (!result) m = mark(instr || ''); if (m && !wrote) { const n = el(d, 'r'), t = el(d, 't'), pr = kid(r, 'rPr'); t.textContent = m; if (pr) n.append(pr.cloneNode(true)); n.append(t); r.before(n); } instr = null; result = false; m = null; } } else if (c.localName === 'instrText' && instr !== null) instr += c.textContent; else if (c.localName === 't' && result && m) { c.textContent = wrote ? '' : m; wrote = true; } } }
  };
  for (const path of Object.keys(zip.files).filter(f => /^word\/(document|header\d*|footer\d*)\.xml$/.test(f))) {
    const d = await read(path); fields(d);
    if (num) for (const p of [...d.getElementsByTagNameNS(W, 'p')]) {
      let pPr = kid(p, 'pPr'); const sid = val(kid(pPr, 'pStyle')) || Object.keys(st).find(k => st[k].getAttributeNS(W, 'default') === '1' && st[k].getAttributeNS(W, 'type') === 'paragraph'), own = kid(pPr, 'numPr'), via = fromStyle(sid), id = val(kid(own, 'numId')) ?? val(kid(via?.p, 'numId')); if (!id || id === '0' || !defs[id]) continue;
      const def = defs[id]; let lvl = val(kid(own, 'ilvl')) ?? val(kid(via?.p, 'ilvl')); if (lvl === undefined || lvl === null) lvl = Object.keys(def.lv).find(k => val(kid(def.lv[k], 'pStyle')) === sid) ?? '0'; const L = def.lv[lvl]; if (!L) continue;
      const c = counts[def.key] ||= {}, begin = i => def.start[i] ?? +(val(kid(def.lv[i], 'start')) ?? 1); if (def.start[lvl] !== undefined && !seen[id + '/' + lvl]) { seen[id + '/' + lvl] = 1; delete c[lvl]; }
      c[lvl] = c[lvl] === undefined ? begin(lvl) : c[lvl] + 1; for (const k of Object.keys(c)) if (+k > +lvl) delete c[k];
      const fmt = val(kid(L, 'numFmt')) || 'decimal', txt = val(kid(L, 'lvlText')) ?? ''; if (fmt === 'none' && !txt) continue;
      const label = fmt === 'bullet' ? [...txt].map(ch => SYMBOL[ch] && (ch.charCodeAt(0) > 0xf000 || /symbol|wingdings|courier/i.test(L.getElementsByTagNameNS(W, 'rFonts')[0]?.getAttributeNS(W, 'ascii') || '')) ? SYMBOL[ch] : ch >= '\uf000' && ch <= '\uf0ff' ? '•' : ch).join('') : txt.replace(/%(\d)/g, (_, k) => { const i = String(k - 1); if (c[i] === undefined && def.lv[i]) c[i] = begin(i); return count(kid(L, 'isLgl') ? 'decimal' : val(kid(def.lv[i], 'numFmt')) || 'decimal', c[i] ?? 1); });
      if (!pPr) { pPr = el(d, 'pPr'); p.prepend(pPr); } if (own) own.remove(); const off = el(d, 'numPr'), z = el(d, 'numId'); z.setAttributeNS(W, 'w:val', '0'); off.append(z); const after = kid(pPr, 'pStyle'); after ? after.after(off) : pPr.prepend(off);
      const li = kid(L, 'pPr', 'ind'), mineInd = kid(pPr, 'ind'); if (li) { if (!mineInd) pPr.append(d.importNode(li, true)); else for (const a of li.attributes) if (!mineInd.hasAttributeNS(W, a.localName) && !(a.localName === 'left' && mineInd.hasAttributeNS(W, 'start')) && !(a.localName === 'hanging' && mineInd.hasAttributeNS(W, 'firstLine'))) mineInd.setAttributeNS(W, 'w:' + a.localName, a.value); }
      const r = el(d, 'r'), src = kid(L, 'rPr'), pr = src ? d.importNode(src, true) : el(d, 'rPr'); [...pr.children].filter(x => x.localName === 'rFonts' && fmt === 'bullet').forEach(x => x.remove()); const mark = kid(pPr, 'rPr'); if (mark) for (const x of mark.children) if (['b', 'i', 'sz', 'color'].includes(x.localName) && !kid(pr, x.localName)) pr.append(x.cloneNode(true));
      const t = el(d, 't'); t.textContent = `\ue010${label}\ue011`; t.setAttribute('xml:space', 'preserve'); r.append(pr, t); pPr.after(r);
    }
    const tight = id => { for (let s = st[id], n = 0; s && n < 12; s = st[val(kid(s, 'basedOn'))], n++) { const c = kid(s, 'pPr', 'contextualSpacing'); if (c) return !/^(0|false|off)$/.test(val(c) || ''); } return false; }; // neighbours in one list style have no gap between them
    for (const p of d.getElementsByTagNameNS(W, 'p')) { const pr = kid(p, 'pPr'), id = val(kid(pr, 'pStyle')), own = kid(pr, 'contextualSpacing'); if (!id || !(own ? !/^(0|false|off)$/.test(val(own) || '') : tight(id))) continue; const like = x => x?.localName === 'p' && val(kid(x, 'pPr', 'pStyle')) === id, sides = [like(p.previousElementSibling) && 'before', like(p.nextElementSibling) && 'after'].filter(Boolean); if (!sides.length) continue; let sp = kid(pr, 'spacing'); if (!sp) { sp = el(d, 'spacing'); const last = kid(pr, 'ind') || kid(pr, 'jc') || kid(pr, 'rPr'); last ? last.before(sp) : pr.append(sp); } for (const s of sides) sp.setAttributeNS(W, 'w:' + s, '0'); }
    write(path, d);
  }
  return zip.generateAsync({ type: 'uint8array' });
}

const SERIF = /times|serif|georgia|garamond|cambria|book|palatino|roman|caslon|baskerville|century|constantia/i, MONO = /courier|consol|mono|menlo|code|typewriter|fixed/i, OFFICE = /calibri|carlito|aptos|segoe|candara|corbel/i;
const nearest = f => /^Panna/.test(f) ? f : MONO.test(f) ? 'Panna Mono' : OFFICE.test(f) ? 'Panna Office' : SERIF.test(f) && !/sans/i.test(f) ? 'Panna Serif' : 'Panna Sans';

/** Word file → pages in `el`. Returns the sections, ready for the PDF writer. */
export async function renderDocx(el, bytes) {
  const { renderAsync } = await lib('office'), ready = await prepareDocx(bytes); el.replaceChildren(); el.classList.add('word');
  const css = document.createElement('div'); el.append(css); const pages = document.createElement('div'); el.append(pages);
  await renderAsync(ready, pages, css, { className: 'docx', inWrapper: false, ignoreFonts: true, experimental: true, useBase64URL: false, breakPages: true, ignoreLastRenderedPageBreak: true, renderChanges: false, renderComments: false, trimXmlDeclaration: true, renderAltChunks: false });
  for (const s of css.querySelectorAll('style')) s.textContent = s.textContent.replace(/@import[^;]+;/g, '').replace(/url\((?!["']?(blob|data):)[^)]*\)/g, 'none');
  for (const a of pages.querySelectorAll('a[href]')) if (!/^(https?:|mailto:|tel:|#)/i.test(a.getAttribute('href'))) a.removeAttribute('href'); else if (!a.getAttribute('href').startsWith('#')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  pages.querySelectorAll('script,iframe,object,embed').forEach(x => x.remove());
  const walk = document.createTreeWalker(pages, 4), labels = []; while (walk.nextNode()) if (walk.currentNode.data.includes('\ue010')) labels.push(walk.currentNode);
  for (const t of labels) { const p = t.parentElement.closest('p,h1,h2,h3,h4,h5,h6') || t.parentElement, hang = -parseFloat(getComputedStyle(p).textIndent) || 0, s = document.createElement('span'); s.textContent = t.data.replace(/[\ue010\ue011]/g, ''); s.style.cssText = `display:inline-block;text-indent:0;min-width:${Math.max(hang, 0)}px;${hang ? '' : 'padding-right:.5em;'}white-space:pre`; t.replaceWith(s); }
  const marks = document.createTreeWalker(pages, 4), found = []; while (marks.nextNode()) if (/[\ue001\ue002]/.test(marks.currentNode.data)) found.push(marks.currentNode); // room for one digit; docxPdf widens it for longer files
  for (const t of found) t.replaceWith(...t.data.split(/([\ue001\ue002])/).filter(Boolean).map(x => { if (!/[\ue001\ue002]/.test(x)) return x; const s = document.createElement('span'); s.className = 'pageno'; s.textContent = x; return s; }));
  for (const e of pages.querySelectorAll('*')) { const f = getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, ''), n = nearest(f); if (n !== f && (e.childNodes.length || e.matches('img'))) e.style.setProperty('font-family', `"${n}"`, 'important'); }
  return [...pages.querySelectorAll('section.docx')].map(s => { s.querySelectorAll(':scope > header').forEach(h => h.dataset.zone = 'header'); s.querySelectorAll(':scope > footer').forEach(h => h.dataset.zone = 'footer'); return s; });
}
export function sectionFrame(s) { const c = getComputedStyle(s), k = 0.75, n = v => parseFloat(v) * k || 0; const art = s.querySelector(':scope > article'), top = art ? (art.getBoundingClientRect().top - s.getBoundingClientRect().top) * k : n(c.paddingTop); return { w: s.getBoundingClientRect().width * k, h: Math.min(n(c.minHeight) || n(c.height), n(c.height)) || 842, top, bottom: n(c.paddingBottom), left: 0, right: 0 }; }

// ---------- Excel and CSV ----------
export function parseCsv(text) { const rows = [[]], first = text.split('\n')[0], sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0]; let cur = '', q = false; text = text.replace(/^\ufeff/, ''); for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"' && !cur) q = true; else if (c === sep) { rows.at(-1).push(cur); cur = ''; } else if (c === '\n') { rows.at(-1).push(cur.replace(/\r$/, '')); cur = ''; rows.push([]); } else cur += c; } rows.at(-1).push(cur); return rows.filter(r => r.some(c => c.trim())); }
export async function readXlsx(bytes) {
  const JSZip = (await lib('zip')).default; let zip; try { zip = await JSZip.loadAsync(bytes); } catch { throw new Error('This Excel file is damaged and can\'t be opened'); }
  const xml = async p => zip.file(p) ? new DOMParser().parseFromString(await zip.file(p).async('string'), 'application/xml') : null, all = (n, t) => n ? [...n.getElementsByTagNameNS('*', t)] : [], wb = await xml('xl/workbook.xml'), rel = await xml('xl/_rels/workbook.xml.rels'); if (!wb) throw new Error('This isn\'t an Excel workbook');
  const shared = all(await xml('xl/sharedStrings.xml'), 'si').map(s => all(s, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')), sty = await xml('xl/styles.xml'), codes = Object.fromEntries(all(sty, 'numFmt').map(f => [f.getAttribute('numFmtId'), f.getAttribute('formatCode')])), fonts = all(all(sty, 'fonts')[0], 'font').map(f => all(f, 'b').length > 0), xf = all(all(sty, 'cellXfs')[0], 'xf').map(x => ({ id: +x.getAttribute('numFmtId'), code: codes[x.getAttribute('numFmtId')], b: fonts[+x.getAttribute('fontId')], al: all(x, 'alignment')[0]?.getAttribute('horizontal') }));
  const show = (v, s) => { const n = +v, f = s?.code || '', bare = f.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, ''); if (!Number.isFinite(n)) return v; if ((s && ((s.id >= 14 && s.id <= 22) || (s.id >= 45 && s.id <= 47))) || /[ymdh]/i.test(bare.split(';')[0])) return serialDate(n, s.id === 22 || /h/i.test(bare)); const dec = s?.id === 1 || s?.id === 3 ? 0 : [2, 4, 7, 8, 39, 40, 44, 10].includes(s?.id) ? 2 : /[0#]\.(0+)/.exec(bare)?.[1].length ?? (/0/.test(bare) ? 0 : null), pct = s?.id === 9 || s?.id === 10 || /%/.test(bare), group = [3, 4, 37, 38, 39, 40, 41, 42, 43, 44].includes(s?.id) || /,/.test(bare), x = pct ? n * 100 : n, pre = /[₹$€£]/.exec(f)?.[0] || ''; const t = dec === null ? (pct ? String(Math.round(x)) : String(+x.toPrecision(12))) : x.toLocaleString(/##,##,|\[>/.test(f) ? 'en-IN' : 'en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: group }); return pre + t + (pct ? '%' : ''); };
  const out = []; for (const s of all(wb, 'sheet')) {
    if (/hidden/i.test(s.getAttribute('state') || '')) continue; const rid = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'), target = all(rel, 'Relationship').find(r => r.getAttribute('Id') === rid)?.getAttribute('Target'); if (!target) continue; const d = await xml(target.startsWith('/') ? target.slice(1) : 'xl/' + target); if (!d) continue;
    const rows = [], spans = {}, hide = new Set(), widths = []; for (const c of all(d, 'col')) for (let i = +c.getAttribute('min'); i <= Math.min(+c.getAttribute('max'), 400); i++) { widths[i - 1] = +c.getAttribute('width'); if (c.getAttribute('hidden') === '1') hide.add(i - 1); }
    for (const m of all(d, 'mergeCell')) { const [a, b] = m.getAttribute('ref').split(':'); if (b) spans[a] = [colIndex(b) - colIndex(a) + 1, +b.replace(/\D/g, '') - +a.replace(/\D/g, '') + 1]; }
    let at = 0; for (const r of all(d, 'row')) { at = +r.getAttribute('r') || at + 1; if (r.getAttribute('hidden') === '1') continue; const row = { n: at, cells: [] }; let ci = -1; for (const c of all(r, 'c')) { const ref = c.getAttribute('r'); ci = ref ? colIndex(ref) : ci + 1; const t = c.getAttribute('t'), v = all(c, 'v')[0]?.textContent, sx = xf[+c.getAttribute('s')], num = v !== undefined && (!t || t === 'n'); row.cells[ci] = { t: t === 's' ? shared[+v] ?? '' : t === 'inlineStr' ? all(c, 't').map(x => x.textContent).join('') : t === 'b' ? (v === '1' ? 'TRUE' : 'FALSE') : v === undefined ? '' : num ? show(v, sx) : v, num, b: sx?.b, al: sx?.al, span: spans[`${ref}`] }; } rows.push(row); }
    out.push({ name: s.getAttribute('name'), rows, hide, widths });
  } return out;
}
/** Sheets → tables, trimmed to the cells in use. */
export function sheetTable(sheet) {
  const used = sheet.rows.filter(r => r.cells.some(c => c?.t !== '' && c)), last = Math.max(0, ...used.map(r => r.cells.reduce((m, c, i) => c?.t ? Math.max(m, i + (c.span?.[0] || 1) - 1) : m, 0))), cols = Array.from({ length: last + 1 }, (_, i) => i).filter(i => !sheet.hide.has(i)), table = document.createElement('table'); table.className = 'xl'; const covered = new Set();
  for (const r of used) { const tr = table.insertRow(); for (const i of cols) { if (covered.has(`${r.n}/${i}`)) continue; const c = r.cells[i], td = tr.insertCell(); td.textContent = c?.t || ''; if (c?.num && c.al !== 'left' || c?.al === 'right') td.style.textAlign = 'right'; if (c?.al === 'center') td.style.textAlign = 'center'; if (c?.b) td.style.fontWeight = 700; if (c?.span) { const [w, h] = c.span; td.colSpan = cols.filter(x => x >= i && x < i + w).length || 1; const rowsIn = used.filter(x => x.n >= r.n && x.n < r.n + h).length; td.rowSpan = rowsIn; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) covered.add(`${r.n + y}/${i + x}`); } } }
  return { table, cols: cols.length, rows: used.length };
}
export { PAPER };
