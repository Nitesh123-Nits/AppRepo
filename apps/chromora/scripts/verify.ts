import * as c from "../lib/color";
let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) { fail++; console.error("FAIL", name, got, want); } else console.log("ok  ", name); };
const near = (name: string, got: number, want: number, tol = 0.01) => { const ok = Math.abs(got - want) <= tol; if (!ok) { fail++; console.error("FAIL", name, got, want); } else console.log("ok  ", name, got.toFixed(3)); };
// Known references
near("contrast black/white = 21", c.contrastRatio("#000000", "#FFFFFF"), 21, 0.001);
near("contrast #777 / white ≈ 4.48", c.contrastRatio("#777777", "#FFFFFF"), 4.48, 0.01);
near("contrast #767676 / white ≈ 4.54 (AA)", c.contrastRatio("#767676", "#FFFFFF"), 4.54, 0.01);
eq("767676 passes AA", c.wcag("#767676", "#FFFFFF").aaNormal, true);
eq("777777 fails AA", c.wcag("#777777", "#FFFFFF").aaNormal, false);
eq("rgb->hsl red", c.rgbToHsl({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, l: 50 });
eq("hex 635BFF -> rgb", c.hexToRgb("#635BFF"), { r: 99, g: 91, b: 255 });
eq("hsl roundtrip", c.hslToHex(...(Object.values(c.hexToHsl("#635BFF")) as [number, number, number])), "#635BFF");
eq("hsv roundtrip", c.rgbToHex(c.hsvToRgb(c.rgbToHsv(c.hexToRgb("#FFB86B")))), "#FFB86B");
eq("cmyk black", c.rgbToCmyk({ r: 0, g: 0, b: 0 }), { c: 0, m: 0, y: 0, k: 100 });
eq("cmyk of #FF0000", c.fmtCmyk("#FF0000"), "cmyk(0%, 100%, 100%, 0%)");
eq("hsv of #00FF00", c.fmtHsv("#00FF00"), "hsv(120, 100%, 100%)");
eq("short hex", c.normalizeHex("#abc"), "#AABBCC");
eq("parse rgb()", c.parseColor("rgb(99, 91, 255)"), "#635BFF");
eq("parse hsl()", c.parseColor("hsl(0, 100%, 50%)"), "#FF0000");
eq("complement of red", c.complementary("#FF0000")[0], "#00FFFF");
const sug = c.suggestForeground("#777777", "#FFFFFF", 4.5);
eq("suggested fg meets AA", c.contrastRatio(sug, "#FFFFFF") >= 4.5, true);
eq("name of #FF0000-ish", c.colorName("#E32636"), "Red");
if (fail) { console.error(fail + " failures"); process.exit(1); } else console.log("\nall color checks passed");

import * as h from "../lib/harmony";
// Determinism + validity
const a = h.generatePalette({ mode: "triadic", count: 5, seed: 42 });
const b = h.generatePalette({ mode: "triadic", count: 5, seed: 42 });
if (JSON.stringify(a) !== JSON.stringify(b)) { console.error("FAIL deterministic"); process.exit(1); } else console.log("ok   deterministic generation", a.join(" "));
let worst = 100, bad = 0;
for (const m of h.MODES) for (const n of [2, 5, 10]) for (let s = 1; s <= 40; s++) {
  const p = h.generatePalette({ mode: m.id, count: n, seed: s * 7919 });
  if (p.length !== n || p.some((x) => !/^#[0-9A-F]{6}$/.test(x))) { bad++; console.error("FAIL invalid", m.id, n, p); }
  if (n === 5) worst = Math.min(worst, h.scorePalette(p));
}
// locks
const lk = h.generatePalette({ mode: "analogous", count: 5, seed: 5, locked: [null, "#635BFF", null, null, "#FFB86B"] });
if (lk[1] !== "#635BFF" || lk[4] !== "#FFB86B") { console.error("FAIL lock", lk); process.exit(1); } else console.log("ok   locked colors preserved");
console.log("worst 5-color score over all modes:", worst, bad ? "INVALID: " + bad : "");
if (bad) process.exit(1);

import * as P from "../lib/palettes";
let bad2 = 0;
for (const p of P.CURATED) { if (p.colors.length < 4 || p.colors.some((c) => !/^#[0-9A-F]{6}$/.test(c))) { bad2++; console.error("bad curated", p.name); } }
const ids = new Set(P.CURATED.map((p) => p.id)); if (ids.size !== P.CURATED.length) { bad2++; console.error("duplicate curated ids"); }
console.log("curated:", P.CURATED.length, "categories:", P.CATEGORIES.length);
const t0 = Date.now(); const pool = P.getPool(2000); console.log("generated 2000 in", Date.now() - t0, "ms");
const sc = pool.slice(P.CURATED.length).map((p) => (require("../lib/harmony") as typeof h).scorePalette(p.colors)); console.log("generated avg score", Math.round(sc.reduce((a, b) => a + b, 0) / sc.length), "min", Math.min(...sc));
console.log("sample", pool.slice(P.CURATED.length, P.CURATED.length + 4).map((p) => p.name + " " + p.colors.join("")).join(" | "));
const r1 = P.queryPalettes({ q: "ocean blue" }, 5); console.log("ocean blue ->", r1.items.map((p) => p.name).join(", "));
const r2 = P.queryPalettes({ q: "luxury gold" }, 5); console.log("luxury gold ->", r2.items.map((p) => p.name).join(", "));
const r3 = P.queryPalettes({ q: "#635BFF" }, 3); console.log("#635BFF ->", r3.items.map((p) => p.name).join(", "));
const r4 = P.queryPalettes({ theme: "dark", tone: "warm" }, 5); console.log("dark+warm ->", r4.items.map((p) => p.name).join(", "));
const r5 = P.queryPalettes({ q: "dark purple" }, 5); console.log("dark purple ->", r5.items.map((p) => p.name).join(", "));
if (P.getPalette("g-luxury-12")?.id !== "g-luxury-12" || P.getPalette("h-635bff-a5a0ff-ffb86b")?.colors.length !== 3) { bad2++; console.error("id resolution"); }
if (bad2) process.exit(1);

import * as E from "../lib/export";
const css = E.formatPalette(["#635BFF", "#A5A0FF", "#FFB86B", "#F8F7FF", "#25233A"], "css-vars");
console.log(css);
console.log(E.formatPalette(["#635BFF", "#A5A0FF", "#FFB86B", "#F8F7FF", "#25233A"], "tailwind").split("\n").slice(0, 10).join("\n"));
import * as I from "../lib/image";
const px = new Uint8ClampedArray(4 * 1000); for (let i = 0; i < 1000; i++) { const red = i < 600; px.set(red ? [220, 30, 30, 255] : [20, 60, 200, 255], i * 4); }
const sw = I.extractFromPixels(px, 6); console.log("image extraction:", sw);
if (sw.length !== 2 || Math.abs(sw[0].share - 0.6) > 0.02) { console.error("FAIL image extract"); process.exit(1); }
