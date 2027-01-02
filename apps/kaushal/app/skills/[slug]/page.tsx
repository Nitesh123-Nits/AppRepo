import type { Metadata } from "next";
import { SkillView } from "@/components/SkillView";
import { catalog, latest, packageFiles, skillMeta, skillSlugs, taxonomy } from "@/lib/library";
import { renderMarkdown } from "@/lib/markdown";
import { SITE } from "@/lib/site";
import { frontmatter } from "@/lib/standard";

type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => skillSlugs().map((slug) => ({ slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const m = skillMeta((await params).slug); return { title: m.title, description: m.summary, alternates: { canonical: `${SITE}/skills/${m.slug}/` } }; }
export default async function Page({ params }: P) {
  const { slug } = await params, all = catalog(), skill = all.find((s) => s.slug === slug)!, files = packageFiles(skillMeta(slug), latest(skill).version), paths = files.map((f) => f.path);
  const { html, headings } = renderMarkdown(frontmatter(files[0]!.content).body, (p) => (paths.includes(p) ? `#file:${p}` : null));
  const related = [...new Set([...skill.requires, ...skill.conflicts, ...skill.related])].map((r) => all.find((s) => s.slug === r)!);
  const ld = { "@context": "https://schema.org", "@type": "TechArticle", headline: skill.title, description: skill.summary, dateModified: skill.updated, license: "https://opensource.org/license/mit", author: { "@type": "Person", name: "Nitesh Kumar Sah" }, keywords: skill.tags.join(", ") };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    <SkillView skill={skill} version={skill.version} versions={skill.versions} paths={paths} headings={headings} related={related} taxonomy={taxonomy()} builtIn><article className="doc" dangerouslySetInnerHTML={{ __html: html }} /></SkillView></>;
}
