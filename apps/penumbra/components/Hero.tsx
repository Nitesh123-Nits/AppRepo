"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import Vase from "@/components/art/Vase";
import { catHref, topicHref } from "@/lib/categories";

export interface Fact { slug: string; title: string; myth: string; fact: string }
const rise = (i: number) => ({ initial: { y: "105%" }, animate: { y: 0 }, transition: { duration: 1, delay: 0.15 + i * 0.12, ease: [0.16, 1, 0.3, 1] as const } });

export default function Hero({ facts }: { facts: Fact[] }) {
  const [figure, setFigure] = useState<"faces" | "vase">("faces"), [n, setN] = useState(0), [hold, setHold] = useState(false);
  useEffect(() => { if (hold || matchMedia("(prefers-reduced-motion: reduce)").matches) return; const t = setInterval(() => setN((x) => (x + 1) % facts.length), 9000); return () => clearInterval(t); }, [hold, facts.length]);
  const f = facts[n];
  return (
    <section data-theme="dark" className="relative isolate overflow-hidden bg-bg text-ink">
      <div className="absolute inset-x-0 top-0 -z-10 h-[45svh] lg:inset-y-0 lg:left-auto lg:h-full lg:w-[58%]">
        <Vase figure={figure} className="h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-transparent to-transparent lg:bg-gradient-to-r lg:via-20%" />
      </div>
      <div className="wrap flex min-h-[calc(100svh-4rem)] flex-col pb-10 pt-[36svh] lg:justify-center lg:pt-10">
        <button onClick={() => setFigure(figure === "vase" ? "faces" : "vase")} className="absolute right-5 top-[29svh] z-10 min-h-[44px] rounded-md border border-ink/25 bg-bg/60 px-4 text-[.95rem] text-ink backdrop-blur-sm transition-colors hover:border-gold lg:bottom-10 lg:right-10 lg:top-auto">{figure === "vase" ? "Now see two faces" : "Now see a vase"}</button>
        <h1 className="text-[clamp(2.55rem,8.4vw,4.6rem)] leading-[1.04] lg:whitespace-nowrap" aria-label="Understand the Human Mind. See Beyond Human Behavior.">
          {["Understand the", "Human Mind."].map((l, i) => <span key={l} aria-hidden className="block overflow-hidden pb-[.08em]"><motion.span className="block" {...rise(i)}>{l}</motion.span></span>)}
          {["See Beyond", "Human Behavior."].map((l, i) => <span key={l} aria-hidden className="block overflow-hidden pb-[.08em] text-gold"><motion.span className="block" {...rise(i + 2)}>{l}</motion.span></span>)}
        </h1>
        <p className="mt-6 max-w-[34rem] text-[1.12rem] text-ink/80">Explore the hidden mechanisms behind human thoughts, emotions, influence, relationships, manipulation, and the psychology that shapes everyday life.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/library/" className="btn-main">Explore Psychology</Link>
          <Link href={catHref("dark")} className="btn-line bg-bg/50 hover:border-crimson hover:text-crimson">Discover Dark Psychology</Link>
        </div>
        <aside onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)} aria-label="Featured knowledge" className="mt-9 max-w-[34rem] rounded-lg border border-line bg-bg/70 p-5 backdrop-blur-md">
          <AnimatePresence mode="wait">
            <motion.div key={n} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="min-h-[8.5rem]">
              <p className="text-muted">You may have heard that</p>
              <p className="font-display text-[1.3rem] leading-snug">{f.myth}</p>
              <p className="mt-2 text-ink/85">{f.fact}</p>
            </motion.div>
          </AnimatePresence>
          <div className="mt-3 flex items-center justify-between"><Link href={topicHref(f.slug)} className="link">Read this topic</Link><button onClick={() => setN((n + 1) % facts.length)} className="btn-quiet -mr-3">Next one</button></div>
        </aside>
      </div>
    </section>
  );
}
