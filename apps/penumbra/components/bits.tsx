// Small shared pieces used across pages. Server-safe.
import Link from "next/link";
import Art from "@/components/art/Art";
import { CAT, topicHref, type Category } from "@/lib/categories";
import type { Claim, IndexEntry, Status } from "@/lib/types";

export const GRADE: Record<Claim["grade"], { label: string; cls: string; fill: number }> = {
  solid: { label: "Well supported", cls: "text-blue", fill: 3 }, mixed: { label: "Mixed or debated", cls: "text-gold", fill: 2 }, weak: { label: "Weak or popular claim", cls: "text-crimson", fill: 1 },
};
export const STATUS: Record<Status, string> = { solid: "Mostly well supported", mixed: "Mixed evidence", contested: "Contested" };
export const LEVEL = ["", "Beginner", "Intermediate", "Advanced"];
/** Three bars, filled by strength of evidence. */
export function Meter({ grade }: { grade: Claim["grade"] }) {
  const g = GRADE[grade];
  return <span aria-hidden className={`flex items-end gap-[3px] ${g.cls}`}>{[1, 2, 3].map((n) => <i key={n} className={`w-[5px] rounded-[1px] bg-current ${n > g.fill ? "opacity-20" : ""}`} style={{ height: 5 + n * 4 }} />)}</span>;
}
export function PageHead({ cat, title, children }: { cat?: Category; title: string; children?: React.ReactNode }) {
  return (
    <header data-accent={cat?.accent ?? "gold"} className="relative overflow-hidden border-b border-line/60">
      <div className="pointer-events-none absolute inset-y-0 right-0 w-full opacity-[.18] [mask-image:linear-gradient(to_left,#000_25%,transparent_80%)] sm:w-3/5 sm:opacity-80"><Art kind={cat?.art ?? "eclipse"} seed={title} className="h-full w-full text-accent" /></div>
      <div className="wrap relative py-14 sm:py-24"><h1 className="max-w-[16ch] text-[clamp(2.5rem,7vw,4.75rem)]">{title}</h1>{children && <div className="mt-6 max-w-prose text-[1.15rem] text-muted">{children}</div>}</div>
    </header>
  );
}
export function TopicRow({ t }: { t: IndexEntry }) {
  return (
    <li><Link href={topicHref(t.slug)} className="group grid gap-1 border-b border-line/60 py-5 sm:grid-cols-[minmax(0,17rem)_1fr_auto] sm:gap-8" data-accent={CAT[t.cats[0]].accent}>
      <h3 className="text-[1.4rem] transition-colors group-hover:text-accent">{t.title}</h3>
      <p className="line-clamp-2 text-muted">{t.sum}</p>
      <p className="flex gap-4 text-[.92rem] text-muted sm:flex-col sm:gap-0 sm:text-right"><span>{t.min} min</span><span>{LEVEL[t.level]}</span></p>
    </Link></li>
  );
}
export function TopicTile({ t, tall = false }: { t: Pick<IndexEntry, "slug" | "title" | "sum" | "cats">; tall?: boolean }) {
  const c = CAT[t.cats[0]];
  return (
    <Link href={topicHref(t.slug)} data-accent={c.accent} className={`group panel relative flex flex-col justify-end overflow-hidden p-5 transition-colors hover:border-accent ${tall ? "min-h-[22rem]" : "min-h-[15rem]"}`}>
      <Art kind={c.art} seed={t.slug} className="absolute inset-0 h-full w-full text-accent opacity-55 transition-opacity [mask-image:linear-gradient(to_bottom,#000_20%,transparent_72%)] group-hover:opacity-100" />
      <h3 className="relative text-[1.5rem]">{t.title}</h3><p className="relative mt-2 line-clamp-3 text-[.98rem] text-muted">{t.sum}</p>
    </Link>
  );
}
