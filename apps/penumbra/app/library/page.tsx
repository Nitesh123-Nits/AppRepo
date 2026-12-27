import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHead } from "@/components/bits";
import LibraryClient from "@/components/LibraryClient";
import { INDEX } from "@/lib/content";
export const metadata: Metadata = { title: "Psychology library", description: "Search and filter every topic by subject, level and strength of evidence." };
export default function Library() {
  const items = [...INDEX].sort((a, b) => a.title.localeCompare(b.title));
  return <><PageHead title="Psychology library"><p>Every topic follows the same structure: what it is, how it works, where you'll meet it, what people get wrong and how strong the evidence is.</p></PageHead><section className="wrap mt-12"><Suspense><LibraryClient items={items} /></Suspense></section></>;
}
