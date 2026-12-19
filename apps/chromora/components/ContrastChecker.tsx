"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeftRight, Check, X, Sparkles, Copy } from "lucide-react";
import { wcag, normalizeHex, suggestForeground, readableOn, contrastRatio, hexToHsl, hslToHex } from "@/lib/color";
import { CURATED, getPalette } from "@/lib/palettes";
import { useCopy } from "./hooks";

const Badge = ({ ok, label }: { ok: boolean; label: string }) => <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${ok ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-red-500/15 text-red-600 dark:text-red-400"}`}>{ok ? <Check size={12} /> : <X size={12} />}{label}</span>;

function ColorInput({ label, value, set }: { label: string; value: string; set: (v: string) => void }) {
  const [t, setT] = useState(value); useEffect(() => setT(value), [value]);
  return (
    <label className="block"><span className="label">{label}</span>
      <div className="mt-1.5 flex items-center gap-2"><input type="color" value={value.toLowerCase()} onChange={(e) => set(e.target.value.toUpperCase())} className="h-11 w-14 cursor-pointer rounded-xl border border-line bg-transparent p-1" aria-label={`${label} picker`} />
        <input value={t} onChange={(e) => { setT(e.target.value); const n = normalizeHex(e.target.value); if (n) set(n); }} onBlur={() => setT(value)} className="input !rounded-xl font-mono uppercase" aria-label={`${label} hex`} spellCheck={false} /></div></label>
  );
}

export default function ContrastChecker() {
  const sp = useSearchParams(); const copy = useCopy();
  const [fg, setFg] = useState(normalizeHex(sp.get("fg") ?? "") ?? "#25233A"); const [bg, setBg] = useState(normalizeHex(sp.get("bg") ?? "") ?? "#F8F7FF");
  const [tab, setTab] = useState<"pair" | "matrix">("pair"); const [pid, setPid] = useState("c-indigo-studio");
  const w = useMemo(() => wcag(fg, bg), [fg, bg]);
  const altAA = suggestForeground(fg, bg, 4.5), altAAA = suggestForeground(fg, bg, 7);
  // alternative backgrounds: adjust bg lightness while keeping fg
  const altBg = (target: number) => { const { h, s, l } = hexToHsl(bg); const dir = hexToHsl(fg).l < l ? 1 : -1; for (let i = 0; i <= 100; i++) { const c = hslToHex(h, s, Math.max(0, Math.min(100, l + dir * i))); if (contrastRatio(fg, c) >= target) return c; } return dir > 0 ? "#FFFFFF" : "#000000"; };
  const uses = [
    { name: "Body text", need: 4.5, aaa: 7, note: "WCAG 1.4.3 · normal text" }, { name: "Headings (large text)", need: 3, aaa: 4.5, note: "≥ 24px, or ≥ 18.66px bold" },
    { name: "Button label", need: 4.5, aaa: 7, note: "Text on filled button" }, { name: "Button boundary / borders", need: 3, aaa: 4.5, note: "WCAG 1.4.11 · UI components" },
    { name: "Icons & graphics", need: 3, aaa: 4.5, note: "Meaningful graphics" }, { name: "Background suitability", need: 4.5, aaa: 7, note: "Does this surface hold readable text?" },
  ];
  const pal = getPalette(pid)!;
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6">
      <p className="label">Accessibility</p><h1 className="h-display mt-1.5 text-4xl font-medium sm:text-5xl">Contrast checker</h1><p className="mt-3 max-w-2xl text-muted">Ratios are calculated from WCAG 2.x relative luminance — never eyeballed. AA needs 4.5:1 for body text and 3:1 for large text and UI.</p>
      <div className="mt-6 inline-flex rounded-full border border-line bg-surface p-1">{([["pair", "Pair checker"], ["matrix", "Palette matrix"]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${tab === k ? "bg-ink text-bg" : "text-muted hover:text-ink"}`}>{l}</button>)}</div>
      {tab === "pair" ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-6">
            <div className="card space-y-5 p-5">
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3"><ColorInput label="Text / foreground" value={fg} set={setFg} /><button onClick={() => { setFg(bg); setBg(fg); }} className="mb-1 grid h-10 w-10 place-items-center rounded-full border border-line hover:bg-sunken" aria-label="Swap colors"><ArrowLeftRight size={16} /></button><ColorInput label="Background" value={bg} set={setBg} /></div>
              <div className="rounded-xl2 p-5" style={{ background: bg, color: fg }}>
                <p className="text-3xl font-semibold" style={{ fontFamily: "ui-serif, Georgia, serif" }}>Large heading</p>
                <p className="mt-2 text-[15px] leading-relaxed">Body copy at normal size shows how comfortable this pairing is to read over several lines of text.</p>
                <div className="mt-4 flex items-center gap-3"><span className="rounded-full px-4 py-2 text-sm font-medium" style={{ background: fg, color: bg }}>Button</span><span className="rounded-full border-2 px-4 py-2 text-sm font-medium" style={{ borderColor: fg }}>Outline</span><Sparkles size={22} /></div>
              </div>
            </div>
            <div className="card p-5"><p className="label mb-3">Suggested alternatives</p>
              {w.aaNormal && w.aaaNormal ? <p className="text-sm text-muted">This pair already passes AAA. Nothing to fix.</p> : (
                <div className="space-y-3">{([["Text color for AA (4.5:1)", altAA, bg, fg], ["Text color for AAA (7:1)", altAAA, bg, fg]] as const).map(([l, c, b]) => (
                  <div key={l} className="flex items-center gap-3"><span className="grid h-11 w-20 place-items-center rounded-xl border border-line text-sm font-semibold" style={{ background: b, color: c }}>Aa</span><div className="flex-1 text-sm"><p className="font-medium">{l}</p><p className="font-mono text-xs text-muted">{c} · {contrastRatio(c, bg).toFixed(2)}:1</p></div><button onClick={() => setFg(c)} className="chip">Use</button></div>))}
                  <div className="flex items-center gap-3"><span className="grid h-11 w-20 place-items-center rounded-xl border border-line text-sm font-semibold" style={{ background: altBg(4.5), color: fg }}>Aa</span><div className="flex-1 text-sm"><p className="font-medium">Background for AA (keeping your text)</p><p className="font-mono text-xs text-muted">{altBg(4.5)} · {contrastRatio(fg, altBg(4.5)).toFixed(2)}:1</p></div><button onClick={() => setBg(altBg(4.5))} className="chip">Use</button></div></div>)}</div>
          </div>
          <div className="space-y-6">
            <div className="card p-6 text-center"><p className="label">Contrast ratio</p><button onClick={() => copy(`${w.ratio.toFixed(2)}:1`, "ratio")} className="mt-1 inline-flex items-center gap-2 font-display text-7xl font-medium tabular-nums hover:text-brand" aria-label="Copy ratio">{w.ratio.toFixed(2)}<span className="text-3xl text-muted">:1</span><Copy size={16} className="text-muted" /></button>
              <div className="mt-4 grid grid-cols-2 gap-3 text-left">{[["Normal text", w.aaNormal, w.aaaNormal], ["Large text", w.aaLarge, w.aaaLarge]].map(([l, aa, aaa]) => <div key={l as string} className="rounded-xl border border-line p-3"><p className="mb-2 text-xs font-semibold text-muted">{l as string}</p><div className="flex flex-wrap gap-1.5"><Badge ok={aa as boolean} label="AA" /><Badge ok={aaa as boolean} label="AAA" /></div></div>)}</div>
              <div className="mt-3 rounded-xl border border-line p-3 text-left"><p className="mb-2 text-xs font-semibold text-muted">UI components & graphics (3:1)</p><Badge ok={w.ui} label={w.ui ? "Pass" : "Fail"} /></div></div>
            <div className="card divide-y divide-line overflow-hidden"><p className="label px-5 py-3">Where this pair works</p>{uses.map((u) => { const ok = w.ratio >= u.need, great = w.ratio >= u.aaa; return (
              <div key={u.name} className="flex items-center justify-between gap-3 px-5 py-3"><div><p className="text-sm font-medium">{u.name}</p><p className="text-xs text-muted">{u.note} · needs {u.need}:1</p></div><Badge ok={ok} label={great ? "Excellent" : ok ? "Suitable" : "Not suitable"} /></div>); })}</div>
          </div>
        </div>
      ) : (
        <div className="mt-8"><div className="mb-4 flex flex-wrap items-center gap-3"><label className="text-sm text-muted">Palette <select value={pid} onChange={(e) => setPid(e.target.value)} className="input ml-2 !w-auto">{CURATED.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>
          <div className="card overflow-x-auto p-4"><table className="w-full min-w-[520px] border-separate border-spacing-1.5 text-center text-xs"><caption className="sr-only">Contrast ratios between every pair of palette colors</caption>
            <thead><tr><th className="p-1 text-left text-muted">Text ↓ / Background →</th>{pal.colors.map((c) => <th key={c} className="p-0"><span className="block h-8 rounded-lg border border-line" style={{ background: c }} /><span className="font-mono text-[10px] text-muted">{c.slice(1)}</span></th>)}</tr></thead>
            <tbody>{pal.colors.map((fgc) => <tr key={fgc}><th className="p-0 text-left"><span className="flex items-center gap-2"><span className="h-8 w-8 rounded-lg border border-line" style={{ background: fgc }} /><span className="font-mono text-[10px] text-muted">{fgc.slice(1)}</span></span></th>
              {pal.colors.map((bgc) => { const r = contrastRatio(fgc, bgc); const same = fgc === bgc; return <td key={bgc} className="rounded-lg p-0"><button disabled={same} onClick={() => { setFg(fgc); setBg(bgc); setTab("pair"); }} className="block h-12 w-full rounded-lg border border-line text-[11px] font-semibold leading-tight transition enabled:hover:scale-[1.04] disabled:opacity-30" style={{ background: bgc, color: fgc }}>{same ? "—" : <>{r.toFixed(1)}<br /><span className="font-normal opacity-90">{r >= 7 ? "AAA" : r >= 4.5 ? "AA" : r >= 3 ? "Large" : "Fail"}</span></>}</button></td>; })}</tr>)}</tbody></table></div>
          <p className="mt-3 text-xs text-muted">Click a cell to inspect that pair. “Large” means it only passes for large text and UI elements (3:1).</p></div>)}
    </div>
  );
}
void readableOn;
