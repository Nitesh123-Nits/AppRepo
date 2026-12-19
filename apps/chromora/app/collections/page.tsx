import type { Metadata } from "next";
import CollectionsClient from "@/components/CollectionsClient";
export const metadata: Metadata = { title: "Collections & favorites", description: "Your saved palettes, colors and custom collections." };
export default function Page() { return <CollectionsClient />; }
