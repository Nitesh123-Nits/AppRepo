"use client";
import { useSearchParams } from "next/navigation";
import TopicBrowser from "@/components/TopicBrowser";
import type { IndexEntry } from "@/lib/types";
export default function LibraryClient({ items }: { items: IndexEntry[] }) { const q = useSearchParams().get("q") ?? ""; return <TopicBrowser key={q} items={items} noun="the library" subjects initial={q} />; }
