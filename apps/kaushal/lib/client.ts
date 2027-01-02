"use client";
// Browser state (bundle, theme, session), the optional server, and saving files on the web and on Android.
import { useEffect, useState, useSyncExternalStore } from "react";
import { BASE, DEFAULT_API } from "./site";
import type { Stat } from "./search";
import type { CatalogEntry, Collection, PackageFile, SkillPackage, Taxonomy } from "./types";

export type Role = "MEMBER" | "MODERATOR" | "ADMIN";
export interface Session { token: string; username: string; displayName: string; role: Role }
interface State { bundle: string[]; theme: "" | "light" | "dark"; api: string; session: Session | null }
const KEY = "kaushal", EMPTY: State = { bundle: [], theme: "", api: "", session: null };
let state = EMPTY, loaded = false;
const listeners = new Set<() => void>();
function load(): State {
  if (!loaded) { loaded = true; try { state = { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<State>) }; } catch { /* storage is blocked or damaged: start empty */ } }
  return state;
}
export function setState(change: Partial<State>) {
  state = { ...load(), ...change };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* keep working without storage */ }
  listeners.forEach((l) => l());
}
export const getState = load;
export const useStore = () => useSyncExternalStore((l) => {
  const other = (e: StorageEvent) => { if (e.key === KEY) { loaded = false; load(); l(); } };
  listeners.add(l); addEventListener("storage", other); return () => { listeners.delete(l); removeEventListener("storage", other); };
}, load, () => EMPTY);
export const toggleInBundle = (slug: string) => { const b = load().bundle; setState({ bundle: b.includes(slug) ? b.filter((s) => s !== slug) : [...b, slug] }); };

// Server ------------------------------------------------------------------------------------------------------------
export class ApiError extends Error { constructor(public status: number, message: string, public findings: string[] = []) { super(message); } }
export const apiUrl = () => (load().api || DEFAULT_API).replace(/\/+$/, "");
export const useServer = () => { const s = useStore(); return (s.api || DEFAULT_API).replace(/\/+$/, ""); };
export async function api<T>(path: string, init: { method?: string; body?: unknown; base?: string } = {}): Promise<T> {
  const base = init.base ?? apiUrl(), token = load().session?.token;
  if (!base) throw new ApiError(0, "No server is connected");
  let res: Response;
  try {
    res = await fetch(`${base}/api/v1${path}`, { method: init.method ?? "GET", headers: { ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
  } catch { throw new ApiError(0, "The server cannot be reached. Check your connection and the server address."); }
  if (res.status === 401 && token) { setState({ session: null }); throw new ApiError(401, "Your session has ended. Sign in again."); }
  const body = res.status === 204 || res.status === 201 && !res.headers.get("content-type") ? null : await res.json().catch(() => null) as unknown;
  if (!res.ok) { const p = body as { detail?: string; findings?: string[]; errors?: { field: string; message: string }[] } | null; throw new ApiError(res.status, p?.detail ?? `The server answered with an error (${res.status})`, p?.findings ?? p?.errors?.map((e) => `${e.field}: ${e.message}`) ?? []); }
  return body as T;
}
export const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

// Catalogue: the built-in library, plus everything the server adds or changes ---------------------------------------------
export interface Catalog { skills: CatalogEntry[]; taxonomy: Taxonomy; collections: Collection[]; stats: Record<string, Stat>; online: boolean }
let cache: { server: string; data: Promise<Catalog> } | null = null;
export const refreshCatalog = () => { cache = null; listeners.forEach((l) => l()); };
const newer = (a: string, b: string) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return (x[i] ?? 0) > (y[i] ?? 0); return false; };
async function loadCatalog(server: string): Promise<Catalog> {
  const res = await fetch(`${BASE}/data/catalog.json`); if (!res.ok) throw new Error("The catalogue could not be loaded");
  const own = (await res.json()) as Pick<Catalog, "skills" | "taxonomy" | "collections">;
  if (!server) return { ...own, stats: {}, online: false };
  try {
    type Page = { items: (CatalogEntry & { status: string })[]; total: number };
    const first = await api<Page>("/skills?size=100&sort=title", { base: server });
    // Ten pages is enough for the browser to search itself. Beyond that the server's own search should take over.
    const rest = await Promise.all(Array.from({ length: Math.min(9, Math.ceil(first.total / 100) - 1) }, (_, i) => api<Page>(`/skills?size=100&sort=title&page=${i + 1}`, { base: server })));
    const [taxonomy, collections, stats] = await Promise.all([api<Taxonomy>("/taxonomy", { base: server }), api<(Collection & { domains?: string[] })[]>("/collections", { base: server }), api<Record<string, Stat>>("/stats", { base: server })]);
    const bySlug = new Map(own.skills.map((s) => [s.slug, s]));
    const skills = [first, ...rest].flatMap((p) => p.items).map((s) => { const o = bySlug.get(s.slug); return o && newer(o.version, s.version) ? o : { ...s, versions: o?.versions ?? [], maintainer: o?.maintainer ?? s.maintainer, source: o?.source }; });
    return { skills, taxonomy, collections: collections.map((c) => ({ ...c, domains: own.collections.find((o) => o.slug === c.slug)?.domains ?? [] })), stats, online: true };
  } catch { return { ...own, stats: {}, online: false }; }
}
export function useCatalog(): { data: Catalog | null; error: string } {
  const server = useServer(), [result, setResult] = useState<{ data: Catalog | null; error: string }>({ data: null, error: "" }), [, tick] = useState(0);
  useEffect(() => { const l = () => tick((n) => n + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  const current = cache;
  useEffect(() => {
    let live = true;
    if (!cache || cache.server !== server) cache = { server, data: loadCatalog(server) };
    cache.data.then((data) => { if (live) setResult({ data, error: "" }); }, (e: unknown) => { cache = null; if (live) setResult((r) => ({ ...r, error: message(e) })); });
    return () => { live = false; };
  }, [server, current]);
  return result;
}

// Files --------------------------------------------------------------------------------------------------------------
interface Native { isNativePlatform?: () => boolean; Plugins?: { Filesystem?: { writeFile(o: object): Promise<{ uri: string }> }; Share?: { share(o: object): Promise<unknown> } } }
export const native = () => { const c = (globalThis as { Capacitor?: Native }).Capacitor; return c?.isNativePlatform?.() ? c : null; };
const base64 = (bytes: Uint8Array) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
/** On Android the share sheet opens, where the file can be saved to Files or Drive, or sent. */
export async function save(name: string, data: Uint8Array | string) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data, app = native()?.Plugins;
  if (app?.Filesystem && app.Share) {
    const { uri } = await app.Filesystem.writeFile({ path: name, data: base64(bytes), directory: "CACHE" });
    try { await app.Share.share({ title: name, files: [uri] }); } catch (e) { if (!/cancel|abort/i.test(message(e))) throw e; }
    return;
  }
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: name.endsWith(".zip") ? "application/zip" : "text/markdown" })), a = document.createElement("a");
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
/** Built-in versions come from the site's own files, so they work without a server and offline. */
export async function loadPackage(slug: string, version: string): Promise<SkillPackage> {
  const own = await fetch(`${BASE}/packages/${slug}/${version}/files.json`).catch(() => null);
  if (own?.ok && own.headers.get("content-type")?.includes("json")) return (await own.json()) as SkillPackage;
  if (!apiUrl()) throw new Error("This package is not available. Check your connection and try again.");
  const r = await api<{ files: PackageFile[] }>(`/skills/${encodeURIComponent(slug)}?version=${encodeURIComponent(version)}`);
  return { slug, version, files: r.files };
}
const count = (slug: string, version: string) => { if (apiUrl()) void api(`/skills/${slug}/downloads`, { method: "POST", body: { version } }).catch(() => undefined); };
export async function downloadSkills(name: string, skills: { slug: string; version: string }[]) {
  const [{ zipPackages }, packages] = await Promise.all([import("./zip"), Promise.all(skills.map((s) => loadPackage(s.slug, s.version)))]);
  await save(`${name}.zip`, zipPackages(packages)); skills.forEach((s) => count(s.slug, s.version));
}
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.append(t); t.select();
    const ok = document.execCommand("copy"); t.remove(); return ok;
  }
}
