"use client";
import Link from "next/link";
import { memo, useState } from "react";
import { motion } from "framer-motion";
import { Heart, Copy, FolderPlus, Download, Check, Plus } from "lucide-react";
import { type Palette, categoryById, statsOf, fmtCount, tagsOf } from "@/lib/palettes";
import { colorName, readableOn, fmtRgb, fmtHsl } from "@/lib/color";
import { FORMATS, formatPalette, type ExportFormat } from "@/lib/export";
import { useStore } from "@/lib/store";
import { useCopy, useHydrated } from "./hooks";
import Modal from "./Modal";
import ExportPanel from "./ExportPanel";
import { paletteHref, colorHref, collectionHref, absolute } from "@/lib/routes";

export const ColorBlock = ({ hex, big, onCopied }: { hex: string; big?: boolean; onCopied?: () => void }) => {
  const copy = useCopy(); const fg = readableOn(hex);
  return (
    <button onClick={() => { copy(hex, hex, hex); onCopied?.(); }} aria-label={`Copy ${hex}, ${colorName(hex)}`}
      className="group/c relative min-w-0 flex-1 overflow-hidden text-left transition-[flex-grow,filter] duration-300 ease-out hover:flex-[2.6] focus-visible:flex-[2.6] focus-visible:outline-none" style={{ background: hex, color: fg }}>
      <span className="absolute right-2 top-2 translate-y-1 opacity-0 transition duration-200 group-hover/c:translate-y-0 group-hover/c:opacity-100 group-focus-visible/c:opacity-100"><Copy size={14} /></span>
      <span className="absolute inset-x-0 bottom-0 p-2">
        <span className="block max-h-0 overflow-hidden whitespace-nowrap text-[11px] leading-4 opacity-0 transition-all duration-300 group-hover/c:max-h-16 group-hover/c:opacity-90 group-focus-visible/c:max-h-16 group-focus-visible/c:opacity-90">
          <span className="block font-medium">{colorName(hex)}</span><span className="block opacity-80">{fmtRgb(hex).replace("rgb(", "").replace(")", "")}</span><span className="mb-1 block opacity-80">{fmtHsl(hex).replace("hsl(", "").replace(")", "")}</span></span>
        <span className="block whitespace-nowrap font-mono text-[10px] font-semibold tracking-tighter sm:text-[11px]">{hex.slice(1)}</span>
      </span>
    </button>
  );
};

export function CopyAllMenu({ colors, name, className = "" }: { colors: string[]; name: string; className?: string }) {
  const copy = useCopy(); const [open, setOpen] = useState(false); const fmt = useStore((s) => s.exportFormat), setFmt = useStore((s) => s.setExportFormat);
  const run = (f: ExportFormat) => { setFmt(f); copy(formatPalette(colors, f, name), FORMATS.find((x) => x.id === f)?.label, colors[0]); setOpen(false); };
  return (
    <div className={`relative ${className}`}>
      <button onClick={() => setOpen(!open)} className="grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-sunken hover:text-ink" aria-label="Copy entire palette" aria-expanded={open} title="Copy palette"><Copy size={16} /></button>
      {open && <><div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
        <div className="card absolute bottom-full right-0 z-40 mb-2 w-52 p-1.5 shadow-lift">
          <p className="label px-2.5 pb-1 pt-1.5">Copy palette as</p>
          {FORMATS.map((f) => <button key={f.id} onClick={() => run(f.id)} className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-sunken">{f.label}{fmt === f.id && <Check size={13} className="text-brand" />}</button>)}
        </div></>}
    </div>
  );
}

export function FavoriteButton({ palette, className = "" }: { palette: Palette; className?: string }) {
  const fav = useStore((s) => s.favorites.includes(palette.id)), toggle = useStore((s) => s.toggleFavorite); const h = useHydrated();
  const on = h && fav;
  return (
    <motion.button whileTap={{ scale: 0.8 }} onClick={() => toggle(palette)} aria-pressed={on} aria-label={on ? "Remove from favorites" : "Save to favorites"} title="Favorite"
      className={`grid h-8 w-8 place-items-center rounded-full transition hover:bg-sunken ${on ? "text-rose-500" : "text-muted hover:text-ink"} ${className}`}>
      <Heart size={16} fill={on ? "currentColor" : "none"} />
    </motion.button>
  );
}

export function CollectionPicker({ palette }: { palette: Palette }) {
  const [open, setOpen] = useState(false); const [name, setName] = useState("");
  const cols = useStore((s) => s.collections), toggle = useStore((s) => s.toggleInCollection), add = useStore((s) => s.addCollection), toast = useStore((s) => s.toast);
  const h = useHydrated();
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-sunken hover:text-ink" aria-label="Add to collection" title="Add to collection"><FolderPlus size={16} /></button>
      {open && <><div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
        <div className="card absolute bottom-full right-0 z-40 mb-2 w-60 p-2 shadow-lift">
          <p className="label px-2 pb-1.5 pt-1">Add to collection</p>
          <div className="max-h-44 overflow-y-auto">{h && cols.length === 0 && <p className="px-2 py-2 text-xs text-muted">No collections yet. Create your first below.</p>}
            {h && cols.map((c) => { const has = c.paletteIds.includes(palette.id); return <button key={c.id} onClick={() => { toggle(c.id, palette.id); toast(has ? `Removed from ${c.name}` : `Added to ${c.name}`, palette.colors[1]); }} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm hover:bg-sunken"><span className="truncate">{c.name}</span>{has && <Check size={14} className="text-brand" />}</button>; })}</div>
          <form className="mt-1 flex gap-1.5 border-t border-line pt-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; const id = add(name); toggle(id, palette.id); toast(`Created “${name.trim()}”`, palette.colors[1]); setName(""); }}>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New collection" className="w-full rounded-lg border border-line bg-transparent px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-brand/40" aria-label="New collection name" />
            <button className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink text-bg" aria-label="Create collection"><Plus size={15} /></button>
          </form>
        </div></>}
    </div>
  );
}

export const ExportButton = ({ palette }: { palette: Palette }) => {
  const [open, setOpen] = useState(false);
  return <><button onClick={() => setOpen(true)} className="grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-sunken hover:text-ink" aria-label="Export palette" title="Export"><Download size={16} /></button>
    <Modal open={open} onClose={() => setOpen(false)} title={`Export · ${palette.name}`} wide><ExportPanel colors={palette.colors} name={palette.name} id={palette.id} /></Modal></>;
};

function PaletteCardBase({ palette, priority }: { palette: Palette; priority?: boolean }) {
  const cat = categoryById(palette.category); const st = statsOf(palette); const tags = tagsOf(palette).slice(0, 3);
  void priority;
  return (
    <motion.article initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "80px" }} transition={{ duration: 0.4, ease: "easeOut" }}
      className="group card overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="flex h-44 sm:h-48">{palette.colors.map((c, i) => <ColorBlock key={c + i} hex={c} />)}</div>
      <div className="p-3.5 pt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0"><Link href={paletteHref(palette.id)} className="block truncate font-semibold hover:text-brand">{palette.name}</Link>
            <Link href={`/explore?category=${palette.category}`} className="mt-0.5 flex items-center gap-1.5 text-xs text-muted hover:text-ink"><span className="h-2 w-2 rounded-full" style={{ background: cat.tint }} />{cat.name}</Link></div>
          <div className="-mr-1 flex shrink-0 items-center"><FavoriteButton palette={palette} /><CollectionPicker palette={palette} /><CopyAllMenu colors={palette.colors} name={palette.name} /></div>
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 gap-1 overflow-hidden">{tags.map((t) => <Link key={t} href={`/explore?q=${encodeURIComponent(t)}`} className="truncate rounded-full bg-sunken px-2 py-0.5 text-[11px] text-muted hover:text-ink">{t}</Link>)}</div>
          <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted"><Heart size={11} />{fmtCount(st.likes)}</span>
        </div>
      </div>
    </motion.article>
  );
}
export const PaletteCard = memo(PaletteCardBase);
export const PaletteSkeleton = () => <div className="card overflow-hidden"><div className="skeleton h-44 sm:h-48" /><div className="space-y-2.5 p-4"><div className="skeleton h-4 w-2/3 rounded-full" /><div className="skeleton h-3 w-1/3 rounded-full" /></div></div>;
