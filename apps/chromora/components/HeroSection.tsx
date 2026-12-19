"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import { Search, Sparkles, ArrowRight } from "lucide-react";
import HeroPalette from "./HeroPalette";

const QUICK = ["Ocean blue", "Sunset orange", "Luxury gold", "Soft lavender", "Forest green", "Modern SaaS website colors"];
export default function HeroSection() {
  const router = useRouter(); const [q, setQ] = useState(""); const [cols, setCols] = useState<string[]>(["#635BFF", "#A5A0FF", "#FFB86B", "#F8F7FF", "#25233A"]);
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div className="blob -left-24 -top-24 h-[420px] w-[420px] transition-colors duration-[1400ms]" style={{ background: cols[0] }} />
        <div className="blob right-0 top-10 h-[360px] w-[360px] transition-colors duration-[1400ms]" style={{ background: cols[2], animationDelay: "-6s" }} />
        <div className="blob bottom-[-120px] left-1/3 h-[380px] w-[380px] transition-colors duration-[1400ms]" style={{ background: cols[1], animationDelay: "-12s" }} />
        <div className="absolute inset-0 bg-gradient-to-b from-bg/0 via-bg/40 to-bg" />
      </div>
      <div className="mx-auto grid max-w-[1320px] items-center gap-14 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
        <div>
          <motion.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3.5 py-1.5 text-xs font-medium backdrop-blur"><Sparkles size={13} className="text-brand" /> Infinite palettes · Harmony engine · Free</motion.span>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: 0.6 }} className="h-display mt-6 text-[2.9rem] font-medium leading-[1.02] sm:text-6xl lg:text-[4.4rem]">Discover Colors.<br /><span className="bg-gradient-to-r from-brand via-[#FF6B9A] to-brand2 bg-clip-text text-transparent">Create Something Beautiful.</span></motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.6 }} className="mt-6 max-w-xl text-lg leading-relaxed text-muted">Explore thousands of stunning color combinations, discover your next creative inspiration, and bring your ideas to life with the perfect palette.</motion.p>
          <motion.form initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6 }} onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `/explore?q=${encodeURIComponent(q.trim())}` : "/explore"); }} className="mt-8 max-w-xl">
            <label className="card flex items-center gap-3 rounded-full py-2 pl-5 pr-2 shadow-lift focus-within:ring-2 focus-within:ring-brand/40"><Search size={20} className="text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try “luxury gold”, “#635BFF” or “dashboard”…" className="w-full bg-transparent py-2.5 text-base outline-none placeholder:text-muted" aria-label="Search color palettes" />
              <button className="btn-primary !px-5 !py-2.5">Search</button></label>
          </motion.form>
          <div className="mt-4 flex max-w-xl flex-wrap gap-1.5">{QUICK.map((t) => <Link key={t} href={`/explore?q=${encodeURIComponent(t)}`} className="chip">{t}</Link>)}</div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/explore" className="btn-primary !px-6 !py-3 text-[15px]">Explore Palettes <ArrowRight size={16} /></Link>
            <Link href="/generate" className="btn-brand !px-6 !py-3 text-[15px]"><Sparkles size={16} /> Generate Palette</Link>
          </div>
        </div>
        <motion.div initial={{ opacity: 0, scale: 0.96, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.7 }}><HeroPalette onChange={setCols} /></motion.div>
      </div>
    </section>
  );
}
