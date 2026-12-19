"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Wand2, LayoutTemplate, Contrast, Eye, Heart, Copy } from "lucide-react";
import { type Palette, categoryById, statsOf, fmtCount, tagsOf, getPool } from "@/lib/palettes";
import { colorName, fmtRgb, fmtHsl, readableOn, wcag, hexDistance } from "@/lib/color";
import { assignRoles } from "@/lib/harmony";
import { COLOR_COPY_FORMATS, formatColor, type ColorCopyFormat } from "@/lib/export";
import { useStore } from "@/lib/store";
import { useCopy, useHydrated } from "./hooks";
import { FavoriteButton, CollectionPicker, PaletteCard } from "./PaletteCard";
import ExportPanel from "./ExportPanel";
import { paletteHref, colorHref, collectionHref, absolute } from "@/lib/routes";

export default function PaletteDetail({ palette }: { palette: Palette }) {
  const copy = useCopy(); const cat = categoryById(palette.category); const st = statsOf(palette); const remember = useStore((s) => s.remember);
  const likes = useStore((s) => s.likes), toggleLike = useStore((s) => s.toggleLike); const h = useHydrated();
  const [fmt, setFmt] = useState<ColorCopyFormat>("HEX"); const roles = useMemo(() => assignRoles(palette.colors), [palette]);
  const [related, setRelated] = useState<Palette[]>([]);
  useEffect(() => { remember(palette); }, [palette.id]); // eslint-disable-line
  useEffect(() => {
    const me = palette.colors;
    setRelated(getPool(700).filter((p) => p.id !== palette.id).map((p) => ({ p, d: p.colors.reduce((a, c) => a + Math.min(...me.map((m) => hexDistance(m, c))), 0) / p.colors.length })).sort((a, b) => a.d - b.d).slice(0, 6).map((x) => x.p));
  }, [palette]);
  const liked = h && likes.includes(palette.id);
  const pairs: [string, string, string][] = [["Heading", roles.text, roles.background], ["Body text", roles.text, roles.background], ["Button label", readableOn(roles.primary), roles.primary], ["Accent on bg", roles.accent, roles.background]];
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-6 pt-8 sm:px-6">
      <nav className="mb-4 text-sm text-muted" aria-label="Breadcrumb"><Link href="/explore" className="hover:text-ink">Explore</Link> / <Link href={`/explore?category=${cat.id}`} className="hover:text-ink">{cat.name}</Link></nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="h-display text-4xl font-medium sm:text-5xl">{palette.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted"><span>by {palette.creator}</span><span className="flex items-center gap-1"><Eye size={14} />{fmtCount(st.views)} views</span><span className="flex items-center gap-1"><Copy size={13} />{fmtCount(st.copies)} copies</span></p></div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => toggleLike(palette.id)} aria-pressed={liked} className={`btn-ghost ${liked ? "!text-rose-500" : ""}`}><Heart size={15} fill={liked ? "currentColor" : "none"} /> {fmtCount(st.likes + (liked ? 1 : 0))}</button>
          <div className="flex items-center gap-0.5 rounded-full border border-line bg-surface px-1"><FavoriteButton palette={palette} /><CollectionPicker palette={palette} /></div>
        </div>
      </div>
      <div className="mt-6 flex h-[320px] overflow-hidden rounded-xl3 border border-line shadow-lift sm:h-[400px]">
        {palette.colors.map((c, i) => (
          <button key={i} onClick={() => copy(formatColor(c, fmt, i === 0 ? "primary" : `color-${i + 1}`), c, c)} className="group relative flex-1 text-left transition-[flex-grow] duration-500 hover:flex-[1.7]" style={{ background: c, color: readableOn(c) }} aria-label={`Copy ${c}`}>
            <span className="absolute bottom-0 p-4 sm:p-5"><span className="block font-mono text-lg font-semibold sm:text-2xl">{c.slice(1)}</span><span className="block text-xs opacity-80 sm:text-sm">{colorName(c)}</span></span>
            <Copy size={16} className="absolute right-4 top-4 opacity-0 transition group-hover:opacity-80" />
          </button>))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2"><span className="label mr-1">Click copies as</span>{COLOR_COPY_FORMATS.map((f) => <button key={f} onClick={() => setFmt(f)} className={`chip ${fmt === f ? "chip-on" : ""}`}>{f}</button>)}</div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-8">
          <section><h2 className="mb-3 text-lg font-semibold">Colors</h2>
            <div className="card divide-y divide-line overflow-hidden">{palette.colors.map((c, i) => (
              <div key={i} className="flex flex-wrap items-center gap-4 p-3.5">
                <Link href={colorHref(c)} className="h-12 w-12 shrink-0 rounded-xl border border-line transition hover:scale-105" style={{ background: c }} aria-label={`Open ${c}`} />
                <div className="min-w-[110px] flex-1"><Link href={colorHref(c)} className="font-medium hover:text-brand">{colorName(c)}</Link><p className="font-mono text-xs text-muted">{c}</p></div>
                <div className="flex flex-wrap gap-1.5">{[c, fmtRgb(c), fmtHsl(c)].map((v) => <button key={v} onClick={() => copy(v, v, c)} className="rounded-lg border border-line px-2.5 py-1 font-mono text-[11px] text-muted transition hover:bg-sunken hover:text-ink">{v}</button>)}</div>
              </div>))}</div></section>
          <section><h2 className="mb-3 text-lg font-semibold">Suggested roles & contrast</h2>
            <div className="card p-4"><div className="mb-4 flex flex-wrap gap-2">{(Object.entries(roles) as [string, string][]).map(([k, v]) => <button key={k} onClick={() => copy(v, k, v)} className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-xs hover:bg-sunken"><span className="h-5 w-5 rounded-full border border-line" style={{ background: v }} /><span className="capitalize">{k}</span><span className="font-mono text-muted">{v}</span></button>)}</div>
              <div className="grid gap-2 sm:grid-cols-2">{pairs.map(([label, fg, bg]) => { const w = wcag(fg, bg); return (
                <div key={label} className="flex items-center justify-between rounded-xl border border-line p-2.5" ><span className="rounded-lg px-3 py-1.5 text-sm font-medium" style={{ color: fg, background: bg, border: "1px solid rgba(0,0,0,.08)" }}>{label}</span><span className="text-right text-xs"><b className="font-mono text-sm">{w.ratio.toFixed(2)}:1</b><br /><span className={w.aaNormal ? "text-emerald-600" : w.aaLarge ? "text-amber-600" : "text-red-500"}>{w.aaaNormal ? "AAA" : w.aaNormal ? "AA" : w.aaLarge ? "AA Large only" : "Fails"}</span></span></div>); })}</div>
              <Link href={`/tools/contrast-checker?fg=${roles.text.slice(1)}&bg=${roles.background.slice(1)}`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"><Contrast size={14} /> Open in contrast checker</Link></div></section>
        </div>
        <aside className="space-y-6">
          <div className="card p-5"><h2 className="mb-1 font-semibold">Use this palette</h2>
            <div className="mt-3 grid gap-2"><Link href={`/generate?c=${palette.colors.map((c) => c.slice(1).toLowerCase()).join("-")}`} className="btn-brand"><Wand2 size={15} /> Remix in generator</Link><Link href={`/preview?p=${palette.id}`} className="btn-ghost"><LayoutTemplate size={15} /> Preview in real designs</Link></div></div>
          <div className="card p-5"><h2 className="mb-3 font-semibold">Details</h2>
            <dl className="space-y-2 text-sm"><div className="flex justify-between"><dt className="text-muted">Category</dt><dd><Link href={`/explore?category=${cat.id}`} className="hover:text-brand">{cat.name}</Link></dd></div><div className="flex justify-between"><dt className="text-muted">Colors</dt><dd>{palette.colors.length}</dd></div><div className="flex justify-between"><dt className="text-muted">Source</dt><dd className="capitalize">{palette.source}</dd></div></dl>
            <div className="mt-3 flex flex-wrap gap-1.5">{tagsOf(palette).slice(0, 10).map((t) => <Link key={t} href={`/explore?q=${encodeURIComponent(t)}`} className="chip">{t}</Link>)}</div></div>
        </aside>
      </div>

      <section className="mt-12"><h2 className="h-display mb-4 text-2xl font-medium">Export & download</h2><div className="card p-5 sm:p-6"><ExportPanel colors={palette.colors} name={palette.name} id={palette.id} /></div></section>
      <section className="mt-12"><h2 className="h-display mb-4 text-2xl font-medium">Related palettes</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{related.map((p) => <PaletteCard key={p.id} palette={p} />)}</div></section>
    </div>
  );
}
