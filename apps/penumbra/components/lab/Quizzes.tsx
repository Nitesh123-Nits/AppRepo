"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar, Options, Ref, shuffle } from "@/components/lab/ui";
import { CATEGORIES } from "@/lib/categories";
import { MCQ } from "@/lib/data/quiz";
import { SPOT } from "@/lib/data/scenarios";
import { useStore } from "@/lib/store";
import { useData } from "@/lib/use-data";
import type { Statement } from "@/lib/types";

type Q = { q: string; note?: string; options: string[]; answer: number; why: string; topic: string; topicTitle?: string };
function Runner({ id, pool, size, again }: { id: string; pool: Q[]; size: number; again: () => void }) {
  const [qs, setQs] = useState<Q[]>([]), [at, setAt] = useState(0), [picked, setPicked] = useState<number | null>(null), [score, setScore] = useState(0), [missed, setMissed] = useState<Q[]>([]), result = useStore((s) => s.result);
  useEffect(() => setQs(shuffle(pool).slice(0, size)), [pool, size]);
  if (!qs.length) return null;
  if (at >= qs.length) return (
    <div className="panel p-6 sm:p-10"><h2 className="text-[2.2rem]">{score} out of {qs.length}</h2>
      <p className="mt-3 max-w-prose text-muted">{score === qs.length ? "Every one. The advanced topics may suit you." : "Mistakes help you learn, provided you see why. These are worth another look."}</p>
      {missed.length > 0 && <ul className="mt-6 space-y-4">{missed.map((m) => <li key={m.q} className="border-l-2 border-crimson pl-4"><p>{m.q}</p><p className="text-muted">{m.why} <Ref slug={m.topic}>Read the topic</Ref></p></li>)}</ul>}
      <button onClick={again} className="btn-main mt-8">New questions</button></div>);
  const q = qs[at];
  const pick = (i: number) => { setPicked(i); if (i === q.answer) setScore(score + 1); else setMissed([...missed, q]); };
  const next = () => { if (at + 1 === qs.length) result(id, `${score}/${qs.length}`); setPicked(null); setAt(at + 1); };
  return (
    <div className="panel p-6 sm:p-10"><Bar at={at} of={qs.length} />
      {q.note && <p className="mt-6 text-muted">{q.note}</p>}<h2 className={`${q.note ? "mt-1" : "mt-7"} text-[clamp(1.4rem,3.4vw,1.9rem)] leading-snug`}>{q.q}</h2>
      <Options options={q.options} picked={picked} answer={q.answer} onPick={pick} />
      <div aria-live="polite">{picked !== null && <div className="mt-6 border-l-2 border-gold pl-5"><p>{q.why}</p><p className="mt-2"><Ref slug={q.topic}>Read {q.topicTitle ?? "the topic"}</Ref></p><button autoFocus onClick={next} className="btn-main mt-5">{at + 1 === qs.length ? "See your result" : "Next question"}</button></div>}</div>
    </div>);
}
const GRADES = ["solid", "mixed", "weak"] as const, GRADE_TEXT = ["Well supported", "Mixed or debated", "Weak or popular claim"];
export function KnowledgeQuiz() { const [n, setN] = useState(0), pool = useMemo<Q[]>(() => MCQ, []); return <Runner key={n} id="quiz" pool={pool} size={10} again={() => setN(n + 1)} />; }
export function EvidenceQuiz() {
  const data = useData<Statement[]>("statements"), [cat, setCat] = useState(""), [n, setN] = useState(0);
  const pool = useMemo<Q[]>(() => (data ?? []).filter((s) => !cat || s.cats.includes(cat)).map((s) => ({ q: s.text, note: s.title, options: GRADE_TEXT, answer: GRADES.indexOf(s.grade), why: s.grade === "solid" ? "This holds up across many studies." : s.grade === "mixed" ? "Researchers disagree, or the effect depends on the conditions." : "This is popular, and the evidence doesn't support it well.", topic: s.slug, topicTitle: s.title })), [data, cat]);
  return <><label className="mb-5 flex flex-col gap-2 sm:max-w-sm"><span className="text-muted">Subject</span><select className="field" value={cat} onChange={(e) => { setCat(e.target.value); setN(n + 1); }}><option value="">All subjects</option>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}</select></label>{data === undefined ? <p className="panel p-6">The questions couldn't load. Check your connection and reopen this page.</p> : <Runner key={n + cat} id="evidence" pool={pool} size={10} again={() => setN(n + 1)} />}</>;
}
const VERDICT = ["ordinary", "concerning", "unclear"] as const;
export function SpotQuiz() { const [n, setN] = useState(0), pool = useMemo<Q[]>(() => SPOT.map((s) => ({ q: s.text, options: ["Ordinary friction or care", "A concerning pattern", "Not enough to say"], answer: VERDICT.indexOf(s.answer), why: s.why, topic: s.topic })), []); return <Runner key={n} id="spot" pool={pool} size={12} again={() => setN(n + 1)} />; }
