// All model work happens here, off the main thread. Pictures never leave the device: only vectors are compared.
import { env, AutoProcessor, AutoTokenizer, CLIPVisionModelWithProjection, CLIPTextModelWithProjection, RawImage } from "./vendor/transformers.min.js";
import "./core.js";
const C = self.NazarCore;
env.allowLocalModels = false;

let index, vision, text;
const once = fn => { let p; return (...a) => p || (p = fn(...a).catch(e => { p = null; throw e; })); }; // a failed load can be retried
const loadIndex = once(async () => {
  const [cat, buf] = await Promise.all([fetch("../index/catalog.json").then(r => r.json()), fetch("../index/vectors.bin").then(r => { if (!r.ok) throw new Error("index"); return r.arrayBuffer(); })]);
  const m = new Int8Array(buf), N = cat.items.length;
  const owner = cat.owner || [];
  if (m.length !== (2 * N + owner.length) * C.DIM) throw new Error("Index files don't match");
  const img = m.subarray(0, N * C.DIM), txt = m.subarray(N * C.DIM, 2 * N * C.DIM), ext = m.subarray(2 * N * C.DIM);
  index = { N, img, txt, ext, owner, extN: C.norms(ext, C.DIM), imgN: C.norms(img, C.DIM), txtN: C.norms(txt, C.DIM), kinds: cat.items.map(x => x.k), anchors: cat.anchors.map(a => ({ kind: a.kind, v: C.normalize(Float32Array.from(a.v)) })) };
});
const progress = what => e => { if (e.status === "progress" && /\.onnx$/.test(e.file)) postMessage({ progress: what, loaded: e.loaded, total: e.total }); };
const loadVision = once(async () => { const [processor, model] = await Promise.all([AutoProcessor.from_pretrained(C.MODEL), CLIPVisionModelWithProjection.from_pretrained(C.MODEL, { dtype: C.DTYPE, device: "wasm", progress_callback: progress("vision") })]); vision = { processor, model }; });
const loadText = once(async () => { const [tokenizer, model] = await Promise.all([AutoTokenizer.from_pretrained(C.MODEL), CLIPTextModelWithProjection.from_pretrained(C.MODEL, { dtype: C.DTYPE, device: "wasm", progress_callback: progress("text") })]); text = { tokenizer, model }; });

async function embed(blob) { const im = (await RawImage.fromBlob(blob)).rgb(); const { image_embeds } = await vision.model(await vision.processor(im)); return C.normalize(Float32Array.from(image_embeds.data)); }
// Similarity of a vector to each entry's closest reference photo.
const photos = v => C.best(C.scan(v, index.img, index.imgN), C.scan(v, index.ext, index.extN), index.owner);
const perKind = scores => Object.fromEntries([["all", C.topK(scores, 30)], ...C.KINDS.map(k => [k, C.topK(scores, 30, i => index.kinds[i] === k)])]);

const ops = {
  async look({ blob }) {
    await Promise.all([loadIndex(), loadVision()]);
    const t = performance.now(), vec = await embed(blob), about = C.classify(vec, index.anchors), ms = performance.now() - t;
    if (C.isPerson(about)) return { person: true }; // no vector and no matches for pictures of people
    return { vec, about, ms, hits: perKind(C.fuse(photos(vec), C.scan(vec, index.txt, index.txtN), index.kinds)) };
  },
  async similar({ i }) { await loadIndex(); const q = C.normalize(Float32Array.from(index.img.subarray(i * C.DIM, (i + 1) * C.DIM))); return { hits: C.topK(photos(q), 12, j => j !== i) }; },
  async describe({ q }) {
    await Promise.all([loadIndex(), loadText()]);
    const { text_embeds } = await text.model(text.tokenizer([`a photo of ${q}`], { padding: true, truncation: true }));
    return { hits: C.topK(photos(C.normalize(Float32Array.from(text_embeds.data))), 60) };
  },
  async rank({ url, vec }) { await loadVision(); const r = await fetch(url); if (!r.ok) throw new Error(r.status); return { s: C.dot(await embed(await r.blob()), vec) }; },
};
// One job at a time; rank jobs that the person has moved on from are dropped.
let queue = Promise.resolve(), epoch = 0;
onmessage = ({ data: m }) => {
  if (m.op === "drop") { epoch++; return; }
  const born = epoch;
  queue = queue.then(async () => {
    if (m.op === "rank" && born !== epoch) return postMessage({ id: m.id, error: "dropped" });
    try { postMessage({ id: m.id, ok: await ops[m.op](m) }); } catch (e) { postMessage({ id: m.id, error: String(e?.message || e) }); }
  });
};
