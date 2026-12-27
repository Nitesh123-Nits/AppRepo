// The site's one drawing system: every picture is a set of thin contour lines, generated from a small formula. No image files.
export type ArtKind = "profile" | "eclipse" | "pendulum" | "spiral" | "circles" | "ripples" | "bust" | "lens" | "strings" | "rose" | "rings" | "moire" | "hering" | "folds" | "eye";
type P = [number, number];
const TAU = Math.PI * 2;

/** Face in profile, looking right: [height 0..1, how far forward]. */
export const FACE: P[] = [[0, -0.03], [0.05, 0.13], [0.12, 0.215], [0.2, 0.252], [0.29, 0.258], [0.35, 0.243], [0.385, 0.235], [0.43, 0.27], [0.475, 0.32], [0.505, 0.338], [0.528, 0.322], [0.545, 0.284], [0.575, 0.285], [0.6, 0.303], [0.622, 0.294], [0.633, 0.28], [0.646, 0.292], [0.668, 0.298], [0.695, 0.27], [0.73, 0.281], [0.765, 0.283], [0.8, 0.258], [0.826, 0.195], [0.85, 0.125], [0.89, 0.09], [0.94, 0.078], [1, 0.05]];
/** Smooth interpolation through FACE (Catmull-Rom on the x offsets). */
export function faceAt(y: number): number {
  const n = FACE.length; let i = 1; while (i < n - 1 && FACE[i][0] < y) i++;
  const p0 = FACE[Math.max(0, i - 2)], p1 = FACE[i - 1], p2 = FACE[i], p3 = FACE[Math.min(n - 1, i + 1)];
  const t = Math.min(1, Math.max(0, (y - p1[0]) / (p2[0] - p1[0] || 1))), t2 = t * t, t3 = t2 * t, h = p2[0] - p1[0];
  const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * h, m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * h;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
}
/** Soft head shape the inner contour lines relax toward. */
export const skullAt = (y: number) => 0.26 * Math.sin(Math.PI * Math.min(1, y * 0.86 + 0.08)) ** 0.62 - 0.02;

function rng(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return ((h >>> 0) % 100000) / 100000; }; }
const line = (n: number, f: (t: number) => P): P[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** Polylines in a 100 x 100 box (they may run past the edge). The seed gives each topic its own variation. */
export function artLines(kind: ArtKind, seed = "x"): P[][] {
  const r = rng(kind + seed), a = r(), b = r(), c = r(), out: P[][] = [];
  switch (kind) {
    case "profile": for (let k = 0; k < 17; k++) { const s = k / 17; out.push(line(90, (t) => [52 + 128 * ((1 - s) * faceAt(t) + s * skullAt(t)) - k * (3.4 + a), 6 + t * 92])); } break;
    case "eclipse": for (let k = 0; k < 15; k++) { const R = 38 - k * (1.5 + b * 0.5), d = k * (1.1 + a * 0.8), g = -0.6 + c * 1.2; out.push(line(80, (t) => [50 + Math.cos(g) * d + R * Math.cos(t * TAU), 50 + Math.sin(g) * d + R * Math.sin(t * TAU)])); } break;
    case "pendulum": for (let k = 0; k < 14; k++) { const L = 26 + k * 4.4, w = 0.5 + a * 0.4; out.push(line(40, (t) => { const g = Math.PI / 2 + (t - 0.5) * 2 * w; return [50 + L * Math.cos(g), 2 + L * Math.sin(g)]; })); } for (let k = 0; k < 7; k++) { const g = Math.PI / 2 + (k / 6 - 0.5) * 2 * (0.5 + a * 0.4); out.push([[50, 2], [50 + 83 * Math.cos(g), 2 + 83 * Math.sin(g)]]); } break;
    case "spiral": for (let k = 0; k < 6; k++) out.push(line(120, (t) => { const g = t * TAU * (1.4 + a) + (k * TAU) / 6, R = 3 + t * 46; return [50 + R * Math.cos(g), 50 + R * Math.sin(g)]; })); break;
    case "circles": for (let k = 0; k < 9; k++) { const g = (k / 9) * TAU + a, R = 17 + b * 9; for (let j = 0; j < 2; j++) out.push(line(60, (t) => [50 + 20 * Math.cos(g) + (R - j * 5) * Math.cos(t * TAU), 50 + 20 * Math.sin(g) + (R - j * 5) * Math.sin(t * TAU)])); } break;
    case "ripples": for (const [x, y] of [[32 + a * 8, 42], [66, 58 + b * 8]] as P[]) for (let k = 1; k < 11; k++) out.push(line(70, (t) => [x + k * 4.1 * Math.cos(t * TAU), y + k * 4.1 * Math.sin(t * TAU)])); break;
    case "bust": for (let k = 0; k < 11; k++) { const s = 1 + k * 0.11; out.push(line(60, (t) => { const g = Math.PI * (0.78 + t * 1.44); return [50 + 11 * s * Math.cos(g) * 0.92, 32 + 14 * s * Math.sin(g)]; })); out.push(line(50, (t) => { const u = t * 2 - 1; return [50 + u * (32 + k * 3), 60 + k * -1.1 + Math.abs(u) ** (2.2 + a) * 26 + (1 - Math.abs(u)) * -4 + 14 * s * 0.2]; })); } break;
    case "lens": for (let k = 0; k < 21; k++) { const y = 4 + k * 4.6; out.push(line(60, (t) => { const u = t * 2 - 1, pull = Math.exp(-((u - 0.1 + a * 0.4) ** 2) * 7); return [t * 100, y + (50 - y) * pull * 0.9]; })); } break;
    case "strings": for (let k = 0; k < 19; k++) { const x = 6 + k * 4.9; out.push(line(40, (t) => { const s = t * t * (3 - 2 * t); return [x + (46 + a * 10 - x) * s, 4 + t * 70]; })); out.push(line(20, (t) => [46 + a * 10 + (x - 50) * 0.32 * t ** 1.6, 74 + t * 24])); } break;
    case "rose": for (let k = 0; k < 13; k++) out.push(line(160, (t) => { const g = t * TAU, R = (9 + k * 2.8) * (1 + (0.18 + b * 0.16) * Math.cos(5 * g + a * 6 + k * 0.05)); return [50 + R * Math.cos(g - Math.PI / 2), 50 + R * Math.sin(g - Math.PI / 2)]; })); break;
    case "rings": for (const x of [37 + a * 3, 63 - a * 3]) for (let k = 0; k < 8; k++) out.push(line(80, (t) => [x + (27 - k * 1.9) * Math.cos(t * TAU), 50 + (27 - k * 1.9) * Math.sin(t * TAU)])); break;
    case "moire": for (const g of [0.02, 0.1 + a * 0.12]) for (let k = -26; k < 27; k++) out.push([[50 + k * 2.6 * Math.cos(g) - 70 * Math.sin(g), 50 + k * 2.6 * Math.sin(g) + 70 * Math.cos(g)], [50 + k * 2.6 * Math.cos(g) + 70 * Math.sin(g), 50 + k * 2.6 * Math.sin(g) - 70 * Math.cos(g)]]); break;
    case "hering": for (let k = 0; k < 18; k++) { const g = (k / 18) * Math.PI + 0.05 + a * 0.07; out.push([[50 - 80 * Math.cos(g), 50 - 80 * Math.sin(g)], [50 + 80 * Math.cos(g), 50 + 80 * Math.sin(g)]]); } for (const y of [36, 64]) for (const d of [-0.5, 0, 0.5]) out.push([[-5, y + d], [105, y + d]]); break;
    case "folds": for (let k = 0; k < 13; k++) { const s = 1 - k * 0.07; out.push(line(150, (t) => { const g = t * TAU, w = 1 + (0.05 + k * 0.006) * Math.sin(9 * g + k * 1.3 + a * 6) + 0.04 * Math.sin(5 * g - k + b * 6); return [50 + 42 * s * w * Math.cos(g), 47 + 32 * s * w * Math.sin(g) + (Math.cos(g) < -0.2 ? 4 * s * Math.max(0, Math.sin(g)) : 0)]; })); } break;
    case "eye": for (let k = 0; k < 8; k++) { const h = 26 - k * 2.6; out.push(line(50, (t) => [6 + t * 88, 50 - h * Math.sin(t * Math.PI) ** 1.15]), line(50, (t) => [6 + t * 88, 50 + h * 0.86 * Math.sin(t * Math.PI) ** 1.15])); } for (let k = 1; k < 7; k++) out.push(line(60, (t) => [50 + (a - 0.5) * 12 + k * 2.4 * Math.cos(t * TAU), 49 + k * 2.4 * Math.sin(t * TAU)])); break;
  }
  return out;
}
export const toPath = (lines: P[][]) => lines.map((l) => "M" + l.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")).join("");
