import type { MetadataRoute } from "next";
import { BASE, SITE } from "@/lib/routes";
export const dynamic = "force-static";
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: "*", allow: "/", disallow: [`${BASE}/studio/`, `${BASE}/you/`] }, sitemap: `${SITE}${BASE}/sitemap.xml` }; }
