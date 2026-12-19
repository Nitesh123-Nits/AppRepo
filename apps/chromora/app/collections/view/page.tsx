import type { Metadata } from "next";
import { CollectionRoute } from "@/components/RouteViews";
export const metadata: Metadata = { title: "Collection" };
export default function Page() { return <CollectionRoute />; }
