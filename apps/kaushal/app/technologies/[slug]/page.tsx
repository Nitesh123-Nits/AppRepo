import type { Metadata } from "next";
import { PageHead, SkillList } from "@/components/ui";
import { catalog, taxonomy } from "@/lib/library";
type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => taxonomy().technologies.map((x) => ({ slug: x.slug }));
const find = async (p: P["params"]) => { const { slug } = await p; return taxonomy().technologies.find((x) => x.slug === slug)!; };
export async function generateMetadata({ params }: P): Promise<Metadata> { const x = await find(params); return { title: `${x.name} skills`, description: `Downloadable engineering skills for ${x.name}.` }; }
export default async function Page({ params }: P) { const x = await find(params); return <div className="wrap"><PageHead title={`${x.name} skills`} crumbs={[["Technologies", "/technologies/"]]} /><SkillList skills={catalog().filter((s) => s.technologies.includes(x.slug))} taxonomy={taxonomy()} heading="h2" /></div>; }
