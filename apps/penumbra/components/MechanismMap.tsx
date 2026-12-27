"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import type { Named } from "@/lib/types";
/** The mechanisms around their topic. Tapping a point highlights its explanation; every explanation stays visible as text. */
export default function MechanismMap({ title, items }: { title: string; items: Named[] }) {
  const [on, setOn] = useState(0), pts = items.map((_, i) => { const a = -Math.PI / 2 + Math.PI / 4 + (i / items.length) * Math.PI * 2; return [200 + 128 * Math.cos(a), 160 + 104 * Math.sin(a)] as const; });
  return (
    <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:items-center">
      <svg viewBox="0 0 400 320" className="w-full select-none" role="img" aria-label={`Diagram: ${items.map((m) => m.name).join(", ")} surround ${title}`}>
        {[34, 46, 58].map((r, i) => <circle key={r} cx={200} cy={160} r={r} fill="none" stroke="rgb(var(--accent))" strokeOpacity={0.55 - i * 0.15} />)}
        {pts.map(([x, y], i) => { const path = `M200 160Q${(200 + x) / 2 + (y - 160) * 0.22} ${(160 + y) / 2 - (x - 200) * 0.22} ${x} ${y}`; return <g key={i}><path d={path} fill="none" stroke="rgb(var(--line))" strokeWidth={1.5} />{on === i && <motion.path key={on} d={path} fill="none" stroke="rgb(var(--accent))" strokeWidth={2.5} {...({ initial: { pathLength: 0 }, animate: { pathLength: 1 } } as object)} transition={{ duration: 0.45 }} />}</g>; })}
        <circle cx={200} cy={160} r={26} fill="rgb(var(--accent))" />
        {pts.map(([x, y], i) => (
          <g key={i} onClick={() => setOn(i)} className="cursor-pointer">
            <circle cx={x} cy={y} r={30} fill="transparent" /><circle cx={x} cy={y} r={on === i ? 13 : 9} fill={on === i ? "rgb(var(--accent))" : "rgb(var(--surface))"} stroke="rgb(var(--accent))" strokeWidth={2} />
            <text x={x} y={y > 160 ? y + 34 : y - 24} textAnchor="middle" fontSize={15.5} fontWeight={on === i ? 700 : 500} fill={on === i ? "rgb(var(--ink))" : "rgb(var(--muted))"}>{items[i].name}</text>
          </g>
        ))}
      </svg>
      <ul className="space-y-1">{items.map((m, i) => <li key={m.name}><button onClick={() => setOn(i)} aria-pressed={on === i} className="w-full rounded-md border-l-2 border-transparent px-4 py-3 text-left transition-colors aria-pressed:border-accent aria-pressed:bg-raised"><strong className="font-semibold">{m.name}.</strong> <span className={on === i ? "" : "text-muted"}>{m.text}</span></button></li>)}</ul>
    </div>
  );
}
