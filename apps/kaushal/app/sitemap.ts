import type { MetadataRoute } from "next";
import { catalog, collections, taxonomy } from "@/lib/library";
import { DOCS } from "@/lib/docs";
import { SITE } from "@/lib/site";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  const t = taxonomy(), all = catalog(), newest = all.map((s) => s.updated).sort().at(-1);
  const pages = ["", "explore/", "categories/", "technologies/", "domains/", "collections/", "match/", "recent/", "community/", "submit/", "docs/", ...DOCS.slice(1).map(([s]) => `docs/${s}/`), ...t.categories.map((c) => `categories/${c.slug}/`), ...t.technologies.map((x) => `technologies/${x.slug}/`), ...t.domains.map((d) => `domains/${d.slug}/`), ...collections().map((c) => `collections/${c.slug}/`)];
  return [...pages.map((p) => ({ url: `${SITE}/${p}`, lastModified: newest })), ...all.map((s) => ({ url: `${SITE}/skills/${s.slug}/`, lastModified: s.updated }))];
}
