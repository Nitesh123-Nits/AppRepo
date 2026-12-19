import { Suspense } from "react";
import type { Metadata } from "next";
import PreviewClient from "@/components/PreviewClient";
export const metadata: Metadata = { title: "Live design preview", description: "Preview any palette inside a landing page, SaaS dashboard, mobile app, product page, slide, social post, poster and brand board." };
export default function Page() { return <Suspense><PreviewClient /></Suspense>; }
