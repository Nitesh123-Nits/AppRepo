import Link from "next/link";
import { PageHead } from "@/components/ui";
import { catalog, taxonomy } from "@/lib/library";
export const metadata = { title: "Skills by industry", description: "Skills for FinTech, e-commerce, logistics, healthcare, social and SaaS applications." };
export default function Page() {
  const all = catalog();
  return <div className="wrap"><PageHead title="Skills by industry">A coding agent already knows your framework. It does not know that a payment timeout is not a failure. These skills carry that kind of knowledge.</PageHead>
    <ul className="border-t border-line">{taxonomy().domains.map((d) => { const list = all.filter((s) => s.domains.includes(d.slug)); return <li key={d.slug} className="grid gap-x-10 gap-y-3 border-b border-line py-6 md:grid-cols-[1fr_1.4fr]"><div><h2 className="text-xl"><Link href={`/domains/${d.slug}/`} className="hover:underline hover:decoration-mark hover:decoration-2 hover:underline-offset-4">{d.name}</Link></h2><p className="mt-1 text-mute">{d.description}</p></div><ul>{list.slice(0, 4).map((s) => <li key={s.slug}><Link className="inline-block py-1 hover:underline" href={`/skills/${s.slug}/`}>{s.title}</Link></li>)}{list.length > 4 && <li><Link className="link inline-block py-1" href={`/domains/${d.slug}/`}>{list.length - 4} more</Link></li>}</ul></li>; })}</ul></div>;
}
