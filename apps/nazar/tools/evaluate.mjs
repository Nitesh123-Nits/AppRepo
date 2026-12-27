// Measures the index on pictures it has never seen: other photos of the same things.   node tools/evaluate.mjs <indexDir>
// Plants use iNaturalist research-grade observations (clean labels). Products and famous places use Commons search results
// held back by the builder, artworks a small fresh search; some of those show something else, so they understate accuracy. Prints recall@1/@5 for several text weights, score cut-offs and the person gate.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import { image, json, kept, pool, commons, commonsSearch } from './net.mjs';
const Core = createRequire(import.meta.url)('../js/core.js');
const dir = process.argv[2] || 'index';
const cat = JSON.parse(readFileSync(`${dir}/catalog.json`)), buf = readFileSync(`${dir}/vectors.bin`), bin = new Int8Array(buf.buffer, buf.byteOffset, buf.length);
const N = cat.items.length, I = bin.subarray(0, N * Core.DIM), T = bin.subarray(N * Core.DIM, 2 * N * Core.DIM), X = bin.subarray(2 * N * Core.DIM), Xn = Core.norms(X, Core.DIM), owner = cat.owner || [], In = Core.norms(I, Core.DIM), Tn = Core.norms(T, Core.DIM);
const processor = await AutoProcessor.from_pretrained(Core.MODEL), vision = await CLIPVisionModelWithProjection.from_pretrained(Core.MODEL, { dtype: Core.DTYPE });
const embed = async b => { const { image_embeds } = await vision(await processor((await RawImage.fromBlob(new Blob([b]))).rgb())); return Core.normalize(Float32Array.from(image_embeds.data)); };
const anchors = cat.anchors.map(a => ({ kind: a.kind, v: Core.normalize(Float32Array.from(a.v)) }));

const used = new Set(existsSync(`${process.env.NAZAR_CACHE}/refs.json`) ? JSON.parse(readFileSync(`${process.env.NAZAR_CACHE}/refs.json`)) : []); // reference photos are never test photos
const cases = await kept(`test-${cat.items.length}-${owner.length}`, async () => { const cases = [];
for (const h of JSON.parse(readFileSync(`${process.env.NAZAR_CACHE}/held.json`))) { const i = cat.items.findIndex(x => x.k === h.kind && x.w === h.wiki); if (i >= 0) cases.push({ i, url: h.url }); }
for (const [kind, PER] of [['plant', 150], ['artwork', 25]]) {
  const idx = cat.items.map((x, i) => i).filter(i => cat.items[i].k === kind), step = Math.max(1, Math.floor(idx.length / PER));
  const got = await pool(idx.filter((_, j) => j % step === 0).slice(0, PER), 2, async i => {
    const x = cat.items[i];
    if (kind === 'plant') { const r = await json(`https://api.inaturalist.org/v1/observations?taxon_id=${x.t}&quality_grade=research&photos=true&photo_license=cc-by,cc-by-nc,cc0&per_page=3&order_by=votes`); const p = r.results.flatMap(o => o.photos).find(p => !x.i.includes(`/${p.id}/`) && ![...used].some(u => u.includes(`/${p.id}/`))); return p && { i, url: p.url.replace('square', 'medium') }; }
    const files = await commonsSearch(kind === 'artwork' ? `"${x.n}" ${x.s}` : `intitle:"${x.n}"`, 6), meta = await commons(files);
    const own = decodeURIComponent(x.u || ''), f = files.find(f => meta.get(f) && !used.has(meta.get(f).img) && !own.endsWith(f.replace(/ /g, '_'))); return f && { i, url: meta.get(f).img };
  });
  cases.push(...got.filter(Boolean)); console.log(kind, got.filter(Boolean).length);
}
return cases; });
const loaded = await pool(cases, 4, async c => ({ ...c, q: await image(c.url) })), rows = [];
for (const c of loaded) if (c) try { rows.push({ i: c.i, v: await embed(c.q) }); } catch { /* unreadable picture */ }
for (const r of rows) { r.one = Core.scan(r.v, I, In); r.a = Core.best(r.one, Core.scan(r.v, X, Xn), owner); r.b = Core.scan(r.v, T, Tn); }
const kinds = cat.items.map(x => x.k), flat = w => ({ place: w, plant: w, artwork: w, product: w });
const setups = { 'one photo, names x1.5': [flat(1.5), 0.25, 'one'], 'photos only': [flat(0), 0.25], 'names x1': [flat(1), 0.25], 'names x2': [flat(2), 0.25] };
for (const p of [0, 0.5, 1]) for (const o of [1.5, 2.5]) for (const mid of [0.23, 0.26, 0.29]) setups[`plants x${p}, rest x${o}, typical ${mid}`] = [{ ...flat(o), plant: p }, mid];
setups['app settings'] = [Core.WEIGHTS, Core.TYPICAL];
const report = {}, score = (r, [w, mid, ref]) => Core.fuse(ref ? r.one : r.a, r.b, kinds, w, mid);
for (const [name, s] of Object.entries(setups)) {
  const line = report[name] = {};
  for (const kind of ['all', ...Core.KINDS]) {
    const set = rows.filter(r => kind === 'all' || kinds[r.i] === kind); let a = 0, b = 0;
    for (const r of set) { const top = Core.topK(score(r, s), 5).map(t => t.i); if (top[0] === r.i) a++; if (top.includes(r.i)) b++; }
    line[kind] = `${(100 * a / set.length).toFixed(0)}/${(100 * b / set.length).toFixed(0)}`;
  }
}
console.log('right first / right in top five, %, on', rows.length, 'pictures'); console.table(report);
// The lead of the best match over the second separates right from wrong far better than the score itself.
for (const name of ['app settings', 'names x2', 'plants x0.5, rest x2.5, typical 0.26']) {
  const best = rows.map(r => { const t = Core.topK(score(r, setups[name]), 2); return { ok: t[0].i === r.i, gap: t[0].s - t[1].s }; });
  console.log(`${name}, right by lead:`, [0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1, 0.15].map(c => { const s = best.filter(b => b.gap >= c); return `>=${c} ${s.length}: ${(100 * s.filter(b => b.ok).length / (s.length || 1)).toFixed(0)}%`; }).join(' | '));
}
// Person gate: ordinary pictures it wrongly stops, and pictures of people it catches.
const stopped = rows.filter(r => Core.isPerson(Core.classify(r.v, anchors)));
console.log(`Person gate wrongly stops ${stopped.length}/${rows.length}:`, stopped.slice(0, 15).map(r => cat.items[r.i].n).join(', '));
const found = await kept('people', async () => (await Promise.all(['selfie', 'portrait photograph man', 'portrait photograph woman', 'group photo people', 'headshot'].map(q => commonsSearch(q, 14)))).flat());
const ps = []; const pm = [...(await commons(found)).values()]; for (const [n, b] of (await pool(pm, 4, v => image(v.img))).entries()) if (b) try { const p = Core.classify(await embed(b), anchors); ps.push(p); if (!Core.isPerson(p)) console.log('  not stopped:', decodeURIComponent(pm[n].src.split('File:')[1]).slice(0, 70), Object.entries(p).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')); } catch { /* unreadable */ }
for (const t of [0.3, 0.4, 0.5, 0.6]) console.log(`person >= ${t}: catches ${ps.filter(p => p.person >= t).length}/${ps.length} pictures found by searching for people, stops ${rows.filter(r => Core.classify(r.v, anchors).person >= t).length}/${rows.length} others`);
