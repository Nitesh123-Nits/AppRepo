// Market Pulse — screen query language (Screener.in style), evaluated on the phone.
//   ROCE > 20 AND Sales growth 5Y > 15 AND (PEG < 1.5 OR Debt to equity < 0.1)
//   Current price > DMA 200 AND DMA 50 > DMA 200 AND RSI < 60
//   Current price > 1.02 * DMA 20
// Supports AND / OR (AND binds tighter), parentheses, + - * /, and > < >= <= = !=.
// A row with a missing value for any field in a comparison simply doesn't match it.

export const FIELDS = [
  // key, label, aliases, unit, decimals, group, description
  ['ltp', 'Current price', ['price', 'ltp', 'cmp', 'close'], '₹', 2, 'Price', 'Last traded price'],
  ['chg1d', 'Change 1D', ['change', 'change %', 'day change', 'return 1d'], '%', 2, 'Price', 'Change vs previous close'],
  ['r1w', 'Return 1W', ['return 1 week', '1w return'], '%', 1, 'Price', ''],
  ['r1m', 'Return 1M', ['return 1 month', '1m return'], '%', 1, 'Price', ''],
  ['r3m', 'Return 3M', ['return 3 months', '3m return'], '%', 1, 'Price', ''],
  ['r6m', 'Return 6M', ['return 6 months', '6m return'], '%', 1, 'Price', ''],
  ['r1y', 'Return 1Y', ['return 1 year', '1y return'], '%', 1, 'Price', ''],
  ['h52', '52W high', ['high 52w', '52 week high'], '₹', 0, 'Price', ''],
  ['l52', '52W low', ['low 52w', '52 week low'], '₹', 0, 'Price', ''],
  ['offHigh', 'Distance from 52W high', ['off high', 'below 52w high', 'from 52w high'], '%', 1, 'Price', '% below the 52-week high (0 = at the high)'],
  ['rsi', 'RSI', ['rsi 14', 'rsi(14)'], '', 0, 'Technical', '14-day RSI: < 30 oversold, > 70 overbought'],
  ['dma20', 'DMA 20', ['sma 20', '20 dma', 'dma20'], '₹', 0, 'Technical', '20-day moving average'],
  ['dma50', 'DMA 50', ['sma 50', '50 dma', 'dma50'], '₹', 0, 'Technical', '50-day moving average'],
  ['dma200', 'DMA 200', ['sma 200', '200 dma', 'dma200'], '₹', 0, 'Technical', '200-day moving average'],
  ['volRatio', 'Volume ratio', ['relative volume', 'rvol', 'volume / avg volume'], 'x', 2, 'Technical', 'Last session volume ÷ 20-day average'],
  ['vol', 'Volume', ['last volume'], '', 0, 'Technical', 'Shares traded last session'],
  ['avgVol', 'Average volume', ['avg volume', 'volume 20d avg'], '', 0, 'Technical', '20-day average volume'],
  ['atrPct', 'ATR %', ['atr', 'volatility'], '%', 2, 'Technical', 'Average true range (14d) as % of price — typical daily move'],
  ['mcap', 'Market cap', ['market capitalization', 'market capitalisation', 'mcap'], 'Cr', 0, 'Valuation', '₹ crore'],
  ['pe', 'P/E', ['pe', 'price to earning', 'stock p/e', 'pe ratio'], 'x', 1, 'Valuation', ''],
  ['pb', 'P/B', ['pb', 'price to book', 'price to book value'], 'x', 1, 'Valuation', ''],
  ['peg', 'PEG', ['peg ratio'], 'x', 2, 'Valuation', 'P/E ÷ 3-year profit growth (growth capped at 50%)'],
  ['dy', 'Dividend yield', ['dividend', 'yield'], '%', 2, 'Valuation', ''],
  ['eps', 'EPS', ['earnings per share'], '₹', 1, 'Valuation', 'Trailing EPS'],
  ['bv', 'Book value', ['book value per share'], '₹', 0, 'Valuation', ''],
  ['roce', 'ROCE', ['return on capital employed'], '%', 1, 'Quality', ''],
  ['roe', 'ROE', ['return on equity'], '%', 1, 'Quality', ''],
  ['de', 'Debt to equity', ['debt / equity', 'd/e', 'de'], 'x', 2, 'Quality', ''],
  ['sg3', 'Sales growth 3Y', ['sales growth 3years', 'sales growth 3 years', 'revenue growth 3y'], '%', 1, 'Growth', 'Compounded'],
  ['sg5', 'Sales growth 5Y', ['sales growth 5years', 'sales growth 5 years', 'revenue growth 5y'], '%', 1, 'Growth', 'Compounded'],
  ['pg3', 'Profit growth 3Y', ['profit growth 3years', 'profit growth 3 years'], '%', 1, 'Growth', 'Compounded'],
  ['pg5', 'Profit growth 5Y', ['profit growth 5years', 'profit growth 5 years'], '%', 1, 'Growth', 'Compounded'],
  ['prom', 'Promoter holding', ['promoter', 'promoters'], '%', 1, 'Ownership', ''],
  ['promChg', 'Change in promoter holding', ['promoter change', 'change in promoter holding 1y'], '%', 2, 'Ownership', 'Percentage points, last 4 quarters'],
  ['fii', 'FII holding', ['fii', 'fiis'], '%', 1, 'Ownership', ''],
  ['dii', 'DII holding', ['dii', 'diis'], '%', 1, 'Ownership', ''],
].map(([k, label, aliases, unit, d, group, desc]) => ({ k, label, aliases, unit, d, group, desc }));
export const FIELD = Object.fromEntries(FIELDS.map(f => [f.k, f]));

const NAMES = FIELDS.flatMap(f => [f.label, ...f.aliases].map(a => [a.toLowerCase(), f.k])).sort((a, b) => b[0].length - a[0].length);

function tokenize(src) {
  const s = src.toLowerCase(), out = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    const at = i;
    let m;
    if ((m = s.slice(i).match(/^(\d+(?:\.\d+)?|\.\d+)/))) { out.push({ t: 'num', v: +m[1], at }); i += m[1].length; continue; }
    if ((m = s.slice(i).match(/^(>=|<=|!=|==|<>|&&|\|\||[><=+\-*/()])/))) {
      const v = { '==': '=', '<>': '!=', '&&': 'and', '||': 'or' }[m[1]] || m[1];
      out.push({ t: v === 'and' || v === 'or' ? 'kw' : 'op', v, at }); i += m[1].length; continue;
    }
    if ((m = s.slice(i).match(/^(and|or)(?![a-z0-9])/))) { out.push({ t: 'kw', v: m[1], at }); i += m[1].length; continue; }
    const hit = NAMES.find(([name]) => s.startsWith(name, i) && !/[a-z0-9]/.test(s[i + name.length] || ''));
    if (hit) { out.push({ t: 'field', v: hit[1], at }); i += hit[0].length; continue; }
    const word = s.slice(i).match(/^[a-z0-9%/ ]*?(?=\s*(?:>=|<=|!=|[><=]|\band\b|\bor\b|$))/)?.[0]?.trim() || s.slice(i, i + 12);
    throw new QueryError(`Unknown field “${src.substr(i, word.length || 1).trim()}”`, at);
  }
  return out;
}

export class QueryError extends Error { constructor(msg, at) { super(msg); this.at = at; } }

/** Compile a query string. Returns { test(row) → bool, fields: Set<key> }. Throws QueryError with a friendly message. */
export function compile(src) {
  if (!String(src || '').trim()) throw new QueryError('Write at least one condition, e.g. ROCE > 20', 0);
  const toks = tokenize(src), fields = new Set();
  let p = 0;
  const peek = () => toks[p], next = () => toks[p++];
  const expectOp = v => { const t = next(); if (!t || t.v !== v) throw new QueryError(`Expected “${v}”`, t?.at ?? src.length); };

  const factor = () => {
    const t = next();
    if (!t) throw new QueryError('Query ends too early', src.length);
    if (t.t === 'num') return () => t.v;
    if (t.t === 'field') { fields.add(t.v); return r => r[t.v]; }
    if (t.v === '-') { const f = factor(); return r => { const x = f(r); return x == null ? null : -x; }; }
    if (t.v === '(') { const e = expr(); expectOp(')'); return e; }
    throw new QueryError(`Unexpected “${t.v}”`, t.at);
  };
  const bin = (a, b, fn) => r => { const x = a(r), y = b(r); return x == null || y == null ? null : fn(x, y); };
  const term = () => { let a = factor(); while (peek()?.v === '*' || peek()?.v === '/') { const op = next().v, b = factor(); a = bin(a, b, op === '*' ? (x, y) => x * y : (x, y) => (y === 0 ? null : x / y)); } return a; };
  const expr = () => { let a = term(); while (peek()?.v === '+' || peek()?.v === '-') { const op = next().v, b = term(); a = bin(a, b, op === '+' ? (x, y) => x + y : (x, y) => x - y); } return a; };
  const CMP = { '>': (x, y) => x > y, '<': (x, y) => x < y, '>=': (x, y) => x >= y, '<=': (x, y) => x <= y, '=': (x, y) => Math.abs(x - y) < 1e-9, '!=': (x, y) => Math.abs(x - y) >= 1e-9 };
  const comparison = () => {
    if (peek()?.v === '(') {                       // try a parenthesised boolean group first
      const save = p, fsave = new Set(fields);
      try { next(); const g = orExpr(); expectOp(')'); if (!peek() || peek().t === 'kw' || peek().v === ')') return g; } catch (e) { /* not a boolean group */ }
      p = save; fields.clear(); fsave.forEach(f => fields.add(f));
    }
    const a = expr(), t = next();
    if (!t || !CMP[t.v]) throw new QueryError(t ? `Expected a comparison (> < >= <= =) before “${t.v}”` : 'Each condition needs a comparison, e.g. P/E < 25', t?.at ?? src.length);
    const b = expr(), fn = CMP[t.v];
    return r => { const x = a(r), y = b(r); return x != null && y != null && isFinite(x) && isFinite(y) && fn(x, y); };
  };
  const andExpr = () => { let a = comparison(); while (peek()?.v === 'and') { next(); const b = comparison(), l = a; a = r => l(r) && b(r); } return a; };
  const orExpr = () => { let a = andExpr(); while (peek()?.v === 'or') { next(); const b = andExpr(), l = a; a = r => l(r) || b(r); } return a; };

  const test = orExpr();
  if (p < toks.length) throw new QueryError(`Unexpected “${toks[p].v}” — join conditions with AND / OR`, toks[p].at);
  return { test, fields };
}

/* ---------------- preset screens ---------------- */
export const PRESETS = [
  { id: 'multibagger', icon: '💎', name: 'Multibagger potential', horizon: 'Long term · 3–5 yrs', color: '#a78bfa',
    desc: 'Small & mid caps compounding fast at high returns on capital, low debt, promoters in control, not overpriced.',
    q: 'Market cap > 500 AND Market cap < 40000 AND ROCE > 20 AND Sales growth 5Y > 15 AND Profit growth 5Y > 18 AND Debt to equity < 0.5 AND Promoter holding > 45 AND PEG < 1.8',
    sort: 'pg5', cols: ['sg5', 'pg5', 'roce', 'peg'] },
  { id: 'compounders', icon: '🏛️', name: 'Quality compounders', horizon: 'Long term · 5+ yrs', color: '#22d3ee',
    desc: 'Established leaders with consistently high ROCE/ROE, steady growth and clean balance sheets.',
    q: 'Market cap > 10000 AND ROCE > 20 AND ROE > 18 AND Sales growth 5Y > 10 AND Profit growth 5Y > 12 AND Debt to equity < 0.3',
    sort: 'roce', cols: ['roce', 'roe', 'pg5', 'pe'] },
  { id: 'value', icon: '🏷️', name: 'Value picks', horizon: 'Long term · 2–3 yrs', color: '#f59e0b',
    desc: 'Profitable, reasonably growing businesses trading at low multiples.',
    q: 'P/E > 0 AND P/E < 15 AND P/B < 2.5 AND ROE > 12 AND Debt to equity < 1 AND Profit growth 3Y > 5',
    sort: 'pe', dir: 'asc', cols: ['pe', 'pb', 'roe', 'dy'] },
  { id: 'growth', icon: '🚀', name: 'High growth', horizon: 'Medium term · 1–2 yrs', color: '#22c55e',
    desc: 'Fastest-growing sales and profits over 3 years with healthy returns on capital.',
    q: 'Sales growth 3Y > 25 AND Profit growth 3Y > 30 AND ROCE > 15 AND Debt to equity < 1',
    sort: 'pg3', cols: ['sg3', 'pg3', 'roce', 'pe'] },
  { id: 'dividend', icon: '💰', name: 'Dividend income', horizon: 'Long term · income', color: '#10b981',
    desc: 'High dividend yield backed by real profitability and manageable debt.',
    q: 'Dividend yield > 2.5 AND ROE > 12 AND Debt to equity < 1 AND P/E > 0',
    sort: 'dy', cols: ['dy', 'roe', 'pe', 'de'] },
  { id: 'swing', icon: '🌊', name: 'Swing: pullback in uptrend', horizon: 'Swing · 2–8 weeks', color: '#38bdf8',
    desc: 'Strong stocks above their 50 & 200-day averages that have cooled off — RSI back to 40–60.',
    q: 'Current price > DMA 200 AND DMA 50 > DMA 200 AND Current price > DMA 50 * 0.97 AND RSI > 40 AND RSI < 58 AND Return 1M < 3 AND ROCE > 12',
    sort: 'r6m', cols: ['rsi', 'r1m', 'r6m', 'offHigh'] },
  { id: 'momentum', icon: '⚡', name: 'Short-term momentum', horizon: 'Short term · 1–4 weeks', color: '#f43f5e',
    desc: 'Leaders in a strong run with rising participation, not yet extremely overbought.',
    q: 'Return 1M > 8 AND Return 3M > 15 AND Current price > DMA 20 AND DMA 20 > DMA 50 AND Volume ratio > 1.1 AND RSI < 78',
    sort: 'r1m', cols: ['r1m', 'r3m', 'rsi', 'volRatio'] },
  { id: 'breakout', icon: '📈', name: '52-week high breakout', horizon: 'Swing · 1–6 weeks', color: '#eab308',
    desc: 'At or within 3% of the 52-week high, on above-average volume.',
    q: 'Distance from 52W high < 3 AND Volume ratio > 1.3 AND Current price > DMA 50 AND Market cap > 1000',
    sort: 'volRatio', cols: ['offHigh', 'volRatio', 'r1m', 'rsi'] },
  { id: 'intraday', icon: '⏱️', name: 'Intraday watchlist', horizon: 'Intraday · next session', color: '#fb923c',
    desc: 'Liquid stocks that moved big on heavy volume last session with wide daily ranges — candidates to watch at the open.',
    q: '(Change 1D > 2.5 OR Change 1D < -2.5) AND Volume ratio > 1.8 AND ATR % > 2 AND Average volume > 300000 AND Market cap > 2000',
    sort: 'volRatio', cols: ['chg1d', 'volRatio', 'atrPct', 'rsi'] },
  { id: 'oversold', icon: '🔄', name: 'Oversold quality', horizon: 'Swing · 2–6 weeks', color: '#818cf8',
    desc: 'Fundamentally strong companies that have been sold down — RSI under 35 — possible bounce.',
    q: 'RSI < 35 AND ROCE > 15 AND Debt to equity < 0.8 AND Profit growth 3Y > 10',
    sort: 'rsi', dir: 'asc', cols: ['rsi', 'r1m', 'offHigh', 'roce'] },
  { id: 'debtfree', icon: '🛡️', name: 'Debt-free & cash rich', horizon: 'Long term · defensive', color: '#94a3b8',
    desc: 'Almost no debt, high return ratios and promoter skin in the game.',
    q: 'Debt to equity < 0.05 AND ROCE > 18 AND ROE > 15 AND Promoter holding > 50',
    sort: 'roce', cols: ['de', 'roce', 'roe', 'prom'] },
  { id: 'insider', icon: '🧲', name: 'Promoters buying', horizon: 'Medium term', color: '#14b8a6',
    desc: 'Promoters raised their stake over the last year while the business stays profitable.',
    q: 'Change in promoter holding > 1 AND ROE > 10 AND P/E > 0',
    sort: 'promChg', cols: ['promChg', 'prom', 'roe', 'pe'] },
];

/** Run a compiled screen over dataset rows → sorted matches. */
export function runScreen(rows, compiled, sortKey, dir = 'desc') {
  const m = rows.filter(r => { try { return compiled.test(r); } catch (e) { return false; } });
  const k = sortKey, sgn = dir === 'asc' ? 1 : -1;
  return m.sort((a, b) => (a[k] == null) - (b[k] == null) || sgn * ((a[k] ?? 0) - (b[k] ?? 0)));
}
