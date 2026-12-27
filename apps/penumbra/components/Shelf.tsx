"use client";
import { useEffect, useState } from "react";
import { TopicTile } from "@/components/bits";
import { call } from "@/lib/api";
import { dayNumber, useStore } from "@/lib/store";
type T = { slug: string; title: string; sum: string; cats: string[] };
/** Weekly rotation. When a server is connected, real view counts replace it and the heading says so. */
export default function Shelf({ topics }: { topics: T[] }) {
  const [week, setWeek] = useState(0), [hot, setHot] = useState<T[] | null>(null), session = useStore((s) => s.session);
  useEffect(() => setWeek(Math.floor((dayNumber() + 3) / 7)), []);
  useEffect(() => { if (!session) { setHot(null); return; } call<{ slug: string }[]>(session.url, "/api/trending").then((r) => { const by = new Map(topics.map((t) => [t.slug, t])); const l = r.map((x) => by.get(x.slug)).filter((x): x is T => !!x).slice(0, 5); setHot(l.length === 5 ? l : null); }).catch(() => setHot(null)); }, [session, topics]);
  const list = hot ?? Array.from({ length: 5 }, (_, i) => topics[(week * 5 + i * 23) % topics.length]);
  return (
    <section className="wrap mt-28"><h2 className="text-[clamp(2rem,4.5vw,3rem)]">{hot ? "Trending this week" : "On the table this week"}</h2><p className="mt-3 text-muted">{hot ? "The topics readers opened most in the last seven days." : "Five topics from across the library. The selection changes every Monday."}</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">{list.map((t, i) => <div key={t.slug} className={i < 2 ? "lg:col-span-3 [&>a]:h-full" : "lg:col-span-2 [&>a]:h-full"}><TopicTile t={t} tall={i < 2} /></div>)}</div>
    </section>
  );
}
