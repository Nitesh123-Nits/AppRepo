// Jobs that work on pasted text: Base64 and comparing two texts. Each builds its own screen.
import { h, toast, friendly } from './ui.js';
import { MIME, cleanName, diffInside, diffLines, fmtSize, fromBase64, sniff, toBase64, unified } from './core.js';
import { save } from './files.js';

const enc = s => new TextEncoder().encode(s), box = id => h('textarea', { id, spellcheck: false, autocapitalize: 'off', autocomplete: 'off' });
const keep = async (name, bytes) => { try { const m = await save(name, bytes); if (m) toast(m); } catch (e) { toast(friendly(e), true); } };
const copy = async (text, el) => { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { el?.focus(); el?.select?.(); toast('Press and hold the text to copy it'); } };
const seg = (label, id, options, value, set) => h('fieldset.f', null, h('legend', null, label), h('div.seg', null, Object.entries(options).map(([k, v]) => h('label', null, h('input', { type: 'radio', name: id, id: `${id}-${k}`, value: k, checked: k === value, onchange: () => set(k) }), h('span', null, v)))));
const check = (label, id, set) => h('label.check', null, h('input', { type: 'checkbox', id, onchange: e => set(e.target.checked) }), label);
const asText = b => { try { const s = new TextDecoder('utf-8', { fatal: true }).decode(b); return /[\0-\x08\x0e-\x1f]/.test(s) ? null : s; } catch { return null; } };

export function base64(main, { pick }) {
  let mode = 'encode', file = null, result = null; const o = {}, from = box('b-in'), out = box('b-out'), oops = h('p.oops', { role: 'status' }), inLab = h('span'), outLab = h('span'), picked = h('div.row'), acts = h('div.row'), show = h('div'); out.readOnly = true;
  const checks = h('div.checks', null, check('Safe for web addresses', 'b-url', v => { o.url = v; run(); }), check('New line every 76 characters', 'b-wrap', v => { o.wrap = v; run(); })), big = s => s.length > 3e5 ? s.slice(0, 3e5) + '\n[Only the start is shown. Copy or save to get everything]' : s;
  function run() {
    result = null; oops.textContent = ''; show.replaceChildren(); const coding = mode === 'encode'; inLab.textContent = coding ? 'Text to encode' : 'Base64 to decode'; outLab.textContent = coding ? 'Base64' : 'Text'; from.parentElement.hidden = !!file; checks.hidden = !coding;
    picked.replaceChildren(...[h('button.alt', { type: 'button', onclick: async () => { const [f] = await pick(); if (f) use(f); } }, coding ? 'Use a file' : 'Open a text file'), file && h('span', null, `${file.name}, ${fmtSize(file.bytes.length)}`), file && h('button.link', { type: 'button', onclick: () => { file = null; run(); } }, 'Remove')].filter(Boolean));
    try {
      if (coding) { const b = file ? file.bytes : enc(from.value); if (b.length) result = { text: toBase64(b, o), name: file ? `${file.name}.base64.txt` : 'encoded.txt' }; }
      else if (from.value.trim()) {
        const { bytes, mime } = fromBase64(from.value), s = asText(bytes), kind = sniff(bytes), ext = Object.keys(MIME).find(k => MIME[k] === mime) || (['pdf', 'png', 'jpg', 'gif', 'webp', 'zip'].includes(kind) ? kind : s === null ? 'bin' : 'txt'); result = { text: s, bytes, name: `decoded.${ext}` };
        if (s === null) { oops.textContent = `This is a file (${ext === 'bin' ? 'unknown kind' : ext.toUpperCase()}, ${fmtSize(bytes.length)}), not text. Save it to open it.`; if (['png', 'jpg', 'gif', 'webp'].includes(ext)) show.append(h('img.shot', { src: URL.createObjectURL(new Blob([bytes], { type: MIME[ext] || `image/${ext}` })), alt: 'Decoded picture' })); }
      }
    } catch (e) { oops.textContent = e.message; }
    out.value = result?.text ? big(result.text) : ''; out.parentElement.hidden = result?.text === null; acts.replaceChildren(...[result?.text && h('button.go', { type: 'button', onclick: () => copy(result.text, out) }, 'Copy'), result && h('button.alt', { type: 'button', id: 'save', onclick: () => keep(result.name, result.bytes || enc(result.text)) }, 'Save as a file')].filter(Boolean));
  }
  const use = async f => { if (f.size > 40 << 20) return toast('Files up to 40 MB work here', true); const b = new Uint8Array(await f.arrayBuffer()); if (mode === 'encode') file = { name: cleanName(f.name), bytes: b }; else from.value = new TextDecoder().decode(b); run(); };
  from.oninput = run; main.append(h('div.textjob', null, seg('Do', 'b-mode', { encode: 'Encode', decode: 'Decode' }, mode, v => { const t = !file && result?.text; mode = v; file = null; from.value = t || ''; run(); }), h('label', null, inLab, from), picked, checks, h('label', null, outLab, out), oops, show, acts, h('p.fine', null, 'Base64 is a way of writing data, not encryption. Anyone can decode it.'))); run(); return l => use(l[0]);
}

const SHOW = 3; // unchanged lines kept around a change
export function compareText(main, { pick }) {
  const o = {}, a = box('t-a'), b = box('t-b'), names = ['before.txt', 'after.txt'], sum = h('p.lead', { role: 'status', id: 't-sum' }), list = h('div.difflist', { tabIndex: 0, 'aria-label': 'Differences' }), acts = h('div.row'); let timer, rows = [];
  const load = async (i, f) => { if (f.size > 5 << 20) return toast('Text files up to 5 MB work here', true); const s = asText(new Uint8Array(await f.arrayBuffer())); if (s === null) return toast(`"${f.name}" isn't a text file. For PDFs, use Compare PDFs`, true); [a, b][i].value = s; names[i] = cleanName(f.name); run(); };
  const row = (r, parts) => h(`div.dl${r.op === '-' ? '.del' : r.op === '+' ? '.add' : ''}`, null, h('span.n', { 'aria-hidden': 'true' }, r.a || ''), h('span.n', { 'aria-hidden': 'true' }, r.b || ''), h('span.s', null, r.op === ' ' ? '' : r.op), h('code', null, parts ? parts.map(([t, c]) => c ? h('mark', null, t) : t) : r.t || ' '));
  function draw() {
    list.replaceChildren(); const near = new Set(); rows.forEach((r, i) => { if (r.op !== ' ') for (let k = i - SHOW; k <= i + SHOW; k++) near.add(k); }); let budget = 6000;
    for (let i = 0; i < rows.length && budget > 0; budget--) {
      if (rows[i].op === ' ' && !near.has(i)) { let j = i; while (j < rows.length && rows[j].op === ' ' && !near.has(j)) j++; const part = rows.slice(i, j); if (part.length < 3) list.append(...part.map(r => row(r))); else { const more = h('button.fold', { type: 'button', onclick: () => more.replaceWith(...part.slice(0, 5000).map(r => row(r))) }, `${part.length} lines the same`); list.append(more); } i = j; continue; }
      if (rows[i].op === '-') { let j = i; while (rows[j]?.op === '-') j++; let k = j; while (rows[k]?.op === '+') k++; const D = rows.slice(i, j), A = rows.slice(j, k), pairs = D.map((d, x) => A[x] ? diffInside(d.t, A[x].t) : null); list.append(...D.map((d, x) => row(d, pairs[x]?.[0])), ...A.map((d, x) => row(d, pairs[x]?.[1]))); i = k; continue; }
      list.append(row(rows[i++]));
    } if (budget <= 0) list.append(h('p.fine', null, 'Only the first part is shown. Save the differences to see everything.'));
  }
  function run() {
    acts.replaceChildren(); if (!a.value && !b.value) { rows = []; list.hidden = true; sum.textContent = ''; return; } rows = diffLines(a.value, b.value, o); const add = rows.filter(r => r.op === '+').length, del = rows.filter(r => r.op === '-').length, s = n => `${n} line${n === 1 ? '' : 's'}`; list.hidden = !add && !del;
    sum.textContent = !add && !del ? 'No differences' : `${s(add)} added, ${s(del)} removed`; if (add || del) { const patch = unified(rows, names[0], names[1]); acts.append(h('button.alt', { type: 'button', onclick: () => copy(patch) }, 'Copy the differences'), h('button.alt', { type: 'button', id: 'save', onclick: () => keep('changes.diff', enc(patch)) }, 'Save as a .diff')); } draw();
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(run, 180); }, side = (el, i, label) => h('div.side-in', null, h('label', null, label, el), h('button.link', { type: 'button', onclick: async () => { const [f] = await pick(); if (f) load(i, f); } }, 'Open a file')); a.oninput = b.oninput = later;
  main.append(h('div.textjob', null, h('div.two', null, side(a, 0, 'Before'), side(b, 1, 'After')), h('div.checks', null, check('Ignore capital letters', 't-case', v => { o.ignoreCase = v; run(); }), check('Ignore spaces', 't-space', v => { o.ignoreSpace = v; run(); }), h('button.link', { type: 'button', onclick: () => { [a.value, b.value] = [b.value, a.value]; names.reverse(); run(); } }, 'Swap sides')), sum, list, acts)); run();
  return l => { if (l.length > 1) { load(0, l[0]); load(1, l[1]); } else load(a.value ? 1 : 0, l[0]); };
}
