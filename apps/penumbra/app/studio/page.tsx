import type { Metadata } from "next";
import StudioClient from "@/components/StudioClient";
import { REFERENCES, TOPICS } from "@/lib/content";
export const metadata: Metadata = { title: "Content studio", description: "Write, check and publish topics.", robots: { index: false } };
export default function Studio() { return <StudioClient refs={REFERENCES.map((r) => r.id)} slugs={TOPICS.map((t) => t.slug)} />; }
