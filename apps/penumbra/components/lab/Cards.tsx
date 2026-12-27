"use client";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Bar, Ref, shuffle } from "@/components/lab/ui";
import { CATEGORIES } from "@/lib/categories";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/use-data";
interface Card { id: string; slug: string; cats: string[]; topic: string; front: string; back: string }
/** Spaced practice: cards you miss come back today, cards you know come back after 1, 3, 7, 16 and 35 days. */
export default function Cards() {
  const data = useData<Card[]>("cards"), ready = useStore((s) => s.ready), grade = useStore((s) => s.grade), [cat, setCat] = useState("human"), [seed, setSeed] = useState(0), [deck, setDeck] = useState<Card[]>([]), [at, setAt] = useState(0), [flip, setFlip] = useState(false), [knew, setKnew] = useState(0);
  const mine = useMemo(() => (data ?? []).filter((c) => c.cats.includes(cat)), [data, cat]);
  useEffect(() => { if (!ready || !mine.length) return; const b = useStore.getState().boxes, now = Date.now(), due = shuffle(mine.filter((c) => b[c.id] && b[c.id].due <= now)), fresh = shuffle(mine.filter((c) => !b[c.id])); setDeck([...due, ...fresh].slice(0, 12)); setAt(0); setFlip(false); setKnew(0); }, [mine, ready, seed]);
  const c = deck[at], answer = (k: boolean) => { grade(c.id, k); if (k) setKnew(knew + 1); setFlip(false); setAt(at + 1); };
  return (
    <>
      <label className="mb-5 flex flex-col gap-2 sm:max-w-sm"><span className="text-muted">Subject</span><select className="field" value={cat} onChange={(e) => setCat(e.target.value)}>{CATEGORIES.map((x) => <option key={x.slug} value={x.slug}>{x.title}</option>)}</select></label>
      {data === undefined && <p className="panel p-6">The cards couldn't load. Check your connection and reopen this page.</p>}
      {data && ready && !deck.length && <div className="panel p-6 sm:p-10"><h2 className="text-[1.9rem]">Nothing is due here today</h2><p className="mt-2 text-muted">Known cards return after a few days. Choose another subject to continue.</p></div>}
      {deck.length > 0 && !c && <div className="panel p-6 sm:p-10"><h2 className="text-[2rem]">You knew {knew} of {deck.length}</h2><p className="mt-2 text-muted">The ones you missed will come back first.</p><button className="btn-main mt-6" onClick={() => setSeed(seed + 1)}>Another round</button></div>}
      {c && <div><Bar at={at} of={deck.length} />
        <button onClick={() => setFlip(!flip)} aria-label={flip ? "Show the question" : "Show the answer"} className="mt-5 block w-full [perspective:1600px]"><motion.span key={c.id} animate={{ rotateY: flip ? 180 : 0 }} transition={{ duration: 0.45 }} className="relative block min-h-[19rem] [transform-style:preserve-3d]">
          <span className="panel absolute inset-0 flex flex-col justify-center p-7 text-center [backface-visibility:hidden]"><span className="text-muted">{c.topic}</span><span className="mt-2 font-display text-[clamp(1.9rem,6vw,2.9rem)] leading-tight">{c.front}</span><span className="mt-6 text-muted">What does it mean? Tap to check.</span></span>
          <span aria-hidden={!flip} className="absolute inset-0 flex flex-col justify-center rounded-lg border border-gold bg-raised p-7 text-center [backface-visibility:hidden] [transform:rotateY(180deg)]"><span className="font-display text-[1.5rem]">{c.front}</span><span className="mt-3 text-[1.15rem]">{c.back}</span></span></motion.span></button>
        <div className="mt-5 flex min-h-[48px] flex-wrap items-center gap-3">{flip && <><button className="btn-main" onClick={() => answer(true)}>I knew it</button><button className="btn-line" onClick={() => answer(false)}>Not yet</button><Ref slug={c.slug}>Open topic</Ref></>}</div></div>}
    </>
  );
}
