// Market Pulse — stock analysis: Screener.in page parsing, technical indicators and the verdict model.
// Pure functions (no DOM), shared by the app and scripts/market/stock-check.mjs (CI self-test).
// Educational signal from public data — not investment advice.

/* ------------------------------------------------------------------ helpers */
const decode = s => String(s ?? '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
export const text = h => decode(String(h ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
export const num = s => { if (s == null) return null; const m = String(s).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; };
const last = (a, k = 1) => (a && a.length >= k ? a[a.length - k] : null);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ------------------------------------------------------------------ Screener.in parsing */
function parseTable(html) {
  if (!html) return null;
  const rows = (html.match(/<tr[\s\S]*?<\/tr>/gi) || []).map(r => (r.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/gi) || []).map(text));
  if (rows.length < 2) return null;
  const head = rows[0].slice(1);
  const out = { cols: head, rows: {} };
  for (const r of rows.slice(1)) {
    const k = (r[0] || '').replace(/\s*\+\s*$/, '').trim();
    if (k) out.rows[k] = r.slice(1).map(num);
  }
  return out;
}
const section = (html, id) => (html.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`, 'i')) || [])[0] || '';
const firstTable = h => (h.match(/<table[^>]*class="[^"]*data-table[^"]*"[\s\S]*?<\/table>/i) || h.match(/<table[\s\S]*?<\/table>/i) || [])[0];

export function parseScreener(html) {
  const top = {};
  const topBlock = (html.match(/<ul[^>]*id="top-ratios"[\s\S]*?<\/ul>/i) || [])[0] || '';
  for (const li of topBlock.match(/<li[\s\S]*?<\/li>/gi) || []) {
    const name = text((li.match(/<span[^>]*class="name"[^>]*>([\s\S]*?)<\/span>/i) || [])[1]);
    const val = text((li.match(/<span[^>]*class="[^"]*value[^"]*"[^>]*>([\s\S]*?)<\/span>\s*$/i) || li.match(/<span[^>]*class="[^"]*value[^"]*"[^>]*>([\s\S]*)<\/span>/i) || [])[1]);
    if (name) top[name] = val;
  }
  const name = text((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1]);
  const about = text((html.match(/<div[^>]*class="[^"]*about[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || [])[1]).slice(0, 700);
  const list = cls => ((html.match(new RegExp(`<div[^>]*class="[^"]*\\b${cls}\\b[^"]*"[^>]*>[\\s\\S]*?<ul>([\\s\\S]*?)</ul>`, 'i')) || [])[1] || '').match(/<li[\s\S]*?<\/li>/gi)?.map(text) || [];
  const pl = section(html, 'profit-loss');
  const growth = {};
  for (const t of pl.match(/<table[^>]*class="[^"]*ranges-table[^"]*"[\s\S]*?<\/table>/gi) || []) {
    const title = text((t.match(/<th[^>]*>([\s\S]*?)<\/th>/i) || [])[1]);
    const g = {};
    for (const r of t.match(/<tr[\s\S]*?<\/tr>/gi) || []) { const c = (r.match(/<td[^>]*>[\s\S]*?<\/td>/gi) || []).map(text); if (c.length === 2) g[c[0].replace(':', '').trim()] = num(c[1]); }
    if (title) growth[title] = g;
  }
  const peers = (html.match(/Industry P\/?E[^<]*<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>/i) || [])[1];
  return {
    name, about, top,
    pros: list('pros'), cons: list('cons'),
    quarters: parseTable(firstTable(section(html, 'quarters'))),
    profitLoss: parseTable(firstTable(pl)),
    balance: parseTable(firstTable(section(html, 'balance-sheet'))),
    cashflow: parseTable(firstTable(section(html, 'cash-flow'))),
    ratios: parseTable(firstTable(section(html, 'ratios'))),
    shareholding: parseTable(firstTable(section(html, 'shareholding'))),
    growth, industryPE: num(peers),
    companyId: (html.match(/data-company-id="(\d+)"/i) || [])[1] || null,
    bseCode: (html.match(/bseindia\.com\/[^"']*?\/(\d{6})\//i) || [])[1] || null,
    nseSymbol: (html.match(/nseindia\.com\/get-quotes\/equity\?symbol=([A-Z0-9&\-]+)/i) || [])[1] || null,
  };
}

/** Pull the key numbers out of a parsed Screener page into a flat object. */
export function fundamentals(s) {
  const t = s.top || {}, g = k => num(t[k]);
  const hl = String(t['High / Low'] || '').split('/').map(num);
  const row = (tbl, re) => { if (!tbl) return null; const k = Object.keys(tbl.rows).find(x => re.test(x)); return k ? tbl.rows[k] : null; };
  const borrow = last(row(s.balance, /^borrowings/i)), eq = last(row(s.balance, /^equity capital/i)), res = last(row(s.balance, /^reserves/i));
  const gr = (title, period) => { const k = Object.keys(s.growth || {}).find(x => new RegExp(title, 'i').test(x)); return k ? s.growth[k][Object.keys(s.growth[k]).find(p => new RegExp(period, 'i').test(p))] ?? null : null; };
  const sh = s.shareholding, prom = row(sh, /^promoters/i), fii = row(sh, /^fiis/i), dii = row(sh, /^diis/i), pub = row(sh, /^public/i);
  const np = row(s.profitLoss, /^net profit/i), sales = row(s.profitLoss, /^(sales|revenue)/i);
  const price = g('Current Price'), pe = g('Stock P/E'), bv = g('Book Value');
  return {
    marketCap: g('Market Cap'), price, high52: hl[0] ?? null, low52: hl[1] ?? null, pe, bookValue: bv, pb: price && bv ? price / bv : null,
    divYield: g('Dividend Yield'), roce: g('ROCE'), roe: g('ROE'), faceValue: g('Face Value'), industryPE: s.industryPE,
    debtToEquity: borrow != null && eq != null ? borrow / ((eq || 0) + (res || 0) || 1) : null,
    salesGrowth3y: gr('sales growth', '3 years'), salesGrowth5y: gr('sales growth', '5 years'),
    profitGrowth3y: gr('profit growth', '3 years'), profitGrowth5y: gr('profit growth', '5 years'),
    priceCagr3y: gr('stock price cagr', '3 years'), roe3y: gr('return on equity', '3 years'),
    promoter: last(prom), promoterChg: prom && prom.length > 4 ? last(prom) - prom[prom.length - 5] : null,
    fii: last(fii), dii: last(dii), public: last(pub),
    lastProfit: last(np), profitTrend: np && np.length >= 4 ? last(np) - np[np.length - 4] : null, lastSales: last(sales),
  };
}

/** Screener chart API → { t: [ms], c: [close], v: [volume] }  (fallback when Yahoo is rate-limited) */
export function parseScreenerChart(j) {
  const ds = j?.datasets || [], price = ds.find(d => /price/i.test(d.metric)), vol = ds.find(d => /volume/i.test(d.metric));
  if (!price) return null;
  const vmap = new Map((vol?.values || []).map(v => [v[0], +v[1]]));
  const vals = price.values.filter(v => v[1] != null);
  return { t: vals.map(v => Date.parse(v[0])), c: vals.map(v => +v[1]), v: vals.map(v => vmap.get(v[0]) ?? null), source: 'Screener' };
}

/* ------------------------------------------------------------------ technical indicators */
export const sma = (a, n) => a.map((_, i) => (i + 1 < n ? null : a.slice(i + 1 - n, i + 1).reduce((s, x) => s + x, 0) / n));
export function ema(a, n) { const k = 2 / (n + 1); let e = null; return a.map((x, i) => (e = i === 0 ? x : x * k + e * (1 - k))); }
export function rsi(a, n = 14) {
  if (a.length <= n) return null;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = a[i] - a[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n;
  for (let i = n + 1; i < a.length; i++) { const d = a[i] - a[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; }
  return l === 0 ? 100 : 100 - 100 / (1 + g / l);
}
export function technicals(closes) {
  const c = closes.filter(x => x != null && isFinite(x));
  if (c.length < 30) return null;
  const p = last(c), s20 = last(sma(c, 20)), s50 = c.length >= 50 ? last(sma(c, 50)) : null, s200 = c.length >= 200 ? last(sma(c, 200)) : null;
  const m = ema(c, 12).map((x, i) => x - ema(c, 26)[i]), sig = ema(m, 9);
  const hi = Math.max(...c.slice(-252)), lo = Math.min(...c.slice(-252));
  const ret = d => (c.length > d ? (p / c[c.length - 1 - d] - 1) * 100 : null);
  return { price: p, sma20: s20, sma50: s50, sma200: s200, rsi: rsi(c), macd: last(m), macdSignal: last(sig), pos52: hi > lo ? (p - lo) / (hi - lo) * 100 : null, hi52: hi, lo52: lo,
    ret1m: ret(21), ret6m: ret(126), ret1y: ret(252) };
}

/* ------------------------------------------------------------------ verdict */
export function stockVerdict(f, t) {
  const factors = [];
  const add = (group, label, ok, detail, w = 1) => factors.push({ group, label, ok, detail, w });
  const pct = x => (x == null ? '—' : x.toFixed(1) + '%');
  if (f) {
    if (f.roce != null) add('Quality', 'ROCE', f.roce >= 15 ? 1 : f.roce >= 10 ? 0 : -1, `${pct(f.roce)} (≥15% good)`, 1.2);
    if (f.roe != null) add('Quality', 'ROE', f.roe >= 15 ? 1 : f.roe >= 10 ? 0 : -1, `${pct(f.roe)} (≥15% good)`, 1.2);
    if (f.debtToEquity != null) add('Quality', 'Debt / equity', f.debtToEquity <= 0.5 ? 1 : f.debtToEquity <= 1.2 ? 0 : -1, `${f.debtToEquity.toFixed(2)} (≤0.5 comfortable)`);
    if (f.salesGrowth3y != null) add('Growth', 'Sales growth (3y)', f.salesGrowth3y >= 12 ? 1 : f.salesGrowth3y >= 6 ? 0 : -1, pct(f.salesGrowth3y));
    if (f.profitGrowth3y != null) add('Growth', 'Profit growth (3y)', f.profitGrowth3y >= 15 ? 1 : f.profitGrowth3y >= 5 ? 0 : -1, pct(f.profitGrowth3y), 1.2);
    if (f.profitTrend != null) add('Growth', 'Latest profit vs 3 yrs ago', f.profitTrend > 0 ? 1 : -1, f.profitTrend > 0 ? 'higher' : 'lower', 0.6);
    if (f.promoter != null) add('Ownership', 'Promoter holding', f.promoter >= 50 ? 1 : f.promoter >= 30 ? 0 : -0.5, `${pct(f.promoter)}${f.promoterChg != null ? ` (${f.promoterChg >= 0 ? '+' : ''}${f.promoterChg.toFixed(1)} pts / yr)` : ''}`, 0.6);
    if (f.promoterChg != null && f.promoterChg < -2) add('Ownership', 'Promoters selling', -1, `${f.promoterChg.toFixed(1)} pts in a year`, 0.8);
    if (f.pe != null && f.pe > 0) {
      const ref = f.industryPE || 25, rel = f.pe / ref;
      add('Valuation', 'P/E', rel <= 0.9 ? 1 : rel <= 1.4 ? 0 : -1, `${f.pe.toFixed(1)} vs ${f.industryPE ? 'industry ' + f.industryPE.toFixed(1) : 'market ~25'}`, 1.2);
      if (f.profitGrowth3y > 0) { const peg = f.pe / f.profitGrowth3y; add('Valuation', 'PEG (P/E ÷ growth)', peg <= 1.2 ? 1 : peg <= 2.2 ? 0 : -1, peg.toFixed(2)); }
    } else if (f.pe != null || f.lastProfit < 0) add('Valuation', 'Earnings', -1, 'loss-making / no P/E', 1.2);
  }
  let trend = 'Sideways';
  if (t) {
    if (t.sma50 && t.sma200) {
      const up = t.price > t.sma50 && t.sma50 > t.sma200, down = t.price < t.sma50 && t.sma50 < t.sma200;
      trend = up ? 'Uptrend' : down ? 'Downtrend' : 'Sideways';
      add('Technical', 'Trend (50/200-day avg)', up ? 1 : down ? -1 : 0, trend, 1.4);
    } else if (t.sma50) { trend = t.price > t.sma50 ? 'Uptrend' : 'Downtrend'; add('Technical', 'Price vs 50-day avg', t.price > t.sma50 ? 1 : -1, trend); }
    if (t.rsi != null) add('Technical', 'RSI (14)', t.rsi > 75 ? -0.5 : t.rsi >= 45 ? 1 : t.rsi < 30 ? 0 : -0.5, `${t.rsi.toFixed(0)} ${t.rsi > 70 ? '(overbought)' : t.rsi < 30 ? '(oversold)' : ''}`.trim(), 0.8);
    if (t.macd != null) add('Technical', 'MACD', t.macd > t.macdSignal ? 1 : -1, t.macd > t.macdSignal ? 'bullish crossover' : 'bearish', 0.7);
    if (t.pos52 != null) add('Technical', '52-week range', t.pos52 >= 60 ? 1 : t.pos52 >= 30 ? 0 : -1, `${t.pos52.toFixed(0)}% of range`, 0.6);
  }
  const groupScore = g => { const xs = factors.filter(x => x.group === g || (Array.isArray(g) && g.includes(x.group))); const w = xs.reduce((s, x) => s + x.w, 0); return w ? xs.reduce((s, x) => s + x.ok * x.w, 0) / w : null; };
  const fund = groupScore(['Quality', 'Growth', 'Ownership']), val = groupScore('Valuation'), tech = groupScore('Technical');
  const parts = [[fund, 0.45], [val, 0.2], [tech, 0.35]].filter(([v]) => v != null);
  const wsum = parts.reduce((s, [, w]) => s + w, 0);
  const score = wsum ? Math.round((parts.reduce((s, [v, w]) => s + v * w, 0) / wsum + 1) * 50) : 50;
  const verdict = score >= 70 ? 'Buy' : score >= 58 ? 'Accumulate' : score >= 45 ? 'Neutral' : 'Avoid';
  const note = verdict === 'Buy' ? (trend === 'Uptrend' ? 'Strong business in an uptrend.' : 'Strong business; wait for the trend to turn up before buying big.')
    : verdict === 'Accumulate' ? 'Decent on balance — buy gradually on dips rather than all at once.'
    : verdict === 'Neutral' ? (trend === 'Sideways' ? 'Mixed signals and a sideways chart — hold if you own it, wait if you don\'t.' : 'Mixed signals — no clear edge right now.')
    : 'Weak on several counts — avoid or wait for improvement.';
  const toPct = v => (v == null ? null : Math.round((v + 1) * 50));
  return { score, verdict, trend, note, scores: { fundamentals: toPct(fund), valuation: toPct(val), technicals: toPct(tech) }, factors };
}
