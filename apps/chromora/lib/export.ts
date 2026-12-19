import { hexToRgb, hexToHsl, colorName, scale, fmtRgb, fmtHsl, readableOn, normalizeHex } from "./color";
import { assignRoles } from "./harmony";

export type ExportFormat = "css-vars" | "css-classes" | "scss" | "json" | "tailwind" | "js" | "hex" | "rgb" | "hsl" | "gradient" | "text";
export const FORMATS: { id: ExportFormat; label: string; ext: string; mime: string }[] = [
  { id: "css-vars", label: "CSS variables", ext: "css", mime: "text/css" },
  { id: "css-classes", label: "CSS classes", ext: "css", mime: "text/css" },
  { id: "scss", label: "SCSS variables", ext: "scss", mime: "text/x-scss" },
  { id: "tailwind", label: "Tailwind config", ext: "js", mime: "text/javascript" },
  { id: "json", label: "JSON", ext: "json", mime: "application/json" },
  { id: "js", label: "JavaScript object", ext: "js", mime: "text/javascript" },
  { id: "gradient", label: "CSS gradient", ext: "css", mime: "text/css" },
  { id: "hex", label: "HEX list", ext: "txt", mime: "text/plain" },
  { id: "rgb", label: "RGB list", ext: "txt", mime: "text/plain" },
  { id: "hsl", label: "HSL list", ext: "txt", mime: "text/plain" },
];

/** Entries: five semantic roles first, then any palette colors the roles did not claim. */
export function entries(colors: string[]): { key: string; hex: string }[] {
  const roles = assignRoles(colors);
  const out: { key: string; hex: string }[] = (["primary", "secondary", "accent", "background", "text"] as const).map((k) => ({ key: k, hex: roles[k] }));
  const used = new Set(out.map((e) => e.hex.toUpperCase()));
  colors.forEach((c, i) => { if (!used.has(c.toUpperCase())) { out.push({ key: `tone-${i + 1}`, hex: c.toUpperCase() }); used.add(c.toUpperCase()); } });
  return out;
}
export function gradientCss(colors: string[], angle = 90) { return `linear-gradient(${angle}deg, ${colors.map((c, i) => `${c} ${Math.round((i / Math.max(1, colors.length - 1)) * 100)}%`).join(", ")})`; }

export function formatPalette(colors: string[], fmt: ExportFormat, name = "palette"): string {
  const e = entries(colors);
  const camel = (k: string) => k.replace(/-(\w)/g, (_, c) => c.toUpperCase());
  switch (fmt) {
    case "css-vars": return `:root {\n${e.map((x) => `  --color-${x.key}: ${x.hex};`).join("\n")}\n}`;
    case "css-classes": return e.map((x) => `.bg-${x.key} { background-color: ${x.hex}; }\n.text-${x.key} { color: ${x.hex}; }\n.border-${x.key} { border-color: ${x.hex}; }`).join("\n\n");
    case "scss": return e.map((x) => `$color-${x.key}: ${x.hex};`).join("\n");
    case "json": return JSON.stringify({ name, colors: Object.fromEntries(e.map((x) => [x.key, x.hex])), palette: colors.map((c) => ({ hex: c, name: colorName(c), rgb: hexToRgb(c), hsl: (({ h, s, l }) => ({ h: Math.round(h), s: Math.round(s), l: Math.round(l) }))(hexToHsl(c)) })) }, null, 2);
    case "tailwind": {
      const primary = scale(e[0].hex);
      const lines = e.map((x) => x.key === "primary"
        ? `        primary: {\n          DEFAULT: '${x.hex}',\n${primary.map((s) => `          ${s.step}: '${s.hex}',`).join("\n")}\n        },`
        : `        ${/-/.test(x.key) ? `'${x.key}'` : x.key}: '${x.hex}',`);
      return `/** @type {import('tailwindcss').Config} */\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n${lines.join("\n")}\n      },\n    },\n  },\n};`;
    }
    case "js": return `export const ${camel(name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "palette")} = {\n${e.map((x) => `  ${/-/.test(x.key) ? `"${x.key}"` : x.key}: "${x.hex}",`).join("\n")}\n};`;
    case "gradient": return `background: ${gradientCss(colors)};`;
    case "hex": return colors.join("\n");
    case "rgb": return colors.map(fmtRgb).join("\n");
    case "hsl": return colors.map(fmtHsl).join("\n");
    default: return colors.join(", ");
  }
}

export const COLOR_COPY_FORMATS = ["HEX", "RGB", "HSL", "CSS var", "Tailwind", "JSON", "SCSS"] as const;
export type ColorCopyFormat = (typeof COLOR_COPY_FORMATS)[number];
export function formatColor(hex: string, f: ColorCopyFormat, key = "primary"): string {
  switch (f) {
    case "HEX": return hex;
    case "RGB": return fmtRgb(hex);
    case "HSL": return fmtHsl(hex);
    case "CSS var": return `--color-${key}: ${hex};`;
    case "Tailwind": return `'${key}': '${hex}'`;
    case "JSON": return JSON.stringify({ hex, rgb: hexToRgb(hex), name: colorName(hex) });
    case "SCSS": return `$color-${key}: ${hex};`;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try {
      const ta = document.createElement("textarea"); ta.value = text; ta.style.cssText = "position:fixed;opacity:0;top:0;left:0"; document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); document.body.removeChild(ta); return ok;
    } catch { return false; }
  }
}
type Cap = { isNativePlatform?: () => boolean; Plugins?: Record<string, any> };
const cap = (): Cap | undefined => (typeof window === "undefined" ? undefined : (window as unknown as { Capacitor?: Cap }).Capacitor);
const toBase64 = (blob: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] ?? ""); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });

/** Saves a file. In the Android app the WebView can't download blobs, so it goes through the share sheet. */
export function download(filename: string, data: Blob | string, mime = "text/plain") {
  const blob = typeof data === "string" ? new Blob([data], { type: mime }) : data;
  const c = cap();
  if (c?.isNativePlatform?.() && c.Plugins?.Filesystem && c.Plugins?.Share) {
    toBase64(blob).then(async (b64) => {
      const r = await c.Plugins!.Filesystem.writeFile({ path: filename, data: b64, directory: "CACHE" });
      await c.Plugins!.Share.share({ title: filename, url: r.uri });
    }).catch(() => {});
    return;
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const fileSafe = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "palette";

// ---- Image / vector exports ----
export function paletteSvg(colors: string[], name = "Palette", w = 1200, h = 630): string {
  const bandH = h - 110, cw = w / colors.length;
  const rects = colors.map((c, i) => `<rect x="${i * cw}" y="0" width="${cw + 0.5}" height="${bandH}" fill="${c}"/><text x="${i * cw + cw / 2}" y="${bandH - 36}" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="${Math.min(26, cw / 5.5)}" font-weight="600" fill="${readableOn(c)}">${c}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#FAF8F5"/>${rects}<text x="40" y="${bandH + 66}" font-family="Georgia, serif" font-size="38" fill="#1C1923">${name.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text><text x="${w - 40}" y="${bandH + 64}" text-anchor="end" font-family="ui-sans-serif, Arial" font-size="22" fill="#6F6A78">chromora</text></svg>`;
}
export async function palettePngBlob(colors: string[], name = "Palette", w = 1600, h = 840): Promise<Blob> {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d")!;
  g.fillStyle = "#FAF8F5"; g.fillRect(0, 0, w, h);
  const bandH = h - 150, cw = w / colors.length;
  colors.forEach((c, i) => {
    g.fillStyle = c; g.fillRect(Math.floor(i * cw), 0, Math.ceil(cw) + 1, bandH);
    g.fillStyle = readableOn(c); g.font = `600 ${Math.min(34, cw / 5.5)}px ui-monospace, Menlo, monospace`; g.textAlign = "center"; g.fillText(c, i * cw + cw / 2, bandH - 48);
  });
  g.fillStyle = "#1C1923"; g.textAlign = "left"; g.font = "48px Georgia, serif"; g.fillText(name, 56, bandH + 88);
  g.fillStyle = "#6F6A78"; g.textAlign = "right"; g.font = "28px ui-sans-serif, Arial"; g.fillText("chromora", w - 56, bandH + 86);
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("png failed"))), "image/png"));
}
export async function palettePdfBlob(colors: string[], name = "Palette"): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const cw = W / colors.length, bandH = H - 120;
  colors.forEach((c, i) => {
    const { r, g, b } = hexToRgb(c); doc.setFillColor(r, g, b); doc.rect(i * cw, 0, cw + 0.5, bandH, "F");
    const t = hexToRgb(readableOn(c)); doc.setTextColor(t.r, t.g, t.b); doc.setFont("courier", "bold"); doc.setFontSize(Math.min(18, cw / 6));
    doc.text(c, i * cw + cw / 2, bandH - 52, { align: "center" }); doc.setFont("helvetica", "normal"); doc.setFontSize(Math.min(11, cw / 9));
    doc.text(colorName(c), i * cw + cw / 2, bandH - 34, { align: "center" }); doc.text(fmtRgb(c).replace("rgb", "RGB"), i * cw + cw / 2, bandH - 20, { align: "center" });
  });
  doc.setTextColor(28, 25, 35); doc.setFont("times", "normal"); doc.setFontSize(26); doc.text(name, 36, bandH + 56);
  doc.setTextColor(111, 106, 120); doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.text("chromora", W - 36, bandH + 54, { align: "right" });
  return doc.output("blob");
}
export const safeHex = (s: string) => normalizeHex(s);
