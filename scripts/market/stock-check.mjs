#!/usr/bin/env node
// Self-test for the Market Pulse stock screen: real Screener.in + Yahoo data through the same parser the app uses.
//   node scripts/market/stock-check.mjs RELIANCE TCS
import { parseScreener, fundamentals, technicals, stockVerdict } from '../../apps/market-pulse/stockmodel.js';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const get = async (u, json) => { const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: json ? 'application/json' : 'text/html' } }); if (!r.ok) throw new Error(`HTTP ${r.status} ${u}`); return json ? r.json() : r.text(); };
let fails = 0;
for (const q of process.argv.slice(2).length ? process.argv.slice(2) : ['RELIANCE', 'TCS', 'IRCTC']) {
  try {
    const hits = await get(`https://www.screener.in/api/company/search/?q=${encodeURIComponent(q)}&v=3&fts=1`, true);
    console.log(`\n## ${q} — search: ${hits.slice(0, 3).map(h => `${h.name} ${h.url}`).join(' | ')}`);
    const url = hits[0].url;
    const s = parseScreener(await get('https://www.screener.in' + url));
    const f = fundamentals(s);
    console.log('name:', s.name, '| nse:', s.nseSymbol, '| bse:', s.bseCode);
    console.log('top:', JSON.stringify(s.top));
    console.log('fund:', JSON.stringify(f));
    console.log('tables:', ['quarters', 'profitLoss', 'balance', 'cashflow', 'ratios', 'shareholding'].map(k => `${k}=${s[k] ? Object.keys(s[k].rows).length + 'r/' + s[k].cols.length + 'c' : 'MISSING'}`).join(' '));
    console.log('growth:', JSON.stringify(s.growth)); console.log('pros:', s.pros.length, 'cons:', s.cons.length, '| about:', s.about.slice(0, 80));
    const sym = (s.nseSymbol || q) + '.NS';
    const ch = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=2y&interval=1d`, true);
    const closes = ch.chart.result[0].indicators.quote[0].close;
    const t = technicals(closes); console.log('tech:', JSON.stringify(t));
    const v = stockVerdict(f, t); console.log(`VERDICT ${v.verdict} (${v.score}) ${v.trend} scores=${JSON.stringify(v.scores)}`);
    v.factors.forEach(x => console.log(`   ${x.ok > 0 ? '✓' : x.ok < 0 ? '✗' : '•'} [${x.group}] ${x.label}: ${x.detail}`));
    if (!f.price || !f.roce || !s.quarters) { fails++; console.log('!! missing key fields'); }
  } catch (e) { fails++; console.log(`!! ${q}: ${e.message}`); }
}
process.exit(fails ? 1 : 0);
