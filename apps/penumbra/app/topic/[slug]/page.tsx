import type { Metadata } from "next";
import Link from "next/link";
import Art from "@/components/art/Art";
import MechanismMap from "@/components/MechanismMap";
import Myths from "@/components/Myths";
import Refs from "@/components/Refs";
import ReaderTools, { Contents, Finish } from "@/components/ReaderTools";
import { GRADE, LEVEL, Meter, STATUS, TopicTile } from "@/components/bits";
import { INDEX, REF, TOPIC, TOPICS, casesFor, inCategory } from "@/lib/content";
import { CAT, caseHref, catHref, topicHref } from "@/lib/categories";
import { minutes } from "@/lib/parse";
import { BASE, SITE } from "@/lib/routes";

type Props = { params: { slug: string } };
export const dynamicParams = false;
export const generateStaticParams = () => TOPICS.map((t) => ({ slug: t.slug }));
export function generateMetadata({ params }: Props): Metadata { const t = TOPIC[params.slug]; return { title: t.title, description: t.sum, alternates: { canonical: `${BASE}${topicHref(t.slug)}` }, openGraph: { type: "article", title: t.title, description: t.sum, images: [`${BASE}/icons/share.png`] } }; }

function S({ id, title, deep, children }: { id: string; title: string; deep?: boolean; children: React.ReactNode }) {
  return <section id={id} aria-labelledby={`${id}-h`} className={`mt-14 ${deep ? "deep" : ""}`}><h2 id={`${id}-h`} className="text-[1.95rem]">{title}</h2>{children}</section>;
}
const List = ({ items }: { items: string[] }) => <ul className="mt-4 list-disc space-y-2.5 pl-5 marker:text-accent">{items.map((x) => <li key={x} className="pl-1">{x}</li>)}</ul>;

export default function TopicPage({ params }: Props) {
  const t = TOPIC[params.slug], c = CAT[t.cats[0]], dark = !!t.harm, why = dark || c.slug === "human" ? "Why people do this" : "Why it happens", cases = casesFor(t.slug);
  const siblings = inCategory(c.slug), next = siblings[(siblings.findIndex((x) => x.slug === t.slug) + 1) % siblings.length];
  const quick = minutes([t.sum, ...t.signs, ...(t.respond ?? []), ...t.mech.map((m) => m.name)].join(" ").split(" ").length + 60);
  const toc = [
    { id: "what", label: "What it means" }, { id: "background", label: "Scientific background", deep: true }, { id: "brain", label: "In the brain", deep: true }, { id: "how", label: "How it works", deep: true }, { id: "why", label: why, deep: true },
    { id: "examples", label: "Real examples", deep: true }, { id: "everyday", label: "Where you'll meet it", deep: true }, { id: "signs", label: dark ? "Warning signs" : "How to recognise it" },
    ...(dark ? [{ id: "effects", label: "How it affects people", deep: true }, { id: "respond", label: "How to respond" }, { id: "not", label: "When it isn't this" }] : []),
    { id: "myths", label: "What people get wrong", deep: true }, { id: "use", label: "Putting it to use" }, ...(t.limits ? [{ id: "limits", label: "Limits and misuse", deep: true }] : []),
    { id: "ethics", label: "Ethics", deep: true }, { id: "evidence", label: "How strong is the evidence?" }, { id: "references", label: "Books and research", deep: true },
  ];
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: t.title, description: t.sum, articleSection: c.title, inLanguage: "en", isAccessibleForFree: true, mainEntityOfPage: `${SITE}${BASE}${topicHref(t.slug)}`, citation: t.refs.map((r) => `${REF[r].authors} (${REF[r].year}). ${REF[r].title}.`) };
  return (
    <article id="article" data-accent={c.accent}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <header className="relative overflow-hidden border-b border-line/60">
        <Art kind={c.art} seed={t.slug} width={0.5} className="pointer-events-none absolute inset-y-0 right-0 h-full w-full text-accent opacity-[.14] [mask-image:linear-gradient(to_left,#000_30%,transparent_85%)] sm:w-1/2 sm:opacity-80" />
        <div className="wrap relative py-12 sm:py-20">
          <nav aria-label="Breadcrumb" className="text-muted"><Link href={catHref(c.slug)} className="inline-block py-2 hover:text-ink">{c.title}</Link></nav>
          <h1 className="mt-2 max-w-[17ch] text-[clamp(2.4rem,6.4vw,4.4rem)]">{t.title}</h1>
          <p className="mt-6 max-w-prose text-[1.2rem] leading-relaxed">{t.sum}</p>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-[.98rem] text-muted"><span>{minutes(t.words)} minute read</span><span>{LEVEL[t.level]}</span><span>{STATUS[t.status]}</span></p>
        </div>
      </header>
      <div className="wrap mt-8 grid gap-x-16 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <aside className="no-print hidden lg:block"><nav aria-label="On this page" className="sticky top-24"><Contents items={toc} /></nav></aside>
        <div className="min-w-0 max-w-[46rem]">
          <ReaderTools slug={t.slug} title={t.title} sum={t.sum} quick={quick} deep={minutes(t.words)} />
          <details className="no-print panel mt-5 lg:hidden"><summary className="px-5 py-3.5 font-semibold">On this page</summary><div className="px-5 pb-5"><Contents items={toc} /></div></details>
          {t.safety && <aside className="mt-6 rounded-lg border border-crimson/50 bg-crimson/10 p-5"><p><strong className="font-semibold">If you feel unsafe:</strong> your safety comes before any advice on this page. Call your emergency number (112 in India) if you're in danger. The women's helpline in India is 181.</p></aside>}

          <S id="what" title="What it means"><p className="mt-4">{t.def}</p></S>
          <div className="quick panel mt-8 p-6"><h2 className="font-sans text-base font-semibold">The parts that make it work</h2><p className="mt-2">{t.mech.map((m) => m.name.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " and $1").replace(/^./, (x) => x.toUpperCase())}.</p></div>
          <S id="background" title="Scientific background" deep><p className="mt-4">{t.bg}</p></S>
          <div id="brain" className="deep mt-8"><details open className="panel group"><summary className="flex items-center justify-between px-6 py-4"><h2 className="text-[1.45rem]">In the brain</h2><span className="text-accent group-open:hidden">Open</span><span className="hidden text-accent group-open:inline">Close</span></summary><p className="px-6 pb-6">{t.brain}</p></details></div>
          <S id="how" title="How it works" deep><MechanismMap title={t.title} items={t.mech} /></S>
          <S id="why" title={why} deep><p className="mt-4">{t.why}</p></S>
          <S id="examples" title="Real examples" deep><List items={t.ex} />{t.scene && <figure className="mt-7 border-l-2 border-accent pl-6"><p className="text-[1.12rem] leading-relaxed">{t.scene}</p><figcaption className="mt-2 text-muted">An invented scene, for illustration</figcaption></figure>}</S>
          <S id="everyday" title="Where you'll meet it" deep><List items={t.daily} /></S>
          <S id="signs" title={dark ? "Warning signs" : "How to recognise it"}><List items={t.signs} /></S>
          {dark && <>
            <S id="effects" title="How it affects people" deep><p className="mt-4">{t.harm}</p></S>
            <S id="respond" title="How to respond"><ol className="mt-5 space-y-3">{t.respond!.map((x) => <li key={x} className="rounded-md bg-raised px-5 py-3.5">{x}</li>)}</ol></S>
            <S id="not" title="When it isn't this"><p className="mt-4">{t.notthis}</p></S>
          </>}
          <S id="myths" title="What people get wrong" deep><Myths items={t.myth} /></S>
          <S id="use" title="Putting it to use"><List items={t.use} /></S>
          {t.limits && <S id="limits" title="Limits and misuse" deep><p className="mt-4">{t.limits}</p>{t.misuse && <><h3 className="mt-6 font-sans text-base font-semibold">Signs that it's being misused</h3><List items={t.misuse} /></>}</S>}
          <S id="ethics" title="Ethics" deep><p className="mt-4">{t.ethics}</p></S>
          {(t.reflect || t.observe) && <aside className="mt-14 rounded-lg border border-accent/50 bg-accent/10 p-6 sm:p-8"><h2 className="text-[1.5rem]">{t.reflect ? "Reflect" : "Go and look"}</h2><p className="mt-3">{t.reflect ?? t.observe}</p></aside>}
          <S id="evidence" title="How strong is the evidence?"><ul className="mt-5 divide-y divide-line border-y border-line">{t.ev.map((e) => <li key={e.text} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[13rem_1fr]"><span className={`flex items-center gap-3 font-semibold ${GRADE[e.grade].cls}`}><Meter grade={e.grade} />{GRADE[e.grade].label}</span><span>{e.text}</span></li>)}</ul></S>
          <S id="references" title="Books and research" deep><Refs items={t.refs.map((r) => REF[r])} /></S>
          <section className="mt-14 rounded-lg bg-raised p-6 sm:p-8"><h2 className="text-[1.6rem]">Three things to keep</h2><ol className="mt-4 space-y-3">{[t.sum.split(/(?<=[.!?])\s/)[0], `${t.mech[0].name}. ${t.mech[0].text}`, t.use[0]].map((x, i) => <li key={x} className="flex gap-4"><span className="font-display text-[1.3rem] leading-snug text-accent">{i + 1}</span><span>{x}</span></li>)}</ol><div className="no-print mt-6"><Finish slug={t.slug} /></div></section>
        </div>
      </div>
      <section className="wrap no-print mt-24">
        <h2 className="text-[2rem]">Related ideas</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{t.rel.map((r) => <TopicTile key={r} t={INDEX.find((x) => x.slug === r)!} />)}</div>
        {cases.length > 0 && <p className="mt-8 text-[1.1rem]">See it in a case study: {cases.map((x, i) => <span key={x.slug}>{i > 0 && ", "}<Link href={caseHref(x.slug)} className="link">{x.title}</Link></span>)}</p>}
        <p className="mt-4 text-[1.1rem]">Next in {c.title}: <Link href={topicHref(next.slug)} className="link">{next.title}</Link></p>
      </section>
    </article>
  );
}
