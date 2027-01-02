import { Suspense } from "react";
import { Explorer } from "@/components/Explorer";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Explore all skills", description: "Search and filter engineering skills by technology, category, industry, level and maintainer." };
export default function Page() { return <div className="wrap"><PageHead title="Explore skills" /><Suspense><Explorer /></Suspense></div>; }
