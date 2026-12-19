"use client";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { UploadCloud, Wand2, Heart, Copy, Download } from "lucide-react";
import { extractFromFile, type Swatch } from "@/lib/image";
import { colorName, fmtRgb, readableOn } from "@/lib/color";
import { generatePalette } from "@/lib/harmony";
import { paletteFromHexes, paletteForColor } from "@/lib/palettes";
import { useStore } from "@/lib/store";
import { useCopy } from "./hooks";
import Modal from "./Modal";
import ExportPanel from "./ExportPanel";
import { PaletteCard } from "./PaletteCard";
import { paletteHref, colorHref, collectionHref, absolute } from "@/lib/routes";

export default function ImageToPalette() {
  const copy = useCopy(); const toast = useStore((s) => s.toast), fav = useStore((s) => s.toggleFavorite);
  const [url, setUrl] = useState<string | null>(null); const [sw, setSw] = useState<Swatch[]>([]); const [k, setK] = useState(8); const [busy, setBusy] = useState(false); const [drag, setDrag] = useState(false); const [exp, setExp] = useState(false);
  const file = useRef<File | null>(null); const input = useRef<HTMLInputElement>(null);
  const run = useCallback(async (f: File, kk: number) => {
    if (!f.type.startsWith("image/")) return toast("Please choose an image file");
    setBusy(true); try { file.current = f; const r = await extractFromFile(f, kk); setUrl((u) => { if (u) URL.revokeObjectURL(u); return r.url; }); setSw(r.swatches); } catch { toast("That image could not be read"); } finally { setBusy(false); }
  }, [toast]);
  const dominant = sw.slice(0, 3), secondary = sw.slice(3); const main = sw.slice(0, 5).map((s) => s.hex);
  const combos = sw[0] ? (["analogous", "complementary", "triadic", "monochromatic"] as const).map((m) => ({ m, cols: generatePalette({ mode: m, count: 5, base: sw[0].hex, seed: 7 + m.length * 13 }) })) : [];
  const similar = sw[0] ? paletteForColor(sw[0].hex, 3) : [];
  const pal = main.length >= 2 ? paletteFromHexes(main, { name: "From image", category: "creative" }) : null;
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6">
      <p className="label">Extraction</p><h1 className="h-display mt-1.5 text-4xl font-medium sm:text-5xl">Image to palette</h1><p className="mt-3 max-w-2xl text-muted">Drop a photo, screenshot or artwork. Colors are extracted by k-means clustering in your browser — the image never leaves your device.</p>
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) run(f, k); }}
        className={`mt-8 grid overflow-hidden rounded-xl3 border-2 border-dashed transition ${drag ? "border-brand bg-brand/5" : "border-line"} ${url ? "md:grid-cols-[1.2fr_1fr]" : ""}`}>
        {url && <div className="relative min-h-[260px] bg-sunken"><img src={url} alt="Uploaded" className="absolute inset-0 h-full w-full object-contain" /></div>}
        <div className="grid place-items-center p-8 text-center"><div><UploadCloud size={34} className="mx-auto text-brand" /><p className="mt-3 font-semibold">{busy ? "Analyzing…" : url ? "Replace image" : "Drag & drop an image"}</p><p className="mt-1 text-sm text-muted">PNG, JPG, WebP, GIF or SVG</p>
          <button onClick={() => input.current?.click()} className="btn-primary mt-4">Choose file</button><input ref={input} hidden type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) run(f, k); e.target.value = ""; }} />
          <label className="mt-5 block text-xs text-muted">Colors to extract: <b className="text-ink">{k}</b><input type="range" min={3} max={12} value={k} onChange={(e) => { setK(+e.target.value); if (file.current) run(file.current, +e.target.value); }} className="mx-auto mt-1 block w-48" /></label></div></div>
      </div>
      {sw.length > 0 && <div className="mt-10 space-y-10">
        <section><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Proportions</h2>
          <div className="flex gap-2"><button className="btn-ghost" onClick={() => pal && fav(pal)}><Heart size={14} /> Save</button><button className="btn-ghost" onClick={() => setExp(true)}><Download size={14} /> Export</button>{pal && <Link className="btn-brand" href={`/generate?c=${main.map((c) => c.slice(1).toLowerCase()).join("-")}`}><Wand2 size={14} /> Open in generator</Link>}</div></div>
          <div className="flex h-16 overflow-hidden rounded-2xl border border-line" role="img" aria-label="Color proportions">{sw.map((s) => <button key={s.hex} onClick={() => copy(s.hex, s.hex, s.hex)} className="grid place-items-center text-[11px] font-semibold transition hover:brightness-110" style={{ background: s.hex, width: `${s.share * 100}%`, color: readableOn(s.hex), minWidth: 6 }} title={`${s.hex} · ${(s.share * 100).toFixed(1)}%`}>{s.share > 0.06 ? `${Math.round(s.share * 100)}%` : ""}</button>)}</div></section>
        {[["Dominant colors", dominant], ["Secondary colors", secondary]].map(([t, list]) => (list as Swatch[]).length > 0 && <section key={t as string}><h2 className="mb-3 text-lg font-semibold">{t as string}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{(list as Swatch[]).map((s) => <div key={s.hex} className="card overflow-hidden"><button onClick={() => copy(s.hex, s.hex, s.hex)} className="block h-24 w-full" style={{ background: s.hex }} aria-label={`Copy ${s.hex}`} /><div className="flex items-center justify-between p-3"><div><Link href={colorHref(s.hex)} className="font-mono text-sm font-semibold hover:text-brand">{s.hex}</Link><p className="text-xs text-muted">{colorName(s.hex)} · {fmtRgb(s.hex).slice(4, -1)}</p></div><span className="rounded-full bg-sunken px-2.5 py-1 text-xs font-semibold tabular-nums">{(s.share * 100).toFixed(1)}%</span></div></div>)}</div></section>)}
        <section><h2 className="mb-3 text-lg font-semibold">Generated combinations</h2><p className="mb-3 text-sm text-muted">Harmonies built around the dominant color.</p>
          <div className="grid gap-3 sm:grid-cols-2">{combos.map(({ m, cols }) => <Link key={m} href={`/generate?c=${cols.map((c) => c.slice(1).toLowerCase()).join("-")}`} className="group card overflow-hidden"><div className="flex h-20">{cols.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</div><p className="flex items-center justify-between px-3 py-2 text-sm font-medium capitalize">{m}<span className="text-xs text-muted group-hover:text-brand">Remix →</span></p></Link>)}</div></section>
        <section><h2 className="mb-3 text-lg font-semibold">Similar palettes</h2><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{similar.map((p) => <PaletteCard key={p.id} palette={p} />)}</div></section>
      </div>}
      <Modal open={exp} onClose={() => setExp(false)} title="Export extracted palette" wide>{pal && <ExportPanel colors={pal.colors} name="From image" />}</Modal>
    </div>
  );
}
void Copy;
