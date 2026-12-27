import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/bits";
import { CASES } from "@/lib/content";
import { caseHref } from "@/lib/categories";
import { minutes } from "@/lib/parse";
export const metadata: Metadata = { title: "Case studies", description: "Famous psychology studies re-read, and realistic fictional situations, each with alternative explanations." };
export default function Cases() {
  return (
    <><PageHead title="Case studies"><p>Each case gives you the scene, the mechanisms, more than one interpretation and what to take from it. Real research is sourced. Invented situations are marked as fictional.</p></PageHead>
      {([["research", "From real research"], ["fictional", "Fictional situations"]] as const).map(([k, h]) => <section key={k} className="wrap mt-16"><h2 className="text-[2rem]">{h}</h2><ul className="mt-6 grid gap-4 md:grid-cols-2">{CASES.filter((c) => c.kind === k).map((c) => <li key={c.slug}><Link href={caseHref(c.slug)} className="panel group flex h-full flex-col p-6 transition-colors hover:border-gold sm:p-8"><h3 className="text-[1.7rem] transition-colors group-hover:text-gold">{c.title}</h3><p className="mt-3 flex-1 text-muted">{c.sum}</p><p className="mt-5 text-[.95rem] text-muted">{minutes(c.words)} minute read</p></Link></li>)}</ul></section>)}
    </>
  );
}
