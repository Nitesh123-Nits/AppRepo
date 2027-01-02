import { raw, html } from './html.js';
/** All drawings. The swan of Indian poetry can drink the milk out of water mixed with milk: that is viveka, discernment. */
const SWAN = `<path class="sw-body" d="M6 62c9 3 17 1 25-4 11-7 27-9 41-3 9 4 18 8 24 5 5 15-8 32-35 32C32 92 12 84 6 62Z"/><path class="sw-neck" d="M88 72c15-10 17-22 9-33-8-10-9-24 4-27" fill="none" stroke-linecap="round"/><circle class="sw-body" cx="102" cy="14" r="8"/><path class="sw-beak" d="M108 9.500l15 7.500c-4 3-10 4-15 3Z"/><circle class="sw-eye" cx="104" cy="12.500" r="1.600"/><path class="sw-wing" d="M26 66c13-9 31-11 46-4-5 13-19 20-31 18-8-1-13-6-15-14Z"/>`;
export const swan = (cls = '') => raw(`<svg class="swan ${cls}" viewBox="0 0 128 96" aria-hidden="true">${SWAN}</svg>`);
export const logo = () => raw(`<svg class="logo" viewBox="0 0 128 96" aria-hidden="true">${SWAN}</svg>`);
const petals = [-58, -30, 0, 30, 58].map(a => `<path d="M0 0C-9-10-8-25 0-33 8-25 9-10 0 0Z" transform="rotate(${a})"/>`).join('');
export const pad = state => raw(`<svg class="pad ${state}" viewBox="-50 -40 100 74" aria-hidden="true"><path class="pad-shade" d="M0 6 45-4A46 24 0 1 1 30-13Z" transform="translate(0 5)"/><path class="pad-leaf" d="M0 6 45-4A46 24 0 1 1 30-13Z"/><path class="pad-vein" d="M0 6-38 6M0 6-26-9M0 6-4-16M0 6-24 20M0 6 6 27M0 6 30 20" fill="none"/>${state === 'done' ? `<g class="lotus" transform="translate(-4 6)">${petals}<circle r="5" cy="-5"/></g>` : ''}</svg>`);
/** Flat bands of water, darker with depth, as the background of the day. */
export const water = () => raw(`<svg class="water" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true"><path class="w1" d="M0 0h1200v600H0Z"/><path class="w2" d="M0 190c180-46 330-40 560-8s410 30 640-26v444H0Z"/><path class="w3" d="M0 360c220-40 380 20 600 22s400-60 600-34v252H0Z"/><path class="w4" d="M0 500c200 26 420-36 640-20s380 40 560 6v114H0Z"/></svg>`);

const I = {
  today: 'M3 17c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 21c3 0 3-2 6-2s3 2 6 2 3-2 6-2M12 3v4M5 6l2 3M19 6l-2 3M7 12a5 5 0 0 1 10 0', train: 'M4 5h7v6H4zM13 5h7v10h-7zM4 13h7v6H4zM13 17h7v2h-7z', coach: 'M4 5h16v11H10l-5 4v-4H4zM9 9.500a3 3 0 1 1 3.500 3V13',
  path: 'M5 20c0-5 14-4 14-9s-12-3-12-8M5 20h.01M7 3h.01', progress: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-7', search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500 21 21', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  close: 'M5 5l14 14M19 5 5 19', back: 'M14 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M4 12.500 9.500 18 20 6.500', save: 'M6 4h12v16l-6-4-6 4z', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', moon: 'M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z',
};
export const icon = (name, cls = '') => raw(`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[name]}"/></svg>`);

/* ---------- charts ---------- */
const nice = n => Math.round(n * 100) / 100;
/** Draws the chart of a question. honest: bars start at zero, or a cumulative line is shown as its steps. */
export function questionChart(c, honest = false) {
  const W = 340, H = 190, L = 40, B = 26, T = 12, pts = c.points;
  const shown = honest || pts.length < 10 ? pts : pts.slice(-4);
  const min = honest ? 0 : shown === pts ? c.min : Math.min(...shown.map(p => p[1])) - 1, max = shown === pts ? c.max : Math.max(...shown.map(p => p[1])) + 1;
  const y = v => T + (H - B - T) * (1 - (v - min) / (max - min)), step = (W - L - 8) / shown.length, x = i => L + step * (i + .5);
  const ticks = [0, .25, .5, .75, 1].map(t => min + (max - min) * t);
  return html`<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${shown.map(p => `${p[0]}: ${p[1]}`).join(', ')}">
    ${ticks.map(t => html`<path class="grid" d="M${L} ${nice(y(t))}H${W - 8}"/><text class="tick" x="${L - 6}" y="${nice(y(t)) + 4}" text-anchor="end">${Math.round(t * 10) / 10}</text>`)}
    ${c.type === 'bar' ? shown.map((p, i) => html`<rect class="bar" x="${nice(x(i) - step * .3)}" width="${nice(step * .6)}" y="${nice(y(p[1]))}" height="${nice(H - B - y(p[1]))}"/><text class="val" x="${nice(x(i))}" y="${nice(y(p[1])) - 5}" text-anchor="middle">${p[1]}</text>`)
      : html`<path class="line" d="M${shown.map((p, i) => `${nice(x(i))} ${nice(y(p[1]))}`).join('L')}"/>${shown.map((p, i) => html`<circle class="dot" cx="${nice(x(i))}" cy="${nice(y(p[1]))}" r="3"/>`)}`}
    ${shown.map((p, i) => html`<text class="tick" x="${nice(x(i))}" y="${H - 8}" text-anchor="middle">${p[0]}</text>`)}
  </svg><figcaption>${c.unit}</figcaption></figure>`;
}
/** A line over time, with gaps where there is no value. values: number or null. */
export function lineChart(values, { min = 0, max = 1, labels = ['', ''], format = String, height = 120, name }) {
  const W = 600, L = 66, R = 10, T = 12, B = 30, H = height, y = v => T + (H - T - B) * (1 - (v - min) / (max - min || 1)), x = i => L + (W - L - R) * (values.length > 1 ? i / (values.length - 1) : .5);
  let d = '', pen = false;
  values.forEach((v, i) => { if (v == null) return; d += `${pen ? 'L' : 'M'}${nice(x(i))} ${nice(y(v))}`; pen = true; });
  return html`<svg class="plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="${name}">${[min, (min + max) / 2, max].map(t => html`<path class="grid" d="M${L} ${nice(y(t))}H${W - R}"/><text class="tick" x="${L - 8}" y="${nice(y(t)) + 7}" text-anchor="end">${format(t)}</text>`)}
    <path class="line" d="${d}"/>${values.length <= 40 ? values.map((v, i) => v == null ? '' : html`<circle class="dot" cx="${nice(x(i))}" cy="${nice(y(v))}" r="3.500"><title>${format(v)}</title></circle>`) : ''}
    <text class="tick" x="${L}" y="${H - 4}">${labels[0]}</text><text class="tick" x="${W - R}" y="${H - 4}" text-anchor="end">${labels[1]}</text></svg>`;
}
/** A round map of causes. signs: chosen "+" or "-" for each link, or null. */
export function loopMap(links, signs, type) {
  const n = links.length, W = 360, H = 270, cx = W / 2, cy = H / 2, at = i => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + 118 * Math.cos(a), cy + 92 * Math.sin(a)]; };
  return html`<svg class="loop" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cause-and-effect map: ${links.map(l => l.from).join(', then ')}, and back again"><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10Z"/></marker></defs>
    ${links.map((l, i) => { const turn = 2 * Math.PI / n, angle = k => -Math.PI / 2 + k * turn, mid = angle(i + .5), gap = k => Math.abs(Math.sin(angle(k))) * (links[k % n].from.length * 3.4 + 19) / 118 + Math.abs(Math.cos(angle(k))) * .24, a0 = angle(i) + gap(i), a1 = angle(i + 1) - gap(i + 1); const p = a => `${nice(cx + 118 * Math.cos(a))} ${nice(cy + 92 * Math.sin(a))}`;
      return html`<path class="arc" d="M${p(a0)}A118 92 0 0 1 ${p(a1)}" marker-end="url(#ah)"/><g transform="translate(${nice(cx + 84 * Math.cos(mid))} ${nice(cy + 62 * Math.sin(mid))})"><circle class="sign ${signs[i] ? 'set' : ''}" r="12"/><text class="sign-t" y="5" text-anchor="middle">${signs[i] ? signs[i] === '+' ? '+' : '−' : '?'}</text></g>`; })}
    ${links.map((l, i) => { const [x, y] = at(i); const w = l.from.length * 6.8 + 18; return html`<rect class="node" x="${nice(Math.min(W - w - 2, Math.max(2, x - w / 2)))}" y="${nice(y - 14)}" width="${nice(w)}" height="28" rx="14"/><text class="node-t" x="${nice(Math.min(W - w / 2 - 2, Math.max(w / 2 + 2, x)))}" y="${nice(y + 4.5)}" text-anchor="middle">${l.from}</text>`; })}
    ${type ? html`<text class="loop-t" x="${cx}" y="${cy + 5}" text-anchor="middle">${type === 'R' ? 'Reinforcing' : 'Balancing'}</text>` : ''}</svg>`;
}
