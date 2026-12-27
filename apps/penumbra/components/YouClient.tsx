"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import type { IndexFile } from "@/components/SearchDialog";
import { CATEGORIES, catHref, topicHref } from "@/lib/categories";
import { ApiError, signIn } from "@/lib/api";
import { LABS } from "@/lib/data/labs";
import { pickLibrary, streak, useStore } from "@/lib/store";
import { useData } from "@/lib/use-data";
import type { IndexEntry } from "@/lib/types";

function Account() {
  const session = useStore((s) => s.session), setSession = useStore((s) => s.setSession), say = useStore((s) => s.say);
  const [url, setUrl] = useState(process.env.NEXT_PUBLIC_API_URL ?? ""), [email, setEmail] = useState(""), [pw, setPw] = useState(""), [mode, setMode] = useState<"login" | "register">("login"), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  if (session) return <div className="panel p-6"><h2 className="text-[1.6rem]">Signed in</h2><p className="mt-2 text-muted">{session.email} on {session.url}. Your library syncs by itself.</p><div className="mt-5 flex flex-wrap gap-3">{session.role === "EDITOR" && <Link href="/studio/" className="btn-line">Open content studio</Link>}<button className="btn-line" onClick={() => { setSession(null); say("Signed out. Your library stays on this device."); }}>Sign out</button></div></div>;
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(""); try { await signIn(url.trim(), mode, email.trim(), pw); say("Signed in"); } catch (x) { setErr(x instanceof ApiError ? x.message : "Something went wrong. Try again."); } finally { setBusy(false); } };
  return (
    <details className="panel p-6"><summary className="flex items-center justify-between"><h2 className="text-[1.6rem]">Sync between devices</h2><span className="text-gold">Optional</span></summary>
      <p className="mt-3 max-w-prose text-muted">Everything works without an account. To sync, connect to a Penumbra server you run yourself. The setup steps are in the project's java/penumbra folder.</p>
      <form onSubmit={go} className="mt-5 grid max-w-lg gap-4"><label>Server address<input className="field mt-1.5" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://penumbra.example.com" /></label><label>Email<input className="field mt-1.5" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label><label>Password<input className="field mt-1.5" type="password" required minLength={10} autoComplete={mode === "login" ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} />{mode === "register" && <span className="mt-1 block text-[.95rem] text-muted">At least 10 characters</span>}</label>
        {err && <p role="alert" className="rounded-md border border-crimson px-4 py-3">{err}</p>}
        <div className="flex flex-wrap items-center gap-3"><button className="btn-main" disabled={busy}>{mode === "login" ? "Sign in" : "Create account"}</button><button type="button" className="btn-quiet" onClick={() => setMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "Create an account instead" : "I have an account"}</button></div></form></details>);
}
const Rows = ({ list }: { list: IndexEntry[] }) => <ul className="mt-4 border-t border-line/60">{list.map((t) => <li key={t.slug}><Link href={topicHref(t.slug)} className="flex items-baseline justify-between gap-4 border-b border-line/60 py-3.5 hover:text-gold"><span className="font-display text-[1.2rem]">{t.title}</span><span className="shrink-0 text-muted">{t.min} min</span></Link></li>)}</ul>;
export default function YouClient() {
  const s = useStore(), data = useData<IndexFile>("index"), file = useRef<HTMLInputElement>(null), [sure, setSure] = useState(false);
  if (!s.ready || data === null) return <div className="wrap py-20 text-muted">Opening your library</div>;
  const topics = data?.topics ?? [], by = new Map(topics.map((t) => [t.slug, t])), get = (l: string[]) => l.map((x) => by.get(x)).filter((x): x is IndexEntry => !!x), read = Object.keys(s.read).filter((x) => by.has(x)), run = streak(s.days);
  const backup = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "penumbra", version: 1, library: pickLibrary(s) }, null, 1)], { type: "application/json" })); a.download = "penumbra-library.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const restore = async (f?: File) => { if (!f) return; try { const j = JSON.parse(await f.text()); if (j.app !== "penumbra" || typeof j.library !== "object" || !Array.isArray(j.library.bookmarks)) throw new Error(); s.merge(j.library); s.say("Backup added to your library"); } catch { s.say("That file isn't a Penumbra backup"); } };
  return (
    <div className="wrap pt-12 sm:pt-20"><h1 className="text-[clamp(2.4rem,7vw,4.2rem)]">Your library</h1><p className="mt-4 text-[1.15rem] text-muted">{read.length} of {topics.length} topics finished{run > 0 && `, and ${run} ${run === 1 ? "day" : "days"} of challenges in a row`}.</p>
      <div className="mt-12 grid gap-x-14 gap-y-14 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-14">
          <section><h2 className="text-[1.9rem]">Reading list</h2>{s.bookmarks.length ? <Rows list={get(s.bookmarks)} /> : <p className="mt-3 text-muted">Nothing saved yet. Tap Save on any topic and it'll wait for you here. <Link href="/library/" className="link">Browse the library</Link></p>}</section>
          {s.recent.length > 0 && <section><h2 className="text-[1.9rem]">Recently viewed</h2><Rows list={get(s.recent)} /></section>}
        </div>
        <div className="space-y-14">
          <section><h2 className="text-[1.9rem]">Progress by subject</h2><ul className="mt-4 space-y-3">{CATEGORIES.map((c) => { const all = topics.filter((t) => t.cats.includes(c.slug)), n = all.filter((t) => s.read[t.slug]).length; return <li key={c.slug} data-accent={c.accent}><Link href={catHref(c.slug)} className="flex justify-between gap-3 hover:text-accent"><span>{c.title}</span><span className="text-muted">{n}/{all.length}</span></Link><div className="mt-1 h-1 rounded bg-raised"><div className="h-full rounded bg-accent" style={{ width: `${all.length ? (n / all.length) * 100 : 0}%` }} /></div></li>; })}</ul></section>
          <section><h2 className="text-[1.9rem]">Test results</h2>{LABS.some((l) => s.results[l.id]) ? <dl className="mt-4 divide-y divide-line/60">{LABS.filter((l) => s.results[l.id]).map((l) => <div key={l.id} className="py-3"><dt><Link href={`/lab/${l.id}/`} className="link">{l.title}</Link></dt><dd className="text-muted">{s.results[l.id].score}</dd></div>)}</dl> : <p className="mt-3 text-muted">You haven't taken a test yet. <Link href="/lab/" className="link">See the tests</Link></p>}</section>
        </div>
      </div>
      <div className="mt-16 grid gap-4 lg:grid-cols-2"><section className="panel p-6"><h2 className="text-[1.6rem]">Your data</h2><p className="mt-2 text-muted">Your library is stored on this device only, unless you turn on sync. Keep a backup if it matters to you.</p><div className="mt-5 flex flex-wrap gap-3"><button className="btn-line" onClick={backup}>Save a backup</button><button className="btn-line" onClick={() => file.current?.click()}>Restore a backup</button><input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} />{sure ? <button className="btn-line border-crimson text-crimson" onClick={() => { s.reset(); setSure(false); s.say("Your library is empty"); }}>Yes, erase everything</button> : <button className="btn-quiet" onClick={() => setSure(true)}>Erase my library</button>}</div></section><Account /></div>
    </div>);
}
