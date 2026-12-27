"use client";
// Client for the optional Spring Boot server (java/penumbra). Without a session nothing here ever runs.
import { mergeLibrary, pickLibrary, useStore, type Library, type Session } from "@/lib/store";

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export async function call<T>(url: string, path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  let res: Response;
  try { res = await fetch(url.replace(/\/+$/, "") + path, { ...init, headers: { "Content-Type": "application/json", ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}) } }); }
  catch { throw new ApiError(0, "Couldn't reach the server. Check the address and that it's running."); }
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, (body as { detail?: string } | null)?.detail ?? `The server answered with an error (${res.status}).`);
  return body as T;
}
type Auth = { token: string; email: string; role: Session["role"] };
export async function signIn(url: string, mode: "login" | "register", email: string, password: string) {
  const a = await call<Auth>(url, `/api/auth/${mode}`, { method: "POST", body: JSON.stringify({ email, password }) });
  useStore.getState().setSession({ url, token: a.token, email: a.email, role: a.role }); await pull(); await push();
}
async function pull() { const s = useStore.getState(); if (!s.session) return; const { library } = await call<{ library: Library | null }>(s.session.url, "/api/library", { token: s.session.token }); if (library) s.merge(library); }
async function push() { const s = useStore.getState(); if (!s.session) return; await call(s.session.url, "/api/library", { method: "PUT", token: s.session.token, body: JSON.stringify({ library: pickLibrary(s) }) }); }

/** Keeps the server copy current: pull once on start, then push changes a moment after they settle. */
export function startSync() {
  let t: ReturnType<typeof setTimeout> | undefined, last = "";
  const fail = (e: unknown) => { if (e instanceof ApiError && e.status === 401) { useStore.getState().setSession(null); useStore.getState().say("Your session ended. Sign in again to keep syncing."); } };
  const off = useStore.subscribe((s) => {
    if (!s.session || !s.ready) return; const now = JSON.stringify(pickLibrary(s)); if (now === last) return;
    const first = last === ""; last = now; clearTimeout(t); t = setTimeout(() => (first ? pull().then(push) : push()).catch(fail), 1500);
  });
  return () => { clearTimeout(t); off(); };
}
export { mergeLibrary };
