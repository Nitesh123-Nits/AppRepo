/** Tagged template that escapes every value, so that text from people, packs or the AI can never become markup. */
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const value = v => v == null || v === false || v === true ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(value).join('') : String(v).replace(/[&<>"']/g, c => ESC[c]);
/** In text, true and false print nothing, so `${test && html`…`}` works. As an attribute value (aria-pressed="${on}") they print themselves. */
export const html = (strings, ...values) => new Safe(strings.reduce((out, s, i) => out + (typeof values[i - 1] === 'boolean' && out.endsWith('="') ? values[i - 1] : value(values[i - 1])) + s));
export const raw = s => new Safe(s);
export const paint = (el, content) => { el.innerHTML = value(content); };
export const paragraphs = text => String(text).split('\n').filter(Boolean).map(p => html`<p>${p}</p>`);

let toastTimer;
export function toast(message) { const t = document.getElementById('toast'); t.textContent = message; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3600); }
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const percent = x => x == null ? '–' : `${Math.round(x * 100)}%`;
export const dateText = (iso, options = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(iso.length === 10 ? `${iso}T12:00` : iso).toLocaleDateString('en-IN', options);

/** Asks before something that cannot be undone. Resolves to true only when the person presses the action button. */
export function ask(message, action) {
  return new Promise(resolve => {
    const d = document.createElement('dialog');
    paint(d, html`<form method="dialog"><p>${message}</p><div class="row"><button class="btn bad" value="yes">${action}</button><button class="btn" value="no" autofocus>Cancel</button></div></form>`);
    d.addEventListener('close', () => { d.remove(); resolve(d.returnValue === 'yes'); });
    document.body.append(d); d.showModal();
  });
}
