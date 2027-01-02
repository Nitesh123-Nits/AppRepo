import type { Metadata } from "next";
import { PageHead, SkillList } from "@/components/ui";
import { catalog, taxonomy } from "@/lib/library";
type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => taxonomy().categories.map((c) => ({ slug: c.slug }));
const find = async (p: P["params"]) => { const { slug } = await p; return taxonomy().categories.find((c) => c.slug === slug)!; };
export async function generateMetadata({ params }: P): Promise<Metadata> { const c = await find(params); return { title: c.name, description: c.description }; }
export default async function Page({ params }: P) {
  const c = await find(params), t = taxonomy(), all = catalog(), groups = c.children.map((k) => ({ k, list: all.filter((s) => s.categories.includes(`${c.slug}/${k.slug}`)) })).filter((g) => g.list.length);
  return <div className="wrap"><PageHead title={c.name} crumbs={[["Categories", "/categories/"]]}>{c.description}</PageHead>
    <nav aria-label="Sections" className="flex flex-wrap gap-2">{groups.map(({ k }) => <a key={k.slug} className="pill" href={`#${k.slug}`}>{k.name}</a>)}</nav>
    {groups.map(({ k, list }) => <section key={k.slug} id={k.slug} className="pt-10"><h2 className="mb-4 text-2xl">{k.name}</h2><SkillList skills={list} taxonomy={t} /></section>)}</div>;
}
