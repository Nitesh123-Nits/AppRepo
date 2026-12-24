import { progress, type Mark } from './progress';

export interface Session { server: string; token: string; email: string; expiresAt: number }
const KEY = 'engineer-bookshelf-session';

export function savedSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null;
    return s && s.expiresAt > Date.now() ? s : null;
  } catch { return null; }
}
export function forgetSession() { try { localStorage.removeItem(KEY); } catch { /* nothing stored */ } }

async function call<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response;
  try { res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...init.headers } }); }
  catch { throw new Error('Could not reach the server. Check the address and that it allows this site (CORS_ALLOWED_ORIGINS).'); }
  if (!res.ok) {
    const problem = await res.json().catch(() => null) as { detail?: string; errors?: { field: string; message: string }[] } | null;
    throw new Error(problem?.errors?.map(e => `${e.field}: ${e.message}`).join('. ') || problem?.detail || `The server answered ${res.status}.`);
  }
  return res.json() as Promise<T>;
}

export function serverAddress(input: string): string {
  const url = new URL(input.trim());
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !local) throw new Error('Use an https address, so your password is not sent in the clear.');
  return url.origin + url.pathname.replace(/\/+$/, '');
}

export async function signIn(mode: 'login' | 'register', address: string, email: string, password: string): Promise<Session> {
  const server = serverAddress(address);
  const r = await call<{ accessToken: string; expiresInSeconds: number; email: string }>(`${server}/api/auth/${mode}`, { method: 'POST', body: JSON.stringify({ email, password }) });
  const session = { server, token: r.accessToken, email: r.email, expiresAt: Date.now() + r.expiresInSeconds * 1000 };
  try { localStorage.setItem(KEY, JSON.stringify(session)); } catch { /* signed in for this visit only */ }
  return session;
}

/** Sends all marks; the server merges them and answers with the full merged set. */
export async function syncNow(s: Session): Promise<number> {
  const body = JSON.stringify({ items: Object.values(progress.get().marks) });
  const r = await call<{ items: Mark[] }>(`${s.server}/api/progress`, { method: 'PUT', body, headers: { Authorization: `Bearer ${s.token}` } });
  progress.merge(r.items);
  return r.items.length;
}
