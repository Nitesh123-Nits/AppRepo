"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import PaletteDetail from "./PaletteDetail";
import ColorDetail from "./ColorDetail";
import CollectionDetail from "./CollectionDetail";
import { CustomFallbackClient } from "./CustomFallback";
import { getPalette } from "@/lib/palettes";
import { normalizeHex } from "@/lib/color";

const Missing = ({ what }: { what: string }) => (
  <div className="mx-auto max-w-lg px-6 py-28 text-center"><h1 className="h-display text-3xl">{what} not found</h1>
    <p className="mt-2 text-muted">Check the link, or start from the library.</p><Link href="/explore/" className="btn-primary mt-6">Explore palettes</Link></div>);
const Wait = () => <div className="skeleton mx-auto my-16 h-96 max-w-5xl rounded-3xl" />;

function PaletteView() {
  const id = useSearchParams().get("id") ?? "";
  const p = id ? getPalette(id) : null;
  if (p) return <PaletteDetail palette={p} />;
  if (/^[a-z0-9]{5,12}$/.test(id)) return <CustomFallbackClient id={id} />;
  return <Missing what="Palette" />;
}
function ColorView() {
  const raw = useSearchParams().get("hex") ?? "";
  const h = normalizeHex(raw);
  return h ? <ColorDetail hex={h} /> : <Missing what="Color" />;
}
function CollectionView() {
  const id = useSearchParams().get("id") ?? "";
  return id ? <CollectionDetail id={id} /> : <Missing what="Collection" />;
}
export const PaletteRoute = () => <Suspense fallback={<Wait />}><PaletteView /></Suspense>;
export const ColorRoute = () => <Suspense fallback={<Wait />}><ColorView /></Suspense>;
export const CollectionRoute = () => <Suspense fallback={<Wait />}><CollectionView /></Suspense>;
