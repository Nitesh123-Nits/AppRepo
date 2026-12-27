import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/bits";
import LabScore from "@/components/lab/LabScore";
import { CAT } from "@/lib/categories";
import { LABS } from "@/lib/data/labs";
export const metadata: Metadata = { title: "Interactive tests", description: "Experiments, simulations, questionnaires and quizzes for exploring your own mind." };
const KINDS = [["Experiments", "Things to do to your own mind"], ["Situations", "Practice for real life"], ["Self-reflection", "Questions about you"], ["Learning", "Check what you know"]] as const;
export default function Lab() {
  return <><PageHead cat={CAT.biases} title="Interactive tests"><p>These are for learning and reflection. None of them is a clinical assessment, and none can diagnose you or anyone else. Results are kept on this device.</p></PageHead>
    {KINDS.map(([k, h]) => <section key={k} className="wrap mt-14 grid gap-x-12 gap-y-4 lg:grid-cols-[16rem_1fr]"><h2 className="text-[1.8rem]">{h}</h2><ul className="border-t border-line/60">{LABS.filter((l) => l.kind === k).map((l) => <li key={l.id}><Link href={`/lab/${l.id}/`} className="group grid gap-1 border-b border-line/60 py-5 sm:grid-cols-[1fr_auto] sm:gap-8"><h3 className="text-[1.45rem] transition-colors group-hover:text-gold">{l.title}</h3><p className="text-muted sm:text-right"><LabScore id={l.id} fallback={`About ${l.min} min`} /></p><p className="max-w-prose text-muted">{l.text}</p></Link></li>)}</ul></section>)}</>;
}
