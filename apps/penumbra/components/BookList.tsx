"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { scholar } from "@/components/Refs";
import { topicHref } from "@/lib/categories";
import type { Reference } from "@/lib/types";
type Item = Reference & { topics: { slug: string; title: string }[] };
export default function BookList({ items }: { items: Item[] }) {
  const [q, setQ] = useState(""), [type, setType] = useState<"book" | "review" | "paper">("book");
  const list = useMemo(() => { const l = q.toLowerCase(); return items.filter((r) => (q ? `${r.title} ${r.authors} ${r.topics.map((t) => t.title).join(" ")}`.toLowerCase().includes(l) : r.type === type)); }, [items, q, type]);
  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center"><input type="search" className="field sm:max-w-sm" placeholder="Author, title or topic" aria-label="Search books and research" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of source">{([["book", "Books"], ["review", "Research reviews"], ["paper", "Papers"]] as const).map(([k, l]) => <button key={k} className="chip" aria-pressed={!q && type === k} onClick={() => { setType(k); setQ(""); }}>{l}</button>)}</div></div>
      <p className="mt-6 text-muted" aria-live="polite">{list.length} {list.length === 1 ? "source" : "sources"}</p>
      <ul className="mt-2 border-t border-line/60">{list.map((r) => <li key={r.id} className="grid gap-x-10 gap-y-2 border-b border-line/60 py-5 lg:grid-cols-[3fr_2fr]"><div><a href={scholar(r)} target="_blank" rel="noreferrer" className="font-display text-[1.3rem] leading-snug hover:text-gold">{r.title}</a><p className="mt-1 text-muted">{r.authors} ({r.year}). {r.outlet}</p></div>{r.topics.length > 0 && <p className="text-[.98rem] text-muted">Used in {r.topics.slice(0, 4).map((t, i) => <span key={t.slug}>{i > 0 && ", "}<Link href={topicHref(t.slug)} className="link">{t.title}</Link></span>)}{r.topics.length > 4 && ` and ${r.topics.length - 4} more`}</p>}</li>)}</ul>
      {!list.length && <p className="panel mt-4 p-6">No source matches "{q}". Try an author's surname or a topic.</p>}
    </>
  );
}
