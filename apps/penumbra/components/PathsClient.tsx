"use client";
import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { CAT, CATEGORIES, topicHref } from "@/lib/categories";
import { PATHS } from "@/lib/data/daily";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/use-data";
import type { IndexFile } from "@/components/SearchDialog";
const GOALS = [["protect", "Spot and handle manipulation"], ["relate", "Have better relationships"], ["think", "Make better decisions"], ["self", "Understand myself"], ["influence", "Communicate and persuade well"], ["groups", "Handle people at work"]] as const;
const TIME = [["3", "10 minutes"], ["5", "20 minutes"], ["7", "All of it"]] as const;
export default function PathsClient({ info }: { info: Record<string, { title: string; min: number }> }) {
  const [goal, setGoal] = useState(""), [time, setTime] = useState(""), read = useStore((s) => s.read), ready = useStore((s) => s.ready), data = useData<IndexFile>("index", ready), isRead = (s: string) => ready && !!read[s];
  const path = PATHS.find((p) => p.goal === goal);
  // From what you've finished: the subject you read most, and its next unread topics.
  const counts: Record<string, number> = {}; if (data) for (const t of data.topics) if (isRead(t.slug)) t.cats.forEach((c) => (counts[c] = (counts[c] ?? 0) + 1));
  const fav = CATEGORIES.map((c) => c.slug).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0))[0], more = data && counts[fav] ? data.topics.filter((t) => t.cats.includes(fav) && !isRead(t.slug)).sort((a, b) => a.level - b.level).slice(0, 3) : [];
  return (
    <>
      <section className="panel p-6 sm:p-9"><h2 className="text-[1.8rem]">Find a path</h2><p className="mt-5 font-semibold">What would help you most now?</p><div className="mt-3 flex flex-wrap gap-2">{GOALS.map(([k, l]) => <button key={k} className="chip" aria-pressed={goal === k} onClick={() => setGoal(k)}>{l}</button>)}</div>
        <p className="mt-6 font-semibold">How much time do you have today?</p><div className="mt-3 flex flex-wrap gap-2">{TIME.map(([k, l]) => <button key={k} className="chip" aria-pressed={time === k} onClick={() => setTime(k)}>{l}</button>)}</div>
        {path && time && <div className="mt-8 border-t border-line pt-6" aria-live="polite"><p className="text-[1.1rem]">Start with these from <a href={`#${path.id}`} className="link">{path.title}</a>:</p><ul className="mt-3 space-y-2">{[...path.steps.filter((s) => !isRead(s.slug)), ...path.steps.filter((s) => isRead(s.slug))].slice(0, Number(time)).map((s) => <li key={s.slug}><Link href={topicHref(s.slug)} className="link">{info[s.slug].title}</Link> <span className="text-muted">{info[s.slug].min} min</span></li>)}</ul></div>}</section>
      {more.length > 0 && <section className="mt-12"><h2 className="text-[1.8rem]">Because you've been reading {CAT[fav].title}</h2><ul className="mt-3 space-y-2">{more.map((t) => <li key={t.slug}><Link href={topicHref(t.slug)} className="link">{t.title}</Link> <span className="text-muted">{t.min} min</span></li>)}</ul></section>}
      <div className="mt-16 space-y-16">{PATHS.map((p) => { const n = p.steps.filter((s) => isRead(s.slug)).length; return (
        <section key={p.id} id={p.id} className="grid gap-x-12 gap-y-6 lg:grid-cols-[20rem_1fr]"><div><h2 className="text-[1.9rem]">{p.title}</h2><p className="mt-3 text-muted">{p.blurb}</p><p className="mt-4">{n} of {p.steps.length} finished</p><div className="mt-2 h-1 rounded bg-raised"><div className="h-full rounded bg-gold" style={{ width: `${(n / p.steps.length) * 100}%` }} /></div></div>
          <ol className="relative ml-4 border-l border-line">{p.steps.map((s, i) => <li key={s.slug} className="relative pb-6 pl-9 last:pb-0"><span className={`absolute -left-4 top-0 grid h-8 w-8 place-items-center rounded-full border bg-bg text-[.95rem] ${isRead(s.slug) ? "border-gold bg-gold text-bg" : "border-line text-muted"}`}>{isRead(s.slug) ? <Check size={16} strokeWidth={3} aria-label="Finished" /> : i + 1}</span><Link href={topicHref(s.slug)} className="font-display text-[1.3rem] hover:text-gold">{info[s.slug].title}</Link><p className="text-muted">{s.do}</p></li>)}</ol></section>); })}</div>
    </>
  );
}
