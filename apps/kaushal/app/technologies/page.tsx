import Link from "next/link";
import { PageHead } from "@/components/ui";
import { catalog, taxonomy } from "@/lib/library";
export const metadata = { title: "Technologies", description: "Find skills by language, framework, database, platform or tool." };
const KINDS: Record<string, string> = { language: "Languages", framework: "Frameworks", data: "Databases and messaging", platform: "Platforms and delivery", tool: "Tools", ai: "AI", standard: "Standards" };
export default function Page() {
  const all = catalog(), t = taxonomy();
  return <div className="wrap"><PageHead title="Technologies">Pick what your project uses.</PageHead>{Object.entries(KINDS).map(([kind, name]) => <section key={kind} className="grid gap-3 border-t border-line py-6 md:grid-cols-[14rem_1fr]"><h2 className="text-lg">{name}</h2><ul className="flex flex-wrap gap-2">{t.technologies.filter((x) => x.kind === kind).map((x) => <li key={x.slug}><Link className="pill" href={`/technologies/${x.slug}/`}>{x.name}<span className="text-mute">{all.filter((s) => s.technologies.includes(x.slug)).length}</span></Link></li>)}</ul></section>)}</div>;
}
