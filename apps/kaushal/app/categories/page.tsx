import Link from "next/link";
import { PageHead } from "@/components/ui";
import { catalog, taxonomy } from "@/lib/library";
export const metadata = { title: "Categories", description: "Ten areas of software engineering, from code quality to AI agents." };
export default function Page() {
  const all = catalog();
  return <div className="wrap"><PageHead title="Categories">Ten areas. A skill can belong to more than one.</PageHead>
    <ul className="border-t border-line">{taxonomy().categories.map((c) => <li key={c.slug} className="grid gap-x-10 gap-y-3 border-b border-line py-6 md:grid-cols-[1fr_1.4fr]">
      <div><h2 className="text-xl"><Link href={`/categories/${c.slug}/`} className="hover:underline hover:decoration-mark hover:decoration-2 hover:underline-offset-4">{c.name}</Link></h2><p className="mt-1 text-mute">{c.description}</p></div>
      <ul className="flex flex-wrap content-start gap-2">{c.children.map((k) => { const n = all.filter((s) => s.categories.includes(`${c.slug}/${k.slug}`)).length; return n ? <li key={k.slug}><Link className="pill" href={`/explore/?category=${c.slug}%2F${k.slug}`}>{k.name}<span className="text-mute">{n}</span></Link></li> : null; })}</ul></li>)}</ul></div>;
}
