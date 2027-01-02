"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useCatalog, useStore } from "@/lib/client";
import { matchProject } from "@/lib/match";
import { DownloadSet } from "./Lists";
import { Empty, SkillRow } from "./ui";

const EXAMPLES = [
  ["FinTech backend", "I'm building a multi-tenant financial application using Java 21, Spring Boot 3, PostgreSQL, Redis, Kafka, and AWS."],
  ["AI support assistant", "A support assistant that answers from our documents with RAG, calls tools to create tickets, and has a Next.js and TypeScript frontend."],
  ["Online shop", "An online shop with Spring Boot, PostgreSQL and React. Customers pay with Razorpay and we expect flash sales."],
  ["Field app", "A Flutter app for clinics that must work offline and sync patient records through FHIR."],
] as const;
export function Matcher() {
  const { data, error } = useCatalog(), { bundle } = useStore(), [text, setText] = useState(""), [off, setOff] = useState<string[]>([]);
  const m = useMemo(() => (data && text.trim() ? matchProject(text, data.skills, data.taxonomy) : null), [data, text]);
  const chosen = m?.suggestions.filter((s) => !off.includes(s.skill.slug)).map((s) => s.skill) ?? [], groups = [["Needed for what you described", true], ["Worth adding", false]] as const;
  return (
    <div>
      <label htmlFor="project" className="block text-lg font-semibold">Describe your project</label>
      <p id="project-hint" className="text-mute">Name the languages, databases, cloud and industry, and what it has to do. The text stays on your device.</p>
      <textarea id="project" aria-describedby="project-hint" className="field mt-2 max-w-3xl text-lg" rows={4} maxLength={5000} value={text} onChange={(e) => { setText(e.target.value); setOff([]); }} placeholder="A multi-tenant financial application with Java 21, Spring Boot…" />
      <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-sm text-mute">Examples:</span>{EXAMPLES.map(([name, value]) => <button key={name} type="button" className="pill" onClick={() => { setText(value); setOff([]); }}>{name}</button>)}</div>
      {error && <p role="alert" className="notice notice-bad mt-6">{error}</p>}
      {m && data && (m.suggestions.length === 0 ? <div className="mt-10"><Empty title="Nothing recognised yet">{m.uncovered.length ? `The library has no skills for ${m.uncovered.join(", ")} yet. ` : ""}Mention a technology such as Java, React or PostgreSQL, or what the product does.</Empty></div> :
        <div className="mt-10 grid gap-x-12 gap-y-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_21rem]">
          <aside className="space-y-5 lg:sticky lg:top-24 lg:order-2 lg:self-start">
            <p role="status" className="text-xl font-bold">{m.suggestions.length} skills fit this project</p>
            <dl className="text-sm">{([["Technologies", m.technologies], ["Industry", m.domains], ["Needs", m.concerns]] as const).filter(([, v]) => v.length).map(([k, v]) => <div key={k} className="border-t border-line py-2"><dt className="text-mute">{k} found</dt><dd className="font-medium">{v.join(", ")}</dd></div>)}</dl>
            {m.uncovered.length > 0 && <p className="notice">Not covered yet: <strong>{m.uncovered.join(", ")}</strong>. <Link className="link" href="/submit/">Write that skill</Link></p>}
            {m.conflicts.length > 0 && <p className="notice">Some of these skills describe alternatives, such as a modular monolith or microservices. Untick the one you do not want.</p>}
            <DownloadSet name="project-skills" skills={chosen.map((s) => ({ slug: s.slug, version: s.version }))} />
            {chosen.some((s) => bundle.includes(s.slug)) && <p className="text-sm"><Link className="link" href="/bundle/">Open your bundle</Link></p>}
          </aside>
          <div>{groups.map(([title, essential]) => { const list = m.suggestions.filter((s) => s.essential === essential); return list.length > 0 && <section key={title} className="pb-10"><h2 className="text-2xl">{title}</h2><ul className="mt-3 border-t border-line">{list.map((s) => <SkillRow key={s.skill.slug} faded={off.includes(s.skill.slug)} skill={s.skill} taxonomy={data.taxonomy} note={<div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1"><p className="border-l-4 border-mark pl-3 text-sm font-medium">{s.reasons.join(". ")}</p><label className="relative z-10 flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" className="size-4.5 accent-mark" checked={!off.includes(s.skill.slug)} onChange={(e) => setOff(e.target.checked ? off.filter((x) => x !== s.skill.slug) : [...off, s.skill.slug])} />Include<span className="sr-only"> {s.skill.title}</span></label></div>} />)}</ul></section>; })}</div>
        </div>)}
    </div>
  );
}
