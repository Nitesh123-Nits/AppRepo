import type { Metadata } from "next";
import ColorLookup from "@/components/ColorLookup";
export const metadata: Metadata = { title: "Color lookup", description: "Look up any color by HEX, RGB, HSL or name." };
export default function Page() { return <ColorLookup />; }
