import type { Metadata } from "next";
import ImageToPalette from "@/components/ImageToPalette";
export const metadata: Metadata = { title: "Image to palette", description: "Extract dominant colors, proportions and matching palettes from any image, entirely in your browser." };
export default function Page() { return <ImageToPalette />; }
