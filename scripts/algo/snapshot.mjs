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
for (const sym of all) {
  const entry = { tfs: [] };
  for (const [tf, range] of Object.entries(U.SNAPSHOT_TF)) {
    try {
      const { meta, bars } = await chart(sym, U.TF[tf].iv, range);
      writeFileSync(`${OUT}/c/${U.fileKey(sym)}_${tf}.json`, JSON.stringify({ sym, tf, at: Date.now(), ...bars }));
      entry.tfs.push(tf);
      // previous close = the daily bar before the latest one (chartPreviousClose is the close before the whole 10y range)
      if (tf === '1d') Object.assign(entry, { ltp: meta.regularMarketPrice ?? bars.c.at(-1), prev: bars.c.at(-2), high: meta.regularMarketDayHigh, low: meta.regularMarketDayLow, at: meta.regularMarketTime });
      ok++;
    } catch (e) { fail++; console.log(`  ${sym} ${tf}: ${e.message}`); }
    await new Promise(s => setTimeout(s, 150));
  }
  if (entry.tfs.length) index.symbols[sym] = entry;
}
writeFileSync(`${OUT}/index.json`, JSON.stringify(index));
console.log(`AlgoDesk snapshot: ${ok} series ok, ${fail} failed, ${Object.keys(index.symbols).length}/${all.length} symbols`);
if (ok === 0) process.exit(1);
