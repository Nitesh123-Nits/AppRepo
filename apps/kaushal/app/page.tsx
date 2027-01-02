import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { HomeSearch } from "@/components/HomeSearch";
import { RuleToCode, type Specimen } from "@/components/RuleToCode";
import { CollectionCard, SkillList } from "@/components/ui";
import { catalog, collections, latest, packageFiles, skillMeta, taxonomy } from "@/lib/library";
import { highlight } from "@/lib/markdown";
import { frontmatter, listItems, sections } from "@/lib/standard";
import { languageOf } from "@/lib/zip";

/** Reads the rule and the code from the library itself, so this can never show something the skill does not contain. */
function specimen(tab: string, slug: string, ruleText: string, file: string, from: string, lines: number): Specimen {
  const meta = skillMeta(slug), files = packageFiles(meta, latest(meta).version);
  const rules = listItems(sections(frontmatter(files[0]!.content).body).get("Mandatory engineering rules")!), number = rules.findIndex((r) => r.includes(ruleText)) + 1;
  const code = files.find((f) => f.path === file)!.content.split("\n"), start = code.findIndex((l) => l.includes(from));
  if (!number || start < 0) throw new Error(`Home page example not found in ${slug}`);
  const part = code.slice(start, start + lines), indent = Math.min(...part.filter((l) => l.trim()).map((l) => l.search(/\S/)));
  return { tab, slug, title: meta.title, number, rule: rules[number - 1]!.replace(/`/g, ""), file, html: highlight(part.map((l) => l.slice(indent)).join("\n"), languageOf(file)) };
}
const More = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="inline-flex items-center gap-1 font-semibold hover:underline hover:decoration-mark hover:decoration-2 hover:underline-offset-4">{children}<ArrowRight size={16} aria-hidden /></Link>;

export default function Home() {
  const all = catalog(), t = taxonomy(), picks = all.filter((s) => s.editorsPick), sets = collections();
  const order = ["spring-boot-rest-api", "financial-transactions", "llm-security", "postgresql-engineering", "react-architecture", "resilience-patterns"];
  const count = (test: (s: (typeof all)[0]) => boolean) => all.filter(test).length;
  return (
    <>
      <section className="border-b border-line"><div className="wrap grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <h1 className="text-[2.5rem] sm:text-5xl xl:text-[3.5rem]"><span className="block">Build Better Software.</span> <span className="block">One Skill at a Time.</span></h1>
          <p className="mt-5 max-w-xl text-lg text-mute">Discover reusable engineering skills, coding standards, architecture guidelines, and AI-ready development instructions. Download what you need and bring consistency, quality, and engineering excellence to every project.</p>
          <div className="mt-7 max-w-xl"><HomeSearch count={all.length} /></div>
          <p className="mt-4 text-mute">Free, no account. Works with Claude Code, Cursor, GitHub Copilot, Codex and Kiro. <More href="/match/">Match my project</More></p>
        </div>
        <RuleToCode items={[
          specimen("Money", "financial-transactions", "Write down the rounding mode", "examples/Money.java", "The first parts get one extra", 11),
          specimen("Kafka", "kafka-messaging", "Separate errors", "examples/KafkaConsumerConfig.java", "DefaultErrorHandler errorHandler", 12),
          specimen("TypeScript", "typescript-standards", "Check exhaustiveness", "examples/order.ts", "export function describe", 8),
        ]} />
      </div></section>

      <div className="wrap">
        <section className="pt-14"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-2xl sm:text-3xl">Browse by category</h2><More href="/categories/">All categories</More></div>
          <ul className="mt-5 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">{t.categories.map((c) => <li key={c.slug} className="relative bg-bg p-4 hover:bg-panel"><Link href={`/categories/${c.slug}/`} className="font-semibold after:absolute after:inset-0">{c.name}</Link><p className="text-sm text-mute">{count((s) => s.categories.some((x) => x.startsWith(`${c.slug}/`)))} skills</p></li>)}</ul></section>

        <section className="pt-14"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-2xl sm:text-3xl">Good places to start</h2><More href="/explore/?picks=1">All {picks.length} editor’s picks</More></div>
          <div className="mt-5"><SkillList skills={order.map((x) => all.find((s) => s.slug === x)!)} taxonomy={t} /></div></section>

        <section className="pt-14"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-2xl sm:text-3xl">Complete sets in one ZIP</h2><More href="/collections/">All collections</More></div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">{sets.filter((c) => c.editorsPick).map((c) => <CollectionCard key={c.slug} c={c} skills={all} />)}</div></section>

        <section className="grid gap-10 pt-14 md:grid-cols-2">
          <div><h2 className="text-2xl sm:text-3xl">By technology</h2><ul className="mt-5 flex flex-wrap gap-2">{t.technologies.map((x) => ({ x, n: count((s) => s.technologies.includes(x.slug)) })).filter(({ n }) => n > 1).sort((a, b) => b.n - a.n).slice(0, 16).map(({ x, n }) => <li key={x.slug}><Link href={`/technologies/${x.slug}/`} className="pill">{x.name}<span className="text-mute">{n}</span></Link></li>)}</ul><p className="mt-4"><More href="/technologies/">All technologies</More></p></div>
          <div><h2 className="text-2xl sm:text-3xl">By industry</h2><ul className="mt-5 border-t border-line">{t.domains.map((d) => <li key={d.slug} className="relative flex items-baseline justify-between gap-4 border-b border-line py-3 hover:bg-panel"><div><Link href={`/domains/${d.slug}/`} className="font-semibold after:absolute after:inset-0">{d.name}</Link><p className="text-sm text-mute">{d.description}</p></div><span className="whitespace-nowrap text-sm text-mute">{count((s) => s.domains.includes(d.slug))}</span></li>)}</ul></div>
        </section>

        <section className="mt-16 grid gap-6 rounded-lg bg-mark p-6 text-on-mark sm:p-10 md:grid-cols-[1fr_auto] md:items-center">
          <div><h2 className="text-2xl sm:text-3xl">Know something the library should teach?</h2><p className="mt-2 max-w-xl text-lg">Write it in the editor. It checks your skill against the standard while you type, and packs it in the format coding agents read.</p></div>
          <Link href="/submit/" className="btn !border-on-mark !bg-on-mark !text-white">Submit a skill</Link>
        </section>
      </div>
    </>
  );
}
