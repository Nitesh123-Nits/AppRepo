import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/bits";
import BodyFigure from "@/components/lab/BodyFigure";
import TopicBrowser from "@/components/TopicBrowser";
import { CASES, INDEX, TOPIC, inCategory } from "@/lib/content";
import { CAT, CATEGORIES, caseHref } from "@/lib/categories";

type Props = { params: { slug: string } };
export const dynamicParams = false;
export const generateStaticParams = () => CATEGORIES.map((c) => ({ slug: c.slug }));
export const generateMetadata = ({ params }: Props): Metadata => ({ title: CAT[params.slug].title, description: CAT[params.slug].intro });

export default function CategoryPage({ params }: Props) {
  const c = CAT[params.slug], order = inCategory(c.slug).map((t) => t.slug), items = order.map((s) => INDEX.find((t) => t.slug === s)!);
  const cases = CASES.filter((x) => x.topics.some((t) => TOPIC[t].cats.includes(c.slug))).slice(0, 4);
  return (
    <div data-accent={c.accent}>
      <PageHead cat={c} title={c.title}><p>{c.intro}</p></PageHead>
      {c.slug === "dark" && (
        <section className="wrap mt-14 grid gap-4 lg:grid-cols-3">
          <div className="panel p-6 lg:col-span-2"><h2 className="text-[1.6rem]">Three questions before you use a label</h2><ol className="mt-4 grid gap-4 sm:grid-cols-3">{[["Is it a pattern?", "One bad day isn't a tactic. Look at weeks, and at other settings."], ["What happens when I say no?", "Respect, disappointment and punishment are three different answers."], ["Do I have less freedom?", "Fear, secrecy and shrinking contact matter more than any single phrase."]].map(([q, a]) => <li key={q}><strong className="font-semibold">{q}</strong><p className="mt-1 text-muted">{a}</p></li>)}</ol><Link href="/lab/spot/" className="link mt-5 inline-block">Practise telling patterns from ordinary friction</Link></div>
          <div className="rounded-lg border border-crimson/50 bg-crimson/10 p-6"><h2 className="text-[1.6rem]">If this is happening to you</h2><p className="mt-3">You don't need to be certain to ask for help. In immediate danger call your emergency number, which is 112 in India. The women's helpline there is 181. Use a phone the other person can't check.</p></div>
        </section>
      )}
      {c.slug === "body-language" && <section className="wrap mt-14"><h2 className="text-[clamp(1.9rem,4vw,2.6rem)]">Change one cue, then change the scene</h2><p className="mt-3 max-w-prose text-muted">The same posture means different things in different places. Adjust the figure and see which readings remain possible.</p><div className="mt-7"><BodyFigure /></div><Link href="/lab/observe/" className="link mt-5 inline-block">Try the observation exercises</Link></section>}
      <section className="wrap mt-14"><TopicBrowser items={items} noun={c.title} /></section>
      {cases.length > 0 && <section className="wrap mt-20"><h2 className="text-[2rem]">Case studies on this subject</h2><ul className="mt-6 grid gap-4 sm:grid-cols-2">{cases.map((x) => <li key={x.slug}><Link href={caseHref(x.slug)} className="panel block h-full p-6 transition-colors hover:border-accent"><h3 className="text-[1.35rem]">{x.title}</h3><p className="mt-2 text-muted">{x.sum}</p></Link></li>)}</ul></section>}
    </div>
  );
}
