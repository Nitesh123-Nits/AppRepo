const test = require('node:test'), assert = require('node:assert/strict'), C = require('../js/core.js');

test('plan: sizes, and the model sees every pixel in best mode', () => {
  assert.deepEqual((({ mw, mh, w, h, shrink }) => ({ mw, mh, w, h, shrink }))(C.plan(640, 480, { scale: 4 })), { mw: 640, mh: 480, w: 2560, h: 1920, shrink: 1 });
  const two = C.plan(1000, 750, { scale: 2 }); assert.deepEqual([two.mw, two.mh, two.w, two.h], [1000, 750, 2000, 1500]);
  const one = C.plan(4000, 3000, { scale: 1 }); assert.deepEqual([one.mw, one.w, one.h, one.shrink], [4000, 4000, 3000, 4]);
  const fast = C.plan(4000, 3000, { scale: 1, fast: true }); assert.deepEqual([fast.mw, fast.w, fast.h], [2000, 4000, 3000]);
  assert.equal(C.plan(640, 480, { scale: 4, fast: true }).mw, 640, '4x has no fast mode');
});
test('plan: respects the pixel cap and keeps the shape', () => {
  for (const [w, h] of [[8000, 6000], [3000, 9000], [5001, 3333], [1, 1], [1, 5000]]) for (const scale of [1, 2, 4]) for (const fast of [false, true]) {
    const p = C.plan(w, h, { scale, fast, cap: 24e6 });
    assert.ok(p.w * p.h <= 24e6 * 1.01 && Number.isInteger(p.w) && Number.isInteger(p.h) && p.mw > 0 && p.mh > 0);
    if (w > 100 && h > 100) assert.ok(Math.abs(p.w / p.h / (w / h) - 1) < 0.01);
  }
});
test('tiles cover every pixel exactly once', () => {
  for (const [w, h] of [[1, 1], [128, 128], [129, 300], [517, 233]]) {
    const seen = new Uint8Array(w * h), { list, tw, th } = C.tiles(w, h, 128);
    for (const t of list) { assert.ok(t.w + 2 * C.PAD <= tw && t.h + 2 * C.PAD <= th); for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) seen[y * w + x]++; }
    assert.ok(seen.every(v => v === 1));
  }
});
test('cut -> 4x nearest -> fromTensor returns the same pixels for every shrink', () => {
  const w = 70, h = 41, rgba = new Uint8ClampedArray(w * h * 4).map((_, i) => i % 4 === 3 ? 255 : (i * 37) % 251);
  const { list, tw, th } = C.tiles(w, h, 32);
  for (const shrink of [1, 2, 4]) for (const t of list) {
    const rgb = C.cut(rgba, w, h, t, tw, th), f = C.toTensor(rgb), big = new Float32Array(f.length * 16), n = tw * th;
    for (let c = 0; c < 3; c++) for (let y = 0; y < th * 4; y++) for (let x = 0; x < tw * 4; x++) big[c * n * 16 + y * tw * 4 + x] = f[c * n + (y >> 2) * tw + (x >> 2)];
    const out = C.fromTensor(big, tw, th, t.w, t.h, shrink), k = 4 / shrink;
    for (let y = 0; y < t.h * k; y++) for (let x = 0; x < t.w * k; x++) for (let c = 0; c < 3; c++) assert.equal(out[(y * t.w * k + x) * 3 + c], rgba[((t.y + Math.floor(y / k)) * w + t.x + Math.floor(x / k)) * 4 + c]);
    assert.ok(C.sane(rgb, tw, th, t, out)); assert.ok(!C.sane(rgb, tw, th, t, new Uint8Array(out.length)));
  }
});
test('adjust: nothing set changes nothing; colour -100 is grey; flat areas stay flat when sharpened', () => {
  const px = new Uint8ClampedArray([10, 200, 90, 255, 250, 3, 40, 128, 77, 77, 77, 255, 0, 255, 0, 255]);
  assert.deepEqual(C.adjust(px, 2, 2, {}), px);
  const g = C.adjust(px, 2, 2, { colour: -100 }); assert.ok(g[0] === g[1] && g[1] === g[2] && g[7] === 128);
  const flat = new Uint8ClampedArray(64).fill(120); assert.deepEqual(C.adjust(flat, 4, 4, { sharp: 100 }), flat);
});
test('autoLight: rising, and brightens a dark picture', () => {
  const dark = new Uint8ClampedArray(4000).map((_, i) => i % 4 === 3 ? 255 : 20 + (i % 60)), lut = C.autoLight(dark);
  for (let i = 1; i < 256; i++) assert.ok(lut[i] >= lut[i - 1]);
  assert.ok(lut[50] > 50);
});
test('names', () => { assert.equal(C.outName('IMG_1.jpeg', 'jpg'), 'IMG_1-nikhar.jpg'); assert.equal(C.outName('../../x/<b>.png', 'png'), 'xb-nikhar.png'); assert.equal(C.outName('', 'jpg'), 'photo-nikhar.jpg'); });
