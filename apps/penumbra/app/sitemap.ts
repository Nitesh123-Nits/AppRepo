import type { MetadataRoute } from "next";
import { CASES, TOPICS } from "@/lib/content";
import { CATEGORIES, caseHref, catHref, topicHref } from "@/lib/categories";
import { LABS } from "@/lib/data/labs";
import { BASE, SITE } from "@/lib/routes";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap { return ["/", "/library/", "/cases/", "/lab/", "/books/", "/paths/", "/about/", ...CATEGORIES.map((c) => catHref(c.slug)), ...TOPICS.map((t) => topicHref(t.slug)), ...CASES.map((c) => caseHref(c.slug)), ...LABS.map((l) => `/lab/${l.id}/`)].map((p) => ({ url: SITE + BASE + p })); }
