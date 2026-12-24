import { useState, type FormEvent } from 'react';
import { forgetSession, savedSession, signIn, syncNow } from '../sync';

export function SyncPage() {
  const [session, setSession] = useState(savedSession);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<string>) {
    setBusy(true); setStatus('');
    try { setStatus(await work()); } catch (e) { setStatus(e instanceof Error ? e.message : 'Something went wrong.'); }
    setBusy(false);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), mode = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'register' ? 'register' : 'login';
    void run(async () => {
      const s = await signIn(mode, String(f.get('server')), String(f.get('email')), String(f.get('password')));
      setSession(s);
      return `Signed in. ${await syncNow(s)} chapters in sync.`;
    });
  }
  return <section className="wrap sync">
    <h1>Sync between devices</h1>
    <p>Everything works without an account; progress is kept in this browser. To share it with your phone, run the Bookshelf server and sign in here and in the Android app.</p>
    {session ? <>
      <p>Signed in as {session.email} at {session.server}</p>
      <p className="tools"><button className="main" disabled={busy} onClick={() => run(async () => `${await syncNow(session)} chapters in sync.`)}>Sync now</button>
        <button onClick={() => { forgetSession(); setSession(null); setStatus('Signed out. Your progress stays in this browser.'); }}>Sign out</button></p>
    </> : <form onSubmit={submit}>
      <label htmlFor="server">Server address<input id="server" name="server" type="url" required defaultValue={import.meta.env.VITE_API_URL ?? ''} placeholder="https://bookshelf.example.com" /></label>
      <label htmlFor="email">Email<input id="email" name="email" type="email" required autoComplete="email" /></label>
      <label htmlFor="password">Password<input id="password" name="password" type="password" required minLength={8} autoComplete="current-password" /></label>
      <p className="tools"><button className="main" value="login" disabled={busy}>Sign in and sync</button><button value="register" disabled={busy}>Create account</button></p>
    </form>}
    <p role="status">{busy ? 'Syncing…' : status}</p>
  </section>;
}
