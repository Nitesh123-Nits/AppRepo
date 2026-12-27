"use client";
// The concept of the day: the same for everyone on a given date, chosen on the device so a static site stays current.
import { useEffect, useState } from "react";
import Link from "next/link";
import Art from "@/components/art/Art";
import { CAT, topicHref } from "@/lib/categories";
import { CHALLENGES } from "@/lib/data/daily";
import { dayNumber, streak, today, useStore } from "@/lib/store";

export interface Insight { slug: string; title: string; cat: string; what: string; example: string; matters: string; spot: string[] }
export default function Daily({ items }: { items: Insight[] }) {
  const [day, setDay] = useState(0), days = useStore((s) => s.days), ready = useStore((s) => s.ready), doDay = useStore((s) => s.doDay);
  useEffect(() => setDay(dayNumber()), []);
  const it = items[(day * 7) % items.length], ch = CHALLENGES[day % CHALLENGES.length], done = ready && days.includes(today()), run = ready ? streak(days) : 0;
  return (
    <section className="wrap mt-28" data-accent={CAT[it.cat].accent}>
      <div className="grid overflow-hidden rounded-lg border border-line bg-surface lg:grid-cols-[5fr_7fr]">
        <div className="relative min-h-[17rem] overflow-hidden border-b border-line bg-bg lg:border-b-0 lg:border-r">
          <Art kind={CAT[it.cat].art} seed={it.slug} className="absolute inset-0 h-full w-full text-accent" width={0.6} />
          <div className="absolute inset-0 bg-gradient-to-t from-bg to-transparent" />
          <div className="absolute inset-x-6 bottom-6"><p className="text-muted">Today's insight</p><h2 className="mt-1 text-[2.6rem]">{it.title}</h2></div>
        </div>
        <div className="p-6 sm:p-10">
          <p className="text-[1.15rem]">{it.what}</p>
          <dl className="mt-7 grid gap-6 sm:grid-cols-2">
            <div><dt className="font-semibold text-accent">In real life</dt><dd className="mt-1 text-muted">{it.example}</dd></div>
            <div><dt className="font-semibold text-accent">Why it matters</dt><dd className="mt-1 text-muted">{it.matters}</dd></div>
            <div className="sm:col-span-2"><dt className="font-semibold text-accent">How to recognise it</dt><dd className="mt-1"><ul className="list-disc space-y-1 pl-5 text-muted marker:text-accent">{it.spot.map((s) => <li key={s}>{s}</li>)}</ul></dd></div>
          </dl>
          <Link href={topicHref(it.slug)} className="link mt-7 inline-block">Read the full topic</Link>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-4 rounded-lg border border-line p-6 sm:flex-row sm:items-center sm:justify-between">
        <div><h3 className="font-sans text-base font-semibold">Today's challenge</h3><p className="mt-1 max-w-prose text-[1.15rem]">{ch.text}</p>{run > 1 && <p className="mt-1 text-muted">{run} days in a row</p>}</div>
        <button disabled={done} onClick={() => doDay(today())} className="btn-line shrink-0">{done ? "Done for today" : "Mark as done"}</button>
      </div>
    </section>
  );
}
