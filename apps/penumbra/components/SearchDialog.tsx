"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { CAT, CATEGORIES, catHref, caseHref, topicHref } from "@/lib/categories";
import { searchTopics } from "@/lib/search";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/use-data";
import type { IndexEntry } from "@/lib/types";

export type IndexFile = { topics: IndexEntry[]; cases: { slug: string; title: string; sum: string }[] };
type Hit = { href: string; title: string; note: string };
export default function SearchDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter(), data = useData<IndexFile>("index"), recent = useStore((s) => s.recent), [q, setQ] = useState(""), [at, setAt] = useState(0), box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current!; if (!d.open) d.showModal(); }, []);
  const hits: Hit[] = useMemo(() => {
    if (!data) return [];
    const t = (e: IndexEntry): Hit => ({ href: topicHref(e.slug), title: e.title, note: CAT[e.cats[0]].title });
    if (!q.trim()) { const by = new Map(data.topics.map((e) => [e.slug, e])); return recent.map((s) => by.get(s)).filter((e): e is IndexEntry => !!e).slice(0, 6).map(t); }
    const l = q.toLowerCase().trim();
    return [...CATEGORIES.filter((c) => c.title.toLowerCase().includes(l)).slice(0, 2).map((c) => ({ href: catHref(c.slug), title: c.title, note: "Subject" })), ...searchTopics(data.topics, q).slice(0, 8).map(t), ...data.cases.filter((c) => (c.title + c.sum).toLowerCase().includes(l)).slice(0, 2).map((c) => ({ href: caseHref(c.slug), title: c.title, note: "Case study" }))];
  }, [data, q, recent]);
  useEffect(() => setAt(0), [q]);
  const go = (href: string) => { onClose(); router.push(href); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (hits.length) setAt((at + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length); }
    if (e.key === "Enter") { e.preventDefault(); if (hits[at] && (q.trim() || at)) go(hits[at].href); else if (q.trim()) go(`/library/?q=${encodeURIComponent(q.trim())}`); }
  };
  return (
    <dialog ref={box} onClose={onClose} onClick={(e) => e.target === box.current && onClose()} aria-label="Search" className="m-0 mx-auto mt-[max(5vh,env(safe-area-inset-top))] w-[min(40rem,calc(100vw-1.5rem))] max-w-none rounded-lg border border-line bg-surface p-0 text-ink backdrop:bg-black/70">
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search size={20} className="shrink-0 text-muted" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={key} role="combobox" aria-expanded={hits.length > 0} aria-controls="hits" aria-activedescendant={hits[at] ? `hit-${at}` : undefined} aria-label="Search topics" placeholder="Try jealousy, dopamine or gaslighting" className="h-14 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" enterKeyHint="search" />
        <button onClick={onClose} aria-label="Close search" className="grid h-11 w-11 place-items-center text-muted hover:text-ink"><X size={20} /></button>
      </div>
      <div className="max-h-[60vh] overflow-y-auto p-2">
        {data === undefined && <p className="p-4 text-muted">Search couldn't load. Check your connection and open it again.</p>}
        {!q.trim() && <p className="px-3 py-2 text-[.95rem] text-muted">{hits.length ? "Recently viewed" : data ? `Search ${data.topics.length} topics, ${CATEGORIES.length} subjects and ${data.cases.length} case studies.` : "Loading the library"}</p>}
        <ul id="hits" role="listbox" aria-label="Results">
          {hits.map((h, i) => <li key={h.href} id={`hit-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onClick={() => go(h.href)} className="flex cursor-pointer items-baseline justify-between gap-4 rounded-md px-3 py-3 aria-selected:bg-raised"><span className="font-medium">{h.title}</span><span className="shrink-0 text-[.9rem] text-muted">{h.note}</span></li>)}
        </ul>
        {data && q.trim() && !hits.length && <p className="p-4 text-muted">Nothing matches "{q}". Try a simpler word, such as "trust" or "fear".</p>}
      </div>
    </dialog>
  );
}
