// Money is always an integer number of paise. Never store rupees as floats.

import { normalizeNumberText } from './numtext.js';

const inrFmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const inrFmt2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Half-up rounding that is symmetric for negatives (Math.round rounds -2.5 to -2). */
export function roundHalfUp(x) {
  return x < 0 ? -Math.round(-x) : Math.round(x);
}

/** round(a * b / c) using integers; inputs stay far below 2^53 for shop-sized values. */
export function mulDivRound(a, b, c) {
  if (c === 0) throw new Error('Division by zero');
  return roundHalfUp((a * b) / c);
}

/**
 * Parse user text like "12", "12.5", "₹1,250.75" into paise.
 * Returns NaN when the text is not a valid non-negative amount.
 */
export function toPaise(input) {
  if (typeof input === 'number') return Number.isFinite(input) ? roundHalfUp(input * 100) : NaN;
  if (input == null) return NaN;
  const s = normalizeNumberText(input); // "4,5" → "4.5" (comma decimal key), "1,250" → "1250"
  if (s == null) return NaN;
  if (!/^\d+(\.\d{0,2})?$/.test(s) && !/^\.\d{1,2}$/.test(s)) return NaN;
  const [rupees, frac = ''] = s.split('.');
  return Number(rupees || '0') * 100 + Number((frac + '00').slice(0, 2));
}

/** Paise to a plain editable string: 1250 -> "12.5", 1200 -> "12". */
export function paiseToInput(paise) {
  if (!Number.isFinite(paise)) return '';
  const r = Math.trunc(paise / 100);
  const p = Math.abs(paise % 100);
  if (p === 0) return String(r);
  return `${paise < 0 && r === 0 ? '-' : ''}${r}.${String(p).padStart(2, '0').replace(/0$/, '')}`;
}

/** ₹1,234 / ₹12.50 / -₹5 */
export function formatINR(paise, { always2 = false } = {}) {
  if (!Number.isFinite(paise)) return '₹—';
  const neg = paise < 0;
  const abs = Math.abs(paise) / 100;
  const body = always2 || Math.abs(paise) % 100 !== 0 ? inrFmt2.format(abs) : inrFmt.format(abs);
  return `${neg ? '-' : ''}₹${body}`;
}

/** Round a bill to the nearest rupee (50 paise rounds up). */
export function roundToRupee(paise) {
  const rounded = roundHalfUp(paise / 100) * 100;
  return { rounded, roundOff: rounded - paise };
}

/**
 * Split an integer `total` across `weights` so the parts are integers and sum exactly to total
 * (largest-remainder method). Used to spread bill discount and round-off over bill lines.
 */
export function allocateProportionally(total, weights) {
  const n = weights.length;
  if (n === 0) return [];
  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const w = weights.map((x) => Math.max(0, x));
  let sumW = w.reduce((a, b) => a + b, 0);
  const effective = sumW === 0 ? w.map(() => 1) : w;
  if (sumW === 0) sumW = n;
  const raw = effective.map((x) => (abs * x) / sumW);
  const parts = raw.map(Math.floor);
  let left = abs - parts.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < order.length && left > 0; k++, left--) parts[order[k].i] += 1;
  return parts.map((p) => p * sign + 0); // + 0 turns -0 into 0
}

/** Margin on selling price, in percent with one decimal. */
export function marginPct(revenue, cost) {
  if (!revenue) return 0;
  return Math.round(((revenue - cost) / revenue) * 1000) / 10;
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function below1000(n) {
  const out = [];
  if (n >= 100) { out.push(`${ONES[Math.floor(n / 100)]} Hundred`); n %= 100; }
  if (n >= 20) { out.push(TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : '')); } else if (n > 0) out.push(ONES[n]);
  return out.join(' ');
}

/** Whole number in the Indian system: 1,23,45,678 -> "One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight" */
export function numberToIndianWords(n) {
  if (!Number.isInteger(n) || n < 0) throw new Error('Expected a non-negative integer');
  if (n === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(n / 1e7);
  n %= 1e7;
  if (crore) parts.push(`${numberToIndianWords(crore)} Crore`);
  const lakh = Math.floor(n / 1e5); n %= 1e5;
  if (lakh) parts.push(`${below1000(lakh)} Lakh`);
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (thousand) parts.push(`${below1000(thousand)} Thousand`);
  if (n) parts.push(below1000(n));
  return parts.join(' ');
}

/** Paise to invoice words: 34150 -> "Rupees Three Hundred Forty One and Fifty Paise Only" */
export function amountInWords(paise) {
  if (!Number.isInteger(paise) || paise < 0) throw new Error('Expected non-negative paise');
  const r = Math.floor(paise / 100);
  const p = paise % 100;
  return `Rupees ${numberToIndianWords(r)}${p ? ` and ${numberToIndianWords(p)} Paise` : ''} Only`;
}
