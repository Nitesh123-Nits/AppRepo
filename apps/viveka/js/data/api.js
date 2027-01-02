import { store } from './store.js';
/** Calls to the optional Viveka server (java/viveka). Every method throws an Error whose message can be shown as it is. */
export class ApiError extends Error { constructor(message, status, code) { super(message); this.status = status; this.code = code; } }
async function call(path, { method = 'GET', body, url = store.account?.url, token = store.account?.token, timeout = 15000 } = {}) {
  if (!url) throw new ApiError('No server is connected.', 0, 'NO_SERVER');
  let res;
  try {
    res = await fetch(url + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeout) });
  } catch (e) { throw new ApiError(e.name === 'TimeoutError' ? 'The server took too long to answer. Try again.' : 'The server cannot be reached. Check your connection and the address.', 0, 'OFFLINE'); }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) { await store.setAccount({ ...store.account, token: null }); throw new ApiError('Your session has ended. Sign in again in Settings.', 401, 'SIGNED_OUT'); }
    throw new ApiError(data?.errors?.[0]?.message ?? data?.detail ?? `The server answered with an error (${res.status}).`, res.status, data?.code);
  }
  return data;
}
export function cleanUrl(text) {
  const u = new URL(/^https?:\/\//.test(text.trim()) ? text.trim() : `https://${text.trim()}`);
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw new Error('Use an https:// address, so that your password is encrypted on the way.');
  return u.origin + u.pathname.replace(/\/+$/, '');
}
const ATTEMPTS = 500, ENTRIES = 100;   // limits of one request, see SyncRequest.java
export const api = {
  signedIn: () => Boolean(store.account?.token),
  async sign(kind, url, email, password) {
    const r = await call(`/api/auth/${kind}`, { method: 'POST', body: { email, password }, url, token: null });
    await store.setAccount({ url, email: r.email, token: r.token, cursor: 0, sent: null, ai: false });
    const ai = await call('/api/coach/status').catch(() => ({ enabled: false }));
    await store.setAccount({ ...store.account, ai: ai.enabled });
  },
  signOut: () => store.setAccount(null),
  deleteAccount: password => call('/api/account', { method: 'DELETE', body: { password } }),
  coach: messages => call('/api/coach/chat', { method: 'POST', body: { mode: 'COACH', messages }, timeout: 60000 }),
  debate: (topic, side, messages) => call('/api/coach/chat', { method: 'POST', body: { mode: 'DEBATE', topic, side, messages }, timeout: 60000 }),
  review: (task, answer, points) => call('/api/coach/review', { method: 'POST', body: { task, answer, points }, timeout: 60000 }),
  packs: () => call('/api/content/packs', { token: null }),
  pack: id => call(`/api/content/packs/${encodeURIComponent(id)}`, { token: null }),

  /** Sends what changed since the last time and takes in what other devices sent, in parts. */
  async sync() {
    const since = store.account.sent, started = new Date().toISOString();
    const fresh = (rows, key) => rows.filter(r => !since || (r[key] ?? r.at) > since);
    const attempts = fresh(store.attempts, 'at'), entries = fresh(store.entries, 'updated');
    let cursor = store.account.cursor ?? 0, more = true, i = 0;
    while (more || i * ATTEMPTS < attempts.length || i * ENTRIES < entries.length) {
      const r = await call('/api/sync', { method: 'POST', timeout: 30000, body: { cursor, attempts: attempts.slice(i * ATTEMPTS, (i + 1) * ATTEMPTS), entries: entries.slice(i * ENTRIES, (i + 1) * ENTRIES), learning: store.learning } });
      await store.absorb(r); cursor = r.cursor; more = r.more; i++;
    }
    await store.setAccount({ ...store.account, cursor, sent: started, last: started });
  },
};
