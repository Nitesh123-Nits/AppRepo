"use client";
import Link from "next/link";
import { topicHref } from "@/lib/categories";
export const Bar = ({ at, of, label }: { at: number; of: number; label?: string }) => <div><p className="mb-2 text-muted">{label ?? `${Math.min(at + 1, of)} of ${of}`}</p><div className="h-1 rounded bg-raised" role="progressbar" aria-valuenow={at} aria-valuemin={0} aria-valuemax={of} aria-label="Progress"><div className="h-full rounded bg-gold transition-[width] duration-300" style={{ width: `${(at / of) * 100}%` }} /></div></div>;
export const Ref = ({ slug, children }: { slug: string; children: React.ReactNode }) => <Link href={topicHref(slug)} className="link">{children}</Link>;
export function Options({ options, picked, answer, onPick }: { options: string[]; picked: number | null; answer: number; onPick: (i: number) => void }) {
  return <div className="mt-6 grid gap-3">{options.map((o, i) => { const done = picked !== null, right = done && i === answer, wrong = done && picked === i && i !== answer; return <button key={o} disabled={done} onClick={() => onPick(i)} className={`min-h-[54px] rounded-md border px-5 py-3 text-left transition-colors ${right ? "border-blue bg-blue/15" : wrong ? "border-crimson bg-crimson/15" : "border-line enabled:hover:border-gold"} ${done && !right && !wrong ? "opacity-55" : ""}`}>{o}{right && <span className="ml-2 font-semibold text-blue">Correct</span>}{wrong && <span className="ml-2 font-semibold text-crimson">Your answer</span>}</button>; })}</div>;
}
export const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
