import type { Metadata } from "next";
import { PageHead } from "@/components/bits";
import PathsClient from "@/components/PathsClient";
import { INDEX } from "@/lib/content";
import { CAT } from "@/lib/categories";
import { PATHS } from "@/lib/data/daily";
export const metadata: Metadata = { title: "Learning paths", description: "Guided routes through the library, matched to what you want to understand." };
export default function Paths() { const info = Object.fromEntries(PATHS.flatMap((p) => p.steps).map((s) => { const t = INDEX.find((x) => x.slug === s.slug)!; return [s.slug, { title: t.title, min: t.min }]; })); return <><PageHead cat={CAT.cognitive} title="Learning paths"><p>Answer two questions for a suggestion, or choose for yourself. Progress updates as you finish topics.</p></PageHead><div className="wrap mt-12"><PathsClient info={info} /></div></>; }
