"use client";
import { useEffect, useState } from "react";
import { getPool, statsOf, type Palette } from "@/lib/palettes";
import { PaletteCard, PaletteSkeleton } from "./PaletteCard";

export function trendingNow(n: number, scan = 400): Palette[] {
  return [...getPool(scan)].sort((a, b) => statsOf(b).trend - statsOf(a).trend).slice(0, n);
}
export default function TrendingStrip({ count = 6 }: { count?: number }) {
  const [items, setItems] = useState<Palette[] | null>(null);
  useEffect(() => { setItems(trendingNow(count)); }, [count]);
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items ? items.map((p) => <PaletteCard key={p.id} palette={p} />) : Array.from({ length: count }).map((_, i) => <PaletteSkeleton key={i} />)}
    </div>
  );
}
