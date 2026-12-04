#!/usr/bin/env node
// Market Pulse — daily multibagger screen.
//   node scripts/market/multibagger.mjs out [--force]
// Candidates: a Screener.in screen (if reachable without login) ∪ a watch-universe of quality small/mid caps.
// Each candidate's Screener page is parsed with the same code the app uses, scored by multibaggerScore()
// (apps/market-pulse/stockmodel.js) and the top names are written to <out>/multibagger.json.
// Runs at most once every 20 h (the previous file is restored from the market-data branch).
import { readFileSync, writeFileSync } from 'node:fs';
import { parseScreener, fundamentals, multibaggerScore } from '../../apps/market-pulse/stockmodel.js';

const OUT = process.argv[2] || 'out', FORCE = process.argv.includes('--force');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'en-IN,en;q=0.9' }, redirect: 'follow' }).catch(e => ({ ok: false, status: e.message }));
    if (r.ok) return { url: r.url, text: await r.text() };
    if (r.status === 404) throw new Error('404');
    await sleep(r.status === 429 ? 8000 * (i + 1) : 2000);
  }
  throw new Error('failed ' + url);
}

try {
  const prev = JSON.parse(readFileSync(`${OUT}/multibagger.json`, 'utf8'));
  if (!FORCE && Date.now() - Date.parse(prev.generatedAt) < 20 * 3600e3) { console.log(`Multibagger screen is fresh (${prev.generatedAt}) — skipping.`); process.exit(0); }
} catch (e) { /* no previous file */ }

// Quality small & mid caps that have historically shown high growth + high return ratios. Re-scored daily on live
// fundamentals, so anything that no longer qualifies simply drops out.
const UNIVERSE = `POLYCAB DIXON KPITTECH PERSISTENT COFORGE TATAELXSI LTTS ASTRAL DEEPAKNTR NAVINFLUOR CLEAN FINEORG ALKYLAMINE GALAXYSURF
APLAPOLLO RATNAMANI KEI CGPOWER SOLARINDS CAMS CDSL BSE MCX ANGELONE IEX KFINTECH INDIAMART AFFLE HAPPSTMNDS TANLA NEWGEN MASTEK ZENSARTECH
AMBER KAYNES SYRMA DATAPATTNS MTARTECH ZENTEC BDL COCHINSHIP GRSE MAZDOCK BIKAJI JYOTHYLAB EMAMILTD RADICO CCL JBCHEPHARM ERIS AJANTPHARM
GRANULES NEULANDLAB POLYMED AAVAS HOMEFIRST CREDITACC MUTHOOTFIN KPIL HGINFRA GPPL SCHAEFFLER TIINDIA ENDURANCE UNOMINDA CRAFTSMAN SONACOMS
GABRIEL PIIND ELECON TRITURBINE GRINDWELL CARBORUNIV THERMAX AIAENG TIMKEN KIRLOSENG PRAJIND GRAVITA POWERINDIA PGEL ETHOSLTD SAFARI CERA
KAJARIACER VGUARD CUMMINSIND SUPREMEIND HBLENGINE TECHNOE WAAREEENER PREMIERENE NETWEB GARFIBRES VINATIORGA ROLEXRINGS SHAILY JASH
ACE ESABINDIA LLOYDSME MANINFRA PRICOLLTD ASTRAMICRO AZAD SANSERA IGIL WABAG ANANDRATHI NUVAMA MOTILALOFS CHOLAHLDNG`.split(/\s+/).filter(Boolean);

const SCREEN = 'Market Capitalization > 300 AND Market Capitalization < 60000 AND Return on capital employed > 20 AND Sales growth 5Years > 15 AND Profit growth 5Years > 18 AND Debt to equity < 0.5 AND Promoter holding > 40';
const candidates = new Map(UNIVERSE.map(s => [s, `/company/${s}/consolidated/`]));
try {
  const r = await get(`https://www.screener.in/screen/raw/?sort=Market+Capitalization&order=desc&source_id=&query=${encodeURIComponent(SCREEN)}&limit=50`, 1);
  const links = [...new Set([...r.text.matchAll(/href="(\/company\/([A-Z0-9&_-]+)\/(?:consolidated\/)?)"/g)].map(m => m[2] + '|' + m[1]))];
  console.log(`Screener screen → ${r.url.includes('login') ? 'login wall' : links.length + ' companies'}`);
  for (const l of links) { const [s, u] = l.split('|'); if (!candidates.has(s)) candidates.set(s, u); }
} catch (e) { console.log('Screener screen unavailable:', e.message); }

console.log(`Scoring ${candidates.size} candidates…`);
const picks = [], rejects = {};
let n = 0;
for (const [sym, url] of candidates) {
  n++;
  try {
    let page;
    try { page = await get('https://www.screener.in' + url); } catch (e) { page = await get(`https://www.screener.in/company/${sym}/`); }
    const sc = parseScreener(page.text), f = fundamentals(sc), m = multibaggerScore(f, sc);
    if (!m.pass) { m.failed.forEach(g => (rejects[g] = (rejects[g] || 0) + 1)); continue; }
    picks.push({
      name: sc.name, symbol: sc.nseSymbol || sym, url: new URL(page.url).pathname, ...m,
      price: f.price, marketCap: f.marketCap, pe: f.pe, roce: f.roce, roe: f.roe, debtToEquity: f.debtToEquity != null ? +f.debtToEquity.toFixed(2) : null,
      salesGrowth5y: f.salesGrowth5y, salesGrowth3y: f.salesGrowth3y, profitGrowth5y: f.profitGrowth5y, profitGrowth3y: f.profitGrowth3y,
      promoter: f.promoter, priceCagr3y: f.priceCagr3y, high52: f.high52, low52: f.low52,
      about: (sc.about || '').slice(0, 220),
    });
  } catch (e) { console.log(`  ${sym}: ${e.message}`); }
  if (n % 20 === 0) console.log(`  …${n}/${candidates.size}, ${picks.length} qualify`);
  await sleep(900);
}
picks.sort((a, b) => b.score - a.score);
const top = picks.slice(0, 20);
console.log(`\n${picks.length} of ${candidates.size} pass the gates. Rejections: ${JSON.stringify(rejects)}`);
top.forEach((p, i) => console.log(`${String(i + 1).padStart(2)}. ${p.name.padEnd(34)} ${String(p.score).padStart(3)} ${p.potential.padEnd(5)} mcap ${Math.round(p.marketCap)} PE ${p.pe} ROCE ${p.roce} PEG ${p.peg} | ${p.why.join('; ')}`));
if (!top.length) { console.error('No picks — keeping the previous file.'); process.exit(0); }
writeFileSync(`${OUT}/multibagger.json`, JSON.stringify({
  generatedAt: new Date().toISOString(), screened: candidates.size, qualified: picks.length, picks: top,
  method: 'Gates: profitable, ₹300–60,000 Cr market cap, ROCE ≥ 15%, debt/equity ≤ 0.8, sales and profit growth ≥ 12%, P/E ≤ 80. Score: growth 35, quality (ROCE/ROE) 25, balance sheet 12, promoters 10, valuation (PEG) 12, runway (size) 6.',
}));
console.log(`Wrote ${OUT}/multibagger.json`);
