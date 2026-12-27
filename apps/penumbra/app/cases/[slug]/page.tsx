import type { Metadata } from "next";
import Link from "next/link";
import Refs from "@/components/Refs";
import { PageHead, TopicTile } from "@/components/bits";
import { CASES, INDEX, REF, TOPIC } from "@/lib/content";
import { CAT, caseHref } from "@/lib/categories";
type Props = { params: { slug: string } };
const find = (s: string) => CASES.find((c) => c.slug === s)!;
export const dynamicParams = false;
export const generateStaticParams = () => CASES.map((c) => ({ slug: c.slug }));
export const generateMetadata = ({ params }: Props): Metadata => ({ title: find(params.slug).title, description: find(params.slug).sum });
const Part = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="mt-12"><h2 className="text-[1.8rem]">{title}</h2><div className="mt-4">{children}</div></section>;
const List = ({ items }: { items: string[] }) => <ul className="list-disc space-y-2.5 pl-5 marker:text-accent">{items.map((x) => <li key={x} className="pl-1">{x}</li>)}</ul>;
export default function CasePage({ params }: Props) {
  const c = find(params.slug), cat = CAT[TOPIC[c.topics[0]].cats[0]], next = CASES[(CASES.indexOf(c) + 1) % CASES.length];
  return (
    <article data-accent={cat.accent}>
      <PageHead cat={cat} title={c.title}><p>{c.sum}</p><p className="mt-3 text-base">{c.kind === "research" ? "Based on published research" : "A fictional situation, written to show how these ideas work together"}</p></PageHead>
      <div className="wrap"><div className="max-w-[46rem]">
        <section className="mt-12"><h2 className="sr-only">The scene</h2><p className="font-display text-[clamp(1.3rem,2.8vw,1.65rem)] leading-[1.45]">{c.scenario}</p></section>
        <Part title="Psychological background"><p>{c.background}</p></Part>
        <Part title="What people did"><p>{c.patterns}</p></Part>
        <Part title="What was going on in their minds">{c.mechIntro && <p>{c.mechIntro}</p>}<dl className="mt-5 grid gap-3">{c.mechanisms.map((m) => <div key={m.name} className="rounded-md bg-raised px-5 py-4"><dt className="font-semibold">{m.name}</dt><dd className="text-muted">{m.text}</dd></div>)}</dl></Part>
        <div className="mt-12 grid gap-4 md:grid-cols-2"><section className="panel p-6"><h2 className="text-[1.45rem]">One interpretation</h2><p className="mt-3">{c.interpretations}</p></section><section className="panel border-accent/60 p-6"><h2 className="text-[1.45rem]">Other explanations</h2><p className="mt-3">{c.alternatives}</p></section></div>
        <Part title="What it teaches"><List items={c.lessons} /></Part>
        <Part title="Putting it to use"><List items={c.applications} /></Part>
        <Part title="Sources"><Refs items={c.refs.map((r) => REF[r])} /></Part>
      </div>
      <section className="mt-20"><h2 className="text-[2rem]">Topics in this case</h2><div className="mt-6 grid gap-4 sm:grid-cols-3">{c.topics.map((t) => <TopicTile key={t} t={INDEX.find((x) => x.slug === t)!} />)}</div><p className="mt-8 text-[1.1rem]">Next case: <Link href={caseHref(next.slug)} className="link">{next.title}</Link></p></section></div>
    </article>
  );
}
