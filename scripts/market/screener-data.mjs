#!/usr/bin/env node
// Market Pulse — screener dataset for the in-app stock screener.
//   node scripts/market/screener-data.mjs out [--fund-min=9] [--tech-min=5]
//
// Builds <out>/screener.json: one compact row per Nifty 500 stock with fundamentals (Screener.in page, parsed by
// the same code the app uses) and technicals (Yahoo daily chart). The app evaluates screen queries against it.
//
// Incremental by design: every run refreshes the stalest rows within a time budget, so the scheduled job never
// hammers Screener and a run that is cut short still leaves a complete (slightly older) dataset.
//   fundamentals refresh when older than 20 h, technicals when older than 3 h.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseScreener, fundamentals, sma, rsi } from '../../apps/market-pulse/stockmodel.js';

const OUT = process.argv[2] || 'out';
const arg = (k, d) => +(process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
const FUND_BUDGET = arg('fund-min', 9) * 60e3, TECH_BUDGET = arg('tech-min', 5) * 60e3;
const FUND_TTL = 20 * 3600e3, TECH_TTL = 3 * 3600e3;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const r2 = x => (x == null || !isFinite(x) ? null : Math.round(x * 100) / 100);

async function get(url, type = 'text', tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-IN,en;q=0.9', Accept: type === 'json' ? 'application/json' : 'text/html' }, signal: ctl.signal, redirect: 'follow' });
      if (r.ok) return { url: r.url, body: type === 'json' ? await r.json() : await r.text() };
      last = 'HTTP ' + r.status;
      if (r.status === 404) break;
      await sleep(r.status === 429 ? 10000 * (i + 1) : 1500);
    } catch (e) { last = e.message; await sleep(1500); } finally { clearTimeout(t); }
  }
  throw new Error(last);
}

/* ---------- universe: Nifty 500 (fresh from niftyindices / NSE, else the committed snapshot) ---------- */
function parseList(csv) {
  const lines = csv.trim().split(/\r?\n/), head = lines.shift().split(',').map(s => s.trim().toLowerCase());
  const iN = head.indexOf('company name'), iI = head.indexOf('industry'), iS = head.indexOf('symbol');
  return lines.map(l => l.split(',')).filter(c => c[iS]).map(c => ({ s: c[iS].trim(), n: c[iN].trim(), ind: c[iI]?.trim() || '' }));
}
let universe = [];
for (const u of ['https://www.niftyindices.com/IndexConstituent/ind_nifty500list.csv', 'https://nsearchives.nseindia.com/content/indices/ind_nifty500list.csv']) {
  try { const l = parseList((await get(u, 'text', 1)).body); if (l.length > 400) { universe = l; console.log(`Universe: ${l.length} from ${new URL(u).host}`); break; } } catch (e) { console.log(`Universe ${new URL(u).host}: ${e.message}`); }
}
if (!universe.length) { universe = parseList(readFileSync(new URL('./nifty500.csv', import.meta.url), 'utf8')); console.log(`Universe: ${universe.length} from committed snapshot`); }

/* ---------- previous dataset ---------- */
const COLS = ['s', 'n', 'ind', 'u', 'tf', 'tt',
  'price', 'mcap', 'pe', 'pb', 'roce', 'roe', 'de', 'dy', 'sg3', 'sg5', 'pg3', 'pg5', 'peg', 'prom', 'promChg', 'fii', 'dii', 'eps', 'bv',
  'chg1d', 'r1w', 'r1m', 'r3m', 'r6m', 'r1y', 'rsi', 'dma20', 'dma50', 'dma200', 'h52', 'l52', 'offHigh', 'vol', 'avgVol', 'volRatio', 'atrPct', 'ltp'];
const prev = new Map();
try {
  const j = JSON.parse(readFileSync(`${OUT}/screener.json`, 'utf8'));
  j.rows.forEach(r => { const o = Object.fromEntries(j.cols.map((c, i) => [c, r[i]])); prev.set(o.s, o); });
  console.log(`Previous dataset: ${prev.size} rows (${j.generatedAt})`);
} catch (e) { console.log('No previous dataset'); }
const rows = new Map(universe.map(x => [x.s, { ...(prev.get(x.s) || {}), s: x.s, n: prev.get(x.s)?.n || x.n, ind: x.ind }]));
const now = Date.now();

/* ---------- fundamentals (Screener) ---------- */
let t0 = Date.now(), nf = 0, ff = 0;
const fundQueue = [...rows.values()].filter(r => !r.tf || now - r.tf > FUND_TTL).sort((a, b) => (a.tf || 0) - (b.tf || 0));
console.log(`Fundamentals: ${fundQueue.length} stale`);
for (const r of fundQueue) {
  if (Date.now() - t0 > FUND_BUDGET) break;
  try {
    // Consolidated first; companies without subsidiaries have a blank consolidated page → standalone.
    let page, sc, f;
    for (const path of [`/company/${encodeURIComponent(r.s)}/consolidated/`, `/company/${encodeURIComponent(r.s)}/`]) {
      try { page = await get('https://www.screener.in' + path); } catch (e) { continue; }
      sc = parseScreener(page.body); f = fundamentals(sc);
      if (f.roce != null || f.pe != null || sc.profitLoss) break;
      f = null; await sleep(500);
    }
    if (!f) throw new Error('no data on consolidated or standalone page');
    const g = f.pe != null ? Math.min(f.profitGrowth3y ?? f.profitGrowth5y ?? 0, 50) : 0;
    Object.assign(r, {
      n: sc.name || r.n, u: new URL(page.url).pathname, tf: Date.now(),
      price: r2(f.price), mcap: r2(f.marketCap), pe: r2(f.pe), pb: r2(f.pb), roce: r2(f.roce), roe: r2(f.roe), de: r2(f.debtToEquity), dy: r2(f.divYield),
      sg3: r2(f.salesGrowth3y), sg5: r2(f.salesGrowth5y), pg3: r2(f.profitGrowth3y), pg5: r2(f.profitGrowth5y),
      peg: f.pe != null && g > 0 ? r2(f.pe / g) : null, prom: r2(f.promoter), promChg: r2(f.promoterChg), fii: r2(f.fii), dii: r2(f.dii),
      eps: f.pe ? r2(f.price / f.pe) : null, bv: r2(f.bookValue),
    });
    nf++;
  } catch (e) { ff++; if (ff <= 15) console.log(`  ${r.s}: ${e.message}`); }
  await sleep(700);
}
console.log(`Fundamentals refreshed: ${nf} (${ff} failed) in ${Math.round((Date.now() - t0) / 1000)} s`);

/* ---------- technicals (Yahoo daily, 1y) ---------- */
t0 = Date.now(); let nt = 0, ft = 0;
const techQueue = [...rows.values()].filter(r => !r.tt || now - r.tt > TECH_TTL).sort((a, b) => (a.tt || 0) - (b.tt || 0));
console.log(`Technicals: ${techQueue.length} stale`);
async function tech(r) {
  let j;
  for (const h of ['query1', 'query2']) { try { j = (await get(`https://${h}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(r.s)}.NS?range=1y&interval=1d`, 'json', 1)).body; break; } catch (e) { j = null; } }
  const res = j?.chart?.result?.[0]; if (!res) throw new Error('no chart');
  const q = res.indicators.quote[0], idx = res.timestamp.map((_, i) => i).filter(i => q.close[i] != null);
  const c = idx.map(i => q.close[i]), h = idx.map(i => q.high[i] ?? q.close[i]), l = idx.map(i => q.low[i] ?? q.close[i]), v = idx.map(i => q.volume[i] || 0);
  if (c.length < 30) throw new Error('short history');
  const p = res.meta.regularMarketPrice ?? c.at(-1), back = n => (c.length > n ? (p / c[c.length - 1 - n] - 1) * 100 : null);
  const tr = c.map((_, i) => (i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i]));
  const atr = tr.slice(-14).reduce((s, x) => s + x, 0) / 14;
  const avgVol = v.slice(-21, -1).reduce((s, x) => s + x, 0) / 20;
  const h52 = Math.max(...h), l52 = Math.min(...l);
  Object.assign(r, {
    tt: Date.now(), ltp: r2(p), chg1d: r2(back(1)), r1w: r2(back(5)), r1m: r2(back(21)), r3m: r2(back(63)), r6m: r2(back(126)), r1y: r2(back(c.length - 1)),
    rsi: r2(rsi(c)), dma20: r2(sma(c, 20).at(-1)), dma50: c.length >= 50 ? r2(sma(c, 50).at(-1)) : null, dma200: c.length >= 200 ? r2(sma(c, 200).at(-1)) : null,
    h52: r2(h52), l52: r2(l52), offHigh: r2((1 - p / h52) * 100), vol: v.at(-1), avgVol: Math.round(avgVol), volRatio: avgVol ? r2(v.at(-1) / avgVol) : null, atrPct: r2(atr / p * 100),
  });
}
for (let i = 0; i < techQueue.length; i += 4) {
  if (Date.now() - t0 > TECH_BUDGET) break;
  await Promise.all(techQueue.slice(i, i + 4).map(r => tech(r).then(() => nt++, e => { ft++; if (ft <= 10) console.log(`  ${r.s}: ${e.message}`); })));
  await sleep(250);
}
console.log(`Technicals refreshed: ${nt} (${ft} failed) in ${Math.round((Date.now() - t0) / 1000)} s`);

/* ---------- write ---------- */
const all = [...rows.values()].filter(r => r.tf || r.tt);
writeFileSync(`${OUT}/screener.json`, JSON.stringify({
  generatedAt: new Date().toISOString(), universe: 'Nifty 500', count: all.length,
  withFundamentals: all.filter(r => r.tf).length, withTechnicals: all.filter(r => r.tt).length,
  cols: COLS, rows: all.map(r => COLS.map(c => r[c] ?? null)),
}));
console.log(`Wrote ${OUT}/screener.json — ${all.length} rows (${all.filter(r => r.tf).length} fundamentals, ${all.filter(r => r.tt).length} technicals)`);
