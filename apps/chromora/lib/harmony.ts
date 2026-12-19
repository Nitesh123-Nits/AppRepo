// Deterministic color-harmony engine: seeded RNG + scheme generators + quality scoring.
import { hexToHsl, hslToHex, hexDistance, mod360, mix, normalizeHex, contrastRatio, rgbToHex, hexToRgb, rgbToHsv, hsvToRgb } from "./color";

export type Mode =
  | "random" | "complementary" | "analogous" | "triadic" | "split" | "tetradic" | "monochromatic" | "pastel"
  | "gradient" | "warm" | "cool" | "earthy" | "vibrant" | "muted" | "luxury";

export const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: "random", label: "Random", hint: "Harmonious surprise" },
  { id: "complementary", label: "Complementary", hint: "Opposites on the wheel" },
  { id: "analogous", label: "Analogous", hint: "Neighbouring hues" },
  { id: "triadic", label: "Triadic", hint: "Three evenly spaced hues" },
  { id: "split", label: "Split Complementary", hint: "Base + two flanking opposites" },
  { id: "tetradic", label: "Tetradic", hint: "Two complementary pairs" },
  { id: "monochromatic", label: "Monochromatic", hint: "One hue, many tones" },
  { id: "pastel", label: "Pastel", hint: "Soft, airy tints" },
  { id: "gradient", label: "Gradient Based", hint: "Smooth blend between two hues" },
  { id: "warm", label: "Warm", hint: "Reds, oranges, golds" },
  { id: "cool", label: "Cool", hint: "Blues, teals, violets" },
  { id: "earthy", label: "Earthy", hint: "Clay, moss and sand" },
  { id: "vibrant", label: "Vibrant", hint: "High-energy saturation" },
  { id: "muted", label: "Muted", hint: "Dusty and sophisticated" },
  { id: "luxury", label: "Luxury", hint: "Deep tones with gold" },
];

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
type Rng = () => number;
const between = (r: Rng, a: number, b: number) => a + (b - a) * r();
const pick = <T,>(r: Rng, arr: T[]) => arr[Math.floor(r() * arr.length)];
const clampN = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

// Lightness ladders keep palettes usable: they always include light + dark ends.
function ladder(r: Rng, n: number, lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    out.push(clampN(hi - (hi - lo) * t + between(r, -5, 5), 4, 97));
  }
  return out;
}
function shuffle<T>(r: Rng, a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

function schemeHues(mode: Mode, base: number, r: Rng): number[] {
  switch (mode) {
    case "complementary": return [base, base + 180];
    case "analogous": { const step = between(r, 18, 34); return [base - step, base, base + step, base + step * 2, base - step * 2]; }
    case "triadic": return [base, base + 120, base + 240];
    case "split": return [base, base + 150, base + 210];
    case "tetradic": return [base, base + 90, base + 180, base + 270];
    default: return [base];
  }
}

function build(mode: Mode, n: number, baseHex: string | undefined, r: Rng): string[] {
  const baseHsl = baseHex ? hexToHsl(baseHex) : null;
  const H = baseHsl ? baseHsl.h : between(r, 0, 360);
  const baseS = baseHsl ? baseHsl.s : between(r, 38, 72);

  if (mode === "luxury") {
    const deep = pick(r, [{ h: 268, s: 38 }, { h: 218, s: 48 }, { h: 156, s: 52 }, { h: 350, s: 55 }, { h: 24, s: 30 }]);
    const h0 = baseHsl ? baseHsl.h : deep.h;
    const set = [
      hslToHex(h0, clampN(baseHsl ? baseS * 0.8 : deep.s, 25, 60), between(r, 8, 15)),
      hslToHex(h0, clampN(baseHsl ? baseS * 0.7 : deep.s * 0.9, 20, 55), between(r, 22, 32)),
      hslToHex(between(r, 38, 46), between(r, 55, 70), between(r, 48, 58)),
      hslToHex(between(r, 34, 44), between(r, 28, 45), between(r, 78, 86)),
      hslToHex(between(r, 36, 46), between(r, 30, 55), between(r, 93, 97)),
    ];
    return extend(set, n, r);
  }
  if (mode === "gradient") {
    const h2 = H + between(r, 60, 150) * (r() > 0.5 ? 1 : -1);
    const a = hslToHex(H, clampN(baseS, 55, 90), between(r, 38, 55));
    const b = hslToHex(h2, between(r, 55, 90), between(r, 55, 78));
    return Array.from({ length: n }, (_, i) => mix(a, b, n === 1 ? 0 : i / (n - 1)));
  }
  if (mode === "monochromatic") {
    const ls = ladder(r, n, 14, 94);
    return ls.map((l, i) => hslToHex(H + between(r, -4, 4), clampN(baseS * (1 - 0.35 * Math.abs(l - 50) / 50) + between(r, -6, 6), 8, 95), l));
  }
  if (mode === "pastel") {
    const hues = Array.from({ length: n }, (_, i) => H + (360 / Math.max(n, 3)) * i * between(r, 0.55, 0.95));
    return shuffle(r, hues).map((h) => hslToHex(h, between(r, 45, 80), between(r, 80, 92)));
  }
  const hueSet = (() => {
    switch (mode) {
      case "warm": return Array.from({ length: n }, () => (between(r, -20, 55) + 360) % 360);
      case "cool": return Array.from({ length: n }, () => between(r, 170, 285));
      case "earthy": return Array.from({ length: n }, () => between(r, 15, 110));
      case "vibrant": case "muted": case "random": {
        const scheme = mode === "random" ? pick(r, ["analogous", "complementary", "triadic", "split", "tetradic", "monochromatic"] as Mode[]) : pick(r, ["analogous", "triadic", "complementary", "split"] as Mode[]);
        if (scheme === "monochromatic") return [H];
        return schemeHues(scheme, H, r);
      }
      default: return schemeHues(mode, H, r);
    }
  })();
  const ls = ladder(r, n, mode === "vibrant" ? 28 : 16, mode === "vibrant" ? 88 : 95);
  const order = shuffle(r, ls.map((_, i) => i));
  return order.map((li, i) => {
    const h = hueSet[i % hueSet.length] + between(r, -6, 6);
    const l = ls[li];
    let s: number;
    switch (mode) {
      case "vibrant": s = between(r, 78, 100); break;
      case "muted": s = between(r, 12, 34); break;
      case "earthy": s = between(r, 22, 52); break;
      case "warm": case "cool": s = between(r, 40, 82); break;
      default: s = clampN(baseS + between(r, -28, 10), 22, 80);
    }
    // keep extreme lightness from being garishly saturated
    const sat = l > 88 || l < 14 ? s * 0.6 : s;
    return hslToHex(h, sat, mode === "vibrant" ? clampN(l, 38, 62) * (i % 2 ? 1 : 1) : l);
  });
}

function extend(set: string[], n: number, r: Rng): string[] {
  if (set.length >= n) return set.slice(0, n);
  const out = [...set];
  while (out.length < n) { const a = pick(r, set), b = pick(r, set); out.push(mix(a, b, between(r, 0.3, 0.7))); }
  return out;
}

/** Score 0..100: rewards separation, lightness range and balanced saturation. */
export function scorePalette(colors: string[]): number {
  if (colors.length < 2) return 100;
  let minD = Infinity, sumD = 0, pairs = 0;
  for (let i = 0; i < colors.length; i++) for (let j = i + 1; j < colors.length; j++) { const d = hexDistance(colors[i], colors[j]); minD = Math.min(minD, d); sumD += d; pairs++; }
  const ls = colors.map((c) => hexToHsl(c).l);
  const range = Math.max(...ls) - Math.min(...ls);
  const sepScore = Math.min(1, minD / 14);
  const rangeScore = Math.min(1, range / 55);
  const avg = sumD / pairs;
  const spread = Math.min(1, avg / 45);
  const loud = colors.filter((c) => { const h = hexToHsl(c); return h.s > 78 && h.l > 25 && h.l < 75; }).length;
  const loudPenalty = Math.max(0, loud - 1) * 0.1;
  return Math.max(0, Math.round((sepScore * 0.45 + rangeScore * 0.35 + spread * 0.2 - loudPenalty) * 100));
}

export type GenOptions = {
  mode?: Mode; count?: number; base?: string; seed?: number;
  locked?: (string | null)[]; // length === count; non-null = keep this color
};

/** Generate a harmonious palette. Retries internally and keeps the best-scoring candidate. */
export function generatePalette(opts: GenOptions = {}): string[] {
  const mode = opts.mode ?? "random";
  const count = Math.max(2, Math.min(10, opts.count ?? 5));
  const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
  const locked = opts.locked ?? [];
  const firstLocked = locked.find((c) => !!c) ?? undefined;
  const base = opts.base ?? firstLocked ?? undefined;
  const r = mulberry32(seed);
  let best: string[] = [], bestScore = -1;
  for (let t = 0; t < 24; t++) {
    const cand = build(mode, count, base, r);
    const merged = cand.map((c, i) => locked[i] ?? c);
    const sc = scorePalette(merged) + (mode === "gradient" ? 20 : 0) + (mode === "vibrant" ? 12 : 0);
    if (sc > bestScore) { bestScore = sc; best = merged; }
    if (sc >= 88) break;
  }
  return best.map((c) => normalizeHex(c) ?? c);
}

export function tweakColor(hex: string, o: { hue?: number; sat?: number; bri?: number; temp?: number }): string {
  const { h, s, l } = hexToHsl(hex);
  let out = hslToHex(mod360(h + (o.hue ?? 0)), Math.max(0, Math.min(100, s + (o.sat ?? 0))), Math.max(0, Math.min(100, l + (o.bri ?? 0))));
  const t = o.temp ?? 0;
  if (t) out = mix(out, t > 0 ? "#FF9A3C" : "#3C8CFF", Math.abs(t) / 100 * 0.25);
  return out;
}
export const tweakPalette = (cols: string[], o: Parameters<typeof tweakColor>[1]) => cols.map((c) => tweakColor(c, o));

// ---------- Roles ----------
export type Roles = { primary: string; secondary: string; accent: string; background: string; text: string };
export function assignRoles(colors: string[]): Roles {
  if (colors.length === 0) return { primary: "#635BFF", secondary: "#A5A0FF", accent: "#FFB86B", background: "#F8F7FF", text: "#25233A" };
  const hs = colors.map((hex) => ({ hex, ...hexToHsl(hex) }));
  const byL = [...hs].sort((a, b) => b.l - a.l);
  let background = byL[0].hex, text = byL[byL.length - 1].hex;
  // If the palette is mostly dark, use the darkest as background and lightest as text.
  const avgL = hs.reduce((a, c) => a + c.l, 0) / hs.length;
  if (avgL < 38) { background = byL[byL.length - 1].hex; text = byL[0].hex; }
  if (contrastRatio(text, background) < 4.5) text = contrastRatio("#14121B", background) > contrastRatio("#FFFFFF", background) ? "#14121B" : "#FFFFFF";
  const rest = hs.filter((c) => c.hex !== background && c.hex !== text);
  const pool = rest.length ? rest : hs;
  const score = (c: { s: number; l: number }) => c.s * (1 - Math.abs(c.l - 50) / 70);
  const sorted = [...pool].sort((a, b) => score(b) - score(a));
  const primary = sorted[0].hex;
  const hd = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  const others = sorted.slice(1).sort((a, b) => hd(a.h, sorted[0].h) - hd(b.h, sorted[0].h)); // closest hue first
  const secondary = others[0]?.hex ?? mix(primary, background, 0.45);
  const accent = [...others.slice(1)].sort((a, b) => hd(b.h, sorted[0].h) - hd(a.h, sorted[0].h))[0]?.hex ?? mix(primary, "#FFB86B", 0.5);
  return { primary, secondary, accent, background, text };
}

export function shiftSaturation(hex: string, f: number) { const hsv = rgbToHsv(hexToRgb(hex)); return rgbToHex(hsvToRgb({ ...hsv, s: Math.min(100, hsv.s * f) })); }
