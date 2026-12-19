"use client";
import Link from "next/link";
import PaletteDetail from "./PaletteDetail";
import { useStore } from "@/lib/store";
import { useHydrated } from "./hooks";

// Resolves community/custom ids that only exist in this browser's storage.
export function CustomFallbackClient({ id }: { id: string }) {
  const p = useStore((s) => s.custom[id]); const h = useHydrated();
  if (!h) return <div className="skeleton mx-auto my-16 h-96 max-w-5xl rounded-3xl" />;
  if (!p) return <div className="mx-auto max-w-lg px-6 py-28 text-center"><h1 className="h-display text-3xl">Palette not found</h1><p className="mt-2 text-muted">This palette may live in another browser. Palette links made from HEX codes work everywhere.</p><Link href="/explore" className="btn-primary mt-6">Explore palettes</Link></div>;
  return <PaletteDetail palette={p} />;
}
export function useCustomFallback(id: string) { return <CustomFallbackClient id={id} />; }
