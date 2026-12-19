import { normalizeHex, hslToHex } from "./color";
export type GradType = "linear" | "radial" | "conic";
export type Stop = { id: string; color: string; pos: number };
export type Gradient = { id?: string; name?: string; type: GradType; angle: number; stops: Stop[] };
let uid = 0; export const sid = () => "s" + ++uid + Math.random().toString(36).slice(2, 5);
export const mk = (type: GradType, angle: number, colors: string[], name?: string): Gradient => ({
  type, angle, name, stops: colors.map((c, i) => ({ id: sid(), color: c, pos: Math.round((i / Math.max(1, colors.length - 1)) * 100) })),
});
export function gradientCssValue(g: Gradient): string {
  const stops = [...g.stops].sort((a, b) => a.pos - b.pos).map((s) => `${s.color} ${Math.round(s.pos)}%`).join(", ");
  if (g.type === "linear") return `linear-gradient(${Math.round(g.angle)}deg, ${stops})`;
  if (g.type === "radial") return `radial-gradient(circle at 50% 50%, ${stops})`;
  return `conic-gradient(from ${Math.round(g.angle)}deg at 50% 50%, ${stops})`;
}
export const gradientCssBlock = (g: Gradient) => `background: ${g.stops[0] ? g.stops[0].color : "#000"};\nbackground: ${gradientCssValue(g)};`;
export async function gradientPngBlob(g: Gradient, w = 1920, h = 1080): Promise<Blob> {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d")!;
  const stops = [...g.stops].sort((a, b) => a.pos - b.pos);
  let grad: CanvasGradient;
  if (g.type === "linear") {
    const a = ((g.angle - 90) * Math.PI) / 180, len = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a));
    const cx = w / 2, cy = h / 2, dx = (Math.cos(a) * len) / 2, dy = (Math.sin(a) * len) / 2;
    grad = c.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  } else if (g.type === "radial") grad = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
  else grad = (c as CanvasRenderingContext2D & { createConicGradient: (a: number, x: number, y: number) => CanvasGradient }).createConicGradient(((g.angle - 90) * Math.PI) / 180, w / 2, h / 2);
  stops.forEach((s) => grad.addColorStop(Math.min(1, Math.max(0, s.pos / 100)), s.color));
  c.fillStyle = grad; c.fillRect(0, 0, w, h);
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("png failed"))), "image/png"));
}
const L = (name: string, type: GradType, angle: number, cols: string[]) => mk(type, angle, cols, name);
export const CURATED_GRADIENTS: { group: string; items: Gradient[] }[] = [
  { group: "Sunsets & Warm", items: [L("Embers", "linear", 135, ["#FF512F", "#DD2476"]), L("Golden Hour", "linear", 120, ["#F09819", "#EDDE5D"]), L("Peach Glow", "linear", 160, ["#FFECD2", "#FCB69F"]), L("Dusk Sky", "linear", 180, ["#FF6B6B", "#C44569", "#574B90"]), L("Mango Tango", "linear", 90, ["#FFE259", "#FFA751"]), L("Solar", "radial", 0, ["#FFD452", "#F09819", "#DD2476"])] },
  { group: "Ocean & Cool", items: [L("Lagoon", "linear", 135, ["#2193B0", "#6DD5ED"]), L("Deep Sea", "linear", 180, ["#0F2027", "#203A43", "#2C5364"]), L("Ice Blue", "linear", 120, ["#A1C4FD", "#C2E9FB"]), L("Tidal", "linear", 90, ["#185A9D", "#43CEA2"]), L("Glacier", "radial", 0, ["#E0F7FA", "#80DEEA", "#26C6DA"]), L("Aurora", "conic", 0, ["#00C9A7", "#845EC2", "#2C73D2", "#00C9A7"])] },
  { group: "Neon & Futuristic", items: [L("Synthwave", "linear", 135, ["#7F00FF", "#E100FF"]), L("Cyber Pop", "linear", 90, ["#00F5D4", "#9B5DE5", "#F15BB5"]), L("Laser", "linear", 160, ["#12C2E9", "#C471ED", "#F64F59"]), L("Voltage", "linear", 120, ["#0F0C29", "#302B63", "#24243E"]), L("Plasma", "conic", 0, ["#F72585", "#7209B7", "#3A0CA3", "#4CC9F0", "#F72585"]), L("Matrix", "linear", 180, ["#000000", "#0F9B0F"])] },
  { group: "Soft & Pastel", items: [L("Cotton Sky", "linear", 135, ["#A1C4FD", "#FBC2EB"]), L("Peach Cream", "linear", 120, ["#FFDEE9", "#B5FFFC"]), L("Lilac Mist", "linear", 160, ["#E0C3FC", "#8EC5FC"]), L("Sorbet", "linear", 90, ["#FFB199", "#FF0844"]), L("Mint Dew", "linear", 135, ["#D4FC79", "#96E6A1"]), L("Rose Water", "radial", 0, ["#FFF1F2", "#FBCFE8", "#F9A8D4"])] },
  { group: "Dark & Premium", items: [L("Midnight Gold", "linear", 135, ["#0B0B0D", "#3A2F1B", "#B8924A"]), L("Velvet Night", "linear", 160, ["#232526", "#414345"]), L("Noir Violet", "linear", 135, ["#0F0C29", "#302B63", "#8B5CF6"]), L("Obsidian Ember", "linear", 180, ["#0D1117", "#3B1D1D", "#FF6B3D"]), L("Emerald Noir", "linear", 120, ["#0A2F26", "#14513F", "#C9A85C"]), L("Eclipse", "radial", 0, ["#1B1530", "#0E0B16"])] },
];
export function randomGradient(rand: () => number = Math.random): Gradient {
  const h = rand() * 360, n = rand() > 0.55 ? 3 : 2, spread = 40 + rand() * 90;
  const cols = Array.from({ length: n }, (_, i) => hslToHex(h + i * spread * (rand() > 0.5 ? 1 : -0.6), 65 + rand() * 30, 48 + rand() * 18));
  return mk(rand() > 0.8 ? "radial" : "linear", Math.round(rand() * 360), cols, "Random");
}
export const gradFromColors = (cols: string[]) => mk("linear", 135, cols.map((c) => normalizeHex(c)!));
