// Builds index/ (catalogue + CLIP vectors). Runs in CI: .github/workflows/nazar-index.yml.   node tools/build-index.mjs <outDir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { AutoProcessor, AutoTokenizer, CLIPVisionModelWithProjection, CLIPTextModelWithProjection, RawImage } from '@huggingface/transformers';
import { collect } from './collect.mjs';
import { image, kept, pool } from './net.mjs';
const Core = createRequire(import.meta.url)('../js/core.js');

const out = process.argv[2] || 'index'; mkdirSync(out, { recursive: true });
const { MODEL, DTYPE, DIM } = Core;
const processor = await AutoProcessor.from_pretrained(MODEL), tokenizer = await AutoTokenizer.from_pretrained(MODEL);
const vision = await CLIPVisionModelWithProjection.from_pretrained(MODEL, { dtype: DTYPE }), text = await CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: DTYPE });

// One picture per run, exactly as the app does it: dynamic quantisation makes a vector depend on its batch.
async function embedImage(buf) { const im = (await RawImage.fromBlob(new Blob([buf]))).rgb(); const { image_embeds } = await vision(await processor(im)); return Core.normalize(Float32Array.from(image_embeds.data)); }
async function embedText(prompts) {
  const sum = new Float32Array(DIM);
  for (const p of prompts) { const { text_embeds } = await text(tokenizer([p], { padding: true, truncation: true })); const v = Core.normalize(Float32Array.from(text_embeds.data)); for (let i = 0; i < DIM; i++) sum[i] += v[i]; }
  return Core.normalize(sum);
}
const prompts = i => ({
  place: [`a photo of ${i.name}`, `${i.name}${i.sub ? `, ${i.sub}` : ''}, ${i.desc}`],
  plant: [`a photo of ${i.name}, a type of plant`, `a photo of ${i.sub}`],
  artwork: [`${i.name}${i.sub ? ` by ${i.sub}` : ''}`, `an artwork titled ${i.name}, ${i.desc}`],
  product: [`a photo of ${i.words}`, `a product photo of ${i.words}`],
}[i.kind]);

console.log('Collecting'); const items = await kept('entries-v4', collect); // change the name after editing collect.mjs or products.txt
const count = {}; for (const i of items) count[i.kind] = (count[i.kind] || 0) + 1; console.log('Collected', count);
// Hold back one photo of every third product and famous place for the test. Held-back photos are never used as references.
const held = []; let h = 0;
for (const i of items) if (i.kind !== 'plant' && i.more?.length > 1 && h++ % 3 === 0) held.push({ kind: i.kind, wiki: i.wiki, url: i.more.pop() });
writeFileSync(`${process.env.NAZAR_CACHE || '.nazar-cache'}/held.json`, JSON.stringify(held));
console.log('Downloading pictures');
let n = 0; const bufs = new Map(), fetchAll = (list, size) => pool(list, size, async i => { bufs.set(i, await image(i.img)); i.extra = []; for (const u of i.more || []) { const x = await image(u).catch(() => null); if (x) i.extra.push(x); } if (++n % 500 === 0) console.log(`  ${n}`); });
await Promise.all([fetchAll(items.filter(i => i.kind === 'plant'), 4), fetchAll(items.filter(i => i.kind !== 'plant'), 3)]); // two hosts, two lanes
console.log('Embedding');
const keep = [], imgVecs = [], txtVecs = [];
for (let k = 0; k < items.length; k++) {
  if (k % 500 === 0) console.log(`  ${k}`);
  if (!bufs.has(items[k])) continue;
  try { const v = await embedImage(bufs.get(items[k])); if (!v.every(Number.isFinite)) throw new Error('bad vector'); const t = await embedText(prompts(items[k])); keep.push(items[k]); imgVecs.push(v); txtVecs.push(t); } catch (e) { console.log(`  skipped ${items[k].name}: ${e.message}`); }
}
// Extra photos count only if CLIP agrees they show the entry: its name must be among the best few of its kind.
const N = keep.length, owner = [], extraVecs = [], used = {}; let tried = 0;
for (let r = 0; r < N; r++) for (const [n, b] of keep[r].extra.entries()) {
  if (++tried % 1000 === 0) console.log(`  extra ${tried}`);
  try {
    const v = await embedImage(b); let better = 0; const own = Core.dot(v, txtVecs[r]);
    for (let j = 0; j < N && better < 10; j++) if (keep[j].kind === keep[r].kind && Core.dot(v, txtVecs[j]) > own) better++;
    if (keep[r].kind === 'plant' || better < (keep[r].kind === 'product' ? 3 : 10)) { owner.push(r); extraVecs.push(v); (used[keep[r].kind] ||= []).push(1); (keep[r].refs ||= []).push(keep[r].more[n]); }
  } catch { /* unreadable picture */ }
}
console.log(`Extra photos kept ${owner.length} of ${tried}:`, Object.fromEntries(Object.entries(used).map(([k, v]) => [k, v.length])));
writeFileSync(`${process.env.NAZAR_CACHE || '.nazar-cache'}/refs.json`, JSON.stringify(keep.flatMap(i => i.more || []))); // so the test can avoid them
const bin = new Int8Array((2 * N + owner.length) * DIM); extraVecs.forEach((v, r) => bin.set(Core.quantize(v), (2 * N + r) * DIM));
imgVecs.forEach((v, r) => bin.set(Core.quantize(v), r * DIM)); txtVecs.forEach((v, r) => bin.set(Core.quantize(v), (N + r) * DIM));
const anchors = []; for (const [kind, ps] of Object.entries(Core.ANCHORS)) for (const p of ps) anchors.push({ kind, v: [...Core.quantize(await embedText([p]))] });
const cut = s => s.length > 110 ? s.slice(0, 107).replace(/\s\S*$/, '') + '…' : s;
writeFileSync(`${out}/catalog.json`, JSON.stringify({ v: 1, model: MODEL, dtype: DTYPE, dim: DIM, owner, built: new Date().toISOString().slice(0, 10), anchors, items: keep.map(i => ({ k: i.kind, n: i.name, d: cut(i.desc), s: i.sub, w: i.wiki, i: i.img, b: i.by, l: i.lic, u: i.src, ...(i.taxon && { t: i.taxon }) })) }));
writeFileSync(`${out}/vectors.bin`, bin);
console.log('Built', N, 'entries,', bin.length, 'bytes of vectors');
