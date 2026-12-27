"use client";
import { useMemo, useState } from "react";
import { TopicRow } from "@/components/bits";
import { CATEGORIES } from "@/lib/categories";
import { searchTopics } from "@/lib/search";
import { useStore } from "@/lib/store";
import type { IndexEntry } from "@/lib/types";

/** Searchable, filterable topic list. Used by the library (with subject filters) and by every subject page. */
export default function TopicBrowser({ items, noun, subjects = false, initial = "" }: { items: IndexEntry[]; noun: string; subjects?: boolean; initial?: string }) {
  const [q, setQ] = useState(initial), [cat, setCat] = useState(""), [level, setLevel] = useState(0), [show, setShow] = useState<"" | "unread" | "saved" | "solid" | "contested">("");
  const read = useStore((s) => s.read), saved = useStore((s) => s.bookmarks);
  const list = useMemo(() => searchTopics(items, q).filter((t) => (!cat || t.cats.includes(cat)) && (!level || t.level === level) && (!show || (show === "unread" ? !read[t.slug] : show === "saved" ? saved.includes(t.slug) : show === "solid" ? t.status === "solid" : t.status !== "solid"))), [items, q, cat, level, show, read, saved]);
  const reset = () => { setQ(""); setCat(""); setLevel(0); setShow(""); };
  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="field lg:max-w-sm" placeholder="Filter by word or idea" aria-label={`Filter ${noun}`} />
        <div className="grid grid-cols-2 gap-3 lg:flex">
          {subjects && <select value={cat} onChange={(e) => setCat(e.target.value)} className="field col-span-2 lg:w-auto" aria-label="Subject"><option value="">All subjects</option>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}</select>}
          <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className="field lg:w-auto" aria-label="Level"><option value={0}>Any level</option><option value={1}>Beginner</option><option value={2}>Intermediate</option><option value={3}>Advanced</option></select>
          <select value={show} onChange={(e) => setShow(e.target.value as typeof show)} className="field lg:w-auto" aria-label="Show"><option value="">Everything</option><option value="unread">Not read yet</option><option value="saved">Saved</option><option value="solid">Well supported</option><option value="contested">Debated evidence</option></select>
        </div>
      </div>
      <p className="mt-6 text-muted" aria-live="polite">{list.length === 1 ? "1 topic" : `${list.length} topics`}{q && ` for "${q}"`}</p>
      {list.length ? <ul className="mt-2 border-t border-line/60">{list.map((t) => <TopicRow key={t.slug} t={t} />)}</ul> : <div className="panel mt-4 p-8"><p>No topic matches these filters.</p><button onClick={reset} className="btn-line mt-4">Clear filters</button></div>}
    </div>
  );
}
