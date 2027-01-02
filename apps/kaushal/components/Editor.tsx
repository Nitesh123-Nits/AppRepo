"use client";
import { AlertTriangle, CheckCircle2, CircleX, Download, FilePlus2, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { api, ApiError, loadPackage, message, save, useCatalog, useServer, useStore } from "@/lib/client";
import { LEVELS, REPO } from "@/lib/site";
import { frontmatter, review, SECTIONS, template } from "@/lib/standard";
import type { CatalogEntry, Level, PackageFile } from "@/lib/types";
import { CopyButton } from "./Install";

export interface Draft { slug: string; title: string; summary: string; level: Level; categories: string[]; technologies: string[]; domains: string[]; tags: string[]; related: string[]; requires: string[]; conflicts: string[]; securityFocused: boolean; license: string; version: string; changelog: string; format?: string; files: PackageFile[] }
const BLANK: Draft = { slug: "", title: "", summary: "", level: "intermediate", categories: [], technologies: [], domains: [], tags: [], related: [], requires: [], conflicts: [], securityFocused: false, license: "MIT", version: "1.0.0", changelog: "First release.", files: [] };
const KEY = "kaushal-draft";
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
const nextVersion = (v: string) => v.replace(/^(\d+)\.(\d+)\.\d+$/, (_, a: string, b: string) => `${a}.${Number(b) + 1}.0`);
export const draftFrom = (s: CatalogEntry, files: PackageFile[], version: string): Draft => ({ slug: s.slug, title: s.title, summary: s.summary, level: s.level, categories: s.categories, technologies: s.technologies, domains: s.domains, tags: s.tags, related: s.related, requires: s.requires, conflicts: s.conflicts, securityFocused: s.securityFocused, license: s.license, version, changelog: "", format: s.format, files: files.filter((f) => !["LICENSE", "CHANGELOG.md", "templates/review-checklist.md"].includes(f.path)) });

function Picks({ label, options, value, max, onChange }: { label: string; options: [string, string][]; value: string[]; max: number; onChange: (v: string[]) => void }) {
  const id = useId();
  return <div><label htmlFor={id} className="block text-sm font-semibold">{label}</label><select id={id} className="field mt-1" value="" disabled={value.length >= max} onChange={(e) => e.target.value && onChange([...value, e.target.value])}><option value="">{value.length >= max ? `At most ${max}` : "Add…"}</option>{options.filter(([v]) => !value.includes(v)).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
    {value.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{value.map((v) => <button key={v} type="button" className="pill" aria-pressed onClick={() => onChange(value.filter((x) => x !== v))}>{options.find(([o]) => o === v)?.[1] ?? v}<span aria-hidden>×</span><span className="sr-only">remove</span></button>)}</div>}</div>;
}
/** A complete brief for any model: what to write, in which form, and what will be refused. */
const brief = (d: Draft) => `Write an engineering skill for AI coding agents and developers.

Topic: ${d.title || "<topic>"}
Id (folder name and "name" in the frontmatter): ${d.slug || "<id>"}
What it is for: ${d.summary || "<one sentence>"}

Return one Markdown file, SKILL.md. Start with YAML frontmatter that has name, description (80 to 1,024 characters, says what the skill does, then "Use when …" with words that should trigger it) and license: MIT. Then a "# " title, and these "## " sections in exactly this order:

${SECTIONS.map((s, i) => `${i + 1}. ${s.title}${s.minItems ? ` (at least ${s.minItems} ${s.title === "Mandatory engineering rules" ? "numbered rules" : s.title === "Implementation checklist" ? "items as - [ ]" : "bullet points"})` : ""}: ${s.hint}`).join("\n")}

Quality rules:
- Each rule must be checkable in a code review. Name the setting, number, annotation or query, and give the reason when it is not obvious.
- Never write advice such as "follow best practices", "handle errors properly" or "make it scalable".
- State versions when behaviour depends on them. If you are not sure that an API exists, say so instead of guessing.
- Put example code into separate files under examples/ and link them from the Code examples section. The code must compile.
- Link only primary sources, with https.
- Keep the file below 500 lines.`;

export function Editor({ admin = false, initial, submissionId, onDone }: { admin?: boolean; initial?: Draft; submissionId?: number; onDone?: () => void }) {
  const params = useSearchParams(), base = admin ? null : params.get("skill"), revise = submissionId ?? (admin ? null : Number(params.get("submission")) || null);
  const [d, setD] = useState<Draft>(initial ?? BLANK), [ready, setReady] = useState(!!initial), [current, setCurrent] = useState("SKILL.md"), [note, setNote] = useState<{ bad: boolean; text: string; list: string[] } | null>(null), [busy, setBusy] = useState(false), [trust, setTrust] = useState("official"), [preview, setPreview] = useState("");
  const { data } = useCatalog(), server = useServer(), { session } = useStore(), zip = useRef<HTMLInputElement>(null), touched = useRef(!!initial);
  const set = (c: Partial<Draft>) => setD((x) => ({ ...x, ...c }));
  const say = (text: string, bad = false, list: string[] = []) => setNote({ text, bad, list });

  useEffect(() => {
    if (ready || !data) return;
    const done = (x?: Draft) => { if (x) { setD(x); touched.current = true; } setReady(true); };
    if (revise) { api<{ draft: Draft }>(`/me/submissions/${revise}`).then((r) => done(r.draft), (e: unknown) => { say(message(e), true); done(); }); return; }
    if (base) { const s = data.skills.find((x) => x.slug === base); if (!s) { say("This skill was not found.", true); return done(); } loadPackage(s.slug, s.version).then((p) => done(draftFrom(s, p.files, nextVersion(s.version))), (e: unknown) => { say(message(e), true); done(); }); return; }
    let saved: Draft | undefined; if (!admin) try { const raw = localStorage.getItem(KEY); if (raw) saved = { ...BLANK, ...(JSON.parse(raw) as Draft) }; } catch { /* start with an empty draft */ }
    done(saved);
  }, [ready, data, base, revise, admin]);
  useEffect(() => { if (!ready || admin || base || revise) return; const t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* too large or blocked: the person can still download */ } }, 500); return () => clearTimeout(t); }, [d, ready, admin, base, revise]);

  const files = useMemo(() => (d.files.length ? d.files : [{ path: "SKILL.md", content: "" }]), [d.files]), file = files.find((f) => f.path === current) ?? files[0]!;
  const report = useMemo(() => review(d.slug, files, d.format === "domain-pack" ? "domain-pack" : "standard"), [d.slug, d.format, files]);
  useEffect(() => { if (!file.path.endsWith(".md")) { setPreview(""); return; } const t = setTimeout(() => void import("@/lib/markdown").then((m) => setPreview(m.renderMarkdown(frontmatter(file.content).body).html)), 250); return () => clearTimeout(t); }, [file]);
  const missing = [!d.title && "a title", !d.slug && "an id", !d.summary && "a summary", !d.categories.length && "a category", !d.tags.length && "a tag", !/^\d+\.\d+\.\d+$/.test(d.version) && "a version like 1.0.0", !d.changelog && "a note on what changed"].filter(Boolean) as string[];
  const write = (content: string) => set({ files: files.map((f) => (f.path === file.path ? { ...f, content } : f)) });
  const start = () => { set({ files: [{ path: "SKILL.md", content: template(d.slug, d.title, `${d.summary} Use when …`) }, ...files.filter((f) => f.path !== "SKILL.md")] }); setCurrent("SKILL.md"); };
  const addFile = () => { const path = prompt("File name, for example examples/OrderService.java", "examples/")?.trim(); if (!path || path.endsWith("/")) return; if (files.some((f) => f.path === path)) { setCurrent(path); return; } set({ files: [...files, { path, content: "" }] }); setCurrent(path); };
  const readZip = async (f: File | undefined) => {
    if (!f) return; if (f.size > 2_000_000) return say("The ZIP is larger than 2 MB.", true);
    try {
      const { readPackageZip } = await import("@/lib/zip"), got = readPackageZip(new Uint8Array(await f.arrayBuffer())), meta = frontmatter(got.find((x) => x.path === "SKILL.md")!.content);
      set({ files: got, slug: d.slug || meta.fields.name || "", title: d.title || /^# (.+)$/m.exec(meta.body)?.[1] || "" }); touched.current = true; setCurrent("SKILL.md"); say(`${got.length} files read from ${f.name}.`);
    } catch (e) { say(message(e), true); }
  };
  const download = async () => { const { zipPackages } = await import("@/lib/zip"); try { await save(`${d.slug || "skill"}-${d.version}.zip`, zipPackages([{ slug: d.slug || "skill", version: d.version, files }])); } catch (e) { say(message(e), true); } };
  const submit = async () => {
    setBusy(true); setNote(null);
    try {
      const draft = { ...d, files };
      if (admin) await api("/admin/skills", { method: "POST", body: { draft, trust } }); else await api(revise ? `/me/submissions/${revise}` : "/me/submissions", { method: revise ? "PUT" : "POST", body: draft });
      if (!base && !revise && !admin) { try { localStorage.removeItem(KEY); } catch { /* nothing to remove */ } }
      say(admin ? "Published." : "Sent for review. You can follow it on your account page."); onDone?.();
    } catch (e) { say(message(e), true, e instanceof ApiError ? e.findings : []); }
    setBusy(false);
  };
  if (!data || !ready) return <p role="status" className="text-mute">Loading the editor…</p>;
  const t = data.taxonomy, errors = report.findings.filter((f) => f.level === "error").length, others = data.skills.filter((s) => s.slug !== d.slug).map((s) => [s.slug, s.title] as [string, string]);
  return (
    <div className="space-y-12">
      {note && <div role="alert" className={`notice ${note.bad ? "notice-bad" : ""}`}><p>{note.text}</p>{note.list.length > 0 && <ul className="mt-1 list-disc pl-5">{note.list.map((x) => <li key={x}>{x}</li>)}</ul>}</div>}
      <section><h2 className="text-2xl">About the skill</h2><div className="mt-4 grid gap-5 md:grid-cols-2">
        <label className="block text-sm font-semibold">Title<input className="field mt-1 font-normal" maxLength={100} value={d.title} placeholder="GraphQL API Design" onChange={(e) => set({ title: e.target.value, ...(touched.current ? {} : { slug: slugify(e.target.value) }) })} /></label>
        <label className="block text-sm font-semibold">Id, also the folder name<input className="field mt-1 font-mono font-normal" maxLength={64} value={d.slug} disabled={!!base || !!revise} placeholder="graphql-api-design" onChange={(e) => { touched.current = true; set({ slug: e.target.value.toLowerCase() }); }} /></label>
        <label className="block text-sm font-semibold md:col-span-2">Summary, one sentence<input className="field mt-1 font-normal" maxLength={180} value={d.summary} onChange={(e) => set({ summary: e.target.value })} /></label>
        <Picks label="Categories" max={4} value={d.categories} onChange={(categories) => set({ categories })} options={t.categories.flatMap((c) => c.children.map((k) => [`${c.slug}/${k.slug}`, `${c.name}: ${k.name}`] as [string, string]))} />
        <Picks label="Technologies" max={8} value={d.technologies} onChange={(technologies) => set({ technologies })} options={t.technologies.map((x) => [x.slug, x.name])} />
        <Picks label="Industries, if it is specific" max={4} value={d.domains} onChange={(domains) => set({ domains })} options={t.domains.map((x) => [x.slug, x.name])} />
        <label className="block text-sm font-semibold">Tags, separated by commas<TagInput value={d.tags} onChange={(tags) => set({ tags })} /></label>
        <Picks label="Builds on these skills" max={12} value={d.requires} onChange={(requires) => set({ requires })} options={others} />
        <Picks label="Goes well with" max={12} value={d.related} onChange={(related) => set({ related })} options={others} />
        <label className="block text-sm font-semibold">Level<select className="field mt-1 font-normal" value={d.level} onChange={(e) => set({ level: e.target.value as Level })}>{Object.entries(LEVELS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label className="block text-sm font-semibold">License<select className="field mt-1 font-normal" value={d.license} onChange={(e) => set({ license: e.target.value })}>{["MIT", "Apache-2.0", "CC-BY-4.0", "CC0-1.0", "BSD-3-Clause"].map((l) => <option key={l}>{l}</option>)}</select></label>
        <label className="block text-sm font-semibold">Version<input className="field mt-1 font-mono font-normal" value={d.version} maxLength={17} onChange={(e) => set({ version: e.target.value.trim() })} /></label>
        <label className="block text-sm font-semibold">What changed in this version<input className="field mt-1 font-normal" maxLength={2000} value={d.changelog} onChange={(e) => set({ changelog: e.target.value })} /></label>
        <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" className="size-4.5 accent-mark" checked={d.securityFocused} onChange={(e) => set({ securityFocused: e.target.checked })} />Security-focused</label>
      </div></section>

      <section><h2 className="text-2xl">Content</h2>
        <p className="mt-1 max-w-2xl text-mute">Start from the 18 sections of <Link className="link" href="/docs/standard/">the standard</Link>, load a ZIP, or give the brief to an AI model and check what it returns.</p>
        <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn btn-small" disabled={!d.title || !d.slug} onClick={() => { if (!files[0]!.content || confirm("Replace the current SKILL.md?")) start(); }}>Insert template</button>
          <button type="button" className="btn btn-small" onClick={() => zip.current?.click()}><Upload size={16} aria-hidden />Load a ZIP</button><input ref={zip} type="file" accept=".zip,application/zip" className="sr-only" tabIndex={-1} aria-label="Skill package as ZIP" onChange={(e) => { void readZip(e.target.files?.[0]); e.target.value = ""; }} />
          <CopyButton text={brief(d)} label="Copy brief for an AI model" /></div>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Files">{files.map((f) => <button key={f.path} type="button" className="pill font-mono !text-[.8125rem]" aria-pressed={f.path === file.path} onClick={() => setCurrent(f.path)}>{f.path}</button>)}<button type="button" className="pill" onClick={addFile}><FilePlus2 size={16} aria-hidden />Add file</button>{file.path !== "SKILL.md" && <button type="button" className="pill" onClick={() => { set({ files: files.filter((f) => f.path !== file.path) }); setCurrent("SKILL.md"); }}><Trash2 size={16} aria-hidden />Delete {file.path.split("/").pop()}</button>}</div>
        <div className="mt-3 grid gap-5 lg:grid-cols-2"><textarea aria-label={file.path} spellCheck={file.path.endsWith(".md")} className="field h-[65vh] min-h-96 resize-y font-mono !text-[.8125rem]" value={file.content} onChange={(e) => write(e.target.value)} />
          {preview && <div className="h-[65vh] min-h-96 overflow-y-auto rounded-lg border border-line p-5" tabIndex={0} aria-label="Preview"><div className="doc" dangerouslySetInnerHTML={{ __html: preview }} /></div>}</div>
      </section>

      <section><div className="flex flex-wrap items-center gap-3"><h2 className="text-2xl">Check</h2><p role="status" className="inline-flex items-center gap-1.5 font-semibold">{report.passed ? <><CheckCircle2 size={20} className="text-good" aria-hidden />Meets the standard</> : <><CircleX size={20} className="text-bad" aria-hidden />{errors} {errors === 1 ? "problem" : "problems"} to fix</>}<span className="font-normal text-mute">({report.score} of 100)</span></p></div>
        {report.findings.length > 0 && <ul className="mt-3 max-w-3xl">{report.findings.slice(0, 25).map((f, i) => <li key={i} className="flex gap-2.5 border-t border-line py-2">{f.level === "error" ? <CircleX size={18} className="mt-1 shrink-0 text-bad" aria-label="Problem" /> : <AlertTriangle size={18} className="mt-1 shrink-0 text-mute" aria-label="Advice" />}{f.message}</li>)}</ul>}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {admin && <label className="flex items-center gap-2 text-sm">Publish as<select className="field !w-auto" value={trust} onChange={(e) => setTrust(e.target.value)}><option value="official">Official</option><option value="reviewed">Reviewed</option><option value="community">Community</option></select></label>}
          {(admin || (server && session)) && <button type="button" className="btn btn-main" disabled={busy || !report.passed || missing.length > 0} onClick={() => void submit()}>{busy ? "Sending…" : admin ? "Publish" : revise ? "Send the new revision" : "Send for review"}</button>}
          <button type="button" className={`btn ${server && session ? "" : "btn-main"}`} disabled={!files[0]!.content} onClick={() => void download()}><Download size={18} aria-hidden />Download package</button>
        </div>
        {missing.length > 0 && <p className="mt-3 text-mute">Still needed above: {missing.join(", ")}.</p>}
        {!admin && !server && <p className="notice mt-4 max-w-3xl">This copy of Kaushal has no community server, so nothing can be sent from here. Download the package and <a className="link" href={`${REPO}/issues/new?title=${encodeURIComponent(`Kaushal: new skill ${d.slug}`)}`} target="_blank" rel="noopener noreferrer">attach it to an issue on GitHub</a>.</p>}
        {!admin && server && !session && <p className="notice mt-4 max-w-3xl"><Link className="link" href="/profile/">Sign in</Link> to send the skill for review. Your draft stays in this browser.</p>}
      </section>
    </div>
  );
}
function TagInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join(", ")), parse = (s: string) => [...new Set(s.split(",").map(slugify).filter(Boolean))].slice(0, 15);
  useEffect(() => { setText((x) => (parse(x).join() === value.join() ? x : value.join(", "))); }, [value.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return <input className="field mt-1 font-normal" value={text} placeholder="graphql, schema, api-design" onChange={(e) => { setText(e.target.value); onChange(parse(e.target.value)); }} />;
}
