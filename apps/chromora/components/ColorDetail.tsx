"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Copy, Heart, Contrast, Wand2 } from "lucide-react";
import { colorName, nearestNamed, fmtRgb, fmtHsl, fmtHsv, fmtCmyk, readableOn, scale, lighterShades, darkerShades, complementary, analogous, triadic, splitComplementary, tetradic, psychology, colorFamily, wcag, hexToLab, deltaE, mix } from "@/lib/color";
import { formatColor, COLOR_COPY_FORMATS } from "@/lib/export";
import { paletteForColor, type Palette } from "@/lib/palettes";
import { useStore } from "@/lib/store";
import { useCopy, useHydrated } from "./hooks";
import { PaletteCard } from "./PaletteCard";
import { paletteHref, colorHref, collectionHref, absolute } from "@/lib/routes";

function Swatches({ title, colors, note }: { title: string; colors: string[]; note?: string }) {
  const copy = useCopy();
  return (
    <div><div className="mb-2 flex items-baseline justify-between"><h3 className="text-sm font-semibold">{title}</h3>{note && <span className="text-xs text-muted">{note}</span>}</div>
      <div className="flex overflow-hidden rounded-xl2 border border-line">{colors.map((c, i) => (
        <div key={i} className="group relative flex-1"><button onClick={() => copy(c, c, c)} className="block h-20 w-full transition-[filter] hover:brightness-95" style={{ background: c, color: readableOn(c) }} aria-label={`Copy ${c}`}><span className="absolute inset-x-0 bottom-1.5 text-center font-mono text-[10px] opacity-0 transition group-hover:opacity-100 sm:text-[11px]">{c.slice(1)}</span></button>
          <Link href={colorHref(c)} className="sr-only focus:not-sr-only">{c}</Link></div>))}</div></div>
  );
}

export default function ColorDetail({ hex }: { hex: string }) {
  const copy = useCopy(); const fav = useStore((s) => s.favoriteColors.includes(hex)), toggle = useStore((s) => s.toggleFavColor); const h = useHydrated();
  const name = colorName(hex); const near = nearestNamed(hex, 1)[0]; const exact = deltaE(hexToLab(hex), near.lab) < 1.5; const ps = psychology(hex); const fg = readableOn(hex);
  const [related, setRelated] = useState<Palette[]>([]); useEffect(() => setRelated(paletteForColor(hex, 6)), [hex]);
  const rows: [string, string][] = [["HEX", hex], ["RGB", fmtRgb(hex)], ["HSL", fmtHsl(hex)], ["HSV", fmtHsv(hex)], ["CMYK", fmtCmyk(hex)]];
  const dev = COLOR_COPY_FORMATS.filter((f) => !["HEX", "RGB", "HSL"].includes(f));
  const wW = wcag("#FFFFFF", hex), wB = wcag("#000000", hex);
  return (
    <div className="pb-6">
      <section className="relative" style={{ background: hex, color: fg }}>
        <div className="mx-auto flex min-h-[380px] max-w-[1320px] flex-col justify-end gap-6 px-4 py-10 sm:px-6 md:min-h-[440px] md:flex-row md:items-end md:justify-between">
          <div><p className="text-xs font-semibold uppercase tracking-[.16em] opacity-70">{exact ? "Color name" : `Nearest name · ${near.hex}`}</p>
            <h1 className="h-display mt-2 text-5xl font-medium sm:text-7xl">{name}</h1><button onClick={() => copy(hex, hex, hex)} className="mt-3 inline-flex items-center gap-2 font-mono text-xl font-semibold opacity-90 hover:opacity-100" aria-label="Copy hex">{hex}<Copy size={17} /></button></div>
          <div className="flex flex-wrap gap-2"><button onClick={() => toggle(hex)} aria-pressed={h && fav} className="btn border backdrop-blur" style={{ borderColor: fg + "55", color: fg, background: fg + "14" }}><Heart size={15} fill={h && fav ? "currentColor" : "none"} /> {h && fav ? "Saved" : "Save color"}</button>
            <Link href={`/generate?c=${[hex, ...analogous(hex), ...complementary(hex)].map((c) => c.slice(1).toLowerCase()).join("-")}`} className="btn" style={{ background: fg, color: hex }}><Wand2 size={15} /> Build palette from this</Link></div>
        </div>
      </section>
      <div className="mx-auto mt-10 max-w-[1320px] space-y-12 px-4 sm:px-6">
        <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="card divide-y divide-line overflow-hidden"><p className="label px-5 py-3">Color formats</p>{rows.map(([k, v]) => (
            <button key={k} onClick={() => copy(v, k, hex)} className="group flex w-full items-center justify-between px-5 py-3 text-left transition hover:bg-sunken"><span className="w-14 text-xs font-semibold text-muted">{k}</span><span className="flex-1 font-mono text-sm">{v}</span><Copy size={14} className="text-muted opacity-0 transition group-hover:opacity-100" /></button>))}
            {dev.map((f) => { const v = formatColor(hex, f, name.toLowerCase().replace(/\s+/g, "-")); return <button key={f} onClick={() => copy(v, f, hex)} className="group flex w-full items-center justify-between px-5 py-3 text-left transition hover:bg-sunken"><span className="w-14 text-xs font-semibold text-muted">{f}</span><span className="flex-1 truncate font-mono text-xs">{v}</span><Copy size={14} className="text-muted opacity-0 transition group-hover:opacity-100" /></button>; })}</div>
          <div className="space-y-6">
            <div className="card p-5"><p className="label">Mood & psychology</p><p className="mt-2 leading-relaxed">{ps.mood}</p><div className="mt-3 flex flex-wrap gap-1.5">{ps.keywords.map((k) => <span key={k} className="chip">{k}</span>)}<span className="chip capitalize">{colorFamily(hex)} family</span></div></div>
            <div className="card p-5"><p className="label">Suggested use cases</p><ul className="mt-2 space-y-1.5 text-sm">{ps.uses.map((u) => <li key={u} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: hex }} />{u}</li>)}</ul></div>
            <div className="card p-5"><p className="label flex items-center gap-1.5"><Contrast size={12} /> Text on this color</p>
              <div className="mt-3 grid grid-cols-2 gap-3">{[["White text", "#FFFFFF", wW], ["Black text", "#000000", wB]].map(([l, c, w]) => (<div key={l as string} className="rounded-xl p-3" style={{ background: hex, color: c as string }}><p className="text-sm font-semibold">{l as string}</p><p className="font-mono text-xs opacity-90">{(w as ReturnType<typeof wcag>).ratio.toFixed(2)}:1 · {(w as ReturnType<typeof wcag>).aaaNormal ? "AAA" : (w as ReturnType<typeof wcag>).aaNormal ? "AA" : (w as ReturnType<typeof wcag>).aaLarge ? "AA Large" : "Fail"}</p></div>))}</div>
              <Link href={`/tools/contrast-checker?bg=${hex.slice(1)}`} className="mt-3 inline-block text-sm font-medium text-brand hover:underline">Check against any color →</Link></div>
          </div>
        </section>
        <section className="space-y-6"><h2 className="h-display text-3xl font-medium">Variations</h2>
          <Swatches title="Shade scale" note="Tailwind-style 50 – 950" colors={scale(hex).map((s) => s.hex)} />
          <div className="grid gap-6 md:grid-cols-2"><Swatches title="Lighter shades" colors={[...lighterShades(hex, 5)].reverse().concat(hex)} /><Swatches title="Darker shades" colors={[hex, ...darkerShades(hex, 5)]} /></div>
          <div className="grid gap-6 md:grid-cols-2"><Swatches title="Tints (mixed with white)" colors={[0, 0.2, 0.4, 0.6, 0.8].map((t) => mix(hex, "#FFFFFF", t))} /><Swatches title="Shades (mixed with black)" colors={[0, 0.2, 0.4, 0.6, 0.8].map((t) => mix(hex, "#000000", t))} /></div></section>
        <section className="space-y-6"><h2 className="h-display text-3xl font-medium">Harmonies</h2>
          <div className="grid gap-6 md:grid-cols-2"><Swatches title="Complementary" colors={[hex, ...complementary(hex)]} /><Swatches title="Analogous" colors={[analogous(hex)[0], hex, analogous(hex)[1]]} /><Swatches title="Triadic" colors={[hex, ...triadic(hex)]} /><Swatches title="Split complementary" colors={[hex, ...splitComplementary(hex)]} /></div>
          <Swatches title="Tetradic" colors={[hex, ...tetradic(hex)]} /></section>
        <section><h2 className="h-display mb-4 text-3xl font-medium">Related palettes</h2><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{related.map((p) => <PaletteCard key={p.id} palette={p} />)}</div></section>
      </div>
    </div>
  );
}
