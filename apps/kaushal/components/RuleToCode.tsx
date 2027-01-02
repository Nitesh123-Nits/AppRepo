"use client";
import Link from "next/link";
import { useState } from "react";

export interface Specimen { slug: string; title: string; tab: string; number: number; rule: string; file: string; html: string }
/** Shows what a skill is: one rule from a real skill, and the code in the same package that follows it. */
export function RuleToCode({ items }: { items: Specimen[] }) {
  const [n, set] = useState(0), s = items[n]!;
  return (
    <div className="overflow-hidden rounded-lg border border-strong bg-bg">
      <div role="group" aria-label="Example skill" className="flex border-b border-line bg-panel">{items.map((x, i) => <button key={x.slug} type="button" aria-pressed={i === n} onClick={() => set(i)} className={`min-h-11 flex-1 px-2 text-sm font-semibold ${i === n ? "bg-bg text-ink shadow-[inset_0_3px_0_var(--mark)]" : "text-mute hover:text-ink"}`}>{x.tab}</button>)}</div>
      <div className="p-4 sm:p-5">
        <p className="text-sm text-mute">Rule {s.number} in <Link className="link font-semibold text-ink" href={`/skills/${s.slug}/`}>{s.title}</Link></p>
        <p className="mt-2 min-h-[5.5rem] border-l-4 border-mark pl-4 text-lg font-medium leading-snug sm:min-h-[4.5rem]">{s.rule}</p>
        <p className="mt-4 text-sm text-mute">The code that follows it, from <span className="font-mono text-[.8125rem]">{s.file}</span></p>
        <pre className="code mt-2 h-60" tabIndex={0}><code dangerouslySetInnerHTML={{ __html: s.html }} /></pre>
      </div>
    </div>
  );
}
