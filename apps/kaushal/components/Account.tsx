"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { api, ApiError, message, refreshCatalog, setState, useCatalog, useServer, useStore, type Session } from "@/lib/client";
import { DEFAULT_API, formatDate } from "@/lib/site";
import type { CatalogEntry } from "@/lib/types";
import { Empty, SkillList } from "./ui";

export const STATUS: Record<string, string> = { PENDING: "Waiting for review", CHANGES_REQUESTED: "Changes requested", APPROVED: "Published", REJECTED: "Refused", WITHDRAWN: "Withdrawn" };
export interface SubmissionSummary { id: number; slug: string; version: string; title: string; status: string; revision: number; author: string; createdAt: string; updatedAt: string }
export interface Decision { reviewer: string; revision: number; decision: string; note: string; decidedAt: string }
interface Me { username: string; email: string; displayName: string; bio: string; website: string; role: string; since: string }
const values = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };
export function Field({ label, hint, ...p }: { label: string; hint?: string } & React.ComponentProps<"input">) {
  const id = useId();
  return <div><label htmlFor={id} className="block text-sm font-semibold">{label}</label><input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className="field mt-1" {...p} />{hint && <p id={`${id}-hint`} className="mt-1 text-sm text-mute">{hint}</p>}</div>;
}

function ServerForm() {
  const { api: saved } = useStore(), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  return <section className="max-w-xl"><h2 className="text-2xl">Community server</h2><p className="mt-1 text-mute">Accounts, reviews and submissions live on a server that anyone can run. <Link className="link" href="/docs/server/">How to run one</Link></p>
    <form className="mt-4 space-y-3" onSubmit={(e) => { const url = values(e).url!.trim().replace(/\/+$/, ""); setBusy(true); setNote("");
      if (url && !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(url)) { setNote("Use an address that starts with https://"); setBusy(false); return; }
      (url ? api("/taxonomy", { base: url }) : Promise.resolve()).then(() => { setState({ api: url, session: null }); refreshCatalog(); setNote(url ? "Connected" : "Disconnected"); }, (x: unknown) => setNote(message(x))).finally(() => setBusy(false)); }}>
      <Field label="Server address" name="url" type="url" defaultValue={saved || DEFAULT_API} placeholder="https://skills.example.com" autoCapitalize="none" /><button className="btn" disabled={busy}>{busy ? "Connecting…" : "Save"}</button>{note && <p role="status">{note}</p>}</form></section>;
}
function SignIn() {
  const [join, setJoin] = useState(false), [error, setError] = useState<string[]>([]), [busy, setBusy] = useState(false);
  const send = (e: FormEvent<HTMLFormElement>) => { const body = values(e); setBusy(true); setError([]); api<Session>(`/auth/${join ? "register" : "login"}`, { method: "POST", body }).then((s) => setState({ session: { token: s.token, username: s.username, displayName: s.displayName, role: s.role } }), (x: unknown) => { setError([message(x), ...(x instanceof ApiError ? x.findings : [])]); setBusy(false); }); };
  return <section className="max-w-md"><h2 className="text-2xl">{join ? "Create an account" : "Sign in"}</h2><form key={String(join)} className="mt-4 space-y-4" onSubmit={send}>
    {join && <><Field label="Username" name="username" required minLength={3} maxLength={30} pattern="[a-z0-9][a-z0-9\-]{2,29}" autoComplete="username" autoCapitalize="none" hint="a-z, 0-9 and hyphens. Shown beside your skills." /><Field label="Name" name="displayName" maxLength={60} autoComplete="name" /></>}
    <Field label="Email" name="email" type="email" required autoComplete="email" /><Field label="Password" name="password" type="password" required minLength={join ? 10 : undefined} maxLength={72} autoComplete={join ? "new-password" : "current-password"} hint={join ? "At least 10 characters. There is no reset by email, so keep it in a password manager." : undefined} />
    {error.length > 0 && <div role="alert" className="notice notice-bad">{error.map((x) => <p key={x}>{x}</p>)}</div>}
    <div className="flex flex-wrap gap-2"><button className="btn btn-main" disabled={busy}>{join ? "Create account" : "Sign in"}</button><button type="button" className="btn" onClick={() => { setJoin(!join); setError([]); }}>{join ? "I have an account" : "Create an account"}</button></div></form></section>;
}
function Submissions({ skills }: { skills: CatalogEntry[] }) {
  const [list, setList] = useState<SubmissionSummary[] | null>(null), [notes, setNotes] = useState<Record<number, Decision[]>>({}), [error, setError] = useState("");
  const load = useCallback(() => { api<SubmissionSummary[]>("/me/submissions").then((l) => { setList(l); for (const s of l.filter((x) => x.status === "CHANGES_REQUESTED" || x.status === "REJECTED").slice(0, 10)) void api<{ history: Decision[] }>(`/me/submissions/${s.id}`).then((d) => setNotes((n) => ({ ...n, [s.id]: d.history }))); }, (e: unknown) => setError(message(e))); }, []);
  useEffect(load, [load]);
  return <section><div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="text-2xl">Your submissions</h2><Link className="btn btn-small" href="/submit/">New skill</Link></div>{error && <p role="alert" className="notice notice-bad mt-3">{error}</p>}
    {list?.length === 0 && <p className="mt-3 text-mute">Nothing sent yet.</p>}
    <ul className="mt-3">{list?.map((s) => { const open = s.status === "PENDING" || s.status === "CHANGES_REQUESTED", note = notes[s.id]?.[0]; return <li key={s.id} className="border-t border-line py-4"><div className="flex flex-wrap items-center gap-x-4 gap-y-2"><p className="font-semibold">{s.title} <span className="font-mono text-sm font-normal text-mute">{s.version}</span></p><span className={`chip ${s.status === "CHANGES_REQUESTED" ? "!bg-mark !text-on-mark" : ""}`}>{STATUS[s.status]}</span><span className="text-sm text-mute">{formatDate(s.updatedAt)}</span>
      <span className="ml-auto flex gap-2">{open && <><Link className="btn btn-small" href={`/submit/?submission=${s.id}`}>Edit</Link><button type="button" className="btn btn-small" onClick={() => { if (confirm("Withdraw this submission?")) void api(`/me/submissions/${s.id}`, { method: "DELETE" }).then(load, (e: unknown) => setError(message(e))); }}>Withdraw</button></>}{s.status === "APPROVED" && skills.some((x) => x.slug === s.slug) && <Link className="btn btn-small" href={`/submit/?skill=${s.slug}`}>New version</Link>}</span></div>{note && <p className="notice mt-2 whitespace-pre-wrap"><strong>{note.reviewer}:</strong> {note.note}</p>}</li>; })}</ul></section>;
}
function Profile({ session }: { session: Session }) {
  const [me, setMe] = useState<Me | null>(null), [note, setNote] = useState(""), { data } = useCatalog();
  useEffect(() => { api<Me>("/me").then((m) => { setMe(m); if (m.role !== session.role) setState({ session: { ...session, role: m.role as Session["role"] } }); }, (e: unknown) => setNote(message(e))); }, [session]);
  const act = (work: Promise<unknown>, ok: string) => { work.then((r) => { setNote(ok); const s = r as Partial<Session> | null; if (s?.token) setState({ session: { ...session, token: s.token } }); }, (e: unknown) => setNote(message(e))); };
  return <div className="space-y-14"><div className="flex flex-wrap items-center gap-3"><p className="text-lg">Signed in as <strong>{session.displayName}</strong> ({session.username})</p><Link className="btn btn-small" href={`/user/?name=${session.username}`}>Public page</Link>{session.role !== "MEMBER" && <Link className="btn btn-small" href="/admin/">Administration</Link>}<button type="button" className="btn btn-small" onClick={() => setState({ session: null })}>Sign out</button></div>
    {note && <p role="status" className="notice">{note}</p>}
    <Submissions skills={data?.skills ?? []} />
    {me && <section className="max-w-xl"><h2 className="text-2xl">Public profile</h2><form className="mt-4 space-y-4" onSubmit={(e) => { const v = values(e); act(api("/me", { method: "PUT", body: v }), "Profile saved"); }}><Field label="Name" name="displayName" required maxLength={60} defaultValue={me.displayName} /><Field label="Website" name="website" type="url" maxLength={200} pattern="https://.*" placeholder="https://" defaultValue={me.website} /><label className="block text-sm font-semibold">About you<textarea name="bio" rows={3} maxLength={300} defaultValue={me.bio} className="field mt-1 font-normal" /></label><button className="btn">Save profile</button></form></section>}
    <section className="max-w-xl"><h2 className="text-2xl">Password</h2><form className="mt-4 space-y-4" onSubmit={(e) => { const v = values(e); e.currentTarget.reset(); act(api("/me/password", { method: "PUT", body: v }), "Password changed. Other devices are signed out."); }}><Field label="Current password" name="current" type="password" required autoComplete="current-password" /><Field label="New password" name="next" type="password" required minLength={10} maxLength={72} autoComplete="new-password" /><button className="btn">Change password</button></form></section>
    <section className="max-w-xl"><h2 className="text-2xl">Delete account</h2><p className="mt-1 text-mute">Removes your profile, reviews and submissions. Skills that were published stay, without your name, because projects depend on them. This cannot be undone.</p><form className="mt-4 space-y-4" onSubmit={(e) => { const v = values(e); if (confirm("Delete your account for good?")) api("/me", { method: "DELETE", body: v }).then(() => setState({ session: null }), (x: unknown) => setNote(message(x))); }}><Field label="Password" name="password" type="password" required autoComplete="current-password" /><button className="btn !border-bad !text-bad">Delete account</button></form></section></div>;
}
export function Account() { const { session } = useStore(), server = useServer(); return <div className="space-y-14">{session && server ? <Profile key={session.username} session={session} /> : server ? <SignIn /> : <p className="notice max-w-2xl">This copy of Kaushal runs without a server, so there are no accounts. Everything else works: searching, matching, bundles and downloads.</p>}<ServerForm /></div>; }

export function PublicUser() {
  const name = useSearchParams().get("name") ?? "", { data } = useCatalog(), server = useServer(), [u, setU] = useState<{ displayName: string; username: string; bio: string; website: string; since: string; skills: CatalogEntry[] } | null>(null), [error, setError] = useState("");
  useEffect(() => { if (server && name) api<NonNullable<typeof u>>(`/users/${encodeURIComponent(name)}`).then(setU, (e: unknown) => setError(message(e))); }, [server, name]);
  if (!server || error) return <div className="py-12"><Empty title="Profile not found">{error || "Profiles live on a community server, and none is connected."}</Empty></div>;
  if (!u || !data) return <p role="status" className="py-12 text-mute">Loading…</p>;
  return <><header className="pb-8 pt-8 sm:pt-12"><h1 className="text-3xl sm:text-4xl">{u.displayName}</h1><p className="mt-1 text-mute">{u.username}, member since {formatDate(u.since)}</p>{u.bio && <p className="mt-4 max-w-2xl whitespace-pre-wrap text-lg">{u.bio}</p>}{u.website.startsWith("https://") && <p className="mt-2"><a className="link" href={u.website} target="_blank" rel="noopener noreferrer nofollow ugc">{u.website.slice(8)}</a></p>}</header><h2 className="mb-4 text-2xl">Skills</h2>{u.skills.length ? <SkillList skills={u.skills} taxonomy={data.taxonomy} /> : <p className="text-mute">Nothing published yet.</p>}</>;
}
