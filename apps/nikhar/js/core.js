// Pure image maths shared by the page, the worker and the tests. No DOM here.
(root => {
  const PAD = 16; // context around each tile that is thrown away, so tiles join without seams

  /**
   * Decides the output size and how much the model sees. The network always enlarges 4x; its output is averaged down by
   * `shrink` (1, 2 or 4) to reach the size asked for. "Best" shows it every source pixel, "fast" a half-size copy.
   */
  function plan(w, h, { scale, fast = false, cap = Infinity }) {
    const s = Math.min(scale, Math.sqrt(cap / (w * h)));
    const best = [1, 2, 4].find(r => r * s / 4 >= 0.9) || 4;
    const canFast = best > 1, shrink = canFast && fast ? best / 2 : best;
    const mw = Math.max(1, Math.round(w * s * shrink / 4)), mh = Math.max(1, Math.round(h * s * shrink / 4));
    return { mw, mh, shrink, w: mw * 4 / shrink, h: mh * 4 / shrink, canFast, capped: s < scale };
  }
  const defaults = (w, h) => { const mp = w * h / 1e6; return { scale: mp <= 1 ? 4 : mp <= 4 ? 2 : 1, fast: mp > 1.2, look: "natural" }; };

  /** Equal tiles covering the model input, middle first because that is where people look. */
  function tiles(mw, mh, core) {
    const cut = n => { const c = Math.ceil(n / Math.ceil(n / core)), a = []; for (let p = 0; p < n; p += c) a.push(p); return [c, a]; };
    const [cw, xs] = cut(mw), [ch, ys] = cut(mh), all = [];
    for (const y of ys) for (const x of xs) all.push({ x, y, w: Math.min(cw, mw - x), h: Math.min(ch, mh - y) });
    const far = t => Math.hypot(t.x + t.w / 2 - mw / 2, t.y + t.h / 2 - mh / 2);
    return { tw: cw + 2 * PAD, th: ch + 2 * PAD, list: all.sort((a, b) => far(a) - far(b)) };
  }

  /** RGB bytes of one tile with its surroundings; past the picture's edge the border pixel repeats. */
  function cut(rgba, mw, mh, t, tw, th) {
    const out = new Uint8Array(tw * th * 3);
    for (let y = 0, o = 0; y < th; y++) {
      const row = Math.min(mh - 1, Math.max(0, t.y - PAD + y)) * mw;
      for (let x = 0; x < tw; x++) { const i = (row + Math.min(mw - 1, Math.max(0, t.x - PAD + x))) * 4; out[o++] = rgba[i]; out[o++] = rgba[i + 1]; out[o++] = rgba[i + 2]; }
    }
    return out;
  }
  function toTensor(rgb) { const n = rgb.length / 3, f = new Float32Array(rgb.length); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) f[c * n + i] = rgb[i * 3 + c] / 255; return f; }

  /** Model output (planar 0..1, 4x) -> RGB bytes of the tile without its surroundings, averaged down by `shrink`. */
  function fromTensor(f, tw, th, w, h, shrink) {
    const W = tw * 4, plane = W * th * 4, k = 4 / shrink, ow = w * k, oh = h * k, out = new Uint8Array(ow * oh * 3), div = 255 / (shrink * shrink);
    for (let y = 0, o = 0; y < oh; y++) for (let x = 0; x < ow; x++) for (let c = 0; c < 3; c++) {
      let sum = 0; const at = c * plane + (PAD * 4 + y * shrink) * W + PAD * 4 + x * shrink;
      for (let j = 0; j < shrink; j++) for (let i = 0; i < shrink; i++) sum += f[at + j * W + i];
      out[o++] = Math.min(255, Math.max(0, sum * div + 0.5)); // NaN becomes 0, which sane() catches
    }
    return out;
  }
  const mean = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
  /** Some graphics drivers return garbage. The model keeps overall brightness, so a big shift means a broken tile. */
  function sane(input, tw, th, t, output) {
    let s = 0; for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w * 3; x++) s += input[(PAD + y) * tw * 3 + PAD * 3 + x];
    return Math.abs(s / (t.w * t.h * 3) - mean(output)) < 24;
  }
  function toRGBA(rgb) { const n = rgb.length / 3, a = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = rgb[i * 3]; a[i * 4 + 1] = rgb[i * 3 + 1]; a[i * 4 + 2] = rgb[i * 3 + 2]; a[i * 4 + 3] = 255; } return a; }

  /** Gentle auto light: stretches to near full range and lifts or lowers the midtones, both limited. Returns a 256 table. */
  function autoLight(rgba) {
    const hist = new Uint32Array(256); let n = 0;
    for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3] > 128) { hist[(rgba[i] * 54 + rgba[i + 1] * 183 + rgba[i + 2] * 19) >> 8]++; n++; }
    const at = q => { let s = 0; for (let v = 0; v < 256; v++) if ((s += hist[v]) >= q * n) return v; return 255; };
    const lut = new Uint8ClampedArray(256), lo = Math.min(at(0.005), 40), hi = Math.max(at(0.995), 190);
    const mid = Math.min(0.95, Math.max(0.05, (at(0.5) - lo) / (hi - lo))), gamma = Math.min(1.2, Math.max(0.7, 1 + (Math.log(0.46) / Math.log(mid) - 1) * 0.6));
    for (let v = 0; v < 256; v++) lut[v] = 255 * Math.pow(Math.min(1, Math.max(0, (v - lo) / (hi - lo))), gamma);
    return lut;
  }
  const plain = o => !o.lut && !o.colour && !o.sharp;
  /** Light, colour (-100..100) and sharpness (0..100) for a block of pixels. `radius` is the sharpening reach in pixels. */
  function adjust(src, w, h, { lut, colour = 0, sharp = 0, radius = 1 }) {
    const out = new Uint8ClampedArray(src.length), sat = 1 + colour / 100, amt = sharp / 100 * 1.4, R = Math.max(1, Math.round(radius));
    const p = [0, 0, 0];
    for (let y = 0; y < h; y++) {
      const up = Math.max(0, y - R) * w, dn = Math.min(h - 1, y + R) * w, me = y * w;
      for (let x = 0; x < w; x++) {
        const i = (me + x) * 4; let d = 0;
        if (amt) { // sharpen brightness only, so colour noise isn't amplified
          const l = Math.max(0, x - R), r = Math.min(w - 1, x + R), g = j => src[j * 4] * 0.3 + src[j * 4 + 1] * 0.59 + src[j * 4 + 2] * 0.11;
          d = Math.max(-40, Math.min(40, (g(me + x) - (g(up + x) + g(dn + x) + g(me + l) + g(me + r)) / 4) * amt));
        }
        for (let c = 0; c < 3; c++) p[c] = lut ? lut[src[i + c]] : src[i + c];
        const y0 = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
        for (let c = 0; c < 3; c++) out[i + c] = y0 + (p[c] - y0) * sat + d;
        out[i + 3] = src[i + 3];
      }
    }
    return out;
  }
  const timeLeft = s => s < 5 ? "a few seconds left" : s < 55 ? `about ${Math.ceil(s / 5) * 5} seconds left` : s < 90 ? "about a minute left" : `about ${Math.round(s / 60)} minutes left`;
  const outName = (name, ext) => `${(name || "photo").replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 60) || "photo"}-nikhar.${ext}`;
  root.NikharCore = { PAD, plan, defaults, tiles, cut, toTensor, fromTensor, sane, toRGBA, autoLight, adjust, plain, timeLeft, outName };
  if (typeof module !== "undefined") module.exports = root.NikharCore;
})(typeof self !== "undefined" ? self : globalThis);
