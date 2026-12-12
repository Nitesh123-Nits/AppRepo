// AlgoDesk candle snapshot for the WEB version (browsers can't call Yahoo because of CORS; the Android app can).
// Writes <out>/c/<SYMBOL>_<tf>.json (compact column arrays) and <out>/index.json (latest price per symbol).
// Usage: node scripts/algo/snapshot.mjs out
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const U = createRequire(import.meta.url)('../../apps/algo-desk/js/universe.js');
const OUT = process.argv[2] || 'out';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
mkdirSync(`${OUT}/c`, { recursive: true });

async function chart(sym, iv, range) {
  let last;
  for (const h of ['query1', 'query2']) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 25000);
      try {
        const r = await fetch(`https://${h}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(U.yahoo(sym))}?range=${range}&interval=${iv}&includePrePost=false`,
          { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctl.signal });
        if (r.status === 429) { await new Promise(s => setTimeout(s, 3000)); throw new Error('HTTP 429'); }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json(), res = j.chart?.result?.[0];
        if (!res?.timestamp) throw new Error(j.chart?.error?.description || 'no data');
        const q = res.indicators.quote[0], o = { t: [], o: [], h: [], l: [], c: [], v: [] };
        const rd = x => Math.round(x * 100) / 100;
        res.timestamp.forEach((t, i) => {
          if (q.close[i] == null || q.open[i] == null) return;
          o.t.push(t); o.o.push(rd(q.open[i])); o.h.push(rd(q.high[i])); o.l.push(rd(q.low[i])); o.c.push(rd(q.close[i])); o.v.push(q.volume[i] || 0);
        });
        return { meta: res.meta, bars: o };
      } catch (e) { last = e; } finally { clearTimeout(timer); }
    }
  }
  throw last;
}

const index = { generatedAt: new Date().toISOString(), source: 'Yahoo Finance (delayed)', tfs: Object.keys(U.SNAPSHOT_TF), symbols: {} };
const all = [...U.INDICES, ...U.STOCKS].map(([s]) => s);
let ok = 0, fail = 0;
const istDay = t => new Date(t * 1000 + 330 * 60000).toISOString().slice(0, 10);
for (const sym of all) {
  const entry = { tfs: [] }; let five = null;
  for (const [tf, range] of Object.entries(U.SNAPSHOT_TF)) {
    try {
      const { meta, bars } = await chart(sym, U.TF[tf].iv, range);
      if (tf === '5m') five = bars;
      // Yahoo's daily series can lag a session behind the intraday one: rebuild the missing day from 5-minute bars
      if (tf === '1d' && five?.t.length) {
        const lastD = istDay(bars.t.at(-1)), day5 = istDay(five.t.at(-1));
        if (day5 > lastD) {
          const ix = five.t.map((t, i) => i).filter(i => istDay(five.t[i]) === day5);
          bars.t.push(five.t[ix[0]]); bars.o.push(five.o[ix[0]]); bars.h.push(Math.max(...ix.map(i => five.h[i]))); bars.l.push(Math.min(...ix.map(i => five.l[i])));
          bars.c.push(five.c[ix.at(-1)]); bars.v.push(ix.reduce((a, i) => a + five.v[i], 0));
          console.log(`  ${sym}: added ${day5} daily bar from 5m data`);
        }
      }
      writeFileSync(`${OUT}/c/${U.fileKey(sym)}_${tf}.json`, JSON.stringify({ sym, tf, at: Date.now(), ...bars }));
      entry.tfs.push(tf);
      // previous close = the daily bar before the latest one (chartPreviousClose is the close before the whole 10y range)
      if (tf === '1d') Object.assign(entry, { ltp: bars.c.at(-1), prev: bars.c.at(-2), high: meta.regularMarketDayHigh, low: meta.regularMarketDayLow, at: meta.regularMarketTime });
      ok++;
    } catch (e) { fail++; console.log(`  ${sym} ${tf}: ${e.message}`); }
    await new Promise(s => setTimeout(s, 150));
  }
  if (entry.tfs.length) index.symbols[sym] = entry;
}
writeFileSync(`${OUT}/index.json`, JSON.stringify(index));
console.log(`AlgoDesk snapshot: ${ok} series ok, ${fail} failed, ${Object.keys(index.symbols).length}/${all.length} symbols`);
if (ok === 0) process.exit(1);
