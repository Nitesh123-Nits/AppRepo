// Centralized color math. Pure functions, no DOM access.
export type RGB = { r: number; g: number; b: number };
export type HSL = { h: number; s: number; l: number };
export type HSV = { h: number; s: number; v: number };
export type CMYK = { c: number; m: number; y: number; k: number };
export type LAB = { l: number; a: number; b: number };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const clamp01 = (n: number) => clamp(n, 0, 1);
export const mod360 = (h: number) => ((h % 360) + 360) % 360;

export function normalizeHex(input: string): string | null {
  let s = input.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(s)) s = s.split("").map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/.test(s)) return null;
  return "#" + s.toUpperCase();
}
export const isHex = (s: string) => normalizeHex(s) !== null;

export function hexToRgb(hex: string): RGB {
  const h = normalizeHex(hex) ?? "#000000";
  return { r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) };
}
export function rgbToHex({ r, g, b }: RGB): string {
  const t = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return ("#" + t(r) + t(g) + t(b)).toUpperCase();
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
  }
  return { h: mod360(h), s: s * 100, l: l * 100 };
}
export function hslToRgb({ h, s, l }: HSL): RGB {
  const S = clamp(s, 0, 100) / 100, L = clamp(l, 0, 100) / 100, H = mod360(h);
  const c = (1 - Math.abs(2 * L - 1)) * S, x = c * (1 - Math.abs(((H / 60) % 2) - 1)), m = L - c / 2;
  let r = 0, g = 0, b = 0;
  if (H < 60) [r, g, b] = [c, x, 0];
  else if (H < 120) [r, g, b] = [x, c, 0];
  else if (H < 180) [r, g, b] = [0, c, x];
  else if (H < 240) [r, g, b] = [0, x, c];
  else if (H < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
export const hexToHsl = (hex: string) => rgbToHsl(hexToRgb(hex));
export const hslToHex = (h: number, s: number, l: number) => rgbToHex(hslToRgb({ h, s, l }));

export function rgbToHsv({ r, g, b }: RGB): HSV {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
  }
  return { h: mod360(h), s: max === 0 ? 0 : (d / max) * 100, v: max * 100 };
}
export function hsvToRgb({ h, s, v }: HSV): RGB {
  const S = s / 100, V = v / 100, c = V * S, H = mod360(h), x = c * (1 - Math.abs(((H / 60) % 2) - 1)), m = V - c;
  let r = 0, g = 0, b = 0;
  if (H < 60) [r, g, b] = [c, x, 0];
  else if (H < 120) [r, g, b] = [x, c, 0];
  else if (H < 180) [r, g, b] = [0, c, x];
  else if (H < 240) [r, g, b] = [0, x, c];
  else if (H < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
export const hsvToHex = (h: number, s: number, v: number) => rgbToHex(hsvToRgb({ h, s, v }));

export function rgbToCmyk({ r, g, b }: RGB): CMYK {
  const R = r / 255, G = g / 255, B = b / 255;
  const k = 1 - Math.max(R, G, B);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  return { c: ((1 - R - k) / (1 - k)) * 100, m: ((1 - G - k) / (1 - k)) * 100, y: ((1 - B - k) / (1 - k)) * 100, k: k * 100 };
}

function srgbToLinear(c: number) { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
export function rgbToLab(rgb: RGB): LAB {
  const r = srgbToLinear(rgb.r), g = srgbToLinear(rgb.g), b = srgbToLinear(rgb.b);
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  const y = r * 0.2126729 + g * 0.7151522 + b * 0.072175;
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return { l: 116 * f(y) - 16, a: 500 * (f(x) - f(y)), b: 200 * (f(y) - f(z)) };
}
export const hexToLab = (hex: string) => rgbToLab(hexToRgb(hex));
export function deltaE(a: LAB, b: LAB) { return Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b); }
export const hexDistance = (a: string, b: string) => deltaE(hexToLab(a), hexToLab(b));

/** WCAG 2.x relative luminance */
export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
export type Wcag = { ratio: number; aaNormal: boolean; aaLarge: boolean; aaaNormal: boolean; aaaLarge: boolean; ui: boolean };
export function wcag(fg: string, bg: string): Wcag {
  const ratio = contrastRatio(fg, bg);
  return { ratio, aaNormal: ratio >= 4.5, aaLarge: ratio >= 3, aaaNormal: ratio >= 7, aaaLarge: ratio >= 4.5, ui: ratio >= 3 };
}
export const readableOn = (bg: string) => (contrastRatio("#FFFFFF", bg) >= contrastRatio("#0B0B10", bg) ? "#FFFFFF" : "#0B0B10");
export const isDark = (hex: string) => luminance(hex) < 0.36;

/** Nudge foreground lightness (keeping hue/sat) until it reaches the target ratio against bg. */
export function suggestForeground(fg: string, bg: string, target = 4.5): string {
  if (contrastRatio(fg, bg) >= target) return normalizeHex(fg)!;
  const { h, s, l } = hexToHsl(fg);
  const bgDark = luminance(bg) < 0.4;
  for (let i = 1; i <= 100; i++) {
    const nl = clamp(l + (bgDark ? i : -i), 0, 100);
    const c = hslToHex(h, s, nl);
    if (contrastRatio(c, bg) >= target) return c;
  }
  return bgDark ? "#FFFFFF" : "#000000";
}

export function parseColor(input: string): string | null {
  const s = input.trim();
  const hex = normalizeHex(s);
  if (hex) return hex;
  let m = s.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/i);
  if (m) return rgbToHex({ r: +m[1], g: +m[2], b: +m[3] });
  m = s.match(/^(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})$/);
  if (m && +m[1] <= 255 && +m[2] <= 255 && +m[3] <= 255) return rgbToHex({ r: +m[1], g: +m[2], b: +m[3] });
  m = s.match(/^hsla?\(\s*(\d{1,3})(?:deg)?[\s,]+(\d{1,3})%?[\s,]+(\d{1,3})%?/i);
  if (m) return hslToHex(+m[1], +m[2], +m[3]);
  return null;
}

export const fmtRgb = (hex: string) => { const { r, g, b } = hexToRgb(hex); return `rgb(${r}, ${g}, ${b})`; };
export const fmtHsl = (hex: string) => { const { h, s, l } = hexToHsl(hex); return `hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`; };
export const fmtHsv = (hex: string) => { const { h, s, v } = rgbToHsv(hexToRgb(hex)); return `hsv(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(v)}%)`; };
export const fmtCmyk = (hex: string) => { const { c, m, y, k } = rgbToCmyk(hexToRgb(hex)); return `cmyk(${Math.round(c)}%, ${Math.round(m)}%, ${Math.round(y)}%, ${Math.round(k)}%)`; };

// ---------- Harmonies & scales ----------
export function rotateHue(hex: string, deg: number): string { const { h, s, l } = hexToHsl(hex); return hslToHex(h + deg, s, l); }
export const complementary = (hex: string) => [rotateHue(hex, 180)];
export const analogous = (hex: string) => [rotateHue(hex, -30), rotateHue(hex, 30)];
export const triadic = (hex: string) => [rotateHue(hex, 120), rotateHue(hex, 240)];
export const splitComplementary = (hex: string) => [rotateHue(hex, 150), rotateHue(hex, 210)];
export const tetradic = (hex: string) => [rotateHue(hex, 90), rotateHue(hex, 180), rotateHue(hex, 270)];

export const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
/** Tailwind-style 11-step scale where 500 is closest to the input's lightness band. */
export function scale(hex: string): { step: number; hex: string }[] {
  const { h, s, l } = hexToHsl(hex);
  const targets = [97, 93, 85, 75, 64, 53, 43, 34, 25, 17, 10];
  // anchor: keep the base at the step whose target is closest to base lightness
  let anchor = 0, best = 1e9;
  targets.forEach((t, i) => { const d = Math.abs(t - l); if (d < best) { best = d; anchor = i; } });
  return SHADE_STEPS.map((step, i) => {
    if (i === anchor) return { step, hex: normalizeHex(hex)! };
    const sat = clamp(s * (i < 2 || i > 9 ? 0.85 : 1), 0, 100);
    return { step, hex: hslToHex(h, sat, targets[i]) };
  });
}
export const lighterShades = (hex: string, n = 5) => { const { h, s, l } = hexToHsl(hex); return Array.from({ length: n }, (_, i) => hslToHex(h, s, l + ((100 - l) * (i + 1)) / (n + 1))); };
export const darkerShades = (hex: string, n = 5) => { const { h, s, l } = hexToHsl(hex); return Array.from({ length: n }, (_, i) => hslToHex(h, s, l - (l * (i + 1)) / (n + 1))); };
export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex({ r: A.r + (B.r - A.r) * t, g: A.g + (B.g - A.g) * t, b: A.b + (B.b - A.b) * t });
}
export function sortByLightness(hexes: string[]): string[] { return [...hexes].sort((a, b) => hexToHsl(b).l - hexToHsl(a).l); }

// ---------- Names ----------
const NAMES = `Snow:#FFFAFA|Ivory:#FFFFF0|Linen:#FAF0E6|Bone:#E3DAC9|Alabaster:#EDEADE|Pearl:#EAE0C8|Eggshell:#F0EAD6|Cream:#FFFDD0|Vanilla:#F3E5AB|Champagne:#F7E7CE|Sand:#C2B280|Beige:#F5F5DC|Tan:#D2B48C|Camel:#C19A6B|Taupe:#8B7D6B|Mushroom:#B7A99A|Coffee:#6F4E37|Espresso:#3C2218|Chocolate:#4B2E1E|Chestnut:#954535|Mahogany:#7B2D26|Rust:#B7410E|Terracotta:#E2725B|Clay:#B66A50|Copper:#B87333|Bronze:#CD7F32|Amber:#FFBF00|Honey:#EBA937|Mustard:#E1AD01|Gold:#D4AF37|Saffron:#F4C430|Lemon:#FFF44F|Butter:#FFE97F|Sunflower:#FFC512|Marigold:#EAA221|Apricot:#FBCEB1|Peach:#FFCBA4|Melon:#FDBCB4|Coral:#FF7F50|Salmon:#FA8072|Tangerine:#F28500|Orange:#FF8C00|Pumpkin:#FF7518|Burnt Orange:#CC5500|Vermilion:#E34234|Tomato:#FF6347|Scarlet:#FF2400|Crimson:#DC143C|Cherry:#990F3D|Red:#E32636|Ruby:#9B111E|Burgundy:#800020|Wine:#722F37|Maroon:#5E1224|Garnet:#733635|Raspberry:#D4145A|Rose:#FF007F|Blush:#F4C2C2|Petal:#F9D5E5|Pink:#FFC0CB|Bubblegum:#FF85A1|Hot Pink:#FF69B4|Fuchsia:#E83E8C|Magenta:#C2185B|Orchid:#DA70D6|Mauve:#C8A2C8|Lilac:#C8A2E8|Lavender:#B57EDC|Wisteria:#C9A0DC|Amethyst:#9966CC|Violet:#8F00FF|Purple:#7D3C98|Grape:#6F2DA8|Plum:#8E4585|Aubergine:#42213D|Eggplant:#3B1F4A|Indigo:#4B0082|Iris:#5A4FCF|Periwinkle:#8E9BFF|Cornflower:#6495ED|Royal Blue:#3F51D8|Cobalt:#0047AB|Sapphire:#0F52BA|Azure:#2D7FF9|Blue:#1E6FE0|Denim:#3B5F8F|Navy:#14213D|Midnight:#0B1026|Ink:#1B2432|Slate:#4A5568|Steel:#71797E|Storm:#5B6C7B|Sky:#87CEEB|Baby Blue:#B7D7F0|Powder Blue:#BFD7EA|Ice:#D6F0F7|Cyan:#00B8D9|Turquoise:#30D5C8|Aqua:#4DD0E1|Teal:#008080|Deep Teal:#0B5563|Peacock:#0E7C86|Lagoon:#2A9D8F|Ocean:#1B6F8A|Seafoam:#9FE2BF|Mint:#98E8C1|Jade:#00A86B|Emerald:#0B8F5A|Green:#2E9E4F|Kelly:#4CBB17|Lime:#A4DE02|Chartreuse:#9ACD32|Pistachio:#93C572|Sage:#9CAF88|Moss:#6B7A3A|Olive:#708238|Fern:#4F7942|Forest:#228B22|Pine:#1F4D3A|Evergreen:#0F3D2E|Hunter:#2C4A3B|Eucalyptus:#7BA59A|Ash:#B2BEB5|Fog:#D8DCDD|Silver:#C0C0C0|Smoke:#8D9195|Gray:#808080|Graphite:#41424C|Charcoal:#2B2D33|Onyx:#121214|Jet:#0A0A0C|Black:#000000|White:#FFFFFF|Cloud:#F4F6F8|Porcelain:#F2F4F5`;
export const NAMED: { name: string; hex: string; lab: LAB }[] = NAMES.split("|").map((p) => {
  const [name, hex] = p.split(":");
  return { name, hex, lab: hexToLab(hex) };
});
export function colorName(hex: string): string {
  const lab = hexToLab(hex);
  let best = NAMED[0], bd = Infinity;
  for (const n of NAMED) { const d = deltaE(lab, n.lab); if (d < bd) { bd = d; best = n; } }
  return best.name;
}
export function nearestNamed(hex: string, n = 1) {
  const lab = hexToLab(hex);
  return [...NAMED].sort((a, b) => deltaE(lab, a.lab) - deltaE(lab, b.lab)).slice(0, n);
}

// ---------- Families, psychology ----------
export type Family = "red" | "orange" | "yellow" | "green" | "teal" | "blue" | "purple" | "pink" | "brown" | "gray" | "black" | "white";
export function colorFamily(hex: string): Family {
  const { h, s, l } = hexToHsl(hex);
  if (l > 94) return "white";
  if (l < 9) return "black";
  if (s < 10) return "gray";
  if (h >= 15 && h < 45 && l < 42 && s < 70) return "brown";
  if (h < 12 || h >= 345) return l > 75 ? "pink" : "red";
  if (h < 45) return "orange";
  if (h < 70) return "yellow";
  if (h < 160) return "green";
  if (h < 195) return "teal";
  if (h < 255) return "blue";
  if (h < 290) return "purple";
  if (h < 345) return "pink";
  return "red";
}
export const isWarm = (hex: string) => { const h = hexToHsl(hex).h; return h < 70 || h >= 330; };
export const isCool = (hex: string) => { const h = hexToHsl(hex).h; return h >= 70 && h < 330; };

const PSYCH: Record<Family, { mood: string; keywords: string[]; uses: string[] }> = {
  red: { mood: "Energy, urgency, passion and appetite. Red commands attention and raises pulse rate in perception studies.", keywords: ["Passion", "Urgency", "Power"], uses: ["Sale banners and CTAs", "Food and beverage brands", "Alerts and error states"] },
  orange: { mood: "Friendly, enthusiastic and playful. Orange feels warm and approachable without red's aggression.", keywords: ["Creative", "Playful", "Warm"], uses: ["Call-to-action buttons", "Youth and creative brands", "Highlights and badges"] },
  yellow: { mood: "Optimism, clarity and attention. Yellow is the most luminous hue and lifts a layout fast.", keywords: ["Optimistic", "Bright", "Attention"], uses: ["Highlights and warnings", "Children's products", "Accents on dark backgrounds"] },
  green: { mood: "Growth, balance and health. Green reads as natural, calming and trustworthy.", keywords: ["Growth", "Balance", "Fresh"], uses: ["Wellness and sustainability brands", "Success states", "Finance and eco products"] },
  teal: { mood: "Calm clarity with a modern edge. Teal blends the trust of blue and the freshness of green.", keywords: ["Calm", "Clarity", "Modern"], uses: ["Healthcare and SaaS", "Dashboards and data UI", "Spa and wellness"] },
  blue: { mood: "Trust, stability and intelligence. Blue is the most widely liked color and the default of technology and finance.", keywords: ["Trust", "Stable", "Intelligent"], uses: ["Fintech and enterprise software", "Primary buttons and links", "Corporate presentations"] },
  purple: { mood: "Imagination, luxury and mystery. Purple signals creativity and premium positioning.", keywords: ["Creative", "Luxury", "Imaginative"], uses: ["Premium and beauty brands", "Creative tools", "Gradients and hero sections"] },
  pink: { mood: "Care, romance and playfulness. Pink ranges from soft and tender to loud and rebellious.", keywords: ["Tender", "Playful", "Romantic"], uses: ["Fashion and beauty", "Wedding invitations", "Bold youth branding"] },
  brown: { mood: "Earthy, dependable and cozy. Brown grounds a design with warmth and craft.", keywords: ["Earthy", "Warm", "Reliable"], uses: ["Coffee, craft and artisan brands", "Interior inspiration", "Editorial layouts"] },
  gray: { mood: "Neutral, composed and sophisticated. Gray lets other colors speak.", keywords: ["Neutral", "Balanced", "Refined"], uses: ["UI surfaces and borders", "Body text", "Minimal layouts"] },
  black: { mood: "Authority, elegance and depth. Black adds drama and makes accents glow.", keywords: ["Elegant", "Powerful", "Formal"], uses: ["Luxury branding", "Dark mode backgrounds", "Typography"] },
  white: { mood: "Space, purity and simplicity. White gives content room to breathe.", keywords: ["Clean", "Open", "Simple"], uses: ["Backgrounds and cards", "Minimal layouts", "Reversed text on color"] },
};
export const psychology = (hex: string) => PSYCH[colorFamily(hex)];
