"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bar, Ref, shuffle } from "@/components/lab/ui";
import { useStore } from "@/lib/store";

const INKS = [["Red", "#ef5b6e"], ["Blue", "#5e97ff"], ["Green", "#4cb782"], ["Yellow", "#e6bd4a"]] as const;
/** Stroop task: name the ink, ignore the word. */
export function Stroop() {
  const N = 24, [run, setRun] = useState(0), [at, setAt] = useState(-1), [log, setLog] = useState<{ same: boolean; ms: number; ok: boolean }[]>([]), t0 = useRef(0), save = useStore((s) => s.result);
  const trials = useMemo(() => shuffle(Array.from({ length: N }, (_, i) => { const ink = Math.floor(Math.random() * 4), same = i % 2 === 0; return { ink, word: same ? ink : (ink + 1 + Math.floor(Math.random() * 3)) % 4, same }; })), [run]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { t0.current = performance.now(); }, [at]);
  const avg = (same: boolean) => { const l = log.filter((x) => x.same === same && x.ok); return l.length ? Math.round(l.reduce((a, b) => a + b.ms, 0) / l.length) : 0; };
  const hit = (i: number) => { const t = trials[at], l = [...log, { same: t.same, ms: performance.now() - t0.current, ok: i === t.ink }]; setLog(l); setAt(at + 1); };
  const done = at >= N, cost = avg(false) - avg(true);
  useEffect(() => { if (done && log.length === N) save("stroop", `${cost > 0 ? "+" : ""}${cost} ms`); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { setLog([]); setRun(run + 1); setAt(0); };
  if (at < 0) return <div className="panel p-6 sm:p-10"><h2 className="text-[2rem]">Tap the colour of the ink</h2><p className="mt-3 max-w-prose">A colour word will appear, printed in a coloured ink. Ignore what it says and choose the ink, as fast as you can without mistakes. There are {N} words.</p><p className="mt-3 max-w-prose text-muted">This test relies on telling red, green, blue and yellow apart, so it won't suit everyone.</p><button onClick={start} className="btn-main mt-7">Start</button></div>;
  if (done) return <div className="panel p-6 sm:p-10"><h2 className="text-[2rem]">{cost > 15 ? `Conflict cost you ${cost} milliseconds a word` : "Very little interference this time"}</h2><dl className="mt-6 grid max-w-lg gap-4">{([["Word and ink matched", avg(true)], ["Word and ink clashed", avg(false)]] as const).map(([l, v]) => <div key={l}><dt className="flex justify-between"><span>{l}</span><span>{v} ms</span></dt><dd className="mt-1.5 h-2.5 rounded bg-raised"><div className="h-full rounded bg-gold" style={{ width: `${(v / Math.max(avg(true), avg(false), 1)) * 100}%` }} /></dd></div>)}</dl><p className="mt-6 max-w-prose text-muted">You were right on {log.filter((l) => l.ok).length} of {N}. Reading is so practised that it runs without permission, and stopping it takes time. A result from one short run on a phone is only a demonstration. <Ref slug="attention">Read about attention</Ref></p><button onClick={start} className="btn-line mt-7">Run it again</button></div>;
  const t = trials[at];
  return <div className="panel p-6 sm:p-10"><Bar at={at} of={N} /><p className="grid h-52 place-items-center text-[clamp(3rem,15vw,5.5rem)] font-extrabold" style={{ color: INKS[t.ink][1] }}>{INKS[t.word][0]}</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{INKS.map(([n], i) => <button key={n} onClick={() => hit(i)} className="min-h-[62px] rounded-md border border-line text-[1.1rem] font-semibold active:bg-raised">{n}</button>)}</div></div>;
}

// Associates of a word that is never shown (the Deese-Roediger-McDermott procedure).
const LISTS = [{ lure: "sleep", words: ["bed", "rest", "awake", "tired", "dream", "wake", "snooze", "blanket", "doze", "slumber", "snore", "nap", "peace", "yawn", "drowsy"] }, { lure: "needle", words: ["thread", "pin", "eye", "sewing", "sharp", "point", "prick", "thimble", "haystack", "thorn", "hurt", "injection", "syringe", "cloth", "knitting"] }, { lure: "cold", words: ["hot", "snow", "warm", "winter", "ice", "wet", "frigid", "chilly", "heat", "weather", "freeze", "air", "shiver", "arctic", "frost"] }];
export function Memory() {
  const [k, setK] = useState(0), [step, setStep] = useState<"intro" | "show" | "write" | "result">("intro"), [i, setI] = useState(0), [text, setText] = useState(""), save = useStore((s) => s.result), list = LISTS[k % LISTS.length];
  useEffect(() => { if (step !== "show") return; const t = setTimeout(() => (i + 1 < list.words.length ? setI(i + 1) : setStep("write")), 1400); return () => clearTimeout(t); }, [step, i, list]);
  const said = text.toLowerCase().split(/[^a-z]+/).filter(Boolean), hit = list.words.map((w) => said.includes(w)), n = hit.filter(Boolean).length, lure = said.includes(list.lure), part = (a: number, b: number) => hit.slice(a, b).filter(Boolean).length;
  if (step === "intro") return <div className="panel p-6 sm:p-10"><h2 className="text-[2rem]">Fifteen words</h2><p className="mt-3 max-w-prose">They'll appear one at a time. Then write down as many as you can, in any order. Don't take notes.</p><button onClick={() => { setI(0); setText(""); setStep("show"); }} className="btn-main mt-7">Show me the words</button></div>;
  if (step === "show") return <div className="panel p-6 sm:p-10"><Bar at={i} of={list.words.length} /><p className="grid h-64 place-items-center font-display text-[clamp(2.8rem,12vw,5rem)]" aria-live="assertive">{list.words[i]}</p></div>;
  if (step === "write") return <div className="panel p-6 sm:p-10"><label htmlFor="recall" className="font-display text-[2rem]">What do you remember?</label><textarea id="recall" autoFocus rows={5} value={text} onChange={(e) => setText(e.target.value)} className="field mt-5 py-3" placeholder="Separate words with spaces" /><button onClick={() => { setStep("result"); save("memory", `${n}/15`); }} className="btn-main mt-5">Check my memory</button></div>;
  return <div className="panel p-6 sm:p-10"><h2 className="text-[2rem]">You recalled {n} of 15</h2>
    <p className="mt-4 max-w-prose text-[1.12rem]">{lure ? `You also wrote "${list.lure}". It was never on the list.` : `You didn't write "${list.lure}". Many people do, and feel sure they saw it. It was never on the list.`}</p><p className="mt-2 max-w-prose text-muted">Every word was related to it, so the mind supplies the missing centre. Memory stores meaning and rebuilds the details.</p>
    <h3 className="mt-8 font-sans text-base font-semibold">Where the words were in the list</h3><ol className="mt-3 flex h-28 items-end gap-1.5" aria-label="Recall by position">{hit.map((h, j) => <li key={j} title={list.words[j]} className={`flex-1 rounded-t ${h ? "bg-gold" : "bg-raised"}`} style={{ height: h ? "100%" : "18%" }}><span className="sr-only">{list.words[j]}: {h ? "recalled" : "missed"}</span></li>)}</ol>
    <p className="mt-4 max-w-prose text-muted">First five: {part(0, 5)}. Middle five: {part(5, 10)}. Last five: {part(10, 15)}. On average people do best at the beginning and the end. <Ref slug="memory-formation">Read about memory</Ref></p><button onClick={() => { setK(k + 1); setStep("intro"); }} className="btn-line mt-7">Try another list</button></div>;
}
