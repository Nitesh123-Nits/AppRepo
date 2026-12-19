import { Suspense } from "react";
import type { Metadata } from "next";
import ExploreClient from "@/components/ExploreClient";
import { PaletteSkeleton } from "@/components/PaletteCard";
export const metadata: Metadata = { title: "Explore color palettes", description: "Browse thousands of curated and algorithmically harmonious color palettes. Filter by mood, style, brightness and more." };
export default function Page() {
  return <Suspense fallback={<div className="mx-auto grid max-w-[1320px] gap-5 px-6 py-16 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <PaletteSkeleton key={i} />)}</div>}><ExploreClient /></Suspense>;
}
