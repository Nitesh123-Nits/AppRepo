"use client";
import Link from "next/link";
import type { IndexFile } from "@/components/SearchDialog";
import { topicHref } from "@/lib/categories";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/use-data";
/** Recently viewed topics; shows nothing on a first visit. */
export default function Continue() {
  const recent = useStore((s) => s.recent), read = useStore((s) => s.read), ready = useStore((s) => s.ready), data = useData<IndexFile>("index", ready && recent.length > 0);
  if (!ready || !recent.length || !data) return null;
  const by = new Map(data.topics.map((t) => [t.slug, t])), list = recent.map((s) => by.get(s)).filter((t) => t !== undefined).slice(0, 4);
  return (
    <section className="wrap mt-20"><h2 className="text-[2rem]">Pick up where you left off</h2>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{list.map((t) => <li key={t.slug}><Link href={topicHref(t.slug)} className="panel block h-full p-4 transition-colors hover:border-gold"><span className="font-display text-[1.2rem]">{t.title}</span><span className="mt-1 block text-[.95rem] text-muted">{read[t.slug] ? "Finished" : `${t.min} min`}</span></Link></li>)}</ul>
    </section>
  );
}
