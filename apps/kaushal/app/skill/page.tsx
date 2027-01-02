import { Suspense } from "react";
import { LiveSkill } from "@/components/LiveSkill";
export const metadata = { title: "Community skill", robots: { index: false } };
export default function Page() { return <Suspense><LiveSkill /></Suspense>; }
