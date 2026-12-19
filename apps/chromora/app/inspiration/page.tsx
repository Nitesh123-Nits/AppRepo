import type { Metadata } from "next";
import InspirationClient from "@/components/InspirationClient";
export const metadata: Metadata = { title: "Inspiration · theme collections", description: "Curated color themes for websites, presentations, branding and creative projects, each with primary, secondary, accent, background and text colors." };
export default function Page() { return <InspirationClient />; }
