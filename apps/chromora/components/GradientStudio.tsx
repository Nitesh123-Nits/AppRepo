"use client";
import { useMemo, useRef, useState } from "react";
import { Copy, Download, Heart, Plus, Shuffle, Trash2, Check } from "lucide-react";
import { type Gradient, type GradType, CURATED_GRADIENTS, gradientCssValue, gradientCssBlock, gradientPngBlob, mk, sid, randomGradient } from "@/lib/gradient";
import { readableOn, normalizeHex, mix } from "@/lib/color";
import { download, fileSafe } from "@/lib/export";
import { useStore } from "@/lib/store";
import { useCopy, useHydrated } from "./hooks";

export default function GradientStudio() {
  const copy = useCopy(); const save = useStore((s) => s.saveGradient), saved = useStore((s) => s.gradients), remove = useStore((s) => s.removeGradient), toast = useStore((s) => s.toast); const h = useHydrated();
  const [g, setG] = useState<Gradient>(() => mk("linear", 135, ["#635BFF", "#FF6B9A", "#FFB86B"], "Studio gradient"));
  const [selId, setSelId] = useState<string>(g.stops[0].id); const bar = useRef<HTMLDivElement>(null); const dragging = useRef<string | null>(null);
  const css = useMemo(() => gradientCssBlock(g), [g]); const value = gradientCssValue(g);
  const sorted = [...g.stops].sort((a, b) => a.pos - b.pos);
  const upd = (patch: Partial<Gradient>) => setG((x) => ({ ...x, ...patch }));
  const setStop = (id: string, patch: Partial<{ color: string; pos: number }>) => setG((x) => ({ ...x, stops: x.stops.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const posFromEvent = (e: React.PointerEvent | PointerEvent) => { const r = bar.current!.getBoundingClientRect(); return Math.max(0, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100))); };
  const addStop = (e: React.PointerEvent) => {
    if (g.stops.length >= 10 || (e.target as HTMLElement).dataset.stop) return;
    const pos = posFromEvent(e); const a = [...sorted].reverse().find((s) => s.pos <= pos) ?? sorted[0]; const b = sorted.find((s) => s.pos >= pos) ?? sorted[sorted.length - 1];
    const color = a.pos === b.pos ? a.color : mix(a.color, b.color, (pos - a.pos) / (b.pos - a.pos)); const id = sid();
    setG((x) => ({ ...x, stops: [...x.stops, { id, color, pos }] })); setSelId(id);
  };
  const selStop = g.stops.find((s) => s.id === selId) ?? g.stops[0];
  const selIdSet = setSelId;
  const startDrag = (e: React.PointerEvent, id: string) => { e.stopPropagation(); (e.target as HTMLElement).setPointerCapture(e.pointerId); dragging.current = id; selIdSet(id); };
  const onMove = (e: React.PointerEvent) => { if (dragging.current) setStop(dragging.current, { pos: posFromEvent(e) }); };
  const delStop = (id: string) => { if (g.stops.length <= 2) return toast("A gradient needs at least two stops"); const rest = g.stops.filter((s) => s.id !== id); setG({ ...g, stops: rest }); selIdSet(rest[0].id); };
  const preset = (k: 2 | 3) => { const cols = [...g.stops].sort((a, b) => a.pos - b.pos).map((s) => s.color); const out = k === 2 ? [cols[0], cols[cols.length - 1]] : cols.length >= 3 ? [cols[0], cols[Math.floor(cols.length / 2)], cols[cols.length - 1]] : [cols[0], mix(cols[0], cols[1], 0.5), cols[1]]; const stops = mk("linear", 0, out).stops; setG({ ...g, stops }); setSelId(stops[0].id); };
  const exportPng = async () => { try { download(`${fileSafe(g.name ?? "gradient")}.png`, await gradientPngBlob(g), "image/png"); toast("Gradient image downloaded", g.stops[0].color); } catch { toast("Could not export image"); } };
  const load = (x: Gradient) => { const copyG = { ...x, stops: x.stops.map((s) => ({ ...s, id: sid() })) }; setG(copyG); selIdSet(copyG.stops[0].id); };
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6">
      <p className="label">Gradient studio</p><h1 className="h-display mt-1.5 text-4xl font-medium sm:text-5xl">Compose a gradient</h1>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <div className="relative h-[340px] overflow-hidden rounded-xl3 border border-line shadow-lift sm:h-[420px]" style={{ background: value }} role="img" aria-label="Gradient preview"><span className="absolute bottom-4 left-4 rounded-full bg-black/30 px-3 py-1 font-mono text-xs text-white backdrop-blur">{g.type}{g.type !== "radial" ? ` · ${Math.round(g.angle)}°` : ""} · {g.stops.length} stops</span></div>
          <div className="card p-5">
            <div ref={bar} onPointerDown={addStop} onPointerMove={onMove} onPointerUp={() => (dragging.current = null)} className="relative mb-6 mt-2 h-9 cursor-copy touch-none rounded-full border border-line" style={{ background: gradientCssValue({ ...g, type: "linear", angle: 90 }) }} title="Click to add a stop">
              {g.stops.map((s) => <button key={s.id} data-stop="1" onPointerDown={(e) => startDrag(e, s.id)} onKeyDown={(e) => { if (e.key === "ArrowLeft") setStop(s.id, { pos: Math.max(0, s.pos - 1) }); if (e.key === "ArrowRight") setStop(s.id, { pos: Math.min(100, s.pos + 1) }); if (e.key === "Delete" || e.key === "Backspace") delStop(s.id); }}
                aria-label={`Color stop at ${s.pos}%`} className={`absolute top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-[3px] border-white shadow-lift outline-none transition-transform active:cursor-grabbing ${selId === s.id ? "scale-125 ring-2 ring-brand" : "hover:scale-110"}`} style={{ left: `${s.pos}%`, background: s.color }} />)}
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <label className="block text-xs text-muted">Stop color<div className="mt-1 flex items-center gap-2"><input type="color" value={selStop.color.toLowerCase()} onChange={(e) => setStop(selStop.id, { color: e.target.value.toUpperCase() })} className="h-10 w-12 cursor-pointer rounded-lg border border-line bg-transparent p-0.5" aria-label="Stop color" /><input value={selStop.color} onChange={(e) => { const n = normalizeHex(e.target.value); if (n) setStop(selStop.id, { color: n }); else setStop(selStop.id, { color: e.target.value }); }} onBlur={(e) => { const n = normalizeHex(e.target.value); setStop(selStop.id, { color: n ?? "#000000" }); }} className="input !w-28 font-mono !rounded-xl" aria-label="Stop hex" /></div></label>
              <label className="block text-xs text-muted">Position {selStop.pos}%<input type="range" min={0} max={100} value={selStop.pos} onChange={(e) => setStop(selStop.id, { pos: +e.target.value })} className="mt-3 block w-40" /></label>
              <button onClick={() => delStop(selStop.id)} className="btn-ghost"><Trash2 size={14} /> Remove stop</button>
              <div className="ml-auto flex gap-1.5"><button onClick={() => preset(2)} className="chip">2 colors</button><button onClick={() => preset(3)} className="chip">3 colors</button><button onClick={() => setG((x) => ({ ...x, stops: [...x.stops, { id: sid(), color: mix(x.stops[x.stops.length - 1].color, "#FFFFFF", 0.3), pos: 100 }].slice(0, 10) }))} className="chip"><Plus size={12} /> Stop</button></div>
            </div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="card p-5">
            <p className="label mb-2">Type</p><div className="flex gap-1.5">{(["linear", "radial", "conic"] as GradType[]).map((t) => <button key={t} onClick={() => upd({ type: t })} className={`chip capitalize ${g.type === t ? "chip-on" : ""}`}>{t}</button>)}</div>
            <label className={`mt-4 block ${g.type === "radial" ? "opacity-40" : ""}`}><span className="flex justify-between text-xs text-muted"><span>Angle</span><span className="font-mono">{Math.round(g.angle)}°</span></span><input type="range" min={0} max={360} value={g.angle} disabled={g.type === "radial"} onChange={(e) => upd({ angle: +e.target.value })} className="mt-1 w-full" /></label>
            <div className="mt-3 flex flex-wrap gap-1.5">{[0, 45, 90, 135, 180, 270].map((a) => <button key={a} onClick={() => upd({ angle: a })} className="chip !px-2.5">{a}°</button>)}</div>
            <div className="mt-5 flex flex-wrap gap-2"><button onClick={() => { load(randomGradient()); }} className="btn-ghost"><Shuffle size={14} /> Random</button><button onClick={() => save(g)} className="btn-ghost"><Heart size={14} /> Save</button><button onClick={exportPng} className="btn-ghost"><Download size={14} /> PNG</button></div>
          </div>
          <div className="card overflow-hidden"><div className="flex items-center justify-between border-b border-line px-4 py-2.5"><p className="label">CSS</p><button onClick={() => copy(css, "CSS gradient", g.stops[0].color)} className="btn-primary !py-1 !text-xs"><Copy size={12} /> Copy CSS</button></div><pre className="overflow-x-auto bg-sunken p-4 font-mono text-[12.5px] leading-relaxed">{css}</pre></div>
          <div className="card overflow-hidden"><div className="flex items-center justify-between border-b border-line px-4 py-2.5"><p className="label">Tailwind (arbitrary value)</p><button onClick={() => copy(`bg-[${value.replace(/, /g, ",").replace(/ /g, "_")}]`, "Tailwind class", g.stops[0].color)} className="chip"><Copy size={11} /> Copy</button></div><pre className="overflow-x-auto bg-sunken p-4 font-mono text-[11.5px] leading-relaxed">{`bg-[${value.replace(/, /g, ",").replace(/ /g, "_")}]`}</pre></div>
        </div>
      </div>
      {h && saved.length > 0 && <section className="mt-14"><h2 className="h-display mb-4 text-2xl font-medium">Your saved gradients</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{saved.map((x) => <div key={x.id} className="group card overflow-hidden"><button onClick={() => load(x)} className="block h-28 w-full" style={{ background: gradientCssValue(x) }} aria-label="Load gradient" /><div className="flex items-center justify-between px-3 py-2 text-xs"><span className="text-muted">{x.type} · {x.stops.length} stops</span><span className="flex gap-1"><button onClick={() => copy(gradientCssBlock(x), "CSS", x.stops[0].color)} aria-label="Copy CSS" className="rounded-full p-1.5 hover:bg-sunken"><Copy size={13} /></button><button onClick={() => remove(x.id!)} aria-label="Delete gradient" className="rounded-full p-1.5 hover:bg-sunken"><Trash2 size={13} /></button></span></div></div>)}</div></section>}
      {CURATED_GRADIENTS.map((grp) => (
        <section key={grp.group} className="mt-12"><h2 className="h-display mb-4 text-2xl font-medium">{grp.group}</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">{grp.items.map((x) => (
            <button key={x.name} onClick={() => { load(x); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="group overflow-hidden rounded-xl2 border border-line text-left shadow-soft transition hover:-translate-y-1 hover:shadow-lift">
              <span className="relative block h-28" style={{ background: gradientCssValue(x) }}><span className="absolute right-2 top-2 rounded-full bg-black/30 p-1 text-white opacity-0 backdrop-blur transition group-hover:opacity-100"><Check size={12} /></span></span>
              <span className="block px-3 py-2 text-sm font-medium" style={{ color: readableOn("#FFFFFF") === "#FFFFFF" ? undefined : undefined }}>{x.name}</span></button>))}</div></section>))}
    </div>
  );
}
