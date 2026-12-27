// Nazar search core: pure functions, no DOM. Shared by the app, the index builder and the tests.
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else root.NazarCore = make(); })(typeof self !== "undefined" ? self : this, function () {
  const MODEL = "Xenova/clip-vit-base-patch16", DTYPE = "q8", DIM = 512;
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
  // Score = closest photo + weight x (name similarity - typical name similarity). Names say little about lookalike species,
  // so plants lean on photos. Subtracting the typical value keeps kinds with different weights comparable.
  const WEIGHTS = { plant: 0.5, place: 1.5, artwork: 1.5, product: 1.5 }, TYPICAL = 0.26;
  function fuse(img, txt, kinds, W = WEIGHTS, mid = TYPICAL) { const out = new Float32Array(img.length); for (let i = 0; i < out.length; i++) out[i] = img[i] + W[kinds[i]] * (txt[i] - mid); return out; }
  // Best similarity per entry over its main photo and any extra ones. owner[r] is the entry that extra row r belongs to.
  function best(main, extra, owner) { const out = Float32Array.from(main); for (let r = 0; r < owner.length; r++) if (extra[r] > out[owner[r]]) out[owner[r]] = extra[r]; return out; }
  function topK(scores, k, keep) { const h = []; for (let i = 0; i < scores.length; i++) { if (keep && !keep(i)) continue; const s = scores[i]; if (h.length < k || s > h[h.length - 1].s) { let j = h.length; while (j && h[j - 1].s < s) j--; h.splice(j, 0, { i, s }); if (h.length > k) h.pop(); } } return h; }
  // Name search over the catalogue: every word must start a word of the entry; names count more than descriptions.
  const words = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
  function lexical(q, items, k = 60) {
    const qs = words(q); if (!qs.length) return [];
    const out = [];
    items.forEach((x, i) => {
      const n = words(x.n), rest = words(`${x.s} ${x.d}`); let s = 0;
      for (const w of qs) { if (n.includes(w)) s += 4; else if (n.some(t => t.startsWith(w))) s += 3; else if (rest.includes(w)) s += 1.5; else if (rest.some(t => t.startsWith(w))) s += 1; else return; }
      out.push({ i, s: s / qs.length + (n.length === qs.length ? 0.5 : 0) });
    });
    return out.sort((a, b) => b.s - a.s || a.i - b.i).slice(0, k);
  }
  // Reciprocal rank fusion: merges rankings whose scores aren't comparable (word match and CLIP similarity).
  function rrf(lists, k = 60) { const m = new Map(); for (const l of lists) l.forEach((h, r) => m.set(h.i, (m.get(h.i) || 0) + 1 / (k + r + 1))); return [...m].map(([i, s]) => ({ i, s })).sort((a, b) => b.s - a.s); }
  // How sure to sound. On unseen photos the lead over the runner-up predicts a right answer (0.08: about 80%, 0.03: a bit
  // over half); the score itself hardly does. See tools/evaluate.mjs.
  const verdict = hits => { const lead = hits.length > 1 ? hits[0].s - hits[1].s : 0; return lead >= 0.08 ? "strong" : lead >= 0.03 ? "possible" : "weak"; };
  // Crop box in fractions of the picture, kept inside it and never smaller than `min`.
  function clampBox(b, min = 0.12) { const w = Math.min(1, Math.max(min, b.w)), h = Math.min(1, Math.max(min, b.h)); return { x: Math.min(1 - w, Math.max(0, b.x)), y: Math.min(1 - h, Math.max(0, b.y)), w, h }; }
  function dragBox(b, handle, dx, dy, min = 0.12) {
    if (handle === "move") return clampBox({ ...b, x: b.x + dx, y: b.y + dy }, min);
    let l = b.x, t = b.y, r = b.x + b.w, d = b.y + b.h;
    if (handle.includes("w")) l = Math.max(0, Math.min(r - min, l + dx)); if (handle.includes("e")) r = Math.min(1, Math.max(l + min, r + dx));
    if (handle.includes("n")) t = Math.max(0, Math.min(d - min, t + dy)); if (handle.includes("s")) d = Math.min(1, Math.max(t + min, d + dy));
    return { x: l, y: t, w: r - l, h: d - t };
  }
  return { lexical, rrf, verdict, clampBox, dragBox, MODEL, DTYPE, DIM, ANCHORS, KINDS, WEIGHTS, TYPICAL, normalize, quantize, norms, scan, dot, classify, isPerson, fuse, best, topK };
});
