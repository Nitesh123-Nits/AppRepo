import type { Metadata } from "next";
import { PaletteRoute } from "@/components/RouteViews";
export const metadata: Metadata = { title: "Palette", description: "Copy HEX, RGB, HSL, CSS, Tailwind and more for this color palette." };
export default function Page() { return <PaletteRoute />; }
