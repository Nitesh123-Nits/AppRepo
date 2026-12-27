"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Ref } from "@/components/lab/ui";
import { SIMS, type Choice, type Sim } from "@/lib/data/scenarios";
import { useStore } from "@/lib/store";
const TONE = { good: "border-blue", mixed: "border-gold", cost: "border-crimson" }, WORD = { good: "Keeps options open", mixed: "Has a cost", cost: "Costly" };
function Play({ sim, exit }: { sim: Sim; exit: () => void }) {
  const [at, setAt] = useState(sim.start), [pick, setPick] = useState<Choice | null>(null), [path, setPath] = useState<Choice[]>([]), save = useStore((s) => s.result), scene = sim.scenes[at];
  const go = () => { const next = pick!.to; setPath([...path, pick!]); setPick(null); setAt(next); if (sim.scenes[next].end) save(`sim-${sim.id}`, sim.scenes[next].end!.title); window.scrollTo({ top: 0 }); };
  const again = () => { setAt(sim.start); setPick(null); setPath([]); };
  return (
    <div className="panel p-6 sm:p-10"><button onClick={exit} className="btn-quiet -ml-3">All conversations</button><h2 className="mt-3 text-[2rem]">{sim.title}</h2>
      <AnimatePresence mode="wait"><motion.div key={at} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
        {scene.end ? <div className="mt-6"><h3 className="text-[1.6rem] text-gold">{scene.end.title}</h3><p className="mt-3 max-w-prose text-[1.12rem]">{scene.end.text}</p>
          <h4 className="mt-8 font-semibold">Your path</h4><ol className="mt-3 space-y-3">{path.map((c, i) => <li key={i} className={`border-l-2 pl-4 ${TONE[c.tone]}`}><p>{c.text}</p><p className="text-muted">{c.note}</p></li>)}</ol>
          <p className="mt-7">Read more: {sim.topics.map((t, i) => <span key={t}>{i > 0 && ", "}<Ref slug={t}>{t.replace(/-/g, " ")}</Ref></span>)}</p><div className="mt-7 flex flex-wrap gap-3"><button onClick={again} className="btn-main">Try another way</button><button onClick={exit} className="btn-line">Choose another conversation</button></div></div>
          : <><p className="mt-5 max-w-prose text-[1.12rem] leading-relaxed">{scene.text}</p><div className="mt-7 grid gap-3">{scene.choices!.map((c) => <button key={c.text} disabled={!!pick} onClick={() => setPick(c)} className={`min-h-[54px] rounded-md border px-5 py-3.5 text-left transition-colors ${pick === c ? TONE[c.tone] + " bg-raised" : "border-line enabled:hover:border-gold disabled:opacity-50"}`}>{c.text}</button>)}</div>
            <div aria-live="polite">{pick && <div className={`mt-6 border-l-2 pl-5 ${TONE[pick.tone]}`}><p className="font-semibold">{WORD[pick.tone]}</p><p>{pick.note}</p><button autoFocus onClick={go} className="btn-main mt-4">See what happens</button></div>}</div></>}
      </motion.div></AnimatePresence></div>);
}
export default function Scenarios() {
  const [sim, setSim] = useState<Sim | null>(null), results = useStore((s) => s.results), ready = useStore((s) => s.ready);
  if (sim) return <Play key={sim.id} sim={sim} exit={() => setSim(null)} />;
  return <ul className="grid gap-4 md:grid-cols-2">{SIMS.map((s) => <li key={s.id}><button onClick={() => { setSim(s); window.scrollTo({ top: 0 }); }} className="panel h-full w-full p-6 text-left transition-colors hover:border-gold"><h2 className="text-[1.5rem]">{s.title}</h2><p className="mt-2 text-muted">{s.about}</p>{ready && results[`sim-${s.id}`] && <p className="mt-4 text-[.95rem] text-gold">Last ending: {results[`sim-${s.id}`].score}</p>}</button></li>)}</ul>;
}
