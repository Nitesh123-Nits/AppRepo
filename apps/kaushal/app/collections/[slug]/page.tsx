import type { Metadata } from "next";
import { DownloadSet } from "@/components/Lists";
import { Install } from "@/components/Install";
import { PageHead, SkillList } from "@/components/ui";
import { catalog, collections, taxonomy } from "@/lib/library";
import { SITE, kb } from "@/lib/site";
type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => collections().map((c) => ({ slug: c.slug }));
const find = async (p: P["params"]) => { const { slug } = await p; return collections().find((c) => c.slug === slug)!; };
export async function generateMetadata({ params }: P): Promise<Metadata> { const c = await find(params); return { title: c.title, description: c.summary }; }
export default async function Page({ params }: P) {
  const c = await find(params), all = catalog(), list = c.skills.map((x) => all.find((s) => s.slug === x)!);
  return <div className="wrap"><PageHead title={c.title} crumbs={[["Collections", "/collections/"]]}>{c.summary}</PageHead>
    <div className="grid gap-x-12 gap-y-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_21rem]"><aside className="space-y-6 lg:order-2"><DownloadSet name={c.slug} skills={list.map((s) => ({ slug: s.slug, version: s.version }))} /><p className="text-sm text-mute">{list.length} skills, {list.reduce((n, s) => n + s.files, 0)} files, {kb(list.reduce((n, s) => n + s.bytes, 0))} unpacked</p><section><h2 className="text-base">Install</h2><div className="mt-2"><Install address={`${SITE}/packages/collections/${c.slug}.zip`} /></div></section></aside><SkillList skills={list} taxonomy={taxonomy()} heading="h2" /></div></div>;
}
