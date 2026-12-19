import { Suspense } from "react";
import type { Metadata } from "next";
import GeneratorClient from "@/components/GeneratorClient";
export const metadata: Metadata = { title: "Palette generator", description: "Generate harmonious color palettes with 15 modes, locking, undo/redo, image extraction and instant export." };
export default function Page() { return <Suspense fallback={<div className="skeleton h-[70vh]" />}><GeneratorClient /></Suspense>; }
