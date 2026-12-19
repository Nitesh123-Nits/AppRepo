import type { Metadata } from "next";
import GradientStudio from "@/components/GradientStudio";
export const metadata: Metadata = { title: "Gradient studio", description: "Create linear, radial and conic CSS gradients with multi-stop control, live preview, saved gradients and PNG export." };
export default function Page() { return <GradientStudio />; }
