// Market Pulse — opening-bias model, pivot levels and IPO verdicts.
// Shared by the app (browser) and the data job (scripts/market/fetch.mjs, Node) so both always agree.
// Transparent, rule-based scoring: every input shows its value, weight and contribution in the app.
// This is an algorithmic signal for education — not investment advice.

const clamp = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x));
const num = x => (typeof x === 'number' && isFinite(x) ? x : null);

/** Signals: [key, label, weight, scorer(data) -> {s: -1..1, v: display value, note}] */
const SIGNALS = [
  ['gift', 'GIFT Nifty', 34, d => {
    const g = d.gift; if (!g || num(g.chgPct) == null) return null;
    return { s: clamp(g.chgPct / 0.8), v: pct(g.chgPct), note: g.stale ? 'last session (stale)' : 'vs previous settle' };
  }],
  ['us', 'US close (S&P 500)', 13, d => q(d, '^GSPC', 1.4, 'overnight session')],
  ['nasdaq', 'Nasdaq', 5, d => q(d, '^IXIC', 1.8, 'tech sentiment (IT stocks)')],
  ['usfut', 'US futures (live)', 9, d => q(d, 'ES=F', 0.7, 'S&P 500 futures now')],
  ['asia', 'Asia (live)', 11, d => {
    const xs = ['^N225', '^HSI', '^KS11', '^TWII'].map(s => num(quote(d, s)?.chgPct)).filter(x => x != null);
    if (!xs.length) return null; const a = xs.reduce((s, x) => s + x, 0) / xs.length;
    return { s: clamp(a / 1.1), v: pct(a), note: `avg of ${xs.length} markets` };
  }],
  ['vix', 'India VIX', 8, d => {
    const v = quote(d, '^INDIAVIX'); if (!v || num(v.price) == null) return null;
    const lvl = v.price, ch = num(v.chgPct) ?? 0;
    const s = clamp(-(ch / 8) - (lvl > 20 ? 0.4 : lvl > 16 ? 0.15 : lvl < 12 ? -0.1 : 0));
    return { s, v: `${lvl.toFixed(2)} (${pct(ch)})`, note: lvl > 20 ? 'high fear' : lvl < 13 ? 'calm' : 'normal' };
  }],
  ['fii', 'FII cash flow', 9, d => {
    const f = d.fiiDii; if (!f || num(f.fii) == null) return null;
    return { s: clamp(f.fii / 3000), v: `${f.fii >= 0 ? '+' : ''}₹${Math.round(f.fii).toLocaleString('en-IN')} cr`, note: `DII ${f.dii >= 0 ? '+' : ''}₹${Math.round(f.dii ?? 0).toLocaleString('en-IN')} cr · ${f.date || ''}` };
  }],
  ['crude', 'Brent crude', 5, d => q(d, 'BZ=F', 2.2, 'higher crude hurts India', -1)],
  ['inr', 'USD/INR', 4, d => q(d, 'INR=X', 0.35, 'weaker rupee = FII outflow risk', -1)],
  ['dxy', 'Dollar index', 2, d => q(d, 'DX-Y.NYB', 0.5, 'strong dollar = EM pressure', -1)],
  ['trend', 'Nifty momentum', 0, d => {         // weight set dynamically below (small)
    const n = quote(d, '^NSEI'); if (!n || !n.closes || n.closes.length < 5) return null;
    const c = n.closes, last = c[c.length - 1], avg = c.slice(-5).reduce((a, b) => a + b, 0) / 5;
    const dev = (last / avg - 1) * 100;
    return { s: clamp(dev / 1.2), v: pct(dev), note: 'close vs 5-day average' };
  }],
];
SIGNALS.find(s => s[0] === 'trend')[2] = 4;

function quote(d, sym) { return (d.quotes || {})[sym] || null; }
function pct(x) { return (x >= 0 ? '+' : '') + x.toFixed(2) + '%'; }
function q(d, sym, scale, note, dir = 1) {
  const v = quote(d, sym); if (!v || num(v.chgPct) == null) return null;
  return { s: clamp(dir * v.chgPct / scale), v: pct(v.chgPct), note };
}

export function pivots(h, l, c) {
  if ([h, l, c].some(x => num(x) == null)) return null;
  const p = (h + l + c) / 3, r = h - l;
  return { p, r1: 2 * p - l, s1: 2 * p - h, r2: p + r, s2: p - r, r3: h + 2 * (p - l), s3: l - 2 * (h - p) };
}

export function computeOutlook(d) {
  const drivers = [];
  let wsum = 0, acc = 0;
  for (const [key, label, w, fn] of SIGNALS) {
    let r = null; try { r = fn(d); } catch (e) { r = null; }
    if (!r) { drivers.push({ key, label, weight: w, available: false }); continue; }
    wsum += w; acc += w * r.s;
    drivers.push({ key, label, weight: w, available: true, score: r.s, value: r.v, note: r.note });
  }
  const score = wsum ? Math.round(acc / wsum * 100) : 0;
  const bias = score >= 35 ? 'Bullish' : score >= 12 ? 'Mildly Bullish' : score > -12 ? 'Sideways' : score > -35 ? 'Mildly Bearish' : 'Bearish';
  const dir = Math.sign(score);
  const agree = drivers.filter(x => x.available && Math.sign(x.score) === dir && Math.abs(x.score) > 0.1).reduce((s, x) => s + x.weight, 0);
  const coverage = wsum / SIGNALS.reduce((s, x) => s + x[2], 0);
  const confidence = Math.round(Math.min(95, (dir === 0 ? 45 : 40 + 45 * (agree / Math.max(1, wsum))) * (0.55 + 0.45 * coverage)));
  drivers.forEach(x => { if (x.available) x.impact = Math.round(x.weight * x.score / Math.max(1, wsum) * 100); });
  drivers.sort((a, b) => (b.available - a.available) || Math.abs(b.impact || 0) - Math.abs(a.impact || 0));

  const n = quote(d, '^NSEI');
  const lv = n ? pivots(n.prevHigh ?? n.high, n.prevLow ?? n.low, n.prevDayClose ?? n.prevClose ?? n.price) : null;
  const ref = n ? (n.marketOpen ? n.prevClose : n.price) : null;
  let open = null;
  if (ref && d.gift && num(d.gift.chgPct) != null && !d.gift.stale) {
    const pts = ref * d.gift.chgPct / 100;
    open = { pts: Math.round(pts), pct: d.gift.chgPct, level: Math.round(ref + pts), basis: 'GIFT Nifty' };
  } else if (ref) {
    const est = score / 100 * 0.6;                     // model-implied gap, capped around ±0.6%
    open = { pts: Math.round(ref * est / 100), pct: +est.toFixed(2), level: Math.round(ref * (1 + est / 100)), basis: 'global cues (estimate)' };
  }
  const gapWord = !open ? '' : Math.abs(open.pct) < 0.15 ? 'Flat opening' : open.pct > 0 ? (open.pct > 0.5 ? 'Strong gap-up' : 'Gap-up') : (open.pct < -0.5 ? 'Strong gap-down' : 'Gap-down');

  const vix = quote(d, '^INDIAVIX')?.price;
  const risk = vix == null ? 'Moderate' : vix > 20 ? 'High' : vix > 15 ? 'Moderate' : 'Low';
  return { score, bias, confidence, coverage: Math.round(coverage * 100), drivers, levels: lv, open, gapWord, risk, stance: stanceFor(score, lv, risk) };
}

function stanceFor(score, lv, risk) {
  const f = x => (x == null ? '—' : Math.round(x).toLocaleString('en-IN'));
  const size = risk === 'High' ? 'Volatility is high: trade half your usual size and widen stops.' : risk === 'Low' ? 'Volatility is low: moves may be slow; avoid over-trading.' : 'Normal volatility: standard position size.';
  if (!lv) return { call: score >= 12 ? 'Buy on dips' : score <= -12 ? 'Sell on rise' : 'Wait & watch', points: [size] };
  if (score >= 35) return { call: 'Buy on dips', points: [`Look to buy dips towards ${f(lv.s1)} (S1) rather than chasing the open.`, `Upside targets ${f(lv.r1)} → ${f(lv.r2)}.`, `Bias turns invalid below ${f(lv.s2)}.`, size] };
  if (score >= 12) return { call: 'Cautiously long', points: [`Positive tilt above the pivot ${f(lv.p)}; first resistance ${f(lv.r1)}.`, `Prefer quality large-caps; book profits near ${f(lv.r1)}.`, `Below ${f(lv.s1)} the bullish tilt fails.`, size] };
  if (score > -12) return { call: 'Range-bound · wait & watch', points: [`Expect a range between ${f(lv.s1)} and ${f(lv.r1)}; pivot ${f(lv.p)}.`, 'Let the first 30 minutes settle before acting.', `A break above ${f(lv.r1)} or below ${f(lv.s1)} decides the day.`, size] };
  if (score > -35) return { call: 'Cautious · sell on rise', points: [`Negative tilt below the pivot ${f(lv.p)}; rallies towards ${f(lv.r1)} may fade.`, `Supports ${f(lv.s1)} → ${f(lv.s2)}.`, 'Avoid fresh aggressive longs until Nifty holds the pivot.', size] };
  return { call: 'Sell on rise / stay defensive', points: [`Rallies towards ${f(lv.p)}–${f(lv.r1)} are selling opportunities.`, `Downside targets ${f(lv.s1)} → ${f(lv.s2)}.`, `Bearish view invalid above ${f(lv.r2)}.`, size] };
}

/** IPO verdict from GMP %, issue type and subscription (if known). */
export function ipoVerdict(ipo) {
  const g = num(ipo.gmpPct), sme = /sme/i.test(ipo.type || ''), sub = num(ipo.subscription);
  if (g == null) return { verdict: 'Watch', tone: 'neutral', reason: 'No grey-market data yet.' };
  let v, tone, reason;
  if (!sme) {
    if (g >= 25) [v, tone, reason] = ['Strong Apply', 'good', `GMP signals ~${g.toFixed(0)}% listing gain.`];
    else if (g >= 10) [v, tone, reason] = ['Apply', 'good', `Healthy GMP (~${g.toFixed(0)}%).`];
    else if (g >= 3) [v, tone, reason] = ['Neutral', 'neutral', `Thin GMP (~${g.toFixed(0)}%); apply only for long-term fundamentals.`];
    else [v, tone, reason] = ['Avoid', 'bad', g < 0 ? 'Grey market expects listing below issue price.' : 'Little or no listing premium.'];
  } else {
    if (g >= 40) [v, tone, reason] = ['Apply (high risk)', 'good', `SME with strong GMP (~${g.toFixed(0)}%). SME lots are large and illiquid.`];
    else if (g >= 15) [v, tone, reason] = ['Neutral', 'neutral', `SME with moderate GMP (~${g.toFixed(0)}%); high risk, big lot size.`];
    else [v, tone, reason] = ['Avoid', 'bad', 'SME issue with weak GMP — high risk.'];
  }
  if (sub != null) {
    reason += ` Subscribed ${sub.toFixed(1)}x.`;
    if (sub >= 50 && tone !== 'bad') reason += ' Very strong demand.';
    if (sub < 1 && tone === 'good') { v = 'Neutral'; tone = 'neutral'; reason += ' Weak demand so far.'; }
  }
  return { verdict: v, tone, reason };
}

export const DISCLAIMER = 'Algorithmic signal from public market data for education only — not investment advice. Markets can move against any model. Do your own research or consult a SEBI-registered adviser.';
