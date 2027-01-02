// Small pieces without state, usable in server and client components.
import { BadgeCheck, CircleDashed, ShieldCheck, Star } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { LEVELS, TRUST, formatDate } from "@/lib/site";
import type { CatalogEntry, Collection, Level, Taxonomy, Trust } from "@/lib/types";
import { BundleToggle, Downloads } from "./BundleToggle";

export const skillHref = (s: Pick<CatalogEntry, "slug" | "trust"> & { versions?: unknown[] }) => (s.trust === "official" && s.versions?.length ? `/skills/${s.slug}/` : `/skill/?slug=${s.slug}`);
export function TrustBadge({ trust }: { trust: Trust }) {
  const Icon = trust === "official" ? BadgeCheck : trust === "reviewed" ? ShieldCheck : CircleDashed;
  return <span title={TRUST[trust].hint} className={`inline-flex items-center gap-1 rounded px-1.5 text-[.8125rem] font-semibold ${trust === "official" ? "bg-mark text-on-mark" : trust === "reviewed" ? "border border-strong" : "border border-dashed border-strong text-mute"}`}><Icon size={14} aria-hidden />{TRUST[trust].name}</span>;
}
/** One, two or three filled bars, with the word beside them. */
export function LevelMark({ level }: { level: Level }) {
  const n = { beginner: 1, intermediate: 2, advanced: 3 }[level];
  return <span className="inline-flex items-center gap-1.5 text-sm text-mute"><span aria-hidden className="inline-flex items-end gap-0.5">{[1, 2, 3].map((i) => <i key={i} className={`w-1 rounded-sm ${i <= n ? "bg-ink" : "bg-line"}`} style={{ height: 4 + i * 3 }} />)}</span>{LEVELS[level]}</span>;
}
export const techNames = (s: CatalogEntry, t: Taxonomy) => s.technologies.map((x) => t.technologies.find((k) => k.slug === x)?.name ?? x);

export function SkillRow({ skill, taxonomy, note, faded, heading = "h3" }: { skill: CatalogEntry; taxonomy: Taxonomy; note?: ReactNode; faded?: boolean; heading?: "h2" | "h3" }) {
  const H = heading, tech = techNames(skill, taxonomy);
  return (
    <li className={`relative grid grid-cols-[1fr_auto] gap-x-4 border-b border-line py-5 ${faded ? "opacity-60" : ""}`}>
      <div className="min-w-0">
        <H className="text-lg"><Link href={skillHref(skill)} className="after:absolute after:inset-0 hover:underline hover:decoration-mark hover:decoration-2 hover:underline-offset-4">{skill.title}</Link></H>
        <p className="mt-1 max-w-2xl text-mute">{skill.summary}</p>
        {note}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <TrustBadge trust={skill.trust} /><LevelMark level={skill.level} />
          <span className="flex flex-wrap gap-1.5">{tech.slice(0, 3).map((t) => <span key={t} className="chip">{t}</span>)}{tech.length > 3 && <span className="chip">{tech.length - 3} more</span>}</span>
          <Downloads slug={skill.slug} />
        </div>
      </div>
      <div className="relative z-10"><BundleToggle slug={skill.slug} title={skill.title} /></div>
    </li>
  );
}
export const SkillList = ({ skills, taxonomy, heading }: { skills: CatalogEntry[]; taxonomy: Taxonomy; heading?: "h2" | "h3" }) => <ul className="border-t border-line">{skills.map((s) => <SkillRow key={s.slug} skill={s} taxonomy={taxonomy} heading={heading} />)}</ul>;

export function CollectionCard({ c, skills }: { c: Collection; skills: CatalogEntry[] }) {
  const titles = c.skills.map((s) => skills.find((x) => x.slug === s)?.title).filter(Boolean);
  return (
    <article className="relative flex flex-col rounded-lg border border-line bg-bg p-5 hover:border-strong">
      <h3 className="text-lg"><Link href={`/collections/${c.slug}/`} className="after:absolute after:inset-0">{c.title}</Link></h3>
      <p className="mt-1 text-mute">{c.summary}</p>
      <p className="mt-4 border-t border-line pt-3 text-sm"><strong>{titles.length} skills</strong><span className="text-mute">: {titles.slice(0, 3).join(", ")}{titles.length > 3 ? " and more" : ""}</span></p>
    </article>
  );
}
export const PageHead = ({ title, children, crumbs }: { title: string; children?: ReactNode; crumbs?: [string, string][] }) => (
  <header className="pb-6 pt-8 sm:pt-12">
    {crumbs && <nav aria-label="Breadcrumb" className="mb-3 text-sm text-mute"><ol className="flex flex-wrap gap-x-2">{crumbs.map(([name, href]) => <li key={href} className="after:ml-2 after:content-['/']"><Link href={href} className="hover:underline">{name}</Link></li>)}</ol></nav>}
    <h1 className="text-3xl sm:text-4xl">{title}</h1>
    {children && <div className="mt-3 max-w-2xl text-lg text-mute">{children}</div>}
  </header>
);
export const Stars = ({ value }: { value: number }) => <span className="inline-flex" role="img" aria-label={`${value} of 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={16} aria-hidden className={i <= Math.round(value) ? "fill-mark text-mark" : "text-strong"} />)}</span>;
export const DateText = ({ iso }: { iso: string }) => <time dateTime={iso}>{formatDate(iso)}</time>;
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="rounded-lg border border-dashed border-strong px-6 py-10 text-center"><p className="text-lg font-semibold">{title}</p>{children && <div className="mx-auto mt-1 max-w-md text-mute">{children}</div>}</div>;
