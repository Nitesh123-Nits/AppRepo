import { Suspense } from "react";
import type { Metadata } from "next";
import TrendingClient from "@/components/TrendingClient";
export const metadata: Metadata = { title: "Trending & community palettes", description: "What designers are copying right now: trending, most popular, newest, most copied, editor's picks and community palettes." };
export default function Page() { return <Suspense><TrendingClient /></Suspense>; }
