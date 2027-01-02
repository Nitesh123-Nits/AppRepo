import { Suspense } from "react";
import { Bundle } from "@/components/Lists";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Your bundle", description: "The skills you picked, in one ZIP." };
export default function Page() { return <div className="wrap"><PageHead title="Bundle">The skills you picked, in one ZIP. Saved in this browser.</PageHead><Suspense><Bundle /></Suspense></div>; }
