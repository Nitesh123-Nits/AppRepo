import Link from "next/link";
import { doc, DOCS } from "@/lib/docs";
export function DocPage({ slug }: { slug: string }) {
  const d = doc(slug);
  return <div className="wrap grid gap-x-14 pt-8 sm:pt-12 grid-cols-[minmax(0,1fr)] lg:grid-cols-[13rem_minmax(0,1fr)]"><nav aria-label="Documentation" className="mb-6 flex flex-wrap gap-2 lg:sticky lg:top-24 lg:block lg:self-start">{DOCS.map(([s, n]) => <Link key={s} href={s === "getting-started" ? "/docs/" : `/docs/${s}/`} aria-current={s === slug ? "page" : undefined} className={`pill lg:mb-1 lg:!flex lg:border-0 ${s === slug ? "!bg-ink !text-bg" : ""}`}>{n}</Link>)}</nav>
    <div><h1 className="mb-6 text-3xl sm:text-4xl">{d.title}</h1><article className="doc" dangerouslySetInnerHTML={{ __html: d.html }} /></div></div>;
}
