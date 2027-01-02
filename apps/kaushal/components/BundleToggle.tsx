"use client";
import { Check, Download, Plus } from "lucide-react";
import { toggleInBundle, useCatalog, useStore } from "@/lib/client";

export function BundleToggle({ slug, title, wide = false }: { slug: string; title: string; wide?: boolean }) {
  const on = useStore().bundle.includes(slug), Icon = on ? Check : Plus;
  return <button type="button" aria-pressed={on} onClick={() => toggleInBundle(slug)} className={`btn ${wide ? "" : "btn-small"} ${on ? "!border-ink !bg-ink !text-bg" : ""}`}>
    <Icon size={18} aria-hidden /><span className={wide ? "" : "sr-only sm:not-sr-only"}>{on ? "In bundle" : "Add"}</span>{!wide && <span className="sr-only">: {title}</span>}</button>;
}
/** Shown only when a server has counted real downloads. */
export function Downloads({ slug }: { slug: string }) {
  const n = useCatalog().data?.stats[slug]?.downloads;
  return n ? <span className="inline-flex items-center gap-1 text-sm text-mute"><Download size={14} aria-hidden />{n.toLocaleString("en-IN")}<span className="sr-only"> downloads</span></span> : null;
}
