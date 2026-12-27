// Nazar search core: pure functions, no DOM. Shared by the app, the index builder and the tests.
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else root.NazarCore = make(); })(typeof self !== "undefined" ? self : this, function () {
  const MODEL = "Xenova/clip-vit-base-patch32", DTYPE = "q8", DIM = 512;
  // Descriptions of the general kinds of picture. "person" is the gate that keeps Nazar from being used on people.
  const ANCHORS = {
    person: ["a photo of a person", "a selfie", "a portrait photo of a man", "a portrait photo of a woman", "a close-up photo of a face", "a photo of a group of people", "a photo of a child"],
    place: ["a photo of a famous building", "a photo of a monument", "a landscape photo of mountains or water", "a photo of a temple", "a street in a city"],
    plant: ["a photo of a flower", "a photo of a plant with leaves", "a photo of a tree", "a photo of a fruit on a plant"],
    artwork: ["a painting", "an old portrait painting of a person", "a sculpture", "a drawing or an art print"],
    product: ["a product photo", "a photo of a household object", "a photo of clothing", "a photo of an electronic device", "a photo of furniture", "a photo of a vehicle", "a photo of a tool"],
    other: ["a photo of an animal", "a photo of food on a plate", "a screenshot of text", "a document", "a blurry dark photo"],
  };
  const KINDS = ["place", "plant", "artwork", "product"];
  const normalize = v => { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s) || 1; for (let i = 0; i < v.length; i++) v[i] /= s; return v; };
  const Q = 400; // one fixed scale, so every row is comparable; the few larger components are clipped
  const quantize = v => Int8Array.from(v, x => Math.max(-127, Math.min(127, Math.round(x * Q))));
  // Row lengths, because clipping and rounding change them.
  function norms(m, dim) { const n = m.length / dim, out = new Float32Array(n); for (let r = 0; r < n; r++) { let s = 0; for (let i = r * dim, e = i + dim; i < e; i++) s += m[i] * m[i]; out[r] = Math.sqrt(s) || 1; } return out; }
  // Cosine of a unit float query against every int8 row. A few thousand rows take a few milliseconds, so no ANN index.
  function scan(q, m, nrm) { const dim = q.length, n = nrm.length, out = new Float32Array(n); for (let r = 0, o = 0; r < n; r++, o += dim) { let s = 0; for (let i = 0; i < dim; i++) s += q[i] * m[o + i]; out[r] = s / nrm[r]; } return out; }
  const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  // Probability of each general kind: softmax over the anchors with CLIP's logit scale of 100, summed per kind.
  function classify(q, anchors) {
    const sims = anchors.map(a => dot(q, a.v)), top = Math.max(...sims), sum = {}; let z = 0;
    sims.forEach((s, i) => { const e = Math.exp(100 * (s - top)); z += e; sum[anchors[i].kind] = (sum[anchors[i].kind] || 0) + e; });
    for (const k in sum) sum[k] /= z; return sum;
  }
  const isPerson = p => p.person >= 0.5;
  // Picture-to-picture cosines spread far wider than picture-to-text ones, so the text side is weighted up.
  const TEXT_WEIGHT = 1.5;
  function fuse(img, txt, w = TEXT_WEIGHT) { const out = new Float32Array(img.length); for (let i = 0; i < out.length; i++) out[i] = img[i] + w * txt[i]; return out; }
  function topK(scores, k, keep) { const h = []; for (let i = 0; i < scores.length; i++) { if (keep && !keep(i)) continue; const s = scores[i]; if (h.length < k || s > h[h.length - 1].s) { let j = h.length; while (j && h[j - 1].s < s) j--; h.splice(j, 0, { i, s }); if (h.length > k) h.pop(); } } return h; }
  return { MODEL, DTYPE, DIM, ANCHORS, KINDS, TEXT_WEIGHT, normalize, quantize, norms, scan, dot, classify, isPerson, fuse, topK };
});
