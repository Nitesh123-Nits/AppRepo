import type { Metadata } from "next";
import { DocPage } from "@/components/DocPage";
import { DOCS } from "@/lib/docs";
type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => DOCS.slice(1).map(([slug]) => ({ slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const { slug } = await params; return { title: DOCS.find(([s]) => s === slug)![1] }; }
export default async function Page({ params }: P) { return <DocPage slug={(await params).slug} />; }
