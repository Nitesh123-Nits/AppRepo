import Link from "next/link";
import { AddedCollections } from "@/components/Lists";
import { CollectionCard, PageHead } from "@/components/ui";
import { catalog, collections } from "@/lib/library";
export const metadata = { title: "Collections", description: "Complete sets of engineering skills, each in one ZIP file." };
export default function Page() { const all = catalog(), sets = collections(); return <div className="wrap"><PageHead title="Collections">Skills that belong together, in one ZIP. To make your own set, add skills to <Link className="link" href="/bundle/">your bundle</Link>.</PageHead><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{sets.map((c) => <CollectionCard key={c.slug} c={c} skills={all} />)}<AddedCollections known={sets.map((c) => c.slug)} /></div></div>; }
