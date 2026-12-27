import Link from "next/link";
import Art from "@/components/art/Art";
import Continue from "@/components/Continue";
import Daily, { type Insight } from "@/components/Daily";
import Hero, { type Fact } from "@/components/Hero";
import Shelf from "@/components/Shelf";
import { CASES, INDEX, TOPIC, TOPICS, inCategory } from "@/lib/content";
import { CATEGORIES, caseHref, catHref } from "@/lib/categories";
import { PATHS } from "@/lib/data/daily";

const FACTS: [string, number][] = [["group-behavior", 0], ["why-people-lie", 0], ["reward-systems", 0], ["posture", 0], ["habit-formation", 0], ["nonverbal-communication", 0], ["memory-formation", 0], ["neuroplasticity", 1], ["social-dominance", 0], ["attention", 1], ["attraction", 0], ["conformity", 0]];
const DAILY = ["loss-aversion", "gaslighting", "social-proof", "negativity-bias", "intermittent-reinforcement", "anchoring", "barnum-effect", "cognitive-dissonance", "reciprocity", "fear-of-rejection", "framing", "imitation", "halo-effect", "guilt-tripping", "person-situation", "confirmation-bias", "conformity", "emotional-regulation", "mere-exposure", "why-people-lie", "attachment-styles", "commitment-consistency", "defensiveness", "cognitive-overload", "scarcity", "judging-others", "jealousy", "self-compassion", "classical-conditioning"];

export default function Home() {
  const facts: Fact[] = FACTS.map(([slug, i]) => ({ slug, title: TOPIC[slug].title, myth: TOPIC[slug].myth[i].myth, fact: TOPIC[slug].myth[i].fact }));
  const daily: Insight[] = DAILY.map((slug) => { const t = TOPIC[slug]; return { slug, title: t.title, cat: t.cats[0], what: t.sum, example: t.ex[0], matters: t.why, spot: t.signs.slice(0, 3) }; });
  const slim = INDEX.map(({ slug, title, sum, cats }) => ({ slug, title, sum, cats }));
  const words = Math.round(TOPICS.reduce((n, t) => n + t.words, 0) / 210 / 60);
  return (
    <>
      <Hero facts={facts} />
      <Continue />
      <section className="wrap mt-24">
        <h2 className="max-w-[18ch] text-[clamp(2rem,4.5vw,3rem)]">Fifteen ways into the mind</h2>
        <p className="mt-3 max-w-prose text-muted">{TOPICS.length} topics and about {words} hours of reading, from first impressions to coercive control.</p>
        <div className="mt-9 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORIES.map((c, i) => (
            <Link key={c.slug} href={catHref(c.slug)} data-accent={c.accent} className={`group relative flex flex-col overflow-hidden bg-surface transition-colors hover:bg-raised ${i === 0 ? "col-span-2 sm:col-span-1" : ""}`}>
              <div className={`overflow-hidden bg-bg ${i === 0 ? "aspect-[2/1] sm:aspect-square" : "aspect-square"}`}><Art kind={c.art} seed={c.slug} width={0.55} className="h-full w-full text-accent opacity-75 transition duration-500 group-hover:scale-105 group-hover:opacity-100" /></div>
              <div className="flex-1 p-4"><h3 className="text-[1.2rem] leading-tight">{c.title}</h3><p className="mt-1.5 text-[.95rem] text-muted">{inCategory(c.slug).length} topics</p></div>
            </Link>
          ))}
        </div>
      </section>
      <Daily items={daily} />
      <Shelf topics={slim} />
      <section className="mt-28 border-y border-line/60 bg-surface py-20">
        <div className="wrap grid gap-12 lg:grid-cols-[4fr_7fr]">
          <div><h2 className="text-[clamp(2rem,4.5vw,3rem)]">Famous studies, read again</h2><p className="mt-4 max-w-prose text-muted">Several of psychology's best-known experiments don't show what most people think they show. Our case studies include the original scene, the evidence and the other explanations.</p><Link href="/cases/" className="btn-line mt-7">Open all case studies</Link></div>
          <ul>{CASES.filter((c) => c.kind === "research").slice(0, 5).map((c) => <li key={c.slug} className="border-b border-line py-5 first:pt-0"><Link href={caseHref(c.slug)} className="group block"><h3 className="text-[1.5rem] transition-colors group-hover:text-gold">{c.title}</h3><p className="mt-1.5 max-w-prose text-muted">{c.sum}</p></Link></li>)}</ul>
        </div>
      </section>
      <section className="wrap mt-28 grid gap-12 lg:grid-cols-2">
        <div>
          <h2 className="text-[clamp(2rem,4.5vw,3rem)]">Test yourself, gently</h2>
          <p className="mt-4 max-w-prose text-muted">Try the experiments on your own mind. Results stay on your device, and nothing here is a diagnosis.</p>
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {[["/lab/memory/", "Can you trust your memory?", "Fifteen words, one surprise"], ["/lab/bias/", "Six bias challenges", "Classic problems that catch many people"], ["/lab/scenarios/", "Five conversations", "Choose what to say and see where it leads"], ["/lab/big-five/", "Big Five questionnaire", "Twenty questions from public research"]].map(([h, t, d]) => <li key={h}><Link href={h} className="group flex items-baseline justify-between gap-4 py-4"><span className="font-display text-[1.3rem] group-hover:text-gold">{t}</span><span className="text-right text-[.95rem] text-muted">{d}</span></Link></li>)}
          </ul>
          <Link href="/lab/" className="link mt-6 inline-block">See every test and experiment</Link>
        </div>
        <div>
          <h2 className="text-[clamp(2rem,4.5vw,3rem)]">Follow a path</h2>
          <p className="mt-4 max-w-prose text-muted">Seven or eight topics in a sensible order, each with something small to do.</p>
          <ul className="mt-6 divide-y divide-line border-y border-line">{PATHS.slice(0, 4).map((p) => <li key={p.id}><Link href={`/paths/#${p.id}`} className="group flex items-baseline justify-between gap-4 py-4"><span className="font-display text-[1.3rem] group-hover:text-gold">{p.title}</span><span className="shrink-0 text-[.95rem] text-muted">{p.steps.length} topics</span></Link></li>)}</ul>
          <Link href="/paths/" className="link mt-6 inline-block">Find the path that suits you</Link>
        </div>
      </section>
    </>
  );
}
