"use client";
import { useState } from "react";
import { motion } from "framer-motion";
const ARMS = ["Open", "Crossed", "Hand at neck"] as const, LEAN = ["Upright", "Leaning in", "Leaning back"] as const, GAZE = ["Towards you", "Away"] as const;
const SCENES = {
  "A cold meeting room": { arms: { Open: "comfortable enough to relax", Crossed: "keeping warm", "Hand at neck": "a stiff neck after hours of sitting" }, lean: { "Leaning in": "struggling to hear, or interested", "Leaning back": "tired, or finding space" }, gaze: "looking at the clock, the screen or a thought" },
  "Asked about a delay": { arms: { Open: "used to such questions", Crossed: "bracing, or simply thinking", "Hand at neck": "tension at being questioned, whether or not they're at fault" }, lean: { "Leaning in": "keen to explain", "Leaning back": "taken by surprise" }, gaze: "working out what happened, or feeling uncomfortable" },
  "A first date": { arms: { Open: "at ease", Crossed: "shy, cold or unsure what to do with their hands", "Hand at neck": "nerves, a habit or a new collar" }, lean: { "Leaning in": "interested, or it's a loud restaurant", "Leaning back": "comfortable, or wanting more space" }, gaze: "shyness, distraction, or a culture where long eye contact is rude" },
} as const;
type Scene = keyof typeof SCENES;
function Group<T extends string>({ label, items, on, set }: { label: string; items: readonly T[]; on: T; set: (v: T) => void }) { return <fieldset><legend className="mb-2 font-semibold">{label}</legend><div className="flex flex-wrap gap-2">{items.map((i) => <button key={i} type="button" aria-pressed={on === i} onClick={() => set(i)} className="chip">{i}</button>)}</div></fieldset>; }
export default function BodyFigure() {
  const [arms, setArms] = useState<(typeof ARMS)[number]>("Crossed"), [lean, setLean] = useState<(typeof LEAN)[number]>("Upright"), [gaze, setGaze] = useState<(typeof GAZE)[number]>("Away"), [scene, setScene] = useState<Scene>("A cold meeting room");
  const s = SCENES[scene], reads = [s.arms[arms], ...(lean === "Upright" ? [] : [s.lean[lean]]), ...(gaze === "Away" ? [s.gaze] : [])];
  const L = arms === "Crossed" ? "M86 160C66 196 76 218 100 214C130 210 150 200 174 188" : "M86 160C74 182 70 200 70 218C70 232 73 242 78 252";
  const R = { Open: "M194 160C206 182 210 200 210 218C210 232 207 242 202 252", Crossed: "M194 160C214 196 204 218 180 214C150 210 130 200 106 188", "Hand at neck": "M194 160C226 184 238 160 220 138C206 122 184 116 163 116" }[arms];
  const near = lean === "Leaning in" ? { scale: 1.13, y: 14 } : lean === "Leaning back" ? { scale: 0.88, y: -4 } : { scale: 1, y: 0 }, look = gaze === "Away" ? 9 : 0, ring = Array.from({ length: 6 }, (_, i) => i), spring = { type: "spring", stiffness: 110, damping: 17 } as const;
  const Arm = ({ d }: { d: string }) => <><motion.path animate={{ d }} initial={false} transition={spring} strokeWidth={19} /><motion.path animate={{ d }} initial={false} transition={spring} strokeWidth={15.5} stroke="rgb(var(--bg))" /><motion.path animate={{ d }} initial={false} transition={spring} strokeWidth={0.9} strokeOpacity={0.6} /></>;
  return (
    <div className="panel grid overflow-hidden lg:grid-cols-2">
      <svg viewBox="0 0 280 300" role="img" aria-label={`A figure: arms ${arms.toLowerCase()}, ${lean.toLowerCase()}, looking ${gaze.toLowerCase()}`} className="max-h-[27rem] w-full bg-bg text-gold" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <motion.g animate={near} initial={false} transition={spring} style={{ originX: "140px", originY: "300px" }}>
          {ring.map((i) => <path key={i} d={`M${127 + i * 2} 104C${127 + i * 2} ${124 + i * 4} ${122 + i * 2} ${132 + i * 5} ${106 + i * 3} ${138 + i * 6}C${84 + i * 5} ${146 + i * 5} ${84 + i * 5} ${176 + i * 3} ${92 + i * 6} 310M${153 - i * 2} 104C${153 - i * 2} ${124 + i * 4} ${158 - i * 2} ${132 + i * 5} ${174 - i * 3} ${138 + i * 6}C${196 - i * 5} ${146 + i * 5} ${196 - i * 5} ${176 + i * 3} ${188 - i * 6} 310`} strokeOpacity={i ? 0.42 - i * 0.05 : 1} strokeWidth={i ? 0.9 : 1.7} />)}
          <ellipse cx={140} cy={74} rx={28} ry={36} fill="rgb(var(--bg))" strokeWidth={1.8} />
          {ring.slice(1).map((i) => <ellipse key={i} cx={140 + (look * i) / 9} cy={74} rx={28 - i * 4} ry={36 - i * 5.2} strokeOpacity={0.3} strokeWidth={0.8} />)}
          <motion.g animate={{ x: look }} initial={false} transition={spring}><path d="M123 70q6.5-5.5 13 0q-6.5 5-13 0M144 70q6.5-5.5 13 0q-6.5 5-13 0" fill="rgb(var(--bg))" strokeWidth={1.4} /><circle cx={129.5 + look / 4} cy={70} r={2.1} fill="currentColor" /><circle cx={150.5 + look / 4} cy={70} r={2.1} fill="currentColor" /><path d="M140 73l-3 10h5M133 93q7 2 14 0M122 62q7-4 14-1M144 61q7-3 14 1" strokeWidth={1.3} /></motion.g>
          <Arm d={L} /><Arm d={R} />
        </motion.g>
      </svg>
      <div className="space-y-5 p-6 sm:p-8">
        <Group label="Arms" items={ARMS} on={arms} set={setArms} /><Group label="Body" items={LEAN} on={lean} set={setLean} /><Group label="Eyes" items={GAZE} on={gaze} set={setGaze} />
        <label className="block"><span className="mb-2 block font-semibold">Scene</span><select className="field" value={scene} onChange={(e) => setScene(e.target.value as Scene)}>{Object.keys(SCENES).map((k) => <option key={k}>{k}</option>)}</select></label>
        <div className="border-t border-line pt-5" aria-live="polite"><p className="font-semibold">It could be</p><ul className="mt-1 list-disc pl-5 text-muted marker:text-gold">{reads.map((r) => <li key={r}>{r}</li>)}</ul><p className="mt-4 font-semibold">It can't tell you</p><p className="text-muted">whether they're lying, what sort of person they are or what they plan to do.</p></div>
      </div>
    </div>
  );
}
