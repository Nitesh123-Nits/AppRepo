import { Suspense } from "react";
import { PublicUser } from "@/components/Account";
export const metadata = { title: "Contributor" };
export default function Page() { return <div className="wrap"><Suspense><PublicUser /></Suspense></div>; }
