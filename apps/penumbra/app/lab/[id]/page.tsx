import type { Metadata } from "next";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { ComponentType } from "react";
import { LABS, type LabId } from "@/lib/data/labs";
const VIEW: Record<LabId, ComponentType> = {
  bias: dynamic(() => import("@/components/lab/Bias")), decisions: dynamic(() => import("@/components/lab/Decisions")), memory: dynamic(() => import("@/components/lab/Mind").then((m) => m.Memory)), stroop: dynamic(() => import("@/components/lab/Mind").then((m) => m.Stroop)),
  scenarios: dynamic(() => import("@/components/lab/Scenarios")), spot: dynamic(() => import("@/components/lab/Quizzes").then((m) => m.SpotQuiz)), observe: dynamic(() => import("@/components/lab/Observe")),
  "big-five": dynamic(() => import("@/components/lab/Questionnaires").then((m) => m.BigFive)), emotional: dynamic(() => import("@/components/lab/Questionnaires").then((m) => m.EiReflection)),
  quiz: dynamic(() => import("@/components/lab/Quizzes").then((m) => m.KnowledgeQuiz)), evidence: dynamic(() => import("@/components/lab/Quizzes").then((m) => m.EvidenceQuiz)), cards: dynamic(() => import("@/components/lab/Cards")),
};
type Props = { params: { id: LabId } };
const find = (id: string) => LABS.find((l) => l.id === id)!;
export const dynamicParams = false;
export const generateStaticParams = () => LABS.map((l) => ({ id: l.id }));
export const generateMetadata = ({ params }: Props): Metadata => ({ title: find(params.id).title, description: find(params.id).text });
export default function LabPage({ params }: Props) {
  const l = find(params.id), V = VIEW[params.id];
  return <div className="wrap max-w-[58rem] pt-8 sm:pt-14"><Link href="/lab/" className="inline-block py-2 text-muted hover:text-ink">All tests</Link><h1 className="mt-1 text-[clamp(2.2rem,6vw,3.6rem)]">{l.title}</h1><p className="mt-3 max-w-prose text-muted">{l.text}</p><div className="mt-8"><V /></div><p className="mt-8 text-muted">For learning and reflection only. This isn't a clinical assessment.</p></div>;
}
