"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus, Heart, FolderOpen, Trash2, Pencil, Check } from "lucide-react";
import { useStore } from "@/lib/store";
import { getPalette, type Palette } from "@/lib/palettes";
import { readableOn } from "@/lib/color";
import { PaletteCard } from "./PaletteCard";
import { useCopy, useHydrated } from "./hooks";
import { paletteHref, colorHref, collectionHref, absolute } from "@/lib/routes";

export function resolvePalette(id: string, custom: Record<string, Palette>): Palette | null { return custom[id] ?? getPalette(id); }

export default function CollectionsClient() {
  const h = useHydrated(); const copy = useCopy();
  const { favorites, favoriteColors, collections, custom, history, addCollection, deleteCollection, renameCollection, toggleFavColor } = useStore();
  const [name, setName] = useState(""); const [editing, setEditing] = useState<string | null>(null); const [draft, setDraft] = useState("");
  useEffect(() => { if (h && location.hash === "#favorites") document.getElementById("favorites")?.scrollIntoView({ behavior: "smooth" }); }, [h]);
  if (!h) return <div className="mx-auto max-w-[1320px] px-6 py-16"><div className="skeleton h-40 rounded-3xl" /></div>;
  const favPals = favorites.map((id) => resolvePalette(id, custom)).filter(Boolean) as Palette[];
  const recents = history.map((id) => resolvePalette(id, custom)).filter(Boolean).slice(0, 6) as Palette[];
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6">
      <p className="label">Your library</p><h1 className="h-display mt-1.5 text-4xl font-medium sm:text-5xl">Collections & favorites</h1><p className="mt-3 max-w-2xl text-muted">Saved on this device. Back them up from the profile menu any time.</p>
      <section className="mt-10"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Collections</h2>
        <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) { addCollection(name); setName(""); } }} className="flex gap-2"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="New collection name" className="input !w-56" aria-label="New collection name" /><button className="btn-primary"><Plus size={15} /> Create</button></form></div>
        {collections.length === 0 ? <div className="card grid place-items-center px-6 py-14 text-center"><FolderOpen size={30} className="text-muted" /><p className="mt-3 font-semibold">No collections yet</p><p className="mt-1 max-w-sm text-sm text-muted">Group palettes by project, client or mood. Use the folder icon on any palette card.</p></div> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{collections.map((c) => { const pals = c.paletteIds.map((id) => resolvePalette(id, custom)).filter(Boolean) as Palette[]; const swatches = [...pals.flatMap((p) => p.colors.slice(0, 2)), ...c.colors].slice(0, 8); return (
            <div key={c.id} className="card group overflow-hidden transition hover:shadow-lift"><Link href={collectionHref(c.id)} className="grid h-28 grid-cols-4 grid-rows-2" aria-label={`Open ${c.name}`}>{(swatches.length ? swatches : Array(8).fill("")).map((s, i) => <span key={i} style={{ background: s || undefined }} className={s ? "" : "bg-sunken"} />)}</Link>
              <div className="flex items-center justify-between gap-2 p-3.5">{editing === c.id ? <form className="flex flex-1 gap-1.5" onSubmit={(e) => { e.preventDefault(); renameCollection(c.id, draft); setEditing(null); }}><input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} className="input !rounded-lg !py-1.5" aria-label="Collection name" /><button className="grid h-9 w-9 place-items-center rounded-lg bg-ink text-bg" aria-label="Save name"><Check size={15} /></button></form>
                : <><Link href={collectionHref(c.id)} className="min-w-0"><p className="truncate font-semibold">{c.name}</p><p className="text-xs text-muted">{c.paletteIds.length} palettes{c.colors.length ? ` · ${c.colors.length} colors` : ""}</p></Link>
                  <span className="flex shrink-0"><button onClick={() => { setEditing(c.id); setDraft(c.name); }} className="rounded-full p-2 text-muted hover:bg-sunken hover:text-ink" aria-label="Rename"><Pencil size={14} /></button><button onClick={() => { if (confirm(`Delete “${c.name}”? The palettes themselves stay in your favorites.`)) deleteCollection(c.id); }} className="rounded-full p-2 text-muted hover:bg-sunken hover:text-red-500" aria-label="Delete collection"><Trash2 size={14} /></button></span></>}</div></div>); })}</div>)}</section>
      <section id="favorites" className="mt-14 scroll-mt-24"><h2 className="mb-4 flex items-center gap-2 text-xl font-semibold"><Heart size={18} className="text-rose-500" /> Favorite palettes <span className="text-sm font-normal text-muted">{favPals.length}</span></h2>
        {favPals.length === 0 ? <div className="card px-6 py-12 text-center text-sm text-muted">Tap the heart on any palette to keep it here. <Link href="/explore" className="font-medium text-brand hover:underline">Explore palettes</Link></div> : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{favPals.map((p) => <PaletteCard key={p.id} palette={p} />)}</div>}</section>
      <section className="mt-14"><h2 className="mb-4 text-xl font-semibold">Saved colors <span className="text-sm font-normal text-muted">{favoriteColors.length}</span></h2>
        {favoriteColors.length === 0 ? <div className="card px-6 py-10 text-center text-sm text-muted">Save single colors from the generator or any color page.</div> : <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">{favoriteColors.map((c) => (
          <div key={c} className="group relative overflow-hidden rounded-xl2 border border-line"><button onClick={() => copy(c, c, c)} className="block h-20 w-full" style={{ background: c, color: readableOn(c) }} aria-label={`Copy ${c}`}><span className="font-mono text-[11px] font-semibold">{c.slice(1)}</span></button>
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-surface/90 px-1.5 py-1 opacity-0 backdrop-blur transition group-hover:opacity-100"><Link href={colorHref(c)} className="text-[10px] font-medium hover:text-brand">Open</Link><button onClick={() => toggleFavColor(c)} className="text-[10px] text-muted hover:text-red-500">Remove</button></div></div>))}</div>}</section>
      {recents.length > 0 && <section className="mt-14"><h2 className="mb-4 text-xl font-semibold">Recently viewed</h2><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{recents.map((p) => <PaletteCard key={p.id} palette={p} />)}</div></section>}
    </div>
  );
}
