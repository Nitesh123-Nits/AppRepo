"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Flame, Trophy, Clock, Copy as CopyIcon, Star, Users, Snowflake, Plus, X } from "lucide-react";
import { getPool, statsOf, CURATED, CATEGORIES, paletteFromHexes, type Palette } from "@/lib/palettes";
import { normalizeHex } from "@/lib/color";
import { useStore } from "@/lib/store";
import { PaletteCard, PaletteSkeleton } from "./PaletteCard";
import Modal from "./Modal";

const TABS = [
  { id: "trending", label: "Trending", icon: Flame }, { id: "popular", label: "Most popular", icon: Trophy }, { id: "new", label: "Recently added", icon: Clock }, { id: "copied", label: "Most copied", icon: CopyIcon },
  { id: "editors", label: "Editor’s picks", icon: Star }, { id: "seasonal", label: "Seasonal", icon: Snowflake }, { id: "community", label: "Community", icon: Users },
] as const;
type Tab = (typeof TABS)[number]["id"];
const PAGE = 18;

export default function TrendingClient() {
  const sp = useSearchParams(); const router = useRouter(); const tab = (sp.get("tab") as Tab) ?? "trending"; const creator = sp.get("creator");
  const [limit, setLimit] = useState(PAGE); const [items, setItems] = useState<Palette[] | null>(null); const [submit, setSubmit] = useState(false);
  const subs = useStore((s) => s.submissions), custom = useStore((s) => s.custom);
  const community = useMemo(() => subs.map((id) => custom[id]).filter(Boolean) as Palette[], [subs, custom]);
  useEffect(() => setLimit(PAGE), [tab, creator]);
  useEffect(() => {
    const pool = [...community, ...getPool(Math.max(900, limit * 3))];
    let list = pool;
    if (creator) list = pool.filter((p) => p.creator === creator);
    else if (tab === "editors") list = CURATED; else if (tab === "seasonal") list = pool.filter((p) => p.category === "seasonal"); else if (tab === "community") list = [...community, ...pool.filter((p) => p.source === "generated")];
    const key: Record<string, (p: Palette) => number> = { trending: (p) => statsOf(p).trend, popular: (p) => statsOf(p).likes, new: (p) => p.createdAt, copied: (p) => statsOf(p).copies, editors: (p) => statsOf(p).likes, seasonal: (p) => statsOf(p).likes, community: (p) => (p.source === "community" ? 1e9 : 0) + p.createdAt };
    setItems([...list].sort((a, b) => key[tab](b) - key[tab](a)));
  }, [tab, limit, creator, community]);
  const go = (t: Tab) => router.replace(`/trending?tab=${t}`, { scroll: false });
  const shown = items?.slice(0, limit);
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="label">Community</p><h1 className="h-display mt-1.5 text-4xl font-medium sm:text-5xl">{creator ? creator : "What designers are copying"}</h1>{creator && <button onClick={() => router.replace("/trending")} className="mt-2 inline-flex items-center gap-1 text-sm text-brand hover:underline"><X size={13} /> Clear creator filter</button>}</div>
        <button onClick={() => setSubmit(true)} className="btn-brand"><Plus size={15} /> Submit a palette</button></div>
      <div className="no-scrollbar mt-6 flex gap-1.5 overflow-x-auto pb-1" role="tablist">{TABS.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id && !creator} onClick={() => go(t.id)} className={`chip shrink-0 !px-3.5 !py-1.5 !text-[13px] ${tab === t.id && !creator ? "chip-on" : ""}`}><t.icon size={13} />{t.label}</button>)}</div>
      {tab === "community" && !creator && <p className="mt-4 rounded-xl2 border border-line bg-surface p-4 text-sm text-muted">Palettes you submit are published to this list on this device. Cross-device sharing arrives with accounts. Click any creator below to see their work.</p>}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{!shown ? Array.from({ length: 6 }).map((_, i) => <PaletteSkeleton key={i} />) : shown.map((p, i) => (
        <div key={p.id} className="relative">{tab !== "community" && i < 3 && !creator && <span className="absolute -left-2 -top-2 z-10 grid h-8 w-8 place-items-center rounded-full bg-ink text-sm font-bold text-bg shadow-soft">{i + 1}</span>}
          <PaletteCard palette={p} />{(tab === "community" || creator) && <button onClick={() => router.replace(`/trending?creator=${encodeURIComponent(p.creator)}`)} className="mt-2 flex items-center gap-2 px-1 text-xs text-muted hover:text-ink"><span className="grid h-6 w-6 place-items-center rounded-full bg-gradient-to-br from-brand to-brand2 text-[10px] font-bold text-white">{p.creator[0]}</span>{p.creator}</button>}</div>))}</div>
      {items && limit < items.length && <div className="mt-10 text-center"><button onClick={() => setLimit(limit + PAGE)} className="btn-ghost !px-8 !py-3">Load more</button></div>}
      <SubmitModal open={submit} onClose={() => setSubmit(false)} />
    </div>
  );
}

function SubmitModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const submitPalette = useStore((s) => s.submitPalette), toast = useStore((s) => s.toast); const favs = useStore((s) => s.favorites), custom = useStore((s) => s.custom);
  const [hexes, setHexes] = useState("#635BFF, #A5A0FF, #FFB86B, #F8F7FF, #25233A"); const [name, setName] = useState(""); const [cat, setCat] = useState("modern"); const [err, setErr] = useState("");
  const parsed = hexes.split(/[\s,;]+/).filter(Boolean).map((h) => normalizeHex(h));
  const ok = parsed.length >= 2 && parsed.length <= 10 && parsed.every(Boolean);
  const favPals = favs.map((id) => CURATED.find((p) => p.id === id) ?? custom[id]).filter(Boolean) as Palette[];
  const send = () => { if (!ok) return setErr("Enter 2–10 valid HEX colors separated by commas or spaces."); if (!name.trim()) return setErr("Give your palette a name."); const p = paletteFromHexes(parsed as string[], { name: name.trim(), category: cat, source: "community", creator: "You", tags: ["community"] }); submitPalette(p); setErr(""); setName(""); onClose(); };
  return (
    <Modal open={open} onClose={onClose} title="Submit a palette">
      <div className="space-y-4"><div className="flex h-12 overflow-hidden rounded-xl border border-line">{(ok ? (parsed as string[]) : ["#E5E7EB", "#D1D5DB"]).map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</div>
        <label className="block text-sm"><span className="label">Colors</span><textarea value={hexes} onChange={(e) => setHexes(e.target.value)} rows={2} className="input mt-1.5 !rounded-xl font-mono" aria-label="HEX colors" />{favPals.length > 0 && <span className="mt-2 flex flex-wrap gap-1.5">{favPals.slice(0, 5).map((p) => <button key={p.id} type="button" onClick={() => { setHexes(p.colors.join(", ")); setName(p.name); }} className="chip">{p.name}</button>)}</span>}</label>
        <label className="block text-sm"><span className="label">Name</span><input value={name} onChange={(e) => setName(e.target.value)} className="input mt-1.5 !rounded-xl" placeholder="e.g. Harbor Morning" /></label>
        <label className="block text-sm"><span className="label">Category</span><select value={cat} onChange={(e) => setCat(e.target.value)} className="input mt-1.5 !rounded-xl">{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        {err && <p className="text-sm text-red-500" role="alert">{err}</p>}<button onClick={send} className="btn-primary w-full !py-3">Publish to community</button></div>
    </Modal>
  );
}
