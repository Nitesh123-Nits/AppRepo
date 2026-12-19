"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Share2, Download, FileJson, ArrowLeft, Copy } from "lucide-react";
import { useStore } from "@/lib/store";
import { PaletteCard } from "./PaletteCard";
import { resolvePalette } from "./CollectionsClient";
import { useCopy, useHydrated } from "./hooks";
import { download, fileSafe, formatPalette } from "@/lib/export";
import { normalizeHex } from "@/lib/color";
import type { Palette } from "@/lib/palettes";
import { getPalette } from "@/lib/palettes";
import { paletteHref, colorHref, collectionHref, absolute } from "@/lib/routes";

export const encodeShare = (name: string, ids: string[], colors: string[]) => { const j = JSON.stringify({ n: name, p: ids.filter((i) => /^(c|g|h)-/.test(i)), c: colors.map((c) => c.slice(1)) }); return "s-" + btoa(unescape(encodeURIComponent(j))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
export const decodeShare = (id: string): { n: string; p: string[]; c: string[] } | null => { try { const b = id.slice(2).replace(/-/g, "+").replace(/_/g, "/"); const j = JSON.parse(decodeURIComponent(escape(atob(b + "=".repeat((4 - (b.length % 4)) % 4))))); return { n: String(j.n).slice(0, 80), p: (j.p as string[]).filter((x) => typeof x === "string").slice(0, 200), c: (j.c as string[]).map((x) => normalizeHex(x)).filter(Boolean) as string[] }; } catch { return null; } };

export default function CollectionDetail({ id }: { id: string }) {
  const h = useHydrated(); const router = useRouter(); const copy = useCopy(); const store = useStore();
  const shared = id.startsWith("s-") ? decodeShare(id) : null; const local = store.collections.find((c) => c.id === id);
  const data = shared ? { name: shared.n, ids: shared.p, colors: shared.c } : local ? { name: local.name, ids: local.paletteIds, colors: local.colors } : null;
  const pals = useMemo(() => (data ? (data.ids.map((pid) => (h ? resolvePalette(pid, store.custom) : getPalette(pid))).filter(Boolean) as Palette[]) : []), [data?.ids.join(), h, store.custom]); // eslint-disable-line
  if (!h) return <div className="mx-auto max-w-[1320px] px-6 py-16"><div className="skeleton h-40 rounded-3xl" /></div>;
  if (!data) return <div className="mx-auto max-w-lg px-6 py-28 text-center"><h1 className="h-display text-3xl">Collection not found</h1><p className="mt-2 text-muted">It may live in another browser, or the link was cut off.</p><Link href="/collections" className="btn-primary mt-6">Back to collections</Link></div>;
  const share = () => copy(absolute(collectionHref(encodeShare(data.name, data.ids, data.colors))), "public link", pals[0]?.colors[0]);
  const exportJson = () => download(`${fileSafe(data.name)}.json`, JSON.stringify({ name: data.name, palettes: pals.map((p) => ({ name: p.name, colors: p.colors })), colors: data.colors }, null, 2), "application/json");
  const exportCss = () => download(`${fileSafe(data.name)}.css`, pals.map((p) => `/* ${p.name} */\n${formatPalette(p.colors, "css-vars", p.name).replace(":root", `.${fileSafe(p.name)}`)}`).join("\n\n"), "text/css");
  const saveCopy = () => { const nid = store.importCollection({ id: "", name: data.name, paletteIds: data.ids, colors: data.colors }); store.toast("Saved to your collections"); router.push(collectionHref(nid)); };
  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6">
      <Link href="/collections" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={14} /> Collections</Link>
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="label">{shared ? "Shared collection" : "Collection"}</p><h1 className="h-display mt-1.5 text-4xl font-medium sm:text-5xl">{data.name}</h1><p className="mt-2 text-sm text-muted">{pals.length} palettes{data.colors.length ? ` · ${data.colors.length} colors` : ""}</p></div>
        <div className="flex flex-wrap gap-2">{shared ? <button onClick={saveCopy} className="btn-brand">Save a copy</button> : <button onClick={share} className="btn-brand"><Share2 size={15} /> Copy public link</button>}<button onClick={exportJson} className="btn-ghost"><FileJson size={15} /> JSON</button><button onClick={exportCss} className="btn-ghost"><Download size={15} /> CSS</button></div></div>
      {data.colors.length > 0 && <div className="mt-8 flex flex-wrap gap-2">{data.colors.map((c) => <button key={c} onClick={() => copy(c, c, c)} className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-xs hover:bg-sunken"><span className="h-6 w-6 rounded-full border border-line" style={{ background: c }} /><span className="font-mono">{c}</span></button>)}</div>}
      {pals.length === 0 ? <div className="card mt-8 px-6 py-14 text-center text-sm text-muted">Nothing here yet. Use the folder icon on a palette card to add it.</div> : <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{pals.map((p) => <div key={p.id}><PaletteCard palette={p} />{!shared && local && <button onClick={() => store.toggleInCollection(local.id, p.id)} className="mt-2 px-1 text-xs text-muted hover:text-red-500">Remove from collection</button>}</div>)}</div>}
      {shared && <p className="mt-8 flex items-center gap-1.5 text-xs text-muted"><Copy size={12} /> This view is read-only and rebuilt from the link itself.</p>}
    </div>
  );
}
