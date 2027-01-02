"use client";
// Skills that exist only on the server: community contributions and newer versions.
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, message, useCatalog, useServer } from "@/lib/client";
import type { Heading } from "@/lib/markdown";
import type { CatalogEntry, PackageFile, VersionInfo } from "@/lib/types";
import { SkillView } from "./SkillView";
import { Empty } from "./ui";

interface Details { skill: CatalogEntry; versions: VersionInfo[]; files: PackageFile[] }
export function LiveSkill() {
  const p = useSearchParams(), slug = p.get("slug") ?? "", version = p.get("version") ?? "", server = useServer(), { data } = useCatalog();
  const [d, setD] = useState<(Details & { html: string; headings: Heading[] }) | null>(null), [error, setError] = useState("");
  useEffect(() => {
    if (!server || !slug) return; let live = true; setD(null);
    Promise.all([api<Details>(`/skills/${encodeURIComponent(slug)}${version ? `?version=${encodeURIComponent(version)}` : ""}`), import("@/lib/markdown"), import("@/lib/standard")]).then(([r, m, s]) => {
      const paths = r.files.map((f) => f.path), doc = m.renderMarkdown(s.frontmatter(r.files[0]?.content ?? "").body, (x) => (paths.includes(x) ? `#file:${x}` : null)); if (live) setD({ ...r, ...doc }); document.title = `${r.skill.title} · Kaushal`;
    }).catch((e: unknown) => live && setError(message(e)));
    return () => { live = false; };
  }, [server, slug, version]);
  if (!server || !slug || error) return <div className="wrap py-16"><Empty title="This skill is not here">{error || "It may have been removed, or it lives on a community server that is not connected."}</Empty></div>;
  if (!d || !data) return <p role="status" className="wrap py-16 text-mute">Loading the skill…</p>;
  const related = [...new Set([...d.skill.requires, ...d.skill.conflicts, ...d.skill.related])].flatMap((r) => data.skills.find((s) => s.slug === r) ?? []);
  return <SkillView key={`${slug}@${version}`} skill={d.skill} version={version || d.skill.version} versions={d.versions} paths={d.files.map((f) => f.path)} headings={d.headings} related={related} taxonomy={data.taxonomy} builtIn={false}><article className="doc" dangerouslySetInnerHTML={{ __html: d.html }} /></SkillView>;
}
