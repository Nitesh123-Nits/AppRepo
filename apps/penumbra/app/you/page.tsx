import type { Metadata } from "next";
import YouClient from "@/components/YouClient";
export const metadata: Metadata = { title: "Your library", description: "Saved topics, progress, results and backup.", robots: { index: false } };
export default function You() { return <YouClient />; }
