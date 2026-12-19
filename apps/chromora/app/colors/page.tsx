import type { Metadata } from "next";
import { ColorRoute } from "@/components/RouteViews";
export const metadata: Metadata = { title: "Color", description: "RGB, HSL, HSV, CMYK, shades, harmonies and related palettes for any color." };
export default function Page() { return <ColorRoute />; }
