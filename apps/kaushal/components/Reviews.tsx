"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, message, refreshCatalog, useServer, useStore } from "@/lib/client";
import { formatDate } from "@/lib/site";
import { Empty, Stars } from "./ui";

interface Review { username: string; displayName: string; rating: number; body: string; version: string; updatedAt: string }
export function Reviews({ slug }: { slug: string }) {
  const server = useServer(), { session } = useStore(), [list, setList] = useState<Review[] | null>(null), [error, setError] = useState(""), [rating, setRating] = useState(0), [body, setBody] = useState("");
  const load = useCallback(() => { api<Review[]>(`/skills/${slug}/reviews`).then((r) => { setList(r); setError(""); }, (e: unknown) => setError(message(e))); }, [slug]);
  useEffect(() => { if (server) load(); }, [server, load]);
  if (!server) return <Empty title="Reviews need the community server">This copy of Kaushal runs without one. Reading, matching and downloading work as usual. <Link className="link" href="/docs/server/">How to run the server</Link></Empty>;
  const mine = list?.find((r) => r.username === session?.username), act = async (work: Promise<unknown>) => { try { await work; setBody(""); setRating(0); load(); refreshCatalog(); } catch (e) { setError(message(e)); } };
  return (
    <div className="max-w-2xl">
      {session ? <form onSubmit={(e) => { e.preventDefault(); void act(api(`/skills/${slug}/reviews`, { method: "PUT", body: { rating, body } })); }}>
        <fieldset><legend className="font-semibold">{mine ? "Change your review" : "How well did it work for you?"}</legend><div className="mt-2 flex gap-2">{[1, 2, 3, 4, 5].map((n) => <label key={n} className={`pill cursor-pointer ${rating === n ? "!bg-ink !text-bg" : ""}`}><input type="radio" name="rating" className="sr-only" checked={rating === n} onChange={() => setRating(n)} />{n}<span className="sr-only"> of 5</span></label>)}</div></fieldset>
        <label className="mt-3 block font-semibold">What helped, and what was missing?<textarea className="field mt-1 font-normal" rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <div className="mt-3 flex gap-2"><button className="btn btn-main" disabled={!rating}>Save review</button>{mine && <button type="button" className="btn" onClick={() => void act(api(`/skills/${slug}/reviews`, { method: "DELETE" }))}>Delete mine</button>}</div>
      </form> : <p className="notice"><Link className="link" href="/profile/">Sign in</Link> to write a review.</p>}
      {error && <p role="alert" className="notice notice-bad mt-4">{error}</p>}
      <ul className="mt-6">{list?.map((r) => <li key={r.username} className="border-t border-line py-4"><p className="flex flex-wrap items-center gap-x-3"><Link className="font-semibold hover:underline" href={`/user/?name=${r.username}`}>{r.displayName}</Link><Stars value={r.rating} /><span className="text-sm text-mute">{formatDate(r.updatedAt)}, for version {r.version}</span></p>{r.body && <p className="mt-1 whitespace-pre-wrap">{r.body}</p>}</li>)}</ul>
      {list?.length === 0 && <p className="text-mute">No reviews yet.</p>}
    </div>
  );
}
