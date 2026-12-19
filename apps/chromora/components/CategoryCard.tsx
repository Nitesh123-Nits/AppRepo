"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { type Category } from "@/lib/palettes";

export default function CategoryCard({ cat, i = 0 }: { cat: Category; i?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "60px" }} transition={{ delay: (i % 6) * 0.04 }}>
      <Link href={`/explore?category=${cat.id}`} className="group relative block h-44 overflow-hidden rounded-xl2 border border-line shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-lift">
        <div className="absolute inset-0 flex">{cat.swatch.map((c, k) => <div key={k} className="flex-1 transition-[flex-grow] duration-500 group-hover:first:flex-[0.8] group-hover:last:flex-[2]" style={{ background: c }} />)}</div>
        <div className="absolute inset-x-2.5 bottom-2.5 flex items-end justify-between gap-2 rounded-2xl bg-surface/90 p-3 shadow-soft backdrop-blur-md">
          <div className="min-w-0"><p className="h-display line-clamp-2 text-[15px] font-semibold leading-tight">{cat.name}</p><p className="mt-0.5 line-clamp-1 text-[11px] text-muted">{cat.blurb}</p></div>
          <ArrowUpRight size={15} className="shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
        </div>
      </Link>
    </motion.div>
  );
}
