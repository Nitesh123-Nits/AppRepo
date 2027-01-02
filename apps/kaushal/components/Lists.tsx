"use client";
import { Download, PackagePlus, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { copyText, downloadSkills, message, native, setState, useCatalog, useStore } from "@/lib/client";
import { conflictsIn, missingRequirements } from "@/lib/match";
import { search, NO_FILTERS, type Sort } from "@/lib/search";
import { REPO, SITE, formatDate, kb } from "@/lib/site";
import { Install } from "./Install";
import { CollectionCard, Empty, SkillList } from "./ui";

export function DownloadSet({ name, skills }: { name: string; skills: { slug: string; version: string }[] }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), { bundle } = useStore(), all = skills.every((s) => bundle.includes(s.slug));
  const run = async () => { setBusy(true); setError(""); try { await downloadSkills(name, skills); } catch (e) { setError(message(e)); } setBusy(false); };
  return <div className="flex flex-col gap-2"><button type="button" className="btn btn-main" disabled={busy || !skills.length} onClick={() => void run()}><Download size={18} aria-hidden />{busy ? "Packing…" : `Download ${skills.length} ${skills.length === 1 ? "skill" : "skills"}`}</button>
    {name !== "kaushal-bundle" && <button type="button" className="btn" disabled={all} onClick={() => setState({ bundle: [...new Set([...bundle, ...skills.map((s) => s.slug)])] })}><PackagePlus size={18} aria-hidden />{all ? "All in your bundle" : "Add all to bundle"}</button>}
    {error && <p role="alert" className="notice notice-bad">{error}</p>}</div>;
}
export function AddedCollections({ known }: { known: string[] }) { const { data } = useCatalog(); return <>{data?.collections.filter((c) => !known.includes(c.slug)).map((c) => <CollectionCard key={c.slug} c={c} skills={data.skills} />)}</>; }

/** Skills by a number that only a server can count. Without one, says so instead of inventing an order. */
export function Ranked({ sort }: { sort: Sort }) {
  const { data } = useCatalog(); if (!data) return <p role="status" className="text-mute">Loading…</p>;
  const counted = data.skills.filter((s) => (data.stats[s.slug]?.week ?? 0) > 0), picks = data.skills.filter((s) => s.editorsPick);
  return counted.length ? <SkillList skills={search(counted, "", NO_FILTERS, sort, data.taxonomy, data.stats).slice(0, 30)} taxonomy={data.taxonomy} heading="h2" />
    : <><p className="notice mb-8">{data.online ? "Nobody has downloaded a skill in the last seven days." : "Trends need download counts, and this copy of Kaushal has no server that counts them."} Here are the editor’s picks instead.</p><SkillList skills={picks} taxonomy={data.taxonomy} heading="h2" /></>;
}
export function Recent() {
  const { data } = useCatalog(); if (!data) return <p role="status" className="text-mute">Loading…</p>;
  const groups = new Map<string, typeof data.skills>(); for (const s of search(data.skills, "", NO_FILTERS, "updated", data.taxonomy)) groups.set(s.updated, [...(groups.get(s.updated) ?? []), s]);
  return <>{[...groups].map(([day, list]) => <section key={day} className="pb-10"><h2 className="mb-3 text-xl">{formatDate(day)}</h2><SkillList skills={list} taxonomy={data.taxonomy} /></section>)}</>;
}
export function Community() {
  const { data } = useCatalog(); if (!data) return <p role="status" className="text-mute">Loading…</p>;
  const list = data.skills.filter((s) => s.trust !== "official");
  return list.length ? <SkillList skills={search(list, "", NO_FILTERS, "updated", data.taxonomy)} taxonomy={data.taxonomy} /> : <Empty title="No community skills yet">{data.online ? "Yours can be the first." : <>Accounts and reviews need the Kaushal server, and this copy runs without one. You can still write a skill here, check it, download it, and <a className="link" href={`${REPO}/issues/new?title=${encodeURIComponent("Kaushal: new skill")}`} target="_blank" rel="noopener noreferrer">propose it on GitHub</a>.</>}</Empty>;
}
export function Bundle() {
  const params = useSearchParams(), shared = params.get("skills")?.split(",").filter((s) => /^[a-z0-9-]{1,64}$/.test(s)), { bundle } = useStore(), { data } = useCatalog(), [note, setNote] = useState("");
  const slugs = shared ?? bundle, list = useMemo(() => slugs.flatMap((x) => data?.skills.find((s) => s.slug === x) ?? []), [data, slugs.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return <p role="status" className="text-mute">Loading…</p>;
  if (!list.length) return <Empty title="Your bundle is empty"><p>Press “Add” on any skill, or let <Link className="link" href="/match/">Match my project</Link> fill it for you.</p></Empty>;
  const missing = missingRequirements(slugs, data.skills), clash = conflictsIn(list), name = (s: string) => data.skills.find((x) => x.slug === s)?.title ?? s;
  const share = async () => { const url = `${SITE}/bundle/?skills=${slugs.join(",")}`, plugin = native()?.Plugins?.Share; try { if (plugin) await plugin.share({ title: "Kaushal bundle", url }); else if (navigator.share) await navigator.share({ title: "Kaushal bundle", url }); else setNote((await copyText(url)) ? "Link copied" : url); } catch { /* closed by the person */ } };
  return (
    <div className="grid gap-x-12 gap-y-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_21rem]">
      <aside className="space-y-6 lg:order-2">
        {shared && <p className="notice">Somebody shared this bundle with you. <button type="button" className="link font-semibold" onClick={() => { setState({ bundle: [...new Set([...bundle, ...shared])] }); setNote("Added to your bundle"); }}>Add all to mine</button></p>}
        <DownloadSet name="kaushal-bundle" skills={list.map((s) => ({ slug: s.slug, version: s.version }))} />
        <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-small" onClick={() => void share()}><Share2 size={16} aria-hidden />Share as link</button>{!shared && <button type="button" className="btn btn-small" onClick={() => setState({ bundle: [] })}><Trash2 size={16} aria-hidden />Empty</button>}</div>
        {note && <p role="status" className="break-all text-sm">{note}</p>}
        <p className="text-sm text-mute">{list.length} skills, {kb(list.reduce((n, s) => n + s.bytes, 0))} unpacked. Agents first read only each name and description, so a large bundle stays cheap. Still, leave out what your project does not use.</p>
        {clash.map(([a, b]) => <p key={a + b} className="notice notice-bad"><strong>{name(a)}</strong> and <strong>{name(b)}</strong> give opposite advice. Keep the one you follow.</p>)}
        {missing.length > 0 && <div className="notice"><p>These skills are built on by others in your bundle:</p><ul className="my-2 list-disc pl-5">{missing.map((s) => <li key={s.slug}>{s.title}</li>)}</ul>{!shared && <button type="button" className="btn btn-small" onClick={() => setState({ bundle: [...bundle, ...missing.map((s) => s.slug)] })}>Add {missing.length === 1 ? "it" : "them"}</button>}</div>}
        <section><h2 className="text-base">After the download</h2><div className="mt-2"><Install address={null} /></div></section>
      </aside>
      <SkillList skills={list} taxonomy={data.taxonomy} heading="h2" />
    </div>
  );
}
