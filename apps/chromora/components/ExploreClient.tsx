"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Search, SlidersHorizontal, X, Sun, Moon, Flame, Snowflake } from "lucide-react";
import { CATEGORIES, queryPalettes, type Filters, type SortKey, type Palette } from "@/lib/palettes";
import { PaletteCard, PaletteSkeleton } from "./PaletteCard";
import { useDebounced } from "./hooks";
import { useStore } from "@/lib/store";

const SORTS: { id: SortKey; label: string }[] = [{ id: "featured", label: "Featured" }, { id: "popular", label: "Popular" }, { id: "newest", label: "Newest" }, { id: "saved", label: "Most saved" }, { id: "trending", label: "Trending" }];
const PAGE = 24;

export default function ExploreClient({ initial }: { initial?: Partial<Filters> }) {
  const sp = useSearchParams(); const router = useRouter(); const path = usePathname();
  const [q, setQ] = useState(sp.get("q") ?? initial?.q ?? "");
  const [category, setCategory] = useState(sp.get("category") ?? initial?.category ?? "all");
  const [count, setCount] = useState<number | null>(sp.get("n") ? +sp.get("n")! : null);
  const [tone, setTone] = useState<"any" | "warm" | "cool">((sp.get("tone") as "warm" | "cool") ?? "any");
  const [theme, setTheme] = useState<"any" | "light" | "dark">((sp.get("theme") as "light" | "dark") ?? "any");
  const [sort, setSort] = useState<SortKey>((sp.get("sort") as SortKey) ?? initial?.sort ?? "featured");
  const [bri, setBri] = useState<[number, number]>([0, 100]); const [sat, setSat] = useState<[number, number]>([0, 100]);
  const [limit, setLimit] = useState(PAGE); const [showFilters, setShowFilters] = useState(false);
  const dq = useDebounced(q, 220); const sentinel = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const submissions = useStore((s) => s.submissions), custom = useStore((s) => s.custom);

  // keep URL in sync (shareable searches) without scroll jumps
  useEffect(() => {
    const p = new URLSearchParams(); if (dq) p.set("q", dq); if (category !== "all") p.set("category", category); if (count) p.set("n", String(count));
    if (tone !== "any") p.set("tone", tone); if (theme !== "any") p.set("theme", theme); if (sort !== "featured") p.set("sort", sort);
    const s = p.toString(); router.replace(s ? `${path}?${s}` : path, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dq, category, count, tone, theme, sort]);
  useEffect(() => setLimit(PAGE), [dq, category, count, tone, theme, sort, bri, sat]);
  useEffect(() => setReady(true), []);

  const community = useMemo(() => submissions.map((id) => custom[id]).filter(Boolean) as Palette[], [submissions, custom]);
  const filters: Filters = useMemo(() => ({ q: dq, category, count, tone, theme, sort, brightness: bri[0] > 0 || bri[1] < 100 ? bri : undefined, saturation: sat[0] > 0 || sat[1] < 100 ? sat : undefined }), [dq, category, count, tone, theme, sort, bri, sat]);
  const { items, hasMore } = useMemo(() => (ready ? queryPalettes(filters, limit, community) : { items: [] as Palette[], hasMore: true }), [filters, limit, ready, community]);

  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && hasMore) setLimit((l) => l + PAGE); }, { rootMargin: "700px" });
    io.observe(el); return () => io.disconnect();
  }, [hasMore, items.length]);

  const activeCount = (category !== "all" ? 1 : 0) + (count ? 1 : 0) + (tone !== "any" ? 1 : 0) + (theme !== "any" ? 1 : 0) + (bri[0] > 0 || bri[1] < 100 ? 1 : 0) + (sat[0] > 0 || sat[1] < 100 ? 1 : 0);
  const reset = () => { setCategory("all"); setCount(null); setTone("any"); setTheme("any"); setBri([0, 100]); setSat([0, 100]); setQ(""); setSort("featured"); };
  const Seg = <T extends string | number | null>({ value, set, opts }: { value: T; set: (v: T) => void; opts: { v: T; label: React.ReactNode }[] }) => (
    <div className="flex flex-wrap gap-1.5">{opts.map((o) => <button key={String(o.v)} onClick={() => set(o.v)} className={`chip ${value === o.v ? "chip-on" : ""}`}>{o.label}</button>)}</div>
  );
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-10 pt-10 sm:px-6">
      <div className="max-w-2xl"><p className="label">Palette explorer</p><h1 className="h-display mt-1.5 text-4xl font-medium sm:text-5xl">Find the colors for your next idea</h1></div>
      <div className="sticky top-16 z-30 -mx-4 mt-6 border-b border-line bg-bg/85 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="relative min-w-[220px] flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ocean blue, #635BFF, dashboard, luxury gold…" className="input !pl-10" aria-label="Search palettes" />
            {q && <button onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink" aria-label="Clear search"><X size={15} /></button>}</label>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="input !w-auto pr-8" aria-label="Sort palettes">{SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
          <button onClick={() => setShowFilters(!showFilters)} className={`btn-ghost ${showFilters ? "!bg-ink !text-bg" : ""}`}><SlidersHorizontal size={15} /> Filters{activeCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] text-white">{activeCount}</span>}</button>
        </div>
        <div className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          <button onClick={() => setCategory("all")} className={`chip shrink-0 ${category === "all" ? "chip-on" : ""}`}>All</button>
          {CATEGORIES.map((c) => <button key={c.id} onClick={() => setCategory(c.id)} className={`chip shrink-0 ${category === c.id ? "chip-on" : ""}`}><span className="h-2 w-2 rounded-full" style={{ background: c.tint }} />{c.name}</button>)}
        </div>
        {showFilters && (
          <div className="mt-4 grid gap-5 rounded-xl2 border border-line bg-surface p-5 md:grid-cols-2 lg:grid-cols-4">
            <div><p className="label mb-2">Number of colors</p><Seg value={count} set={setCount} opts={[{ v: null, label: "Any" }, ...[3, 4, 5, 6, 7, 8].map((n) => ({ v: n as number | null, label: String(n) }))]} /></div>
            <div><p className="label mb-2">Temperature</p><Seg value={tone} set={setTone} opts={[{ v: "any", label: "Any" }, { v: "warm", label: <><Flame size={12} /> Warm</> }, { v: "cool", label: <><Snowflake size={12} /> Cool</> }]} /></div>
            <div><p className="label mb-2">Light / dark</p><Seg value={theme} set={setTheme} opts={[{ v: "any", label: "Any" }, { v: "light", label: <><Sun size={12} /> Light</> }, { v: "dark", label: <><Moon size={12} /> Dark</> }]} /></div>
            <div className="space-y-3">
              <Range label="Brightness" v={bri} set={setBri} /><Range label="Saturation" v={sat} set={setSat} />
            </div>
            <div className="md:col-span-2 lg:col-span-4"><button onClick={reset} className="text-sm font-medium text-brand hover:underline">Reset all filters</button></div>
          </div>)}
      </div>
      <p className="mb-4 mt-5 text-sm text-muted" aria-live="polite">{ready ? `${items.length}${hasMore ? "+" : ""} palettes${dq ? ` for “${dq}”` : ""}` : "Loading palettes…"}</p>
      {!ready ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <PaletteSkeleton key={i} />)}</div>
        : items.length === 0 ? (
          <div className="card grid place-items-center px-6 py-20 text-center"><div className="mb-4 flex">{["#635BFF", "#FFB86B", "#10B981"].map((c, i) => <span key={c} className="-ml-2 h-10 w-10 rounded-full border-2 border-surface first:ml-0" style={{ background: c, opacity: 1 - i * 0.2 }} />)}</div>
            <h2 className="text-lg font-semibold">No palettes match that</h2><p className="mt-1 max-w-sm text-sm text-muted">Try a broader word like “blue” or “warm”, or loosen the filters.</p><button onClick={reset} className="btn-primary mt-5">Clear filters</button></div>)
        : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{items.map((p) => <PaletteCard key={p.id} palette={p} />)}</div>}
      <div ref={sentinel} className="h-10" />
      {ready && hasMore && items.length > 0 && <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <PaletteSkeleton key={i} />)}</div>}
      {ready && !hasMore && items.length > 0 && <p className="py-8 text-center text-sm text-muted">That’s everything for these filters.</p>}
    </div>
  );
}
function Range({ label, v, set }: { label: string; v: [number, number]; set: (v: [number, number]) => void }) {
  return (
    <div><div className="flex justify-between"><p className="label">{label}</p><span className="font-mono text-[11px] text-muted">{v[0]}–{v[1]}</span></div>
      <div className="mt-1.5 grid grid-cols-2 gap-3"><input type="range" min={0} max={100} value={v[0]} onChange={(e) => set([Math.min(+e.target.value, v[1] - 5), v[1]])} aria-label={`${label} minimum`} /><input type="range" min={0} max={100} value={v[1]} onChange={(e) => set([v[0], Math.max(+e.target.value, v[0] + 5)])} aria-label={`${label} maximum`} /></div></div>
  );
}
