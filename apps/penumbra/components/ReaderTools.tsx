"use client";
import { useEffect, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, Check, Share2 } from "lucide-react";
import { call } from "@/lib/api";
import { useStore } from "@/lib/store";

/** Progress line, reading depth, save, share and finish. Also records the visit. */
export default function ReaderTools({ slug, title, sum, quick, deep }: { slug: string; title: string; sum: string; quick: number; deep: number }) {
  const s = useStore(), saved = s.ready && s.bookmarks.includes(slug), line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!s.ready) return; s.visit(slug); if (s.session) call(s.session.url, `/api/topics/${slug}/view`, { method: "POST", token: s.session.token }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.ready, slug]);
  useEffect(() => {
    const f = () => { const a = document.getElementById("article"); if (!a || !line.current) return; const r = a.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))); line.current.style.transform = `scaleX(${p})`; };
    f(); addEventListener("scroll", f, { passive: true }); addEventListener("resize", f); return () => { removeEventListener("scroll", f); removeEventListener("resize", f); };
  }, []);
  const share = async () => { const url = location.href.split("#")[0]; try { if (navigator.share) await navigator.share({ title, text: sum, url }); else { await navigator.clipboard.writeText(url); s.say("Link copied"); } } catch (e) { if ((e as Error).name !== "AbortError") s.say("Couldn't share from this browser. Copy the address instead."); } };
  return (
    <>
      <div className="fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-40 h-[3px]" aria-hidden><div ref={line} className="h-full origin-left scale-x-0 bg-accent" /></div>
      <div className="no-print flex flex-wrap items-center gap-x-2 gap-y-3">
        <div role="group" aria-label="Reading depth" className="flex rounded-md border border-line bg-surface p-1">
          {([["quick", "Quick Understanding", quick], ["deep", "Deep Understanding", deep]] as const).map(([d, l, m]) => <button key={d} aria-pressed={s.depth === d} onClick={() => s.setDepth(d)} className="min-h-[42px] rounded px-3 text-[.95rem] text-muted transition-colors aria-pressed:bg-accent aria-pressed:font-semibold aria-pressed:text-bg">{l} <span className="hidden sm:inline">({m} min)</span></button>)}
        </div>
        <button className="btn-quiet" onClick={() => s.toggleSave(slug, title)} aria-pressed={saved}>{saved ? <BookmarkCheck size={19} className="text-accent" /> : <Bookmark size={19} />}{saved ? "Saved" : "Save"}</button>
        <button className="btn-quiet" onClick={share}><Share2 size={18} />Share</button>
      </div>
    </>
  );
}
export function Finish({ slug }: { slug: string }) {
  const done = useStore((s) => s.ready && !!s.read[slug]), mark = useStore((s) => s.markRead);
  return <button onClick={() => mark(slug, !done)} aria-pressed={done} className={done ? "btn-line border-accent" : "btn-main"}>{done ? <><Check size={18} />Finished. Mark as unread?</> : "Mark as finished"}</button>;
}
/** Contents list that follows the scroll position. */
export function Contents({ items }: { items: { id: string; label: string; deep?: boolean }[] }) {
  const [at, setAt] = useState(items[0].id);
  useEffect(() => { const f = () => { let cur = items[0].id; for (const i of items) { const e = document.getElementById(i.id); if (e?.offsetParent && e.getBoundingClientRect().top < 160) cur = i.id; } setAt(cur); }; f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, [items]);
  return <ol className="space-y-0.5">{items.map((i) => <li key={i.id} className={i.deep ? "deep" : ""}><a href={`#${i.id}`} aria-current={at === i.id ? "location" : undefined} className="block border-l-2 border-line py-1.5 pl-4 text-[.98rem] text-muted transition-colors hover:text-ink aria-[current=location]:border-accent aria-[current=location]:text-ink">{i.label}</a></li>)}</ol>;
}
