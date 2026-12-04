// Small dependency-free SVG charts.
import { h } from './dom.js';
import { inr } from './format.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  kids.forEach((k) => el.append(k instanceof Node ? k : document.createTextNode(String(k))));
  return el;
};

function shortINR(paise) {
  const r = paise / 100;
  if (Math.abs(r) >= 100000) return `₹${(r / 100000).toFixed(1)}L`;
  if (Math.abs(r) >= 1000) return `₹${(r / 1000).toFixed(1)}k`;
  return `₹${Math.round(r)}`;
}

/** Grouped bars: series [{label, a, b}] where a = sales, b = profit. */
export function dualBarChart(rows, { aLabel, bLabel, labelEvery } = {}) {
  const W = 340;
  const H = 170;
  const pad = { l: 40, r: 6, t: 10, b: 22 };
  const max = Math.max(1, ...rows.map((r) => Math.max(r.a, r.b)));
  const min = Math.min(0, ...rows.map((r) => r.b));
  const span = max - min;
  const y = (v) => pad.t + ((max - v) / span) * (H - pad.t - pad.b);
  const bw = (W - pad.l - pad.r) / Math.max(1, rows.length);
  const every = labelEvery ?? Math.ceil(rows.length / 7);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img' });
  [max, max / 2, 0].forEach((v) => {
    root.append(svg('line', { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v), class: 'axis' }));
    root.append(svg('text', { x: pad.l - 4, y: y(v) + 4, 'text-anchor': 'end' }, shortINR(v)));
  });
  rows.forEach((r, i) => {
    const x = pad.l + i * bw;
    const w = Math.max(1, bw * 0.38);
    const ya = y(r.a);
    root.append(svg('rect', { x: x + bw * 0.1, y: ya, width: w, height: Math.max(0, y(0) - ya), class: 'bar-sales', rx: 1.5 },
      svg('title', {}, `${r.label}: ${inr(r.a)}`)));
    const yb = y(Math.max(0, r.b));
    root.append(svg('rect', { x: x + bw * 0.1 + w, y: yb, width: w, height: Math.abs(y(r.b) - y(0)), class: 'bar-profit', rx: 1.5 },
      svg('title', {}, `${r.label}: ${inr(r.b)}`)));
    if (i % every === 0) root.append(svg('text', { x: x + bw / 2, y: H - 6, 'text-anchor': 'middle' }, r.label));
  });
  return h('div', {}, root, h('div', { class: 'legend' },
    h('span', {}, h('i', { style: 'background:var(--primary)' }), aLabel),
    h('span', {}, h('i', { style: 'background:var(--accent)' }), bLabel)));
}

/** Horizontal bar list for rankings. rows [{label, value, note}] */
export function rankList(rows, format = inr) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  if (!rows.length) return h('div', { class: 'empty' }, '—');
  return h('div', {}, rows.map((r) => h('div', { style: 'padding:6px 0' },
    h('div', { class: 'row between' }, h('span', { class: 'ellipsis grow' }, r.label), h('b', { class: 'num' }, format(r.value))),
    r.note ? h('div', { class: 'tiny muted' }, r.note) : null,
    h('div', { class: 'hbar' }, h('div', { style: `width:${Math.max(2, (Math.abs(r.value) / max) * 100)}%` })))));
}
