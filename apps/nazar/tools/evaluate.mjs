// Measures the index on pictures it has never seen: other photos of the same things.   node tools/evaluate.mjs <indexDir>
// Plants use iNaturalist research-grade observations (clean labels). The rest use Commons search, whose labels are noisy,
// so those numbers understate accuracy. Prints recall@1/@5 for several text weights, score cut-offs and the person gate.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import { image, json, pool, commons, commonsSearch } from './net.mjs';
const Core = createRequire(import.meta.url)('../js/core.js');
const dir = process.argv[2] || 'index', PER = +process.env.PER || 80;
const cat = JSON.parse(readFileSync(`${dir}/catalog.json`)), buf = readFileSync(`${dir}/vectors.bin`), bin = new Int8Array(buf.buffer, buf.byteOffset, buf.length);
const N = cat.items.length, I = bin.subarray(0, N * Core.DIM), T = bin.subarray(N * Core.DIM), In = Core.norms(I, Core.DIM), Tn = Core.norms(T, Core.DIM);
const processor = await AutoProcessor.from_pretrained(Core.MODEL), vision = await CLIPVisionModelWithProjection.from_pretrained(Core.MODEL, { dtype: Core.DTYPE });
const embed = async b => { const { image_embeds } = await vision(await processor((await RawImage.fromBlob(new Blob([b]))).rgb())); return Core.normalize(Float32Array.from(image_embeds.data)); };
const anchors = cat.anchors.map(a => ({ kind: a.kind, v: Core.normalize(Float32Array.from(a.v)) }));

const cases = [];
for (const kind of Core.KINDS) {
  const idx = cat.items.map((x, i) => i).filter(i => cat.items[i].k === kind), step = Math.max(1, Math.floor(idx.length / PER));
  const got = await pool(idx.filter((_, j) => j % step === 0).slice(0, PER), 2, async i => {
    const x = cat.items[i];
    if (kind === 'plant') { const r = await json(`https://api.inaturalist.org/v1/observations?taxon_id=${x.t}&quality_grade=research&photos=true&photo_license=cc-by,cc-by-nc,cc0&per_page=3&order_by=votes`); const p = r.results.flatMap(o => o.photos).find(p => !x.i.includes(`/${p.id}/`)); return p && { i, url: p.url.replace('square', 'medium') }; }
    const files = await commonsSearch(kind === 'artwork' ? `"${x.n}" ${x.s}` : `intitle:"${x.n}"`, 6), meta = await commons(files);
    const own = decodeURIComponent(x.u || ''), f = files.find(f => meta.get(f) && !own.endsWith(f.replace(/ /g, '_'))); return f && { i, url: meta.get(f).img };
  });
  cases.push(...got.filter(Boolean));
}
const loaded = await pool(cases, 4, async c => ({ ...c, q: await image(c.url) })), rows = [];
for (const c of loaded) if (c) try { rows.push({ i: c.i, v: await embed(c.q) }); } catch { /* unreadable picture */ }
for (const r of rows) { r.a = Core.scan(r.v, I, In); r.b = Core.scan(r.v, T, Tn); }
const report = {};
for (const w of [0, 0.5, 1, 1.5, 2, 3, 5]) {
  const line = {};
  for (const kind of ['all', ...Core.KINDS]) {
    const set = rows.filter(r => kind === 'all' || cat.items[r.i].k === kind); let a = 0, b = 0;
    for (const r of set) { const top = Core.topK(Core.fuse(r.a, r.b, w), 5).map(t => t.i); if (top[0] === r.i) a++; if (top.includes(r.i)) b++; }
    line[kind] = `${(100 * a / set.length).toFixed(0)}/${(100 * b / set.length).toFixed(0)} n=${set.length}`;
  }
  report[w] = line;
}
console.log('recall@1/recall@5 in % by text weight'); console.table(report);
// How well the best score separates right from wrong, for the "strong" / "possible" wording in the app.
const best = rows.map(r => { const t = Core.topK(Core.fuse(r.a, r.b), 2); return { ok: t[0].i === r.i, s: t[0].s }; });
for (let cut = 0.95; cut < 1.5; cut += 0.05) { const s = best.filter(b => b.s >= cut); console.log(`score >= ${cut.toFixed(2)}: ${s.length} pictures, ${(100 * s.filter(b => b.ok).length / (s.length || 1)).toFixed(0)}% right`); }
// Person gate: ordinary pictures it wrongly stops, and pictures of people it catches.
const stopped = rows.filter(r => Core.isPerson(Core.classify(r.v, anchors)));
console.log(`Person gate wrongly stops ${stopped.length}/${rows.length}:`, stopped.slice(0, 15).map(r => cat.items[r.i].n).join(', '));
const found = (await Promise.all(['selfie', 'portrait photograph man', 'portrait photograph woman', 'group photo people', 'headshot'].map(q => commonsSearch(q, 14)))).flat();
const ps = []; for (const b of await pool([...(await commons(found)).values()], 4, v => image(v.img))) if (b) try { ps.push(Core.classify(await embed(b), anchors)); } catch { /* unreadable */ }
for (const t of [0.3, 0.4, 0.5, 0.6]) console.log(`person >= ${t}: catches ${ps.filter(p => p.person >= t).length}/${ps.length} pictures found by searching for people, stops ${rows.filter(r => Core.classify(r.v, anchors).person >= t).length}/${rows.length} others`);
