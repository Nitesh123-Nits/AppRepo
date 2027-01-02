"use client";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { useCatalog } from "@/lib/client";
import { NO_FILTERS, readFilters, search, writeFilters, type Filters, type Sort } from "@/lib/search";
import { BASE, LEVELS, TRUST } from "@/lib/site";
import { Empty, SkillList } from "./ui";

const PAGE = 20, daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  const id = useId();
  return <div><label htmlFor={id} className="block text-sm font-semibold">{label}</label><select id={id} className="field mt-1" value={value} onChange={(e) => onChange(e.target.value)}>{children}</select></div>;
}
export function Explorer() {
  const params = useSearchParams(), path = usePathname(), { data, error } = useCatalog();
  const [view, setView] = useState(() => readFilters(new URLSearchParams(params))), [open, setOpen] = useState(false), [shown, setShown] = useState(PAGE);
  const { query: text, sort, filters: f } = view, term = useDeferredValue(text), own = useRef(params.toString());
  // The address always shows what the page shows, so every view can be shared. Typing and ticking stay instant.
  const go = (q: string, s: Sort, next: Filters) => { setShown(PAGE); setView({ query: q, sort: s, filters: next }); const p = writeFilters(q, s, next); own.current = p; history.replaceState(null, "", `${BASE}${path}${p ? `?${p}` : ""}`); };
  const change = (c: Partial<Filters>) => go(text, sort, { ...f, ...c });
  useEffect(() => { const now = params.toString(); if (now !== own.current) { own.current = now; setView(readFilters(new URLSearchParams(now))); } }, [params]);
  const results = useMemo(() => (data ? search(data.skills, term, f, sort, data.taxonomy, data.stats) : []), [data, term, f, sort]);
  if (!data) return error ? <p role="alert" className="notice notice-bad">{error}</p> : <p className="py-10 text-mute" role="status">Loading the catalogue…</p>;
  const t = data.taxonomy, used = (k: "technologies" | "domains") => new Set(data.skills.flatMap((s) => s[k]));
  const usedTech = used("technologies"), usedDomains = used("domains"), tags = [...new Set(data.skills.flatMap((s) => s.tags))].sort();
  const active = Object.entries(f).filter(([k, v]) => (k === "tech" ? (v as string[]).length : v)).length;
  return (
    <div className="grid gap-x-10 lg:grid-cols-[16rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <div className="lg:col-start-2">
        <div className="relative"><Search size={20} aria-hidden className="absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
          <input id="search" type="search" aria-label="Search skills" placeholder="Try “kafka retries” or “login”" value={text} onChange={(e) => go(e.target.value, sort, f)} className="field !min-h-13 !pl-11 text-lg" autoComplete="off" /></div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-small lg:hidden" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}><SlidersHorizontal size={16} aria-hidden />Filters{active > 0 && ` (${active})`}</button>
          <p role="status" className="text-mute"><strong className="text-ink">{results.length}</strong> {results.length === 1 ? "skill" : "skills"}</p>
          <label className="ml-auto flex items-center gap-2 text-sm"><span className="text-mute max-sm:sr-only">Sort</span><select className="field !min-h-9 !w-auto !py-1 text-sm" value={sort} onChange={(e) => go(text, e.target.value as Sort, f)}><option value="relevance">Best match</option><option value="updated">Last updated</option><option value="title">Title</option>{data.online && <><option value="downloads">Most downloaded</option><option value="trending">Trending</option><option value="rating">Best rated</option></>}</select></label>
        </div>
      </div>
      <aside id="filters" aria-label="Filters" className={`${open ? "block" : "hidden"} space-y-4 py-5 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:block lg:py-0`}>
        <div className="flex h-9 items-center justify-between"><h2 className="text-base">Filters</h2>{active > 0 && <button type="button" className="btn btn-small" onClick={() => go(text, sort, NO_FILTERS)}><X size={16} aria-hidden />Clear</button>}</div>
        <Select label="Category" value={f.category} onChange={(v) => change({ category: v })}><option value="">All</option>{t.categories.map((c) => <optgroup key={c.slug} label={c.name}><option value={c.slug}>All of {c.name}</option>{c.children.map((k) => <option key={k.slug} value={`${c.slug}/${k.slug}`}>{k.name}</option>)}</optgroup>)}</Select>
        <Select label="Language, framework or tool" value="" onChange={(v) => v && change({ tech: [...new Set([...f.tech, v])] })}><option value="">{f.tech.length ? "Add another" : "All"}</option>{[...new Set(t.technologies.map((x) => x.kind))].map((kind) => <optgroup key={kind} label={{ language: "Languages", framework: "Frameworks", data: "Data and messaging", platform: "Platforms", tool: "Tools", ai: "AI", standard: "Standards" }[kind] ?? kind}>{t.technologies.filter((x) => x.kind === kind && usedTech.has(x.slug)).map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</optgroup>)}</Select>
        {f.tech.length > 0 && <div className="flex flex-wrap gap-2">{f.tech.map((x) => <button key={x} type="button" className="pill" aria-pressed onClick={() => change({ tech: f.tech.filter((y) => y !== x) })}>{t.technologies.find((k) => k.slug === x)?.name ?? x}<X size={14} aria-hidden /><span className="sr-only">remove</span></button>)}</div>}
        <Select label="Industry" value={f.domain} onChange={(v) => change({ domain: v })}><option value="">All</option>{t.domains.filter((d) => usedDomains.has(d.slug)).map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</Select>
        <Select label="Architecture" value={f.category.startsWith("architecture/") ? f.category : ""} onChange={(v) => change({ category: v })}><option value="">All</option>{t.categories.find((c) => c.slug === "architecture")?.children.map((k) => <option key={k.slug} value={`architecture/${k.slug}`}>{k.name}</option>)}</Select>
        <fieldset><legend className="text-sm font-semibold">Level</legend><div className="mt-1 flex flex-wrap gap-2">{Object.entries(LEVELS).map(([k, n]) => <button key={k} type="button" className="pill" aria-pressed={f.level === k} onClick={() => change({ level: f.level === k ? "" : k })}>{n}</button>)}</div></fieldset>
        <fieldset><legend className="text-sm font-semibold">Show only</legend><div className="mt-1 space-y-1">{([["security", "Security-focused"], ["picks", "Editor’s picks"], ["standard", "20-part standard"]] as const).map(([k, n]) => <label key={k} className="flex min-h-9 items-center gap-2.5"><input type="checkbox" className="size-4.5 accent-mark" checked={f[k]} onChange={(e) => change({ [k]: e.target.checked })} />{n}</label>)}</div></fieldset>
        <Select label="Maintained by" value={f.trust} onChange={(v) => change({ trust: v })}><option value="">Anyone</option>{Object.entries(TRUST).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</Select>
        <Select label="Tag" value={f.tag} onChange={(v) => change({ tag: v })}><option value="">All</option>{tags.map((x) => <option key={x}>{x}</option>)}</Select>
        <Select label="Last updated" value={f.since} onChange={(v) => change({ since: v })}><option value="">Any time</option>{[[30, "Last 30 days"], [90, "Last 3 months"], [365, "Last year"]].map(([n, l]) => <option key={n} value={daysAgo(n as number)}>{l}</option>)}{f.since && ![30, 90, 365].some((n) => daysAgo(n) === f.since) && <option value={f.since}>Since {f.since}</option>}</Select>
      </aside>
      <div className="mt-4 lg:col-start-2">
        {results.length === 0 ? <Empty title="No skill matches">Use fewer words or clear a filter. If a topic is missing, you can write it: open “Submit a skill” in the menu.</Empty> : <SkillList skills={results.slice(0, shown)} taxonomy={t} heading="h2" />}
        {results.length > shown && <div className="py-6 text-center"><button type="button" className="btn" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, results.length - shown)} more</button></div>}
      </div>
    </div>
  );
}
