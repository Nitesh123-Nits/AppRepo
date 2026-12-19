"use client";
import { useMemo, useState } from "react";
import { Copy, Download, Link2, FileImage, FileText, FileCode2 } from "lucide-react";
import { FORMATS, formatPalette, download, fileSafe, paletteSvg, palettePngBlob, palettePdfBlob, type ExportFormat } from "@/lib/export";
import { useStore } from "@/lib/store";
import { useCopy } from "./hooks";
import { paletteHref, colorHref, collectionHref, absolute } from "@/lib/routes";

export default function ExportPanel({ colors, name, id }: { colors: string[]; name: string; id?: string }) {
  const fmt = useStore((s) => s.exportFormat), setFmt = useStore((s) => s.setExportFormat), toast = useStore((s) => s.toast);
  const copy = useCopy(); const [busy, setBusy] = useState("");
  const code = useMemo(() => formatPalette(colors, fmt, name), [colors, fmt, name]);
  const meta = FORMATS.find((f) => f.id === fmt)!; const base = fileSafe(name);
  const run = async (kind: string, fn: () => Promise<void>) => { setBusy(kind); try { await fn(); toast(`${kind} downloaded`, colors[0]); } catch { toast(`Could not create ${kind}`); } finally { setBusy(""); } };
  const shareUrl = typeof window === "undefined" ? "" : absolute(paletteHref(id ?? "h-" + colors.map((c) => c.slice(1).toLowerCase()).join("-")));
  return (
    <div className="space-y-5">
      <div className="flex h-14 overflow-hidden rounded-xl border border-line">{colors.map((c, i) => <div key={i} className="flex-1" style={{ background: c }} />)}</div>
      <div>
        <p className="label mb-2">Code format</p>
        <div className="flex flex-wrap gap-1.5">{FORMATS.map((f) => <button key={f.id} onClick={() => setFmt(f.id as ExportFormat)} className={`chip ${fmt === f.id ? "chip-on" : ""}`}>{f.label}</button>)}</div>
        <pre className="mt-3 max-h-64 overflow-auto rounded-xl bg-sunken p-4 font-mono text-[12.5px] leading-relaxed" tabIndex={0} aria-label="Export preview">{code}</pre>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => copy(code, meta.label, colors[0])}><Copy size={15} /> Copy {meta.label}</button>
          <button className="btn-ghost" onClick={() => download(`${base}.${meta.ext}`, code, meta.mime)}><FileCode2 size={15} /> Download .{meta.ext}</button>
        </div>
      </div>
      <div>
        <p className="label mb-2">Images & documents</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" disabled={!!busy} onClick={() => run("PNG", async () => download(`${base}.png`, await palettePngBlob(colors, name)))}><FileImage size={15} /> PNG</button>
          <button className="btn-ghost" disabled={!!busy} onClick={() => run("SVG", async () => download(`${base}.svg`, paletteSvg(colors, name), "image/svg+xml"))}><FileImage size={15} /> SVG</button>
          <button className="btn-ghost" disabled={!!busy} onClick={() => run("PDF", async () => download(`${base}.pdf`, await palettePdfBlob(colors, name)))}><FileText size={15} /> {busy === "PDF" ? "Building…" : "PDF"}</button>
          <button className="btn-ghost" onClick={() => copy(shareUrl, "share link", colors[0])}><Link2 size={15} /> Copy share link</button>
        </div>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted"><Download size={12} /> Files are generated in your browser. Nothing is uploaded.</p>
    </div>
  );
}
