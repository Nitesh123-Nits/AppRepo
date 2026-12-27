import Link from "next/link";
import Art from "@/components/art/Art";
export default function NotFound() { return <div className="relative overflow-hidden"><Art kind="moire" seed="lost" className="absolute inset-0 h-full w-full text-violet opacity-25" /><div className="wrap relative py-32"><h1 className="max-w-[14ch] text-[clamp(2.6rem,8vw,5rem)]">You remember a page that isn't here</h1><p className="mt-5 max-w-prose text-muted">The address may have changed, or been mistyped. Memory does that.</p><Link href="/library/" className="btn-main mt-8">Search the library</Link></div></div>; }
