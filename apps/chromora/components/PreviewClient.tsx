"use client";
import { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Shuffle, Copy } from "lucide-react";
import { CURATED, getPalette, paletteFromHexes, type Palette } from "@/lib/palettes";
import { assignRoles, type Roles } from "@/lib/harmony";
import { normalizeHex, contrastRatio } from "@/lib/color";
import { formatPalette } from "@/lib/export";
import { useStore } from "@/lib/store";
import { TEMPLATES, makeTheme } from "./templates";
import { useCopy, useHydrated } from "./hooks";

const ROLE_KEYS = ["primary", "secondary", "accent", "background", "text"] as const;
export default function PreviewClient() {
  const sp = useSearchParams(); const copy = useCopy(); const h = useHydrated(); const favs = useStore((s) => s.favorites), custom = useStore((s) => s.custom);
  const fromUrl = useMemo(() => { const c = sp.get("c")?.split("-").map((x) => normalizeHex(x)).filter(Boolean) as string[] | undefined; if (c && c.length >= 2) return paletteFromHexes(c); const p = sp.get("p"); return p ? getPalette(p) : null; }, [sp]);
  const [pal, setPal] = useState<Palette>(fromUrl ?? getPalette("c-indigo-studio")!); const [tpl, setTpl] = useState("landing");
  const urlRoles = useMemo(() => { const r = sp.get("r")?.split("-").map((x) => normalizeHex(x)); return r && r.length === 5 && r.every(Boolean) ? ({ primary: r[0]!, secondary: r[1]!, accent: r[2]!, background: r[3]!, text: r[4]! } as Roles) : null; }, [sp]);
  const [roles, setRoles] = useState<Roles>(() => urlRoles ?? assignRoles(pal.colors));
  useEffect(() => { if (fromUrl) setPal(fromUrl); }, [fromUrl]);
  useEffect(() => setRoles(urlRoles && pal === fromUrl ? urlRoles : assignRoles(pal.colors)), [pal]); // eslint-disable-line react-hooks/exhaustive-deps
  const theme = useMemo(() => makeTheme(roles), [roles]); const T = TEMPLATES.find((t) => t.id === tpl)!;
  const favPals = useMemo(() => (h ? favs.map((id) => getPalette(id) ?? custom[id]).filter(Boolean) as Palette[] : []), [h, favs, custom]);
  const shuffle = () => { const r = [...pal.colors].sort(() => Math.random() - 0.5); const bgi = r.findIndex((c) => c === roles.background); void bgi; setRoles({ primary: r[0], secondary: r[1] ?? r[0], accent: r[2] ?? r[1] ?? r[0], background: roles.background, text: roles.text }); };
  const warn = contrastRatio(roles.text, roles.background) < 4.5;
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
      <p className="label">Live design preview</p><h1 className="h-display mt-1.5 text-4xl font-medium sm:text-5xl">See it in a real design</h1><p className="mt-3 max-w-2xl text-muted">Pick a palette, assign roles, and every template recolors instantly.</p>
      <div className="mt-8 grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-4"><p className="label mb-2">Palette</p>
            <select value={pal.id.startsWith("h-") ? "__custom" : pal.id} onChange={(e) => { const p = getPalette(e.target.value) ?? custom[e.target.value]; if (p) setPal(p); }} className="input !rounded-xl" aria-label="Choose palette">
              {pal.id.startsWith("h-") && <option value="__custom">{pal.name} (custom)</option>}
              {favPals.length > 0 && <optgroup label="Your favorites">{favPals.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>}
              <optgroup label="Curated">{CURATED.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup></select>
            <div className="mt-3 flex h-10 overflow-hidden rounded-xl border border-line">{pal.colors.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</div></div>
          <div className="card p-4"><div className="mb-2 flex items-center justify-between"><p className="label">Roles</p><button onClick={() => setRoles(assignRoles(pal.colors))} className="text-xs font-medium text-brand hover:underline">Auto</button></div>
            <div className="space-y-2">{ROLE_KEYS.map((k) => <label key={k} className="flex items-center gap-2.5 text-sm"><span className="h-7 w-7 shrink-0 rounded-lg border border-line" style={{ background: roles[k] }} /><span className="w-24 capitalize text-muted">{k}</span>
              <select value={roles[k]} onChange={(e) => setRoles({ ...roles, [k]: e.target.value })} className="input !rounded-lg !px-2 !py-1.5 font-mono text-xs" aria-label={`${k} color`}>{[...new Set([...pal.colors, roles[k]])].map((c) => <option key={c} value={c}>{c}</option>)}</select></label>)}</div>
            <div className="mt-3 flex gap-2"><button onClick={shuffle} className="btn-ghost !px-3 !py-1.5 !text-xs"><Shuffle size={13} /> Shuffle accents</button><button onClick={() => copy(formatPalette(Object.values(roles), "css-vars", pal.name).replace(/--color-/g, "--"), "role variables", roles.primary)} className="btn-ghost !px-3 !py-1.5 !text-xs"><Copy size={13} /> CSS</button></div>
            {warn && <p className="mt-3 rounded-xl bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400" role="status">Text on background is {contrastRatio(roles.text, roles.background).toFixed(2)}:1, below the 4.5:1 AA minimum.</p>}</div>
        </aside>
        <div className="min-w-0">
          <div className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Templates">{TEMPLATES.map((t) => <button key={t.id} role="tab" aria-selected={tpl === t.id} onClick={() => setTpl(t.id)} className={`chip shrink-0 !px-3.5 !py-1.5 !text-[13px] ${tpl === t.id ? "chip-on" : ""}`}>{t.name}</button>)}</div>
          <div className="overflow-hidden rounded-xl3 border border-line shadow-lift transition-colors duration-500"><T.C t={theme} /></div>
        </div>
      </div>
    </div>
  );
}
