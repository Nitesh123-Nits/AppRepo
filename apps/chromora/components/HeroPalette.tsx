"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import { getPalette } from "@/lib/palettes";
import { readableOn, colorName } from "@/lib/color";
import { useCopy } from "./hooks";

const IDS = ["c-indigo-studio", "c-golden-hour", "c-deep-forest", "c-black-gold", "c-macaron", "c-arctic"];
export const HERO_PALETTES = IDS.map((i) => getPalette(i)!);

export default function HeroPalette({ onChange }: { onChange?: (colors: string[]) => void }) {
  const [i, setI] = useState(0); const [auto, setAuto] = useState(true); const copy = useCopy();
  const p = HERO_PALETTES[i];
  useEffect(() => { onChange?.(p.colors); }, [p, onChange]);
  useEffect(() => { if (!auto) return; const t = setInterval(() => setI((x) => (x + 1) % HERO_PALETTES.length), 4200); return () => clearInterval(t); }, [auto]);
  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <div className="card relative overflow-hidden rounded-xl3 p-3 shadow-lift">
        <div className="flex h-[360px] gap-2">
          {p.colors.map((c, k) => (
            <motion.button key={k} layout onClick={() => copy(c, c, c)} initial={false} animate={{ backgroundColor: c }} transition={{ duration: 0.7, delay: k * 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="group relative flex-1 overflow-hidden rounded-2xl transition-[flex-grow] duration-500 hover:flex-[1.9]" style={{ color: readableOn(c) }} aria-label={`Copy ${c}`}>
              <span className="absolute inset-x-0 bottom-0 p-3 text-left"><span className="block text-[10px] font-medium uppercase tracking-wider opacity-0 transition group-hover:opacity-80">{colorName(c)}</span><span className="block font-mono text-sm font-semibold">{c.slice(1)}</span></span>
            </motion.button>
          ))}
        </div>
        <div className="flex items-center justify-between px-2 pb-1 pt-3">
          <AnimatePresence mode="wait"><motion.div key={p.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
            <p className="text-sm font-semibold">{p.name}</p><p className="text-xs text-muted">Click any color to copy</p></motion.div></AnimatePresence>
          <button onClick={() => { setAuto(false); setI((x) => (x + 1) % HERO_PALETTES.length); }} className="btn-ghost !px-3 !py-1.5" aria-label="Next palette"><RefreshCw size={14} /> Shuffle</button>
        </div>
      </div>
      <div className="mt-4 flex justify-center gap-1.5" aria-hidden>{HERO_PALETTES.map((_, k) => <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-ink" : "w-1.5 bg-ink/20"}`} />)}</div>
    </div>
  );
}
