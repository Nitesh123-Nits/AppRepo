"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Lock, Unlock, Copy, Heart, X, Plus, Undo2, Redo2, Wand2, Download, Link2, ImagePlus, SlidersHorizontal, Minus, Pipette, LayoutGrid, ExternalLink } from "lucide-react";
import { MODES, generatePalette, tweakPalette, type Mode } from "@/lib/harmony";
import { colorName, readableOn, mix, isHex, normalizeHex, hexToHsl, hexToRgb, fmtRgb, fmtHsl } from "@/lib/color";
import { paletteFromHexes } from "@/lib/palettes";
import { extractFromFile } from "@/lib/image";
import { COLOR_COPY_FORMATS, formatColor, type ColorCopyFormat } from "@/lib/export";
import { useStore } from "@/lib/store";
import { useCopy, useHydrated, useKey } from "./hooks";
import Modal from "./Modal";
import ExportPanel from "./ExportPanel";
import { paletteHref, colorHref, collectionHref, absolute } from "@/lib/routes";

type Sw = { id: string; hex: string; locked: boolean };
type Snap = { sw: Sw[]; mode: Mode };
let n = 0; const nid = () => "c" + ++n + Math.random().toString(36).slice(2, 5);
const toSw = (hexes: string[]): Sw[] => hexes.map((hex) => ({ id: nid(), hex, locked: false }));
const rnd = () => Math.floor(Math.random() * 2 ** 31);

export default function GeneratorClient() {
  const sp = useSearchParams(); const copy = useCopy(); const hydrated = useHydrated();
  const toggleFavorite = useStore((s) => s.toggleFavorite), favorites = useStore((s) => s.favorites), toggleFavColor = useStore((s) => s.toggleFavColor), favColors = useStore((s) => s.favoriteColors), toast = useStore((s) => s.toast);
  const copyFormat = useStore((s) => s.copyFormat), setCopyFormat = useStore((s) => s.setCopyFormat);
  const [mode, setMode] = useState<Mode>("random"); const [count, setCount] = useState(5);
  const [sw, setSw] = useState<Sw[]>([]); const [hist, setHist] = useState<Snap[]>([]); const [hi, setHi] = useState(-1);
  const [sel, setSel] = useState(0); const [adj, setAdj] = useState({ hue: 0, sat: 0, bri: 0, temp: 0 }); const [showAdj, setShowAdj] = useState(false);
  const [batch, setBatch] = useState<string[][]>([]); const [exportOpen, setExportOpen] = useState(false); const [base, setBase] = useState("#635BFF"); const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null); const swRef = useRef(sw); swRef.current = sw;

  const push = useCallback((next: Sw[], m: Mode) => {
    setSw(next); setHist((h) => { const cut = h.slice(0, hi + 1); const out = [...cut, { sw: next, mode: m }].slice(-60); setHi(out.length - 1); return out; });
  }, [hi]);

  // initial palette (URL ?c= or random)
  useEffect(() => {
    const c = sp.get("c")?.split("-").map((h) => normalizeHex(h)).filter(Boolean) as string[] | undefined;
    const init = c && c.length >= 2 ? c.slice(0, 10) : generatePalette({ mode: "random", count: 5 });
    const s = toSw(init); setSw(s); setCount(s.length); setHist([{ sw: s, mode: "random" }]); setHi(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shown = useMemo(() => {
    const any = adj.hue || adj.sat || adj.bri || adj.temp; if (!any) return sw;
    const t = tweakPalette(sw.map((s) => s.hex), adj); return sw.map((s, i) => (s.locked ? s : { ...s, hex: t[i] }));
  }, [sw, adj]);
  const shownRef = useRef(shown); shownRef.current = shown;
  const bake = useCallback(() => { if (adj.hue || adj.sat || adj.bri || adj.temp) { push(shownRef.current, mode); setAdj({ hue: 0, sat: 0, bri: 0, temp: 0 }); } }, [adj, mode, push]);

  const generate = useCallback((m: Mode = mode, baseHex?: string) => {
    const cur = swRef.current; if (!cur.length) return;
    const hexes = generatePalette({ mode: m, count: cur.length, base: baseHex, seed: rnd(), locked: cur.map((s) => (s.locked ? s.hex : null)) });
    push(cur.map((s, i) => (s.locked ? s : { ...s, hex: hexes[i] })), m); setAdj({ hue: 0, sat: 0, bri: 0, temp: 0 });
  }, [mode, push]);

  const resize = (to: number) => {
    to = Math.max(2, Math.min(10, to)); const cur = swRef.current; if (to === cur.length) return;
    if (to > cur.length) {
      const hexes = generatePalette({ mode, count: to, seed: rnd(), locked: [...cur.map((s) => s.hex), ...Array(to - cur.length).fill(null)] });
      push([...cur, ...hexes.slice(cur.length).map((hex) => ({ id: nid(), hex, locked: false }))], mode);
    } else { const out = [...cur]; while (out.length > to) { let k = -1; for (let i = out.length - 1; i >= 0; i--) if (!out[i].locked) { k = i; break; } out.splice(k < 0 ? out.length - 1 : k, 1); } push(out, mode); }
    setCount(to); setSel((s) => Math.min(s, to - 1));
  };
  const setHex = (i: number, hex: string, commit = false) => {
    const next = swRef.current.map((s, k) => (k === i ? { ...s, hex } : s));
    if (commit) push(next, mode); else setSw(next);
  };
  const insertAfter = (i: number) => { const cur = swRef.current; if (cur.length >= 10) return toast("Ten colors is the maximum"); const hex = mix(cur[i].hex, cur[Math.min(i + 1, cur.length - 1)].hex, i === cur.length - 1 ? 0 : 0.5); const out = [...cur]; out.splice(i + 1, 0, { id: nid(), hex: i === cur.length - 1 ? mix(cur[i].hex, "#FFFFFF", 0.4) : hex, locked: false }); push(out, mode); setCount(out.length); setSel(i + 1); };
  const remove = (i: number) => { const cur = swRef.current; if (cur.length <= 2) return toast("Keep at least two colors"); const out = cur.filter((_, k) => k !== i); push(out, mode); setCount(out.length); setSel(Math.max(0, Math.min(i, out.length - 1))); };
  const toggleLock = (i: number) => setSw((cur) => { const out = cur.map((s, k) => (k === i ? { ...s, locked: !s.locked } : s)); return out; });
  const undo = () => { if (hi > 0) { setHi(hi - 1); setSw(hist[hi - 1].sw); setMode(hist[hi - 1].mode); setCount(hist[hi - 1].sw.length); } };
  const redo = () => { if (hi < hist.length - 1) { setHi(hi + 1); setSw(hist[hi + 1].sw); setMode(hist[hi + 1].mode); setCount(hist[hi + 1].sw.length); } };
  const hexes = shown.map((s) => s.hex);
  const pal = useMemo(() => paletteFromHexes(hexes, { category: "creative" }), [hexes.join()]); // eslint-disable-line
  const isSaved = hydrated && favorites.includes(pal.id);
  const shareUrl = () => `${absolute("/generate/")}?c=${hexes.map((h) => h.slice(1).toLowerCase()).join("-")}`;

  useKey((e) => {
    if (e.key === " ") { e.preventDefault(); generate(); }
    else if (e.key.toLowerCase() === "l") toggleLock(sel);
    else if (e.key.toLowerCase() === "c") copy(formatColor(shownRef.current[sel].hex, copyFormat, "primary"), shownRef.current[sel].hex, shownRef.current[sel].hex);
    else if (e.key.toLowerCase() === "s") toggleFavorite(pal);
    else if (e.key.toLowerCase() === "z") (e.shiftKey ? redo : undo)();
    else if (e.key.toLowerCase() === "y") redo();
    else if (e.key === "ArrowRight") setSel((s) => Math.min(s + 1, swRef.current.length - 1));
    else if (e.key === "ArrowLeft") setSel((s) => Math.max(s - 1, 0));
    else if (e.key === "Backspace" || e.key === "Delete") remove(sel);
  }, [sel, copyFormat, hi, hist, mode, pal]);

  const fromImage = async (f: File) => {
    setBusy(true); try { const { swatches } = await extractFromFile(f, 10); const top = swatches.slice(0, Math.max(2, Math.min(10, count))).map((s) => s.hex); if (top.length < 2) throw new Error(); push(toSw(top), mode); setCount(top.length); toast(`Palette from ${f.name}`, top[0]); } catch { toast("Could not read colors from that image"); } finally { setBusy(false); }
  };
  const makeBatch = () => setBatch(Array.from({ length: 8 }, () => generatePalette({ mode, count: sw.length, seed: rnd(), locked: sw.map((s) => (s.locked ? s.hex : null)) })));

  if (!sw.length) return <div className="h-[70vh] skeleton" />;
  return (
    <div className="flex flex-col">
      {/* toolbar */}
      <div className="border-b border-line bg-surface/60">
        <div className="mx-auto max-w-[1500px] space-y-3 px-4 py-3 sm:px-6">
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="tablist" aria-label="Generation mode">
            {MODES.map((m) => <button key={m.id} role="tab" aria-selected={mode === m.id} title={m.hint} onClick={() => { setMode(m.id); generate(m.id); }} className={`chip shrink-0 ${mode === m.id ? "chip-on" : ""}`}>{m.label}</button>)}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => generate()} className="btn-brand !px-5"><Wand2 size={16} /> Generate <kbd className="rounded bg-white/20 px-1.5 font-mono text-[10px]">space</kbd></button>
            <div className="flex items-center rounded-full border border-line bg-surface">
              <button onClick={undo} disabled={hi <= 0} className="grid h-9 w-9 place-items-center rounded-full hover:bg-sunken disabled:opacity-30" aria-label="Undo" title="Undo (Z)"><Undo2 size={16} /></button>
              <button onClick={redo} disabled={hi >= hist.length - 1} className="grid h-9 w-9 place-items-center rounded-full hover:bg-sunken disabled:opacity-30" aria-label="Redo" title="Redo (Y)"><Redo2 size={16} /></button>
            </div>
            <div className="flex items-center gap-1 rounded-full border border-line bg-surface pl-3 pr-1" title="Number of colors"><span className="text-xs text-muted">Colors</span>
              <button onClick={() => resize(sw.length - 1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-sunken" aria-label="Fewer colors"><Minus size={14} /></button><span className="w-5 text-center text-sm font-semibold tabular-nums">{sw.length}</span><button onClick={() => resize(sw.length + 1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-sunken" aria-label="More colors"><Plus size={14} /></button></div>
            <label className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-3 pr-1.5 text-xs text-muted">Base
              <input type="color" value={base} onChange={(e) => setBase(e.target.value.toUpperCase())} className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0" aria-label="Base color" />
              <button onClick={() => generate(mode === "random" ? "analogous" : mode, base)} className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-medium text-bg">Build</button></label>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button onClick={() => setShowAdj(!showAdj)} className={`btn-ghost ${showAdj ? "!bg-ink !text-bg" : ""}`}><SlidersHorizontal size={15} /> Adjust</button>
              <button onClick={makeBatch} className="btn-ghost"><LayoutGrid size={15} /> More options</button>
              <button onClick={() => fileRef.current?.click()} disabled={busy} className="btn-ghost"><ImagePlus size={15} /> {busy ? "Reading…" : "From image"}</button>
              <input ref={fileRef} hidden type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) fromImage(f); e.target.value = ""; }} />
              <button onClick={() => toggleFavorite(pal)} className={`btn-ghost ${isSaved ? "!text-rose-500" : ""}`} aria-pressed={isSaved}><Heart size={15} fill={isSaved ? "currentColor" : "none"} /> {isSaved ? "Saved" : "Save"}</button>
              <button onClick={() => copy(shareUrl(), "share link", hexes[0])} className="btn-ghost"><Link2 size={15} /> Share</button>
              <button onClick={() => setExportOpen(true)} className="btn-primary"><Download size={15} /> Export</button>
            </div>
          </div>
          <AnimatePresence>{showAdj && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="grid gap-4 rounded-xl2 border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
                {([["hue", "Hue", -180, 180], ["sat", "Saturation", -60, 60], ["bri", "Brightness", -40, 40], ["temp", "Temperature (cool ↔ warm)", -100, 100]] as const).map(([k, label, min, max]) => (
                  <label key={k} className="block"><span className="flex justify-between text-xs text-muted"><span>{label}</span><span className="font-mono">{adj[k] > 0 ? "+" : ""}{adj[k]}</span></span>
                    <input type="range" min={min} max={max} value={adj[k]} onChange={(e) => setAdj({ ...adj, [k]: +e.target.value })} onPointerUp={bake} onKeyUp={bake} className="mt-1.5 w-full" /></label>))}
                <div className="flex items-end gap-2"><button className="btn-ghost" onClick={() => setAdj({ hue: 0, sat: 0, bri: 0, temp: 0 })}>Reset</button><p className="text-[11px] leading-snug text-muted">Locked colors stay untouched.</p></div>
              </div></motion.div>)}</AnimatePresence>
        </div>
      </div>

      {/* canvas */}
      <div className="relative flex h-[calc(100vh-17rem)] min-h-[560px] flex-col md:min-h-[460px] md:flex-row" role="list" aria-label="Palette colors">
        {shown.map((s, i) => <Column key={s.id} s={s} i={i} total={shown.length} selected={sel === i} onSelect={() => setSel(i)} onLock={() => toggleLock(i)} onRemove={() => remove(i)} onAdd={() => insertAfter(i)} onHex={(h, c) => setHex(i, h, c)} fmt={copyFormat} saved={hydrated && favColors.includes(s.hex)} onFav={() => toggleFavColor(s.hex)} />)}
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-xs text-muted sm:px-6">
          <span className="flex items-center gap-2"><span className="label !text-[10px]">Copy as</span>{COLOR_COPY_FORMATS.map((f) => <button key={f} onClick={() => setCopyFormat(f as ColorCopyFormat)} className={`chip !py-0.5 ${copyFormat === f ? "chip-on" : ""}`}>{f}</button>)}</span>
          <span className="ml-auto hidden gap-3 md:flex"><span><kbd className="kbd">Space</kbd> generate</span><span><kbd className="kbd">L</kbd> lock</span><span><kbd className="kbd">C</kbd> copy</span><span><kbd className="kbd">S</kbd> save</span><span><kbd className="kbd">←</kbd><kbd className="kbd">→</kbd> select</span><span><kbd className="kbd">Z</kbd> undo</span></span>
        </div>
        <AnimatePresence>{batch.length > 0 && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden border-t border-line">
            <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6"><div className="mb-3 flex items-center justify-between"><p className="label">More options · {MODES.find((m) => m.id === mode)?.label}</p><div className="flex gap-2"><button onClick={makeBatch} className="chip">Reroll</button><button onClick={() => setBatch([])} className="chip">Close</button></div></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{batch.map((b, k) => (
                <div key={k} className="group relative overflow-hidden rounded-xl2 border border-line shadow-soft"><button onClick={() => { push(sw.map((s, i) => (s.locked ? s : { ...s, hex: b[i] })), mode); setBatch([]); }} className="flex h-24 w-full" aria-label={`Use palette ${b.join(" ")}`}>{b.map((c, i) => <span key={i} className="flex-1 transition-[flex-grow] duration-300 hover:flex-[2]" style={{ background: c }} />)}</button>
                  <div className="flex items-center justify-between bg-surface px-3 py-1.5 text-[11px] text-muted"><span className="font-mono">{b.map((c) => c.slice(1)).join(" ")}</span><button onClick={() => copy(b.join(", "), "palette", b[0])} aria-label="Copy palette" className="hover:text-ink"><Copy size={12} /></button></div></div>))}</div></div>
          </motion.div>)}</AnimatePresence>
      </div>
      <Modal open={exportOpen} onClose={() => setExportOpen(false)} title="Export palette" wide><ExportPanel colors={hexes} name={pal.name} /></Modal>
      <style jsx global>{`.kbd{display:inline-block;margin-right:2px;border-radius:6px;background:rgb(var(--sunken));padding:1px 6px;font-family:ui-monospace,monospace;font-size:10px;color:rgb(var(--ink));border:1px solid rgb(var(--line))}`}</style>
    </div>
  );
}

function Column({ s, i, total, selected, onSelect, onLock, onRemove, onAdd, onHex, fmt, saved, onFav }: {
  s: Sw; i: number; total: number; selected: boolean; onSelect: () => void; onLock: () => void; onRemove: () => void; onAdd: () => void; onHex: (h: string, commit: boolean) => void; fmt: ColorCopyFormat; saved: boolean; onFav: () => void;
}) {
  const copy = useCopy(); const fg = readableOn(s.hex); const [draft, setDraft] = useState<string | null>(null); const pick = useRef<HTMLInputElement>(null);
  const { h, s: sat, l } = hexToHsl(s.hex);
  const Btn = ({ onClick, label, children, on }: { onClick: () => void; label: string; children: React.ReactNode; on?: boolean }) => (
    <button onClick={(e) => { e.stopPropagation(); onClick(); }} aria-label={label} title={label} className={`grid h-10 w-10 place-items-center rounded-full transition hover:scale-110 hover:bg-black/10 ${on ? "opacity-100" : "opacity-0 group-hover/col:opacity-70 focus-visible:opacity-100"} ${selected ? "!opacity-70" : ""} ${on ? "" : ""}`} style={{ color: fg }}>{children}</button>
  );
  return (
    <motion.div layout role="listitem" onClick={onSelect} className="group/col relative flex min-h-[88px] flex-1 flex-col items-center justify-end gap-3 px-2 pb-8 pt-4 transition-colors duration-500 md:justify-end md:pb-12"
      style={{ background: s.hex, color: fg, boxShadow: selected ? `inset 0 0 0 3px ${fg}55` : undefined }}>
      <div className="flex flex-row items-center gap-0.5 md:flex-col"><Btn onClick={onRemove} label="Remove color"><X size={19} /></Btn><Btn onClick={onFav} label={saved ? "Unsave color" : "Save color"} on={saved}><Heart size={18} fill={saved ? "currentColor" : "none"} /></Btn><Btn onClick={() => pick.current?.click()} label="Edit color"><Pipette size={18} /></Btn>
        <Btn onClick={() => copy(formatColor(s.hex, fmt, "primary"), s.hex, s.hex)} label={`Copy ${fmt}`}><Copy size={18} /></Btn><Btn onClick={onLock} label={s.locked ? "Unlock color" : "Lock color"} on={s.locked}>{s.locked ? <Lock size={19} /> : <Unlock size={19} />}</Btn></div>
      <input ref={pick} type="color" value={s.hex.toLowerCase()} onInput={(e) => onHex((e.target as HTMLInputElement).value.toUpperCase(), false)} onChange={(e) => onHex(e.target.value.toUpperCase(), true)} className="sr-only" tabIndex={-1} aria-label="Pick color" />
      <div className="text-center">
        <input value={draft ?? s.hex.slice(1)} onChange={(e) => { const v = e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 6); setDraft(v); if (v.length === 6) onHex("#" + v.toUpperCase(), false); }} onBlur={() => { if (draft !== null && isHex(draft)) onHex("#" + draft.toUpperCase(), true); setDraft(null); }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="w-[7ch] bg-transparent text-center font-mono text-xl font-semibold uppercase tracking-tight outline-none focus:underline md:w-[8ch] md:text-2xl" aria-label={`Hex value of color ${i + 1}`} spellCheck={false} />
        <p className="mt-0.5 text-xs opacity-75 md:text-sm">{colorName(s.hex)}</p>
        <p className="mt-2 hidden font-mono text-[10px] opacity-0 transition group-hover/col:opacity-60 md:block">{fmtRgb(s.hex).slice(4, -1)} · {Math.round(h)}° {Math.round(sat)}% {Math.round(l)}%</p>
      </div>
      {s.locked && <Lock size={14} className="absolute left-3 top-3 opacity-70" />}
      <Link href={colorHref(s.hex)} onClick={(e) => e.stopPropagation()} aria-label="Open color page" className="absolute right-2.5 top-2.5 hidden rounded-full p-1.5 opacity-0 transition hover:bg-black/10 group-hover/col:opacity-60 md:block" style={{ color: fg }}><ExternalLink size={14} /></Link>
      {i < total - 1 && total < 10 && <button onClick={(e) => { e.stopPropagation(); onAdd(); }} aria-label="Insert color" className="absolute -bottom-3.5 left-1/2 z-10 grid h-7 w-7 -translate-x-1/2 place-items-center rounded-full border border-line bg-surface text-ink opacity-0 shadow-soft transition hover:scale-110 group-hover/col:opacity-100 md:-right-3.5 md:bottom-auto md:left-auto md:top-1/2 md:-translate-y-1/2 md:translate-x-0"><Plus size={14} /></button>}
    </motion.div>
  );
}
