// Small DOM helpers: elements, dialogs, progress, messages.
export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else if (k in e && !['list', 'form', 'type'].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return e;
}
export const $ = (s, r = document) => r.querySelector(s);
let gone; export function toast(text, bad) { const t = $('#toast'); t.textContent = text; t.className = bad ? 'on bad' : 'on'; clearTimeout(gone); gone = setTimeout(() => t.className = '', bad ? 7000 : 3800); }
export const friendly = e => { console.error(e); const m = String(e?.message || e); return /memory|allocation|Array buffer/i.test(m) ? 'This file needs more memory than the device has free. Try fewer pages at a time' : m.length > 170 || /undefined|null|is not a|Cannot read|expected|instance|token|Invalid|XRef|Failed to parse/i.test(m) ? 'This file couldn\'t be processed. It may be damaged: try Repair PDF' : m; };

/** A dialog that slides up on phones. build(close) returns its content; resolves with whatever close() is given. */
export function sheet(title, build, { wide } = {}) {
  return new Promise(ok => { const d = h('dialog.sheet' + (wide ? '.wide' : ''), { 'aria-label': title }); let value; const close = v => { value = v; d.close(); }; d.append(h('div.sheet-top', null, h('h2', null, title), h('button.icon', { type: 'button', 'aria-label': 'Close', onclick: () => close() }, ic('x'))), h('div.sheet-body', null, build(close))); d.addEventListener('close', () => { d.remove(); ok(value); }); d.addEventListener('click', e => { if (e.target === d) close(); }); document.body.append(d); d.showModal(); });
}
export const ask = (title, text, yes, danger) => sheet(title, close => [h('p', null, text), h('div.acts', null, h('button.go' + (danger ? '.danger' : ''), { onclick: () => close(true) }, yes), h('button.alt', { onclick: () => close(false) }, 'Cancel'))]);
export const askPassword = (name, wrong) => sheet('Password needed', close => { const i = h('input', { type: 'password', autocomplete: 'off', 'aria-label': 'Password', required: true }); setTimeout(() => i.focus()); return h('form', { onsubmit: e => { e.preventDefault(); close(i.value); } }, h('p', null, wrong ? 'That password didn\'t open it. Try again.' : `"${name}" is locked. Enter its password to open it.`), i, h('div.acts', null, h('button.go', { type: 'submit' }, 'Open'))); });

/** Shows progress while fn({progress, signal}) runs. Returns undefined if it was stopped or failed. */
export async function busy(title, fn) {
  const ctl = new AbortController(), bar = h('i'), pct = h('span'), box = h('div.busy', { role: 'alertdialog', 'aria-label': title }, h('div.busy-in', null, h('div.press', { 'aria-hidden': 'true' }, h('b'), h('b'), h('b')), h('p', { role: 'status' }, title), h('div.bar', null, bar), pct, h('button.alt', { onclick: () => { ctl.abort(); stop.textContent = 'Stopping'; stop.disabled = true; } }, 'Stop'))), stop = $('button', box); document.body.append(box); $('#main').inert = true;
  try { await new Promise(r => setTimeout(r, 30)); return await fn({ signal: ctl.signal, progress: p => { bar.style.width = `${Math.round(p * 100)}%`; pct.textContent = `${Math.round(p * 100)}%`; } }); }
  catch (e) { if (e?.name !== 'AbortError') toast(friendly(e), true); } finally { box.remove(); $('#main').inert = false; }
}

const I = { x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', undo: 'M9 14L4 9l5-5M4 9h9a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9h-9a6 6 0 000 12h3', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', left: 'M4 4v5h5M4.5 9A8 8 0 1112 20', right: 'M20 4v5h-5M19.500 9A8 8 0 1012 20', up: 'M12 19V6M6 12l6-6 6 6', down: 'M12 5v13M6 12l6 6 6-6', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', pen: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3', move: 'M5 3l5 16 2.500-6.500L19 10z', text: 'M5 6V4h14v2M12 4v16M9 20h6', edit: 'M4 6V4h10v2M9 4v14M7 18h4M20 9v11M18 9h4M18 20h4', high: 'M4 20h16M7 15l8-11 4 3-8 11-4 1z', cover: 'M4 13l8-8 7 7-6 7H8zM8 9l7 7M4 20h16', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', sign: 'M3 17c4-9 6-12 8-11s-3 10-1 10 3-5 5-5 0 4 2 4 2-1 4-2M3 21h18', box: 'M5 6h14v12H5z', line: 'M5 19L19 5', redact: 'M4 8h16v8H4zM6 10l4 4M10 9.500l5 5M15 9.500l3.500 3.500', copy: 'M8 8h11v12H8zM5 16V4h10', dots: 'M12 5h.01M12 12h.01M12 19h.01', file: 'M6 3h8l4 4v14H6zM14 3v4h4', check: 'M5 12.500l4.500 4.500L19 7' };
export const ic = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${I[n]}"/>`; return s; };
export const iconBtn = (n, label, onclick, extra = {}) => h('button.icon', { type: 'button', 'aria-label': label, title: label, onclick, ...extra }, ic(n));
export const lazy = (el, fn) => { const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); fn(); } }, { rootMargin: '600px' }); o.observe(el); };
