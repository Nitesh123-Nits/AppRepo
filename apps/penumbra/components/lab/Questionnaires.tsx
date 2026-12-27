"use client";
import { useState } from "react";
import { Bar, Ref } from "@/components/lab/ui";
import { EI_AREAS, EI_ITEMS, FACTORS, MINI_IPIP, type EiArea, type Factor } from "@/lib/data/scales";
import { useStore } from "@/lib/store";
const SCALE = ["Very inaccurate", "Mostly inaccurate", "Neither", "Mostly accurate", "Very accurate"];
/** One statement at a time; returns the mean (1..5) for each scale, with reversed items corrected. */
export function meanScores<F extends string>(items: { f: F; rev?: boolean }[], answers: number[]): Record<F, number> { const sum = {} as Record<F, number[]>; items.forEach((it, i) => (sum[it.f] ??= []).push(it.rev ? 6 - answers[i] : answers[i])); return Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, (v as number[]).reduce((a, b) => a + b, 0) / (v as number[]).length])) as Record<F, number>; }
function Ask<F extends string>({ items, done }: { items: { f: F; text: string; rev?: boolean }[]; done: (s: Record<F, number>) => void }) {
  const [ans, setAns] = useState<number[]>([]), at = ans.length;
  const pick = (v: number) => { const a = [...ans, v]; if (a.length === items.length) done(meanScores(items, a)); setAns(a); };
  if (at >= items.length) return null;
  return <div className="panel p-6 sm:p-10"><Bar at={at} of={items.length} /><p className="mt-7 text-muted">How well does this describe you, as you usually are?</p><h2 className="mt-2 min-h-[2.4em] text-[clamp(1.6rem,4vw,2.2rem)]">{items[at].text}</h2><div className="mt-5 grid gap-2.5 sm:grid-cols-5">{SCALE.map((l, i) => <button key={l} onClick={() => pick(i + 1)} className="min-h-[52px] rounded-md border border-line px-3 transition-colors hover:border-gold hover:bg-raised">{l}</button>)}</div><button disabled={!at} onClick={() => setAns(ans.slice(0, -1))} className="btn-quiet -ml-3 mt-5 disabled:opacity-40">Go back one</button></div>;
}
const Scale = ({ v }: { v: number }) => <div className="relative mt-3 h-1.5 rounded bg-raised" aria-hidden><i className="absolute left-1/2 top-[-4px] h-3.5 w-px bg-muted" /><i className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold" style={{ left: `${((v - 1) / 4) * 100}%` }} /></div>;
export function BigFive() {
  const [r, setR] = useState<Record<Factor, number> | null>(null), save = useStore((s) => s.result);
  if (!r) return <Ask items={MINI_IPIP} done={(s) => { setR(s); save("big-five", (Object.keys(FACTORS) as Factor[]).map((k) => `${k} ${s[k].toFixed(1)}`).join(", ")); }} />;
  return <div className="panel p-6 sm:p-10"><h2 className="text-[2.1rem]">Where you placed yourself today</h2><p className="mt-3 max-w-prose text-muted">Each scale runs from 1 to 5, and the line marks the middle of the scale, not the average person. Four questions per trait give a rough sketch.</p>
    <dl className="mt-8 grid gap-8">{(Object.keys(FACTORS) as Factor[]).map((k) => <div key={k}><dt className="flex justify-between font-semibold"><span>{FACTORS[k].name}</span><span>{r[k].toFixed(1)}</span></dt><Scale v={r[k]} /><dd className="mt-4 max-w-prose text-muted">{r[k] < 2.6 ? FACTORS[k].low : r[k] > 3.4 ? FACTORS[k].high : FACTORS[k].mid}</dd></div>)}</dl>
    <p className="mt-8 border-t border-line pt-6">Which result surprised you? That's often the useful one. Read <Ref slug="big-five">what the Big Five can and can't tell you</Ref> and <Ref slug="barnum-effect">why results feel accurate</Ref>.</p><p className="mt-3 text-muted">Source: the 20-item Mini-IPIP by Donnellan and colleagues (2006), from the public-domain International Personality Item Pool.</p><button onClick={() => setR(null)} className="btn-line mt-6">Start again</button></div>;
}
export function EiReflection() {
  const [r, setR] = useState<Record<EiArea, number> | null>(null), save = useStore((s) => s.result);
  if (!r) return <Ask items={EI_ITEMS} done={(s) => { setR(s); save("emotional", (Object.keys(EI_AREAS) as EiArea[]).map((k) => `${EI_AREAS[k].name} ${s[k].toFixed(1)}`).join(", ")); }} />;
  const keys = (Object.keys(EI_AREAS) as EiArea[]).sort((a, b) => r[a] - r[b]), low = EI_AREAS[keys[0]];
  return <div className="panel p-6 sm:p-10"><h2 className="text-[2.1rem]">Your reflection</h2><p className="mt-3 max-w-prose text-muted">These sixteen prompts are ours and haven't been scientifically validated. People also tend to overrate their own emotional skill. Use this to choose something to practise.</p><dl className="mt-8 grid gap-7 sm:grid-cols-2">{(Object.keys(EI_AREAS) as EiArea[]).map((k) => <div key={k}><dt className="flex justify-between font-semibold"><span>{EI_AREAS[k].name}</span><span>{r[k].toFixed(1)}</span></dt><Scale v={r[k]} /></div>)}</dl><div className="mt-9 rounded-md bg-raised p-5"><h3 className="font-sans text-base font-semibold">Something to practise: {low.name.toLowerCase()}</h3><p className="mt-1">{low.tip} <Ref slug={low.topic}>Read more</Ref></p></div><button onClick={() => setR(null)} className="btn-line mt-7">Start again</button></div>;
}
