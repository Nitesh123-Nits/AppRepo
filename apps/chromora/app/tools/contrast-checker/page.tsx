import { Suspense } from "react";
import type { Metadata } from "next";
import ContrastChecker from "@/components/ContrastChecker";
export const metadata: Metadata = { title: "WCAG contrast checker", description: "Calculate real WCAG contrast ratios, check AA/AAA compliance and get accessible alternative colors." };
export default function Page() { return <Suspense><ContrastChecker /></Suspense>; }
