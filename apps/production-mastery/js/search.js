// Smart search: tokenising + light stemming + synonym expansion + weighted inverted index over scenarios, commands and learn sections.
window.Search = (() => {
  const STOP = new Set("my is the a an in on of to and or for with are was were it its this that we our i me do does how why what when where which has have had be been being not no at as by from into than then so just very getting got keeps keep suddenly now there their they them app application applications service services production prod issue problem".split(" "));
  const SYN = {
    slow: ["latency", "degraded", "p99"], slowly: ["latency", "degraded"], latency: ["slow", "p99"], sluggish: ["latency", "slow"], lag: ["lag", "backlog"],
    stuck: ["hang", "blocked", "deadlock", "thread"], hang: ["stuck", "blocked", "deadlock", "thread"], hung: ["hang", "stuck", "blocked", "thread"], frozen: ["hang", "stuck", "blocked"], unresponsive: ["hang", "stuck", "latency", "thread"],
    oom: ["outofmemoryerror", "heap", "memory", "oomkilled"], outofmemory: ["oom", "heap", "memory"], memory: ["heap", "leak"], leak: ["growing", "heap", "retained"], leaking: ["leak", "growing"],
    cpu: ["hot", "thread", "profile"], "100": ["cpu", "saturation", "pegged"], pegged: ["cpu", "100"], spike: ["spike", "sudden"],
    down: ["unavailable", "outage", "refused"], outage: ["down", "unavailable"], unavailable: ["503", "down", "outage"], crash: ["crashloop", "restart", "oomkilled"], crashing: ["crashloop", "restart"], restart: ["crashloop", "oomkilled", "restart"], restarting: ["restart", "crashloop", "oomkilled"],
    hikari: ["connection", "pool", "jdbc", "exhausted"], hikaricp: ["connection", "pool", "jdbc", "exhausted"], pool: ["connection", "exhausted"], connection: ["pool", "socket"],
    gc: ["garbage", "pause", "heap"], garbage: ["gc", "pause"], pause: ["gc", "stop-the-world", "latency"],
    duplicate: ["twice", "idempotency", "redelivery"], twice: ["duplicate", "idempotency"], multiple: ["duplicate"], dup: ["duplicate"],
    kafka: ["consumer", "broker", "offset", "partition"], consumer: ["lag", "offset", "rebalance"], rebalance: ["consumer", "poll"],
    redis: ["cache", "eviction", "ttl"], cache: ["redis", "ttl", "stale", "miss"], stale: ["cache", "consistency"],
    pod: ["kubernetes", "k8s", "container"], pods: ["kubernetes", "k8s"], kubernetes: ["k8s", "pod"], k8s: ["kubernetes", "pod"],
    timeout: ["timed", "deadline", "504"], timeouts: ["timeout", "timed"], timing: ["timeout"], intermittent: ["sporadic", "flaky", "random", "sometimes"], intermittently: ["intermittent", "sporadic"], flaky: ["intermittent"],
    deadlock: ["blocked", "lock", "stuck"], lock: ["blocked", "contention", "deadlock"], locks: ["lock", "contention"],
    works: ["locally", "environment"], locally: ["environment", "config"], "502": ["bad", "gateway"], "503": ["unavailable", "overloaded"], "504": ["gateway", "timeout"], "500": ["internal", "exception"], "401": ["unauthorized", "token"], "403": ["forbidden", "permission"], "404": ["routing", "missing"], "429": ["rate", "limit"],
    ssl: ["tls", "certificate", "handshake"], cert: ["certificate", "tls", "expired"], certificate: ["tls", "expired", "handshake"],
    dns: ["resolution", "nxdomain", "coredns"], reset: ["rst", "connection"], refused: ["connection", "listening"],
    query: ["sql", "slow", "index"], queries: ["sql", "query"], sql: ["query", "index", "plan"], index: ["scan", "plan"],
    thread: ["pool", "blocked", "dump"], threads: ["thread", "pool"], starvation: ["thread", "pool", "queue"],
    retry: ["retries", "storm", "backoff"], retries: ["retry", "storm"], cascade: ["cascading", "failure"], cascading: ["cascade"],
    deploy: ["rollout", "release", "rollback"], deployment: ["rollout", "release", "rollback"], rollout: ["deploy", "release"], rollback: ["revert", "deploy"],
    migration: ["flyway", "liquibase", "schema"], flyway: ["migration", "schema"], config: ["configuration", "environment", "property"], secret: ["config", "credential"],
    race: ["concurrent", "lost", "update"], inconsistent: ["consistency", "drift", "mismatch"], missing: ["lost", "loss"], lost: ["missing", "loss"],
  };
  const stem = w => {
    if (w.length <= 4 || /^\d+$/.test(w)) return w;
    return w.replace(/ies$/, "y").replace(/(ing|ed|ly|s)$/, "").replace(/(.)\1$/, "$1") || w;
  };
  const tok = s => (String(s).toLowerCase().match(/[a-z0-9][a-z0-9.+_-]*/g) || []).map(t => t.replace(/[.+_-]+$/, "")).filter(Boolean);

  const docs = [], inv = new Map();
  const addDoc = (d, fields) => {
    const idx = docs.push(d) - 1;
    for (const [text, w] of fields) {
      if (!text) continue;
      const seen = new Set();
      for (const raw of tok(text)) for (const t of new Set([raw, stem(raw)])) { if (STOP.has(t) || t.length < 2) continue; const key = idx + ":" + t; if (seen.has(key)) continue; seen.add(key); let m = inv.get(t); if (!m) inv.set(t, m = new Map()); m.set(idx, (m.get(idx) || 0) + w); }
    }
  };
  const flat = o => Array.isArray(o) ? o.map(flat).join(" ") : o && typeof o === "object" ? Object.values(o).map(flat).join(" ") : o || "";

  let built = false;
  function build() {
    if (built) return; built = true;
    const cat = Object.fromEntries(PM.cats.map(c => [c.id, c.name]));
    for (const s of PM.scenarios) addDoc({ type: "scenario", id: s.id, title: s.name, sub: cat[s.cat], url: `#/s/${s.id}`, ref: s }, [[s.name, 9], [s.kw.join(" "), 8], [s.id.replace(/-/g, " "), 4], [cat[s.cat] + " " + s.tech.join(" ") + " " + s.comps.join(" "), 3], [flat(s.sym.logs) + " " + flat(s.sym.user), 3], [flat(s.sym.app) + " " + flat(s.sym.metrics), 2], [s.causes.map(c => c.name).join(" "), 3], [flat(s.causes), 1], [s.steps.map(x => x.what + " " + x.cmd).join(" "), 1], [flat(s.fix) + " " + flat(s.mit), .5]]);
    for (const c of PM.commands) addDoc({ type: "command", id: c.id, title: c.name, sub: c.group, url: `#/cmds?id=${c.id}`, ref: c }, [[c.name, 8], [c.purpose, 4], [c.syntax + " " + c.example, 3], [c.group, 3], [c.interp + " " + c.mistakes, 1]]);
    for (const m of PM.learn) { let sec = 0; for (const part of m.body.split(/^(?=## )/m)) { const h = part.match(/^## (.*)/); if (!h) continue; addDoc({ type: "learn", id: m.id + sec, title: h[1], sub: m.title, url: `#/learn/${m.id}?s=${sec}` }, [[h[1], 8], [part.slice(0, 2400), 1]]); sec++; } }
    for (const s of PM.sims) addDoc({ type: "sim", id: s.id, title: s.title, sub: "Simulator · " + s.level, url: `#/sim/${s.id}` }, [[s.title, 8], [s.intro, 3]]);
  }

  function query(q, limit = 30) {
    build(); const base = tok(q).filter(t => !STOP.has(t)); if (!base.length) return [];
    const terms = new Map(); const put = (t, w) => terms.set(t, Math.max(terms.get(t) || 0, w));
    for (const b of base) { put(b, 1); const sb = stem(b); put(sb, 1); for (const e of SYN[b] || SYN[sb] || []) put(e, .45); }
    const N = docs.length, scores = new Map();
    for (const [t, w] of terms) {
      const keys = []; if (inv.has(t)) keys.push([t, 1]);
      if (t.length >= 3) for (const k of inv.keys()) if (k !== t && k.startsWith(t)) keys.push([k, .55]);
      for (const [k, kw] of keys) { const m = inv.get(k), idf = Math.log(1 + N / m.size); for (const [d, tw] of m) scores.set(d, (scores.get(d) || 0) + Math.min(tw, 14) * idf * w * kw); }
    }
    const lq = q.toLowerCase().trim();
    for (const [d, s] of scores) { const doc = docs[d]; let bonus = 0; if (doc.title.toLowerCase().includes(lq)) bonus += 25; if (doc.ref?.kw?.some(k => lq.includes(k.toLowerCase()) || k.toLowerCase().includes(lq))) bonus += 18; scores.set(d, s + bonus); }
    const coverage = d => base.filter(b => inv.get(b)?.has(d) || inv.get(stem(b))?.has(d)).length;
    return [...scores].map(([d, s]) => ({ doc: docs[d], score: s * (1 + 0.35 * coverage(d) / base.length) })).sort((a, b) => b.score - a.score).slice(0, limit).map(r => r.doc);
  }
  return { query, build };
})();
