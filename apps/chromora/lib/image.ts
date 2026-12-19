import { hexToRgb, rgbToHex, hexToLab, deltaE, type RGB } from "./color";

export type Swatch = { hex: string; share: number };
/** Deterministic k-means (k-means++ seeded by farthest-point) on a downsampled image. Runs entirely in the browser. */
export function extractFromPixels(data: Uint8ClampedArray, k = 8): Swatch[] {
  const px: RGB[] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 125) px.push({ r: data[i], g: data[i + 1], b: data[i + 2] });
  if (!px.length) return [];
  const step = Math.max(1, Math.floor(px.length / 6000)); const pts = px.filter((_, i) => i % step === 0);
  const d2 = (a: RGB, b: RGB) => (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2;
  let cents: RGB[] = [pts[0]];
  while (cents.length < Math.min(k, pts.length)) {
    let best = pts[0], bd = -1;
    for (const p of pts) { const dm = Math.min(...cents.map((c) => d2(p, c))); if (dm > bd) { bd = dm; best = p; } }
    cents.push(best);
  }
  let assign = new Array(pts.length).fill(0);
  for (let it = 0; it < 14; it++) {
    assign = pts.map((p) => { let bi = 0, bd = Infinity; cents.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; bi = i; } }); return bi; });
    const sums = cents.map(() => ({ r: 0, g: 0, b: 0, n: 0 }));
    pts.forEach((p, i) => { const s = sums[assign[i]]; s.r += p.r; s.g += p.g; s.b += p.b; s.n++; });
    cents = cents.map((c, i) => (sums[i].n ? { r: sums[i].r / sums[i].n, g: sums[i].g / sums[i].n, b: sums[i].b / sums[i].n } : c));
  }
  const counts = cents.map((_, i) => assign.filter((a) => a === i).length);
  let sw = cents.map((c, i) => ({ hex: rgbToHex(c), share: counts[i] / pts.length })).filter((s) => s.share > 0);
  // merge perceptually near-identical clusters
  sw.sort((a, b) => b.share - a.share);
  const merged: Swatch[] = [];
  for (const s of sw) {
    const near = merged.find((m) => deltaE(hexToLab(m.hex), hexToLab(s.hex)) < 9);
    if (near) near.share += s.share; else merged.push({ ...s });
  }
  return merged.sort((a, b) => b.share - a.share);
}
export async function extractFromFile(file: File, k = 8): Promise<{ swatches: Swatch[]; url: string }> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not read that image")); i.src = url; });
  const scale = Math.min(1, 140 / Math.max(img.width, img.height));
  const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(img.width * scale)); cv.height = Math.max(1, Math.round(img.height * scale));
  const g = cv.getContext("2d", { willReadFrequently: true })!; g.drawImage(img, 0, 0, cv.width, cv.height);
  return { swatches: extractFromPixels(g.getImageData(0, 0, cv.width, cv.height).data, k), url };
}
export const rgbOf = hexToRgb;
