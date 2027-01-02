import type { Metadata } from "next";
import { CollectionCard, PageHead, SkillList } from "@/components/ui";
import { catalog, collections, taxonomy } from "@/lib/library";
type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => taxonomy().domains.map((d) => ({ slug: d.slug }));
const find = async (p: P["params"]) => { const { slug } = await p; return taxonomy().domains.find((d) => d.slug === slug)!; };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = await find(params); return { title: `${d.name} engineering skills`, description: d.description }; }
export default async function Page({ params }: P) {
  const d = await find(params), all = catalog(), sets = collections().filter((c) => c.domains.includes(d.slug)), list = all.filter((s) => s.domains.includes(d.slug)).sort((a, b) => Number(b.format === "domain-pack") - Number(a.format === "domain-pack"));
  return <div className="wrap"><PageHead title={d.name} crumbs={[["Industries", "/domains/"]]}>{d.description}</PageHead>{sets.length > 0 && <div className="mb-10 grid gap-4 md:grid-cols-2">{sets.map((c) => <CollectionCard key={c.slug} c={c} skills={all} />)}</div>}<SkillList skills={list} taxonomy={taxonomy()} heading="h2" /></div>;
}
