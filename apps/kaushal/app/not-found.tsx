import Link from "next/link";
export default function NotFound() { return <div className="wrap py-20"><h1 className="text-4xl">Page not found</h1><p className="mt-3 text-lg text-mute">The address may be old, or the skill was renamed.</p><p className="mt-6"><Link className="btn btn-main" href="/explore/">Search all skills</Link></p></div>; }
