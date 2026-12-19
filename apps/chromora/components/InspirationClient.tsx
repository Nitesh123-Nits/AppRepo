"use client";
import Link from "next/link";
import { useState } from "react";
import { Copy, LayoutTemplate } from "lucide-react";
import { THEME_GROUPS } from "@/lib/themes";
import { formatPalette } from "@/lib/export";
import { readableOn } from "@/lib/color";
import { useCopy } from "./hooks";

const ROLE_LABELS = ["Primary", "Secondary", "Accent", "Background", "Text"];
export default function InspirationClient() {
  const copy = useCopy(); const [g, setG] = useState("website"); const group = THEME_GROUPS.find((x) => x.id === g)!;
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6">
      <p className="label">Theme collections</p><h1 className="h-display mt-1.5 text-4xl font-medium sm:text-5xl">Inspiration, ready to ship</h1><p className="mt-3 max-w-2xl text-muted">Every theme is a complete system: primary, secondary, accent, background and text. Copy the variables or open it in a live design.</p>
      <div className="mt-6 flex flex-wrap items-center gap-2">{THEME_GROUPS.map((x) => <button key={x.id} onClick={() => setG(x.id)} className={`chip !px-4 !py-1.5 !text-[13px] ${g === x.id ? "chip-on" : ""}`}>{x.title}</button>)}<Link href="/trending" className="ml-auto text-sm font-medium text-brand hover:underline">See trending palettes →</Link></div>
      <p className="mb-5 mt-4 text-sm text-muted">{group.blurb}</p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{group.themes.map((t) => { const [p, s, a, b, tx] = t.roles; const css = formatPalette([p, s, a, b, tx], "css-vars"); return (
        <article key={t.name} className="card group overflow-hidden transition hover:-translate-y-1 hover:shadow-lift">
          <div className="relative h-44 overflow-hidden" style={{ background: b, color: tx }}>
            <div className="absolute inset-0 p-4"><div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full" style={{ background: p }} /><span className="h-1.5 w-12 rounded-full" style={{ background: tx, opacity: 0.25 }} /></div>
              <p className="mt-4 max-w-[70%] text-2xl font-bold leading-tight tracking-tight">{t.name}</p><span className="mt-3 inline-block rounded-full px-3 py-1 text-[11px] font-semibold" style={{ background: p, color: readableOn(p) }}>Primary action</span><span className="ml-1.5 inline-block rounded-full px-3 py-1 text-[11px] font-semibold" style={{ background: a, color: readableOn(a) }}>Accent</span></div>
            <div className="absolute -bottom-6 -right-6 h-28 w-28 rounded-full" style={{ background: s }} /></div>
          <div className="flex">{t.roles.map((c, i) => <button key={i} onClick={() => copy(c, ROLE_LABELS[i], c)} className="group/s relative h-12 flex-1" style={{ background: c, color: readableOn(c) }} aria-label={`Copy ${ROLE_LABELS[i]} ${c}`}><span className="absolute inset-0 grid place-items-center text-[10px] font-semibold opacity-0 transition group-hover/s:opacity-100">{ROLE_LABELS[i].slice(0, 4)}</span></button>)}</div>
          <div className="p-4"><h2 className="font-semibold">{t.name}</h2><p className="mt-0.5 text-sm text-muted">{t.blurb}</p>
            <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => copy(css, "CSS variables", p)} className="btn-ghost !px-3 !py-1.5 !text-xs"><Copy size={13} /> CSS</button>
              <Link href={`/preview?c=${[p, s, a, b, tx].map((c) => c.slice(1).toLowerCase()).join("-")}&r=${[p, s, a, b, tx].map((c) => c.slice(1).toLowerCase()).join("-")}`} className="btn-ghost !px-3 !py-1.5 !text-xs"><LayoutTemplate size={13} /> Preview</Link>
              <Link href={`/generate?c=${[p, s, a, b, tx].map((c) => c.slice(1).toLowerCase()).join("-")}`} className="btn-ghost !px-3 !py-1.5 !text-xs">Remix</Link></div></div>
        </article>); })}</div>
    </div>
  );
}
