import Link from "next/link";
import { Community } from "@/components/Lists";
import { PageHead } from "@/components/ui";
import { TRUST } from "@/lib/site";
import { TrustBadge } from "@/components/ui";
import type { Trust } from "@/lib/types";
export const metadata = { title: "Community", description: "Skills written by the community, and how they are reviewed." };
export default function Page() {
  return <div className="wrap"><PageHead title="Community">Anyone can write a skill. Somebody else checks it before it is published.</PageHead>
    <div className="mb-12 grid gap-x-12 gap-y-6 md:grid-cols-[1fr_1fr]"><div><h2 className="text-xl">Who stands behind a skill</h2><dl className="mt-3">{(Object.keys(TRUST) as Trust[]).map((t) => <div key={t} className="flex flex-wrap items-baseline gap-x-3 border-t border-line py-3"><dt><TrustBadge trust={t} /></dt><dd className="text-mute">{TRUST[t].hint}.</dd></div>)}</dl></div>
      <div><h2 className="text-xl">How a skill gets published</h2><ol className="mt-3 list-decimal space-y-2 pl-5"><li>You write it in the editor, which checks it against <Link className="link" href="/docs/standard/">the standard</Link>.</li><li>A moderator reads it for correctness, security and completeness.</li><li>They approve it, ask for changes, or refuse it, always with a reason.</li><li>You maintain it. New versions take the same route, and old ones stay available.</li></ol><p className="mt-4"><Link className="btn btn-main" href="/submit/">Write a skill</Link></p></div></div>
    <h2 className="mb-4 text-2xl">Community skills</h2><Community /></div>;
}
