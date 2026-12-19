"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search, Pipette } from "lucide-react";
import { parseColor, NAMED, colorName } from "@/lib/color";
import { useStore } from "@/lib/store";
import { useHydrated } from "./hooks";
import { paletteHref, colorHref, collectionHref, absolute } from "@/lib/routes";

export default function ColorLookup() {
  const router = useRouter(); const [v, setV] = useState("#635BFF"); const [err, setErr] = useState(""); const fav = useStore((s) => s.favoriteColors); const h = useHydrated();
  const hex = parseColor(v) ?? NAMED.find((n) => n.name.toLowerCase() === v.trim().toLowerCase())?.hex ?? null;
  const go = () => { if (!hex) return setErr("Enter a HEX (#635BFF), rgb(99,91,255), hsl(244,100%,68%) or a color name like “Teal”."); router.push(colorHref(hex)); };
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-12 sm:px-6">
      <p className="label">Color tools</p><h1 className="h-display mt-1.5 text-4xl font-medium sm:text-5xl">Color lookup</h1><p className="mt-3 max-w-xl text-muted">Paste any color to see its name, every format, shade scale, harmonies, psychology and related palettes.</p>
      <form onSubmit={(e) => { e.preventDefault(); go(); }} className="mt-8 flex flex-wrap items-center gap-3">
        <label className="card flex min-w-[260px] flex-1 items-center gap-3 rounded-full py-2 pl-3 pr-2"><span className="h-9 w-9 shrink-0 rounded-full border border-line" style={{ background: hex ?? "transparent" }} /><input value={v} onChange={(e) => { setV(e.target.value); setErr(""); }} className="w-full bg-transparent py-1.5 font-mono text-base outline-none" aria-label="Color value" placeholder="#635BFF, rgb(…), hsl(…) or a name" /><button className="btn-primary"><Search size={15} /> Look up</button></label>
        <label className="btn-ghost cursor-pointer"><Pipette size={15} /> Pick<input type="color" className="sr-only" value={hex ?? "#635bff"} onChange={(e) => { setV(e.target.value.toUpperCase()); router.push(colorHref(e.target.value)); }} /></label>
      </form>
      {err && <p className="mt-3 text-sm text-red-500" role="alert">{err}</p>}{hex && !err && <p className="mt-3 text-sm text-muted">Reads as <b className="text-ink">{colorName(hex)}</b> · {hex}</p>}
      <h2 className="mb-3 mt-12 text-lg font-semibold">Browse named colors</h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">{NAMED.map((n) => <Link key={n.name} href={colorHref(n.hex)} className="group overflow-hidden rounded-xl border border-line"><span className="block h-14 transition group-hover:h-[4.25rem]" style={{ background: n.hex }} /><span className="block truncate px-2 py-1.5 text-[11px] font-medium">{n.name}</span></Link>)}</div>
      {h && fav.length > 0 && <><h2 className="mb-3 mt-12 text-lg font-semibold">Your saved colors</h2><div className="flex flex-wrap gap-2">{fav.map((c) => <Link key={c} href={colorHref(c)} className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-xs hover:bg-sunken"><span className="h-6 w-6 rounded-full border border-line" style={{ background: c }} /><span className="font-mono">{c}</span></Link>)}</div></>}
    </div>
  );
}
