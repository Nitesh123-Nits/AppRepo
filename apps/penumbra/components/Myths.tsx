"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import type { Myth } from "@/lib/types";
export default function Myths({ items }: { items: Myth[] }) {
  const [open, setOpen] = useState<number[]>([0]);
  return (
    <ul className="mt-5 divide-y divide-line border-y border-line">
      {items.map((m, i) => { const on = open.includes(i); return (
        <li key={m.myth}>
          <button aria-expanded={on} onClick={() => setOpen(on ? open.filter((x) => x !== i) : [...open, i])} className="flex w-full items-center justify-between gap-4 py-4 text-left"><span className={`font-display text-[1.25rem] leading-snug transition-colors ${on ? "text-muted line-through decoration-crimson decoration-1" : ""}`}>{m.myth}</span><Plus size={20} className={`shrink-0 text-accent transition-transform ${on ? "rotate-45" : ""}`} /></button>
          <AnimatePresence initial={false}>{on && <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden"><p className="pb-5 pr-8">{m.fact}</p></motion.div>}</AnimatePresence>
        </li>); })}
    </ul>
  );
}
