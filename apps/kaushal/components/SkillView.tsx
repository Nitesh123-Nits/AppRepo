"use client";
import { Download, ExternalLink, Flag } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { api, apiUrl, downloadSkills, loadPackage, message, native, save, useCatalog, useServer } from "@/lib/client";
import { AGENTS, BASE, REPO, SITE, formatDate, kb, packagePath, zipPath } from "@/lib/site";
import type { CatalogEntry, PackageFile, Taxonomy, VersionInfo } from "@/lib/types";
import { BundleToggle, Downloads } from "./BundleToggle";
import { CopyButton, Install } from "./Install";
import { Reviews } from "./Reviews";
import { LevelMark, SkillRow, Stars, techNames, TrustBadge } from "./ui";

interface Props { skill: CatalogEntry; version: string; versions: VersionInfo[]; paths: string[]; headings: { id: string; text: string }[]; related: CatalogEntry[]; taxonomy: Taxonomy; builtIn: boolean; children: ReactNode }
const TABS = ["Guide", "Files", "Versions", "Reviews"] as const;
type Tab = (typeof TABS)[number];

function Files({ slug, version, paths, selected, onSelect }: { slug: string; version: string; paths: string[]; selected: string; onSelect: (p: string) => void }) {
  const [files, setFiles] = useState<PackageFile[] | null>(null), [html, setHtml] = useState(""), [formatted, setFormatted] = useState(true), [error, setError] = useState("");
  useEffect(() => { let live = true; loadPackage(slug, version).then((p) => live && setFiles(p.files), (e: unknown) => live && setError(message(e))); return () => { live = false; }; }, [slug, version]);
  const file = files?.find((f) => f.path === selected), markdown = selected.endsWith(".md"), view = markdown && formatted;
  useEffect(() => { if (!file) return; let live = true; setHtml(""); void Promise.all([import("@/lib/markdown"), import("@/lib/zip"), import("@/lib/standard")]).then(([m, z, s]) => {
    if (!live) return;
    if (!view) { setHtml(m.highlight(file.content, z.languageOf(file.path))); return; }
    // Links between the files of a package open here. Ids are dropped, because the Guide tab has the same ones.
    const link = (to: string) => { const target = new URL(to, `http://x/${file.path}`).pathname.slice(1); return paths.includes(target) ? `#file:${target}` : null; };
    setHtml(m.renderMarkdown(s.frontmatter(file.content).body, link).html.replace(/(<h[1-6]) id="[^"]*"/g, "$1"));
  }); return () => { live = false; }; }, [file, view, paths]);
  return (
    <div className="grid gap-5 grid-cols-[minmax(0,1fr)] md:grid-cols-[15rem_minmax(0,1fr)]">
      <ul className="font-mono text-[.8125rem]">{paths.map((p) => <li key={p}><button type="button" aria-current={p === selected ? "true" : undefined} onClick={() => { onSelect(p); if (innerWidth < 768) document.getElementById("file")?.scrollIntoView(); }} className={`block min-h-9 w-full break-all rounded px-2 py-1.5 text-left ${p === selected ? "bg-ink text-bg" : "hover:bg-panel"}`}>{p}</button></li>)}</ul>
      <div id="file" className="min-w-0 scroll-mt-32">{error ? <p role="alert" className="notice notice-bad">{error}</p> : !file ? <p role="status" className="text-mute">Loading the file…</p> : <>
        <div className="mb-3 flex flex-wrap items-center gap-2">{markdown && <div role="group" aria-label="View" className="mr-2 flex gap-1"><button type="button" className="pill" aria-pressed={formatted} onClick={() => setFormatted(true)}>Formatted</button><button type="button" className="pill" aria-pressed={!formatted} onClick={() => setFormatted(false)}>Source</button></div>}<CopyButton text={file.content} label="Copy file" /><button type="button" className="btn btn-small" onClick={() => void save(file.path.split("/").pop()!, file.content)}><Download size={16} aria-hidden />Download file</button></div>
        {view ? <article className="doc doc-file rounded-lg border border-line p-4 sm:p-6" aria-label={file.path} dangerouslySetInnerHTML={{ __html: html }} onClick={(e) => { const to = (e.target as HTMLElement).closest("a")?.getAttribute("href"); if (to?.startsWith("#file:")) { e.preventDefault(); onSelect(to.slice(6)); } }} />
          : <pre className="code max-h-[75vh]" tabIndex={0} aria-label={file.path}><code dangerouslySetInnerHTML={{ __html: html }} /></pre>}</>}</div>
    </div>
  );
}
function Report({ slug }: { slug: string }) {
  const [state, set] = useState(""), [open, setOpen] = useState(false), server = useServer();
  if (!server) return <a className="inline-flex items-center gap-2 text-sm text-mute hover:text-ink hover:underline" href={`${REPO}/issues/new?title=${encodeURIComponent(`Kaushal: problem in ${slug}`)}`} target="_blank" rel="noopener noreferrer"><Flag size={16} aria-hidden />Report a mistake on GitHub</a>;
  if (!open) return <button type="button" className="inline-flex items-center gap-2 text-sm text-mute hover:text-ink hover:underline" onClick={() => setOpen(true)}><Flag size={16} aria-hidden />Report a mistake</button>;
  return <form className="space-y-3 rounded-lg border border-line p-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); api(`/skills/${slug}/reports`, { method: "POST", body: { reason: f.get("reason"), details: f.get("details") } }).then(() => set("Thank you. A moderator will look at it."), (x: unknown) => set(message(x))); }}>
    <label className="block text-sm font-semibold">What is wrong?<select name="reason" className="field mt-1"><option value="OUTDATED">Outdated</option><option value="INCORRECT">Technically wrong</option><option value="INSECURE">Insecure advice</option><option value="LICENSE">License problem</option><option value="SPAM">Spam</option><option value="OTHER">Something else</option></select></label>
    <label className="block text-sm font-semibold">Details<textarea name="details" required maxLength={2000} rows={3} className="field mt-1" placeholder="Which rule or line, and what is correct?" /></label>
    <button className="btn btn-small">Send report</button>{state && <p role="status" className="text-sm">{state}</p>}</form>;
}

export function SkillView({ skill, version, versions, paths, headings, related, taxonomy, builtIn, children }: Props) {
  const [tab, setTab] = useState<Tab>("Guide"), [file, setFile] = useState("SKILL.md"), [busy, setBusy] = useState(false), [error, setError] = useState(""), { data } = useCatalog();
  const stat = data?.stats[skill.slug], live = data?.skills.find((s) => s.slug === skill.slug), moved = builtIn && live && live.version !== skill.version;
  const show = (t: Tab) => { setTab(t); };
  const openFile = (p: string) => { setFile(p); setTab("Files"); document.getElementById("content")?.scrollIntoView(); };
  const download = async () => { setBusy(true); setError(""); try { await downloadSkills(`${skill.slug}-${version}`, [{ slug: skill.slug, version }]); } catch (e) { setError(message(e)); } setBusy(false); };
  const address = builtIn ? SITE + zipPath(skill.slug, version) : `${apiUrl()}/api/v1/skills/${skill.slug}/package.zip?version=${version}`;
  const raw = builtIn ? BASE + packagePath(skill.slug, version, "SKILL.md") : `${apiUrl()}/api/v1/skills/${skill.slug}/raw?version=${version}`;
  const text = async () => (await loadPackage(skill.slug, version)).files.find((f) => f.path === "SKILL.md")!.content;
  const cats = skill.categories.map((c) => { const [a, b] = c.split("/"), top = taxonomy.categories.find((x) => x.slug === a); return { href: `/categories/${a}/`, name: top?.children.find((k) => k.slug === b)?.name ?? c }; });
  const fact = (k: string, v: ReactNode) => <div className="flex justify-between gap-4 border-b border-line py-2"><dt className="text-mute">{k}</dt><dd className="text-right font-medium">{v}</dd></div>;
  return (
    <div className="wrap">
      <header className="pb-6 pt-8 sm:pt-12">
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-mute"><Link href="/explore/" className="hover:underline">Skills</Link> / <Link href={cats[0]?.href ?? "/categories/"} className="hover:underline">{cats[0]?.name}</Link></nav>
        <h1 className="max-w-4xl text-3xl sm:text-5xl">{skill.title}</h1>
        <p className="mt-3 max-w-3xl text-lg text-mute">{skill.summary}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2"><TrustBadge trust={skill.trust} /><LevelMark level={skill.level} /><Downloads slug={skill.slug} />{stat?.rating && <span className="inline-flex items-center gap-1.5 text-sm"><Stars value={stat.rating} />{stat.rating} ({stat.ratings})</span>}</div>
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" className="btn btn-main" disabled={busy} onClick={() => void download()}><Download size={18} aria-hidden />{busy ? "Packing…" : "Download skill"}</button>
          <BundleToggle slug={skill.slug} title={skill.title} wide />
          <CopyButton text={text} label="Copy skill" className="btn" />
          <a className="btn" href={raw} target={native() ? undefined : "_blank"} rel="noopener noreferrer">Raw Markdown<ExternalLink size={16} aria-hidden /></a>
        </div>
        {error && <p role="alert" className="notice notice-bad mt-4">{error}</p>}
        {moved && <p className="notice mt-4">Version {live.version} is available. <Link className="link" href={`/skill/?slug=${skill.slug}`}>Open it</Link></p>}
      </header>
      <div id="content" className="scroll-mt-16" />
      <div role="tablist" aria-label="Skill" className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-30 flex gap-1 overflow-x-auto border-b border-line bg-bg" onKeyDown={(e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { const t = TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length]!; show(t); document.getElementById(`tab-${t}`)?.focus(); } }}>
        {TABS.map((t) => <button key={t} id={`tab-${t}`} role="tab" type="button" aria-selected={t === tab} aria-controls="panel" tabIndex={t === tab ? 0 : -1} onClick={() => show(t)} className={`min-h-12 whitespace-nowrap px-3 font-semibold sm:px-4 ${t === tab ? "shadow-[inset_0_-3px_0_var(--mark)]" : "text-mute hover:text-ink"}`}>{t}{t === "Files" ? ` ${paths.length}` : t === "Versions" ? ` ${versions.length}` : ""}</button>)}
      </div>
      <div className="grid gap-x-12 gap-y-10 pt-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="min-w-0">
          <div hidden={tab !== "Guide"} onClick={(e) => { const a = (e.target as HTMLElement).closest("a"), p = a?.getAttribute("href"); if (p?.startsWith("#file:")) { e.preventDefault(); openFile(p.slice(6)); } }}>{children}</div>
          {tab === "Files" && <Files slug={skill.slug} version={version} paths={paths} selected={file} onSelect={setFile} />}
          {tab === "Versions" && <ol className="max-w-2xl">{versions.map((v) => <li key={v.version} className="border-b border-line py-4"><div className="flex flex-wrap items-center gap-3"><h2 className="font-mono text-lg">{v.version}</h2><span className="text-mute">{formatDate(v.date)}</span>{v.version === version && <span className="chip">Shown here</span>}<button type="button" className="btn btn-small ml-auto" onClick={() => void downloadSkills(`${skill.slug}-${v.version}`, [{ slug: skill.slug, version: v.version }]).catch((e: unknown) => setError(message(e)))}><Download size={16} aria-hidden />Download</button></div><ul className="mt-1 list-disc pl-5">{v.changes.map((c) => <li key={c}>{c}</li>)}</ul></li>)}</ol>}
          {tab === "Reviews" && <Reviews slug={skill.slug} />}
        </div>
        <aside className="space-y-8 lg:sticky lg:top-36 lg:max-h-[calc(100dvh-10rem)] lg:self-start lg:overflow-y-auto lg:pb-4">
          {tab === "Guide" && headings.length > 3 && <nav aria-label="On this page" className="max-lg:hidden"><p className="font-bold">On this page</p><ul className="mt-1 border-l border-line text-sm">{headings.map((h) => <li key={h.id}><a href={`#${h.id}`} className="-ml-px block border-l-2 border-transparent py-1 pl-3 text-mute hover:border-mark hover:text-ink">{h.text}</a></li>)}</ul></nav>}
          <section><h2 className="text-base">Install</h2><div className="mt-2"><Install address={address} /></div><p className="mt-3 text-sm"><Link className="link" href="/docs/agents/">Other agents and Windows</Link></p></section>
          <section><h2 className="text-base">Details</h2><dl className="mt-1 text-sm">
            {fact("Version", version)}{fact("Updated", formatDate(skill.updated))}{fact("Maintainer", skill.trust === "official" ? <a className="link" href={skill.source ?? "https://github.com/Nitesh123-Nits"} target="_blank" rel="noopener noreferrer">Nitesh Kumar Sah</a> : <Link className="link" href={`/user/?name=${skill.maintainer}`}>{skill.maintainer}</Link>)}{fact("License", skill.license)}{fact("Size", `${paths.length} files, ${kb(skill.bytes)}`)}{fact("Technology", techNames(skill, taxonomy).join(", ") || "Any")}{fact("Category", <span className="flex flex-col items-end">{cats.map((c, i) => <Link key={i} className="link" href={c.href}>{c.name}</Link>)}</span>)}{fact("Native support", AGENTS.map((a) => a.name).join(", "))}
          </dl><ul className="mt-3 flex flex-wrap gap-1.5">{skill.tags.map((x) => <li key={x}><Link className="chip hover:text-ink hover:underline" href={`/explore/?tag=${encodeURIComponent(x)}`}>{x}</Link></li>)}</ul><div className="mt-4"><Report slug={skill.slug} /></div></section>
        </aside>
      </div>
      {related.length > 0 && <section className="pt-16"><h2 className="text-2xl">Goes well with</h2><ul className="mt-4 border-t border-line">{related.map((s) => <SkillRow key={s.slug} skill={s} taxonomy={taxonomy} note={skill.requires.includes(s.slug) ? <p className="mt-1 text-sm font-semibold">Builds on this one. Download both.</p> : skill.conflicts.includes(s.slug) ? <p className="mt-1 text-sm font-semibold">An alternative. Choose one of the two.</p> : undefined} />)}</ul></section>}
    </div>
  );
}
