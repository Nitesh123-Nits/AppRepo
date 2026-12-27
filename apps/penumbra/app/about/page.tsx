import type { Metadata } from "next";
import Link from "next/link";
import { GRADE, Meter, PageHead } from "@/components/bits";
import { TOPICS } from "@/lib/content";
import { CAT } from "@/lib/categories";
export const metadata: Metadata = { title: "How we handle evidence", description: "How claims are graded, what this site won't do and where its limits are." };
export default function About() {
  const claims = TOPICS.flatMap((t) => t.ev);
  return <><PageHead cat={CAT.self} title="How we handle evidence"><p>Psychology attracts confident claims. We try to say how sure anyone can be.</p></PageHead><div className="wrap"><div className="max-w-[46rem]">
    <h2 className="mt-14 text-[2rem]">Three grades</h2><ul className="mt-5 divide-y divide-line border-y border-line">{([["solid", "Supported by many studies, reviews or large replications."], ["mixed", "Researchers disagree, or the effect depends on conditions."], ["weak", "Popular, but the evidence is thin, contradictory or missing."]] as const).map(([g, d]) => <li key={g} className="grid gap-x-6 py-4 sm:grid-cols-[14rem_1fr]"><span className={`flex items-center gap-3 font-semibold ${GRADE[g].cls}`}><Meter grade={g} />{GRADE[g].label}</span><span>{d} There are {claims.filter((c) => c.grade === g).length} in the library.</span></li>)}</ul>
    <p className="mt-5">The grades are editorial summaries for general readers. They aren't formal systematic reviews. The sources on each page let you check them.</p>
    <h2 className="mt-14 text-[2rem]">What we won't do</h2><ul className="mt-5 list-disc space-y-3 pl-5 marker:text-gold"><li>Teach manipulation. The dark psychology pages are written for the person on the receiving end.</li><li>Treat body language as mind-reading. One cue never proves a lie or an intention.</li><li>Diagnose anyone, including through the tests.</li><li>Present personality theories as fixed truths.</li><li>Invent studies, numbers or testimonials. Invented scenes are marked as invented.</li></ul>
    <h2 className="mt-14 text-[2rem]">Limits worth knowing</h2><p className="mt-4">Much of psychology is based on students in wealthy Western countries, and findings don't always travel. Some famous results have failed when repeated. Where we know about a failed or weaker replication, we say so on the page.</p>
    <h2 className="mt-14 text-[2rem]">Getting help</h2><p className="mt-4">This site can't replace a doctor, therapist or lawyer. In India, 112 reaches emergency services, 181 is the women's helpline, 1930 is for cyber fraud and 14416 is Tele-MANAS for mental health support. Elsewhere, search for your country's crisis or domestic abuse line.</p>
    <p className="mt-10"><Link href="/library/" className="btn-main">Open the library</Link></p></div></div></>;
}
