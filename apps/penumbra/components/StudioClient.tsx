"use client";
// Authoring tool: checks a topic with the same parser the build uses, shows a preview, and saves to the server or to a file.
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import MechanismMap from "@/components/MechanismMap";
import Myths from "@/components/Myths";
import { GRADE, Meter } from "@/components/bits";
import { call } from "@/lib/api";
import { CAT, CATEGORIES } from "@/lib/categories";
import { minutes, parseBlocks, toTopic } from "@/lib/parse";
import { useStore } from "@/lib/store";
import type { Topic } from "@/lib/types";

interface Row { slug: string; title: string; status: "DRAFT" | "PUBLISHED"; version: number; updatedAt: string }
const KEY = "penumbra-studio-draft";
const TEMPLATE = `# your-topic | Your Topic | human | 1 | mixed
sum: Two sentences that a busy reader could stop after.
def: What it means, and what it doesn't include.
bg: Who studied it, when and what they found.
brain: What is known about the brain, stated carefully.
mech:
- First mechanism: How it works.
- Second mechanism: How it works.
- Third mechanism: How it works.
- Fourth mechanism: How it works.
why: Why people do this.
ex:
- A specific, realistic example.
daily:
- A place where readers will meet it
signs:
- Something a reader could notice
myth:
- A common belief => What the evidence says.
use:
- One practical thing to try.
ethics: What to be careful about.
ev:
- solid: A claim with strong support.
- mixed: A claim that's debated.
rel: trust-formation, empathy
refs: kahneman-2011
`;
export default function StudioClient({ refs, slugs }: { refs: string[]; slugs: string[] }) {
  const session = useStore((s) => s.session), ready = useStore((s) => s.ready), say = useStore((s) => s.say), editor = session?.role === "EDITOR";
  const [src, setSrc] = useState(TEMPLATE), [version, setVersion] = useState(0), [rows, setRows] = useState<Row[]>([]), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  useEffect(() => { try { const d = localStorage.getItem(KEY); if (d) setSrc(d); } catch { /* storage unavailable: start from the template */ } }, []);
  useEffect(() => { try { localStorage.setItem(KEY, src); } catch { /* the draft simply isn't kept */ } }, [src]);
  const load = useCallback(() => { if (session && editor) call<Row[]>(session.url, "/api/editor/articles", { token: session.token }).then(setRows).catch((e: Error) => setErr(e.message)); }, [session, editor]);
  useEffect(load, [load]);
  const { topic, issues } = useMemo((): { topic: Topic | null; issues: string[] } => {
    try {
      const b = parseBlocks(src); if (b.length !== 1) return { topic: null, issues: ["Write exactly one topic, starting with a \"# slug | Title | subjects | level | status\" line."] };
      const t = toTopic(b[0]), bad = [...t.cats.filter((c) => !CAT[c]).map((c) => `Unknown subject "${c}"`), ...t.rel.filter((r) => !slugs.includes(r)).map((r) => `Unknown related topic "${r}"`), ...t.refs.filter((r) => !refs.includes(r)).map((r) => `Unknown reference "${r}"`)];
      if (t.cats[0] === "dark" && !(t.harm && t.scene && t.notthis && t.respond?.length)) bad.push("Dark psychology topics also need harm, scene, respond and notthis");
      if (slugs.includes(t.slug)) bad.push(`"${t.slug}" already exists in the built-in library. Choose another slug.`);
      return { topic: t, issues: bad };
    } catch (e) { return { topic: null, issues: [(e as Error).message] }; }
  }, [src, refs, slugs]);
  const act = async (f: () => Promise<void>) => { setBusy(true); setErr(""); try { await f(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const save = (status: Row["status"]) => act(async () => { const r = await call<Row>(session!.url, `/api/editor/articles/${topic!.slug}`, { method: "PUT", token: session!.token, body: JSON.stringify({ title: topic!.title, source: src, status, version }) }); setVersion(r.version); say(status === "PUBLISHED" ? "Published" : "Draft saved"); load(); });
  const open = (slug: string) => act(async () => { const a = await call<Row & { source: string }>(session!.url, `/api/editor/articles/${slug}`, { token: session!.token }); setSrc(a.source); setVersion(a.version); setSure(false); window.scrollTo({ top: 0 }); });
  const remove = () => act(async () => { await call(session!.url, `/api/editor/articles/${topic!.slug}?version=${version}`, { method: "DELETE", token: session!.token }); fresh(); say("Article deleted"); load(); });
  const fresh = () => { setSrc(TEMPLATE); setVersion(0); setSure(false); };
  const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([src], { type: "text/plain" })); a.download = `${topic?.slug ?? "topic"}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  return (
    <div className="wrap pt-10 sm:pt-16"><h1 className="text-[clamp(2.2rem,6vw,3.6rem)]">Content studio</h1>
      <p className="mt-4 max-w-prose text-muted">Write a topic in plain text. It's checked as you type, with the same rules the site uses. {editor ? "Save drafts and publish them from here." : "Your draft stays in this browser."}</p>
      {ready && !editor && <p className="panel mt-6 max-w-prose p-5">To save and publish, <Link href="/you/" className="link">connect to your server</Link> with an editor account. Without one, you can write, check, preview and download the file to add to the project.</p>}
      {err && <p role="alert" className="mt-6 max-w-prose rounded-md border border-crimson px-4 py-3">{err}</p>}
      {editor && <section className="mt-8"><h2 className="text-[1.5rem]">Articles on your server</h2>{rows.length ? <ul className="mt-3 max-w-prose border-t border-line/60">{rows.map((r) => <li key={r.slug}><button onClick={() => open(r.slug)} className="flex w-full justify-between gap-4 border-b border-line/60 py-3 text-left hover:text-gold"><span>{r.title}</span><span className="text-muted">{r.status === "DRAFT" ? "Draft" : "Published"}</span></button></li>)}</ul> : <p className="mt-2 text-muted">None yet. Save the text below as your first draft.</p>}</section>}
      <div className="mt-10 grid gap-8 xl:grid-cols-2">
        <div><label htmlFor="src" className="font-semibold">Topic text</label><textarea id="src" spellCheck value={src} onChange={(e) => setSrc(e.target.value)} className="field mt-2 h-[60vh] resize-y py-3 text-[.98rem] leading-relaxed" />
          <div aria-live="polite" className="mt-3">{issues.length ? <ul className="space-y-1 text-crimson">{issues.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="text-blue">No problems found.</p>}</div>
          <div className="mt-5 flex flex-wrap gap-3">{editor && <><button className="btn-main" disabled={busy || issues.length > 0} onClick={() => save("PUBLISHED")}>Publish</button><button className="btn-line" disabled={busy || !topic} onClick={() => save("DRAFT")}>Save draft</button></>}<button className={editor ? "btn-line" : "btn-main"} disabled={issues.length > 0} onClick={download}>Download file</button><button className="btn-quiet" onClick={fresh}>New topic</button>{editor && version > 0 && (sure ? <button className="btn-line border-crimson text-crimson" disabled={busy} onClick={remove}>Yes, delete it</button> : <button className="btn-quiet" onClick={() => setSure(true)}>Delete</button>)}</div>
          <details className="panel mt-6"><summary className="px-5 py-3.5 font-semibold">Subjects and reference ids</summary><div className="space-y-4 px-5 pb-5 text-[.98rem] text-muted"><p>Subjects: {CATEGORIES.map((c) => c.slug).join(", ")}</p><p className="max-h-52 overflow-y-auto">References: {refs.join(", ")}</p></div></details></div>
        <div><p className="font-semibold">Preview</p>{topic ? <div className="panel mt-2 p-6 sm:p-8" data-accent={CAT[topic.cats[0]]?.accent ?? "gold"}><h2 className="text-[2.4rem]">{topic.title}</h2><p className="mt-2 text-muted">{minutes(topic.words)} minute read</p><p className="mt-5 text-[1.12rem]">{topic.sum}</p><p className="mt-5">{topic.def}</p><MechanismMap title={topic.title} items={topic.mech} /><Myths items={topic.myth} /><ul className="mt-6 space-y-2">{topic.ev.map((e) => <li key={e.text} className="flex gap-3"><Meter grade={e.grade} /><span><strong className={`font-semibold ${GRADE[e.grade].cls}`}>{GRADE[e.grade].label}.</strong> {e.text}</span></li>)}</ul></div> : <p className="panel mt-2 p-6 text-muted">The preview appears once the text can be read. Fix the note under the editor first.</p>}</div>
      </div></div>
  );
}
