// Production Mastery — views, router and interactions.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = MD.esc, inl = MD.inline;
  const CAT = Object.fromEntries(PM.cats.map(c => [c.id, c]));
  const SC = Object.fromEntries(PM.scenarios.map(s => [s.id, s]));
  const SIM = Object.fromEntries(PM.sims.map(s => [s.id, s]));
  const main = $("#main");
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const sev = n => `<span class="sev sev${n}" title="Severity ${n}">SEV${n}</span>`;

  const toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 1800); };
  const copyText = async text => { try { await navigator.clipboard.writeText(text); } catch { const a = document.createElement("textarea"); a.value = text; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); } catch { } a.remove(); } };
  async function exportText(name, text, mime = "text/markdown") {
    const cp = window.Capacitor;
    if (cp?.isNativePlatform?.() && cp.Plugins?.Filesystem && cp.Plugins?.Share) {
      try { const r = await cp.Plugins.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" }); await cp.Plugins.Share.share({ title: name, url: r.uri }); return; } catch (e) { if (/cancel/i.test(String(e))) return; }
    }
    const file = new File([text], name, { type: mime });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ---------- shared pieces ----------
  const scCard = s => `<a class="card sc tap" href="#/s/${s.id}"><div class="meta">${sev(s.sev)}<span class="cat">${esc(CAT[s.cat].name)}</span>${Store.studied(s.id) ? '<span class="tag tag-ok">✓ studied</span>' : ""}</div><h3>${esc(s.name)}</h3><p>${esc(s.sym.user[0] || "")}</p></a>`;
  const scRow = s => `<a class="li" href="#/s/${s.id}"><div class="grow"><b>${esc(s.name)}</b><span class="s">${esc(CAT[s.cat].name)} · ${cap(s.diff)}</span></div>${sev(s.sev)}<span class="go">${ic("right")}</span></a>`;
  const sec = (title, right = "") => `<div class="sec"><h2>${title}</h2>${right}</div>`;
  const back = (href, label = "Back") => `<button class="back" data-a="back" data-href="${href}">${ic("left")}${label}</button>`;
  const guessLang = c => /^\s*(SELECT|EXPLAIN|SHOW|WITH|ALTER|SET|UPDATE|INSERT|DELETE|CREATE)\b/i.test(c) ? "sql" : /^\s*(histogram_quantile|rate|sum|avg|max|min|increase|irate|count|topk|\w+_\w+\{)/.test(c) ? "promql" : "bash";
  const stepCode = c => MD.codeBlock(c, guessLang(c));

  const SYMS = [
    ["API response time suddenly increased", "api-latency-spike", "gauge"], ["Application returning HTTP 500", "api-http-500", "alert"], ["502 / 503 from the gateway", "api-http-502-503", "net"], ["504 Gateway Timeout", "api-http-504", "clock"],
    ["CPU stuck at 100%", "jvm-cpu-hot-thread", "cpu"], ["JVM heap keeps growing", "jvm-memory-leak", "pulse"], ["OutOfMemoryError", "jvm-oom-heap", "flame"], ["Garbage collection constantly running", "jvm-gc-excessive", "refresh"],
    ["Database connections exhausted", "db-pool-exhaustion", "db"], ["Requests stuck, nothing completes", "jvm-thread-starvation", "clock"], ["Deadlocks occurring", "jvm-deadlock", "lock"], ["Queries suddenly slow", "db-slow-query", "db"],
    ["Kafka consumer lag increasing", "kafka-consumer-lag", "msg"], ["Messages processed multiple times", "kafka-duplicate-processing", "msg"], ["Redis is unavailable", "redis-unavailable", "layers"], ["One service failing, others healthy", "dist-partial-failure", "net"],
    ["Works locally, fails in production", "deploy-works-locally", "rocket"], ["Intermittent timeouts", "api-intermittent-failures", "zap"], ["Kubernetes pods keep restarting", "k8s-crashloopbackoff", "box"], ["Retry storm after a blip", "dist-retry-storm", "refresh"],
  ];
  const TRY = ["My application CPU is 100%", "HikariCP connection pool is exhausted", "Kafka consumer lag is increasing", "My application is stuck and not processing requests", "OOMKilled", "504 gateway timeout"];
  const QUICK = [
    ["Latency is up", ["Compare p50/p95/p99 with the same hour yesterday: is it all requests or only the tail?", "Check deploys, config, feature-flag and traffic changes in the last hour", "Split by endpoint, instance and region: one slow pod or everyone?", "Look at CPU, GC pauses, thread-pool queues and connection-pool wait", "Open a slow trace: which span grew, app, DB or a downstream call?"]],
    ["Error rate is up", ["Which status codes and endpoints, and when did the first error appear?", "Does the first error line up with a deploy, dependency blip or cert/credential expiry?", "Group exceptions in logs by type and message; find the dominant one", "Check dependencies (DB, cache, broker, downstream) for the same timestamp", "If a release correlates, roll back first and investigate second"]],
    ["Saturation (USE)", ["CPU: utilization and run-queue; container CPU throttling", "Memory: heap after GC, RSS vs limit, swap/OOM events", "Threads and pools: active vs max, queue depth, rejected tasks", "Connections: DB pool pending, sockets in TIME_WAIT/CLOSE_WAIT", "Disk and network: IOPS, latency, bandwidth, retransmits"]],
    ["Memory keeps growing", ["Heap after full GC trending up? (leak) or sawtooth stable? (healthy)", "Is it heap, metaspace, direct or native? Compare RSS with heap size", "jcmd GC.class_histogram twice, minutes apart: what grows?", "Take a heap dump only if disk and pause budget allow; analyse retained size", "Correlate growth with traffic, a feature or a deploy"]],
    ["Requests are stuck", ["Thread dump x3, 5–10 s apart: same threads on the same frame?", "BLOCKED/WAITING on a lock, pool or socket read: who holds it?", "Pool metrics: active == max, pending > 0", "Downstream calls without timeouts?", "Restart is a mitigation, not a diagnosis: capture dumps first"]],
    ["Right after a deploy", ["Diff the release: code, config, dependencies, schema, flags", "Compare old and new versions side by side (canary or per-pod metrics)", "Check startup logs, readiness and error rate of new pods", "Is the schema/migration backward compatible with the old version still running?", "Roll back if the blast radius is growing; keep the broken pod for forensics"]],
  ];

  // ---------- views ----------
  function viewHome() {
    const common = PM.scenarios.filter(s => s.freq === "common").sort((a, b) => a.sev - b.sev).slice(0, 8);
    const crit = PM.scenarios.filter(s => s.sev === 1).slice(0, 6);
    const recent = Store.get().recent.map(id => SC[id]).filter(Boolean).slice(0, 4);
    const saved = Store.get().saved.map(id => SC[id]).filter(Boolean).slice(0, 4);
    const studied = Object.keys(Store.get().studied).filter(id => SC[id]).length, simDone = Object.keys(Store.get().sim).length;
    const tops = PM.commands.filter(c => c.top).slice(0, 6);
    return `
    <section class="hero">
      <div class="eyebrow">Production Engineering Mastery</div>
      <h1>What is happening in production?</h1>
      <p>Describe a symptom, paste an error or exception, or search a metric. You get a guided investigation, not a guess.</p>
      <form class="sbox" data-form="search" role="search">${ic("search")}<input id="hq" type="search" placeholder="Error, exception, symptom…" autocomplete="off" enterkeyhint="search" aria-label="Search production issues"><button class="btn pri" type="submit">Diagnose</button></form>
      <div class="try">${TRY.map(t => `<button class="chip" data-a="try" data-q="${esc(t)}">${esc(t)}</button>`).join("")}</div>
      <div class="stat-row"><div class="stat"><b>${PM.scenarios.length}</b><span>Production scenarios</span></div><div class="stat"><b>${PM.learn.length}</b><span>Deep-dive labs</span></div><div class="stat"><b>${PM.commands.length}</b><span>Commands, safety-labelled</span></div><div class="stat"><b>${PM.sims.length}</b><span>Incident simulations</span></div></div>
    </section>
    ${recent.length ? sec("Continue where you left off") + `<div class="card list-card">${recent.map(scRow).join("")}</div>` : ""}
    ${sec("Start from a symptom", `<a href="#/scenarios">All scenarios</a>`)}
    <div class="grid g2">${SYMS.map(([t, id, ico]) => `<a class="card sym tap" href="#/s/${id}"><span class="dot">${ic(ico)}</span><b>${esc(t)}</b></a>`).join("")}</div>
    ${sec("Critical playbooks", `<a href="#/scenarios?sev=1">All SEV1</a>`)}
    <div class="grid g2">${crit.map(scCard).join("")}</div>
    ${sec("Most common incidents")}
    <div class="card list-card">${common.map(scRow).join("")}</div>
    ${sec("Browse by category")}
    <div class="grid g3">${PM.cats.map(c => `<a class="card sym tap" href="#/scenarios?cat=${c.id}"><span class="dot">${ic(c.icon)}</span><div><b>${esc(c.name)}</b><span>${PM.scenarios.filter(s => s.cat === c.id).length} scenarios</span></div></a>`).join("")}</div>
    ${sec("Quick diagnostic checklists")}
    <div class="stack">${QUICK.map(([t, items]) => `<details class="cmd"><summary><span class="grow"><b>${esc(t)}</b></span>${ic("down", "i ch")}</summary><div class="body"><div class="card flat list-card" style="border:0">${items.map((x, i) => `<div class="pb" style="padding:8px 6px"><span class="n">${i + 1}</span><span>${inl(x)}</span></div>`).join("")}</div></div></details>`).join("")}</div>
    ${tops.length ? sec("Common commands", `<a href="#/cmds">Command library</a>`) + tops.map(c => `<div class="cmdq"><code>${esc(c.example.split("\n")[0])}</code><span class="${c.kind === "mut" ? "mut" : c.kind === "hv" ? "mut hv" : "ro"}">${MD.LABEL[c.kind]}</span><button class="cp" data-a="copyq" data-t="${esc(c.example.split("\n")[0])}" aria-label="Copy">${ic("copy")}</button></div>`).join("") : ""}
    ${sec("Incident response templates", `<a href="#/tpl">All templates</a>`)}
    <div class="grid g2">${TPL.slice(0, 4).map(t => `<a class="card sym tap" href="#/tpl/${t.id}"><span class="dot">${ic(t.icon)}</span><div><b>${esc(t.title)}</b><span>${esc(t.desc)}</span></div></a>`).join("")}</div>
    ${saved.length ? sec("Saved scenarios", `<a href="#/you">See all</a>`) + `<div class="card list-card">${saved.map(scRow).join("")}</div>` : ""}
    ${sec("Learning progress")}
    <div class="card row" style="gap:18px"><div class="ring" style="--p:${pct(studied, PM.scenarios.length)}"><i>${pct(studied, PM.scenarios.length)}%</i></div><div style="flex:1"><b>${studied} of ${PM.scenarios.length} scenarios studied</b><div class="muted" style="font-size:.88rem;margin-top:2px">${simDone} of ${PM.sims.length} simulations attempted${Store.streak() ? ` · ${Store.streak()}-day streak` : ""}</div><div class="bar" style="margin-top:10px"><i style="width:${pct(studied, PM.scenarios.length)}%"></i></div></div></div>`;
  }

  // ----- search -----
  function resultsHTML(q) {
    const res = Search.query(q, 40); if (!res.length) return `<div class="empty">No match for “${esc(q)}”. Try an error message, exception name, HTTP status or a symptom like “latency” or “stuck”.</div>`;
    const grp = (t, label, ico) => { const r = res.filter(x => x.type === t).slice(0, t === "scenario" ? 10 : 5); return r.length ? sec(label) + `<div class="card list-card">${r.map(x => t === "scenario" ? scRow(x.ref) : `<a class="li" href="${x.url}"><span class="dot" style="width:30px;height:30px;border-radius:9px;background:var(--surface-2);display:grid;place-items:center;color:var(--text-2)">${ic(ico)}</span><div class="grow"><b>${esc(x.title)}</b><span class="s">${esc(x.sub)}</span></div><span class="go">${ic("right")}</span></a>`).join("")}</div>` : ""; };
    return grp("scenario", "Scenarios", "alert") + grp("learn", "Lab sections", "book") + grp("command", "Commands", "terminal") + grp("sim", "Simulations", "play");
  }
  function viewSearch(p) {
    const q = p.q || "";
    return `<div class="page-h"><h1>Search</h1></div><form class="sbox" data-form="search">${ic("search")}<input id="sq" type="search" value="${esc(q)}" placeholder="Error message, exception, status code, symptom…" autocomplete="off" aria-label="Search" enterkeyhint="search"></form>
    <div id="results">${q ? resultsHTML(q) : `<div class="stack"><p class="muted" style="margin-top:18px">Search understands natural language. Try:</p><div class="chips wrapped">${TRY.concat(["java.lang.OutOfMemoryError", "Connection reset by peer", "CrashLoopBackOff", "p99 latency spike", "deadlock detected", "duplicate key"]).map(t => `<button class="chip" data-a="try" data-q="${esc(t)}">${esc(t)}</button>`).join("")}</div></div>`}</div>`;
  }

  // ----- scenarios list -----
  const F = { cat: "", sev: 0, diff: "", q: "" };
  function listHTML() {
    let list = F.q ? Search.query(F.q, 120).filter(d => d.type === "scenario").map(d => d.ref) : PM.scenarios.slice();
    list = list.filter(s => (!F.cat || s.cat === F.cat) && (!F.sev || s.sev === F.sev) && (!F.diff || s.diff === F.diff));
    if (!F.q) list.sort((a, b) => a.sev - b.sev || a.name.localeCompare(b.name));
    return `<div class="muted" style="font-size:.84rem;margin:2px 0 10px">${list.length} scenario${list.length === 1 ? "" : "s"}</div>` + (list.length ? `<div class="grid g2">${list.map(scCard).join("")}</div>` : `<div class="empty">No scenarios match these filters.</div>`);
  }
  const chipRow = (items, cur, act) => `<div class="chips">${items.map(([v, l]) => `<button class="chip${String(cur) === String(v) ? " on" : ""}" data-a="${act}" data-v="${v}">${l}</button>`).join("")}</div>`;
  function filtersHTML() {
    return chipRow([["", "All categories"], ...PM.cats.map(c => [c.id, c.name.replace(" & ", " & ")])], F.cat, "fcat") + chipRow([[0, "Any severity"], [1, "SEV1"], [2, "SEV2"], [3, "SEV3"], [4, "SEV4"]], F.sev, "fsev") + chipRow([["", "Any level"], ["beginner", "Beginner"], ["intermediate", "Intermediate"], ["advanced", "Advanced"], ["expert", "Expert"]], F.diff, "fdiff");
  }
  function viewScenarios(p) {
    if (p.cat != null) F.cat = p.cat; if (p.sev != null) F.sev = +p.sev; if (p.diff != null) F.diff = p.diff;
    return `<div class="page-h"><h1>Production scenarios</h1><p>${PM.scenarios.length} incidents, each with symptoms, impact, investigation, root causes, mitigation, fix, verification and prevention.</p></div>
    <div class="sbox" style="height:48px;margin:12px 0">${ic("search")}<input id="fq" type="search" value="${esc(F.q)}" placeholder="Filter by symptom, error or technology" autocomplete="off" aria-label="Filter scenarios"></div>
    <div id="filters">${filtersHTML()}</div><div id="list">${listHTML()}</div>`;
  }

  // ----- scenario detail -----
  const SECS = [["overview", "Overview"], ["flow", "Flow"], ["first5", "First 5 min"], ["investigate", "Investigate"], ["causes", "Root causes"], ["mitigate", "Mitigate"], ["fix", "Fix"], ["verify", "Verify"], ["prevent", "Prevent"], ["doc", "Document"]];
  const F5L = [["Confirm the incident", "Is it real and user-visible? Check the alert against an independent signal."], ["Check blast radius", "All users or a slice? One region, tenant, endpoint or instance?"], ["Identify affected services", "Start at the user-facing edge and walk the call chain."], ["Compare with baseline", "Same time yesterday and last week, not an arbitrary threshold."], ["Check recent changes", "Deploys, config, flags, schema, certs, traffic, infra."], ["Check dependencies", "Database, cache, broker, downstream services, DNS, cloud status."], ["Mitigate or roll back?", "Stop the bleeding first; permanent fix later."]];
  const kvList = (title, items, code) => items && items.length ? `<div class="card flat"><h4>${title}</h4><ul>${items.map(i => `<li>${code ? `<code>${esc(i)}</code>` : inl(i)}</li>`).join("")}</ul></div>` : "";
  const blk = (n, id, title, lead, body) => `<section class="blk" id="b-${id}"><h2><span class="no">${String(n).padStart(2, "0")}</span>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ""}${body}</section>`;

  function docDefaults(s) {
    return {
      title: `${s.name}: postmortem`, summary: `On <date>, ${s.name.toLowerCase()} affected ${s.imp.who.toLowerCase()} for <duration>. It was mitigated by <action> and fully resolved by <fix>.`,
      impact: `${s.imp.who}\nAvailability: ${s.imp.avail}\nData: ${s.imp.data}\nRevenue: ${s.imp.revenue}\nScope: ${s.imp.scope}`,
      timeline: `T+0   Detection: <alert / user report>\nT+5   Incident declared (SEV${s.sev}), owner: <name>\nT+10  Hypotheses tested: ${s.steps.slice(0, 3).map(x => x.what).join("; ")}\nT+20  Mitigation: ${s.mit[0].a}\nT+30  Recovery verified: ${s.ver[0].d}\nT+60  Resolved; monitoring`,
      root: `Candidates (keep the confirmed one, delete the rest):\n${s.causes.map(c => "- " + c.name).join("\n")}`,
      trigger: "", detection: "Detected by: <alert / customer / engineer>. Time to detect: <n> min.\nWhy not earlier: <missing alert, wrong threshold, no dashboard>.",
      resolution: `Mitigation: ${s.mit.map(m => m.a).join(" / ")}\nPermanent fix: ${s.fix.map(f => f.d).slice(0, 2).join(" ")}`,
      well: "- ", wrong: "- ", lucky: "- ", actions: s.prev.map(p => `[ ] ${cap(p.k)}: ${p.d} (owner: <name>, due: <date>)`).join("\n"),
    };
  }
  const POSTMORTEM = TPL.find(t => t.id === "postmortem");
  const docMD = (o, title) => `# ${o.title || title}\n\n` + POSTMORTEM.fields.filter(f => f.k !== "title").map(f => `## ${f.l}\n${o[f.k] || ""}\n`).join("\n");

  function viewScenario(id) {
    const s = SC[id]; if (!s) return notFound();
    Store.addRecent(id);
    const sy = s.sym;
    const overview = `<div class="kvs">${kvList("User-facing", sy.user)}${kvList("Application behavior", sy.app)}${kvList("Logs", sy.logs, 1)}${kvList("Metrics", sy.metrics)}${kvList("Distributed traces", sy.traces)}${kvList("Infrastructure", sy.infra)}</div>
      <h3 style="margin:22px 0 10px;font-size:.95rem">Business impact</h3><div class="imp"><div><b>Who is affected</b><span>${inl(s.imp.who)}</span></div><div><b>Availability</b><span>${inl(s.imp.avail)}</span></div><div><b>Data at risk</b><span>${inl(s.imp.data)}</span></div><div><b>Revenue</b><span>${inl(s.imp.revenue)}</span></div><div><b>Scope</b><span>${inl(s.imp.scope)}</span></div></div>`;
    const flow = `<div class="diag">${Diagram.seq(s.flow)}</div>${s.flowNote ? `<p class="muted" style="margin:10px 2px 0;font-size:.9rem">${inl(s.flowNote)}</p>` : ""}<div class="chain"><span class="eyebrow" style="margin-right:4px">Components</span>${s.comps.map(c => `<span class="tag">${esc(c)}</span>`).join("")}</div>`;
    const first5 = `<div class="card flat" style="padding:4px 0">${F5L.map(([t, g], i) => `<div class="ck${Store.f5(id, i) ? " done" : ""}" data-a="f5" data-id="${id}" data-i="${i}" role="checkbox" tabindex="0" aria-checked="${Store.f5(id, i)}"><span class="box">${ic("check")}</span><span class="tx"><b>${i + 1}. ${t}</b><span>${g}</span><span style="color:var(--text);margin-top:3px">${inl(s.f5[i] || "")}</span></span></div>`).join("")}</div>
      <div class="callout tip"><b class="t">Mitigation ≠ resolution</b>Mitigation stops the impact fast (rollback, scale out, shed load, fail over, disable a flag). Resolution removes the cause. Do the first within minutes; do not skip the second.</div>`;
    const steps = s.steps.map((x, i) => `<details class="step"${i === 0 ? " open" : ""}><summary><b>${inl(x.what)}</b>${ic("down")}</summary><div class="body"><dl>
      <div><dt>Why check it</dt><dd>${inl(x.why)}</dd></div><div class="two"><div><dt>Where</dt><dd>${inl(x.where)}</dd></div><div><dt>Tool</dt><dd>${inl(x.tool)}</dd></div></div>
      ${x.cmd ? `<div><dt>Command</dt><dd>${stepCode(x.cmd)}</dd></div>` : ""}
      <div><dt>Expected output</dt><dd>${inl(x.expect)}</dd></div><div><dt>How to interpret it</dt><dd>${inl(x.interp)}</dd></div>
      <div><dt>A positive finding means</dt><dd class="pos">${inl(x.pos)}</dd></div><div><dt>Investigate next</dt><dd class="nxt">${inl(x.next)}</dd></div></dl></div></details>`).join("");
    const investigate = `<div class="callout"><b class="t">How to use this</b>The tree is a map, not a script. Start with the cheapest question that splits the possibilities in half, let each answer redirect you, and drop any branch the evidence rules out.</div>
      <div class="card tree-wrap">${Diagram.tree(s.tree)}</div><h3 style="margin:22px 0 10px;font-size:.95rem">Step-by-step investigation</h3><div class="steps">${steps}</div>`;
    const causes = s.causes.map((c, i) => `<details class="cause"${i === 0 ? " open" : ""}><summary><b>${inl(c.name)}</b>${ic("down")}</summary><div class="body">
      <div><h4>Evidence supporting it</h4><p>${inl(c.support)}</p></div><div><h4>Evidence that would disprove it</h4><p>${inl(c.disprove)}</p></div><div><h4>How to isolate it</h4><p>${inl(c.isolate)}</p></div><div><h4>How to confirm it</h4><p>${inl(c.confirm)}</p></div><div><h4>Common false positives</h4><p>${inl(c.fp)}</p></div></div></details>`).join("");
    const mit = s.mit.map(m => `<div class="act mit"><b class="k">Mitigation</b><p><b>${inl(m.a)}</b></p><p><b>Risk / trade-off:</b> ${inl(m.risk)}</p><p><b>Rollback:</b> ${inl(m.rb)}</p></div>`).join("");
    const FIXL = { code: "Code", arch: "Architecture", db: "Database", config: "Configuration", infra: "Infrastructure" };
    const fix = s.fix.map(f => `<div class="act fixc"><b class="k">${FIXL[f.k] || cap(f.k)}</b><p>${inl(f.d)}</p></div>`).join("") + s.code.map(c => MD.codeBlock(c.body.replace(/\n$/, ""), c.lang, { title: c.title || c.lang, kind: null }).replace("<pre", '<pre style="margin-top:12px"')).join("");
    const VL = { metric: "Metrics to monitor", log: "Logs to inspect", trace: "Traces to compare", load: "Load test", regression: "Regression test", recovery: "Recovery criteria" };
    const ver = s.ver.map(v => `<div class="act"><b class="k">${VL[v.k] || cap(v.k)}</b><p>${inl(v.d)}</p></div>`).join("");
    const PL = { alert: "Alert", dashboard: "Dashboard", slo: "SLO", test: "Automated test", capacity: "Capacity planning", resilience: "Resilience pattern", review: "Code review" };
    const prev = s.prev.map(v => `<div class="act"><b class="k">${PL[v.k] || cap(v.k)}</b><p>${inl(v.d)}</p></div>`).join("");
    const o = Store.doc(id) || docDefaults(s);
    const doc = `<div class="tpl-f" data-doc="${id}">${POSTMORTEM.fields.map(f => `<div><label>${f.l}${f.h ? ` <span class="hint">· ${esc(f.h)}</span>` : ""}</label>${f.t === "text" ? `<input class="field" data-k="${f.k}" value="${esc(o[f.k] || "")}">` : `<textarea class="field" data-k="${f.k}" rows="${f.k === "timeline" || f.k === "actions" ? 7 : 4}">${esc(o[f.k] || "")}</textarea>`}</div>`).join("")}</div>
      <div class="row wrap" style="margin-top:14px"><button class="btn pri" data-a="doccopy" data-id="${id}">${ic("copy")}Copy Markdown</button><button class="btn" data-a="docexport" data-id="${id}">${ic("download")}Export .md</button><button class="btn ghost" data-a="docreset" data-id="${id}">Reset to template</button></div>`;
    const rel = s.rel.map(r => SC[r]).filter(Boolean);
    const saved = Store.isSaved(id), st = Store.studied(id);
    return `${back("#/scenarios", "Scenarios")}
    <div class="s-head"><div class="row wrap" style="gap:8px">${sev(s.sev)}<a class="tag" href="#/scenarios?cat=${s.cat}">${esc(CAT[s.cat].name)}</a><span class="tag">${cap(s.diff)}</span><span class="tag">${cap(s.freq)}</span></div>
      <h1>${esc(s.name)}</h1><div class="kv"><span><b>Components</b> ${esc(s.comps.join(" · "))}</span></div><div class="kv"><span><b>Technologies</b> ${esc(s.tech.join(" · "))}</span></div>
      <div class="s-tools"><button class="btn sm" data-a="save" data-id="${id}">${ic("bookmark")}<span>${saved ? "Saved" : "Save"}</span></button><button class="btn sm${st ? " pri" : ""}" data-a="studied" data-id="${id}">${ic("check")}<span>${st ? "Studied" : "Mark studied"}</span></button></div></div>
    <div class="sec-nav"><div class="chips">${SECS.map(([k, l], i) => `<button class="chip${i ? "" : " on"}" data-a="goto" data-t="b-${k}">${l}</button>`).join("")}</div></div>
    ${blk(1, "overview", "Overview", "What engineers observe, and what it costs the business.", overview)}
    ${blk(2, "flow", "Architecture and request flow", "Where the request travels, and where it breaks.", flow)}
    ${blk(3, "first5", "First 5 minutes", "Tick items as you go. Your progress is saved on this device.", first5)}
    ${blk(4, "investigate", "Investigation", "Evidence first, conclusions last.", investigate)}
    ${blk(5, "causes", "Root causes", "One symptom, several possible causes. Treat each as a hypothesis to confirm or eliminate.", causes)}
    ${blk(6, "mitigate", "Immediate mitigation", "Safe ways to reduce impact now, with their risks and how to undo them.", mit)}
    ${blk(7, "fix", "Permanent solution", "", fix)}
    ${blk(8, "verify", "Verification", "Prove it is fixed with evidence, not silence.", ver)}
    ${blk(9, "prevent", "Prevention", "", prev)}
    ${blk(10, "doc", "Incident documentation", "Pre-filled blameless postmortem. Edit freely; it saves automatically.", doc)}
    ${rel.length ? sec("Related scenarios") + `<div class="card list-card">${rel.map(scRow).join("")}</div>` : ""}`;
  }

  // ----- learn -----
  function viewLearn() {
    return `<div class="page-h"><h1>Deep-dive labs</h1><p>Handbook chapters that explain the machinery behind the scenarios: observability, the JVM, databases, concurrency, networks, Kubernetes and failure patterns.</p></div>
    <div class="grid g2" style="margin-top:14px">${PM.learn.map(m => `<a class="card mod tap" href="#/learn/${m.id}"><span class="ico">${ic(m.icon)}</span><div><h3>${esc(m.title)}</h3><p>${esc(m.blurb)}</p></div></a>`).join("")}</div>`;
  }
  function viewModule(id, p) {
    const m = PM.learn.find(x => x.id === id); if (!m) return notFound();
    const html = MD.render(m.body); const heads = [...m.body.matchAll(/^## (.*)$/gm)].map(x => x[1]);
    return `${back("#/learn", "Labs")}<div class="page-h"><h1>${esc(m.title)}</h1><p>${esc(m.blurb)}</p></div>
    <div class="toc">${heads.map((h, i) => `<button class="chip" data-a="goto" data-t="h2-${i}">${inl(h)}</button>`).join("")}</div><article class="prose" id="prose">${html}</article>${nextModule(m)}`;
  }
  const nextModule = m => { const i = PM.learn.indexOf(m), n = PM.learn[i + 1]; return n ? `<a class="card sym tap" style="margin-top:34px" href="#/learn/${n.id}"><span class="dot">${ic(n.icon)}</span><div><span class="eyebrow">Next lab</span><b>${esc(n.title)}</b></div></a>` : ""; };

  // ----- simulator -----
  let S = null;
  const LV = ["beginner", "intermediate", "advanced", "expert"];
  function viewSimList() {
    return `<div class="page-h"><h1>Incident simulator</h1><p>You get a realistic alert. Decide what to inspect, read the evidence, then name the root cause, pick a mitigation and a prevention. The cause is never handed to you.</p></div>` +
      LV.map(l => { const list = PM.sims.filter(s => s.level === l); return list.length ? sec(`<span class="lvl ${l}">${l}</span>`) + `<div class="grid g2">${list.map(s => { const r = Store.sim(s.id); return `<a class="card sc tap" href="#/sim/${s.id}"><div class="meta"><span class="cat">${esc(s.mins)}</span>${r ? `<span class="tag tag-ok">best ${r.best}</span>` : ""}</div><h3>${esc(s.title)}</h3><p>${esc(s.intro)}</p></a>`; }).join("")}</div>` : ""; }).join("");
  }
  function simScore() {
    const sim = SIM[S.id], keys = sim.acts.filter(a => a.kind === "key"), used = S.used.map(i => sim.acts.find(a => a.id === i));
    const keyHit = used.filter(a => a.kind === "key").length, noise = used.filter(a => a.kind === "noise").length;
    const rc = sim.rc.find(o => o.id === S.rc), mit = sim.mit.find(o => o.id === S.mit), pv = sim.prev.find(o => o.id === S.prev);
    const inv = Math.round(30 * keyHit / keys.length + Math.max(0, 10 - 3 * noise));
    const score = inv + (rc?.ok ? 30 : 0) + (mit?.ok ? 15 : 0) + (pv?.ok ? 15 : 0);
    return { score, inv, keyHit, keyTotal: keys.length, noise, rc, mit, pv, used, missed: keys.filter(k => !S.used.includes(k.id)) };
  }
  function viewSim(id) {
    const sim = SIM[id]; if (!sim) return notFound();
    if (!S || S.id !== id) S = { id, used: [], stage: 0, rc: null, mit: null, prev: null };
    const head = `${back("#/sim", "Simulator")}<div class="row wrap" style="margin:6px 0"><span class="lvl ${sim.level}">${sim.level}</span><span class="muted" style="font-size:.84rem">${esc(sim.mins)}</span></div><h1 style="font-size:1.55rem">${esc(sim.title)}</h1>
      <div class="alert" style="margin-top:14px"><div class="eyebrow">Incoming alert</div><p>${inl(sim.intro)}</p><p style="font-size:.9rem;color:var(--text-2)">${inl(sim.alert)}</p></div>`;
    const ev = S.used.slice().reverse().map(i => { const a = sim.acts.find(x => x.id === i); return `<div class="ev"><div class="hd"><span>${esc(a.label)}</span><span class="muted">${esc(a.group)}</span></div><pre>${esc(a.ev)}</pre></div>`; }).join("");
    if (S.stage === 0) {
      const groups = [...new Set(sim.acts.map(a => a.group))];
      return `${head}<div class="hud">${ic("clock")}<span>Elapsed <b>${S.used.length * 4} min</b></span><span>Checks <b>${S.used.length}</b></span><span class="muted" style="margin-left:auto">Each check costs time</span></div>
      <h2 style="font-size:1.05rem;margin:18px 0 10px">What do you investigate next?</h2>
      ${groups.map(g => `<div class="eyebrow" style="margin:14px 0 6px">${esc(g)}</div><div class="opts">${sim.acts.filter(a => a.group === g).map(a => `<button class="opt${S.used.includes(a.id) ? " used" : ""}" data-a="simact" data-i="${a.id}" ${S.used.includes(a.id) ? "disabled" : ""}>${ic(S.used.includes(a.id) ? "check" : "search")}<span>${esc(a.label)}</span></button>`).join("")}</div>`).join("")}
      ${ev ? `<h2 style="font-size:1.05rem;margin:26px 0 10px" id="evh">Evidence collected</h2>${ev}` : ""}
      <div style="margin:22px 0"><button class="btn pri" data-a="simnext" ${S.used.length < 2 ? "disabled" : ""}>I think I know the cause ${ic("right")}</button>${S.used.length < 2 ? `<span class="muted" style="font-size:.84rem;margin-left:10px">Gather some evidence first</span>` : ""}</div>`;
    }
    const pickStage = (key, title, opts, next, label) => `${head}<div class="hud">${ic("clock")}<span>Elapsed <b>${S.used.length * 4} min</b></span><span>Checks <b>${S.used.length}</b></span></div>
      <details class="cmd" style="margin-bottom:14px"><summary><span class="grow"><b>Evidence collected (${S.used.length})</b></span>${ic("down", "i ch")}</summary><div class="body">${ev || "<p class='muted'>None</p>"}</div></details>
      <h2 style="font-size:1.1rem;margin:6px 0 12px">${title}</h2><div class="pick">${opts.map(o => `<label><input type="radio" name="pick" value="${o.id}" ${S[key] === o.id ? "checked" : ""}><span>${inl(o.text)}</span></label>`).join("")}</div>
      <div style="margin:18px 0"><button class="btn pri" data-a="${next}" disabled id="pickgo">${label} ${ic("right")}</button></div>`;
    if (S.stage === 1) return pickStage("rc", "What is the root cause?", sim.rc, "simrc", "Lock in root cause");
    if (S.stage === 2) return pickStage("mit", "Which immediate mitigation do you choose?", sim.mit, "simmit", "Apply mitigation");
    if (S.stage === 3) return pickStage("prev", "Which prevention would you prioritise?", sim.prev, "simprev", "Finish and score");
    const r = simScore();
    const verdict = r.score >= 85 ? "Principal-level triage" : r.score >= 65 ? "Solid investigation" : r.score >= 40 ? "Getting there" : "Worth a replay";
    const fbk = (o, chosen, label) => `<div class="fb ${o?.ok ? "good" : "bad"}"><b>${label}:</b> ${o?.ok ? "Correct. " : `You chose “${inl(o?.text || "nothing")}”. `}${inl(o?.ok ? o.why : o?.why || "")}${o && !o.ok ? `<br><b>Better:</b> ${inl(chosenOK(label).text)} — ${inl(chosenOK(label).why)}` : ""}</div>`;
    const chosenOK = label => (label === "Root cause" ? sim.rc : label === "Mitigation" ? sim.mit : sim.prev).find(x => x.ok);
    return `${head}<div style="margin:18px 0 8px;display:flex;align-items:center;gap:16px"><div class="ring" style="--p:${r.score};width:84px;height:84px"><i style="width:68px;height:68px;font-size:1.25rem">${r.score}</i></div><div><h2 style="font-size:1.25rem">${verdict}</h2><div class="muted" style="font-size:.88rem">${S.used.length} checks · ${S.used.length * 4} min · best ${Store.sim(id)?.best ?? r.score}</div></div></div>
    <div class="score"><div class="card"><b>${r.inv}/40</b><span>Investigation</span></div><div class="card"><b>${r.rc?.ok ? 30 : 0}/30</b><span>Root cause</span></div><div class="card"><b>${r.mit?.ok ? 15 : 0}/15</b><span>Mitigation</span></div><div class="card"><b>${r.pv?.ok ? 15 : 0}/15</b><span>Prevention</span></div></div>
    ${sec("Investigation approach")}${r.used.map((a, i) => `<div class="fb ${a.kind === "key" ? "good" : a.kind === "noise" ? "bad" : ""}"><b>${i + 1}. ${esc(a.label)}</b> <span class="tag">${a.kind === "key" ? "key signal" : a.kind === "use" ? "useful" : "low value"}</span><br>${inl(a.insight)}</div>`).join("")}
    ${sec("Missed signals")}${r.missed.length ? r.missed.map(a => `<div class="fb miss"><b>${esc(a.label)}</b><br>${inl(a.insight)}<pre class="code term" style="margin-top:8px"><code style="font-size:.74rem;white-space:pre-wrap">${esc(a.ev)}</code></pre></div>`).join("") : `<div class="fb good">None. You found every key signal.</div>`}
    ${sec("Your decisions")}${fbk(r.rc, S.rc, "Root cause")}${fbk(r.mit, S.mit, "Mitigation")}${fbk(r.pv, S.prev, "Prevention")}
    <div class="row wrap" style="margin:24px 0"><button class="btn pri" data-a="simrestart">${ic("refresh")}Replay</button><a class="btn" href="#/sim">All simulations</a></div>`;
  }

  // ----- commands -----
  const CF = { g: "", kind: "", q: "" };
  function cmdListHTML(openId) {
    let list = CF.q ? Search.query(CF.q, 150).filter(d => d.type === "command").map(d => d.ref) : PM.commands.slice();
    list = list.filter(c => (!CF.g || c.gid === CF.g) && (!CF.kind || (CF.kind === "ro" ? c.kind === "ro" : c.kind !== "ro")));
    if (!list.length) return `<div class="empty">No commands match.</div>`;
    return `<div class="muted" style="font-size:.84rem;margin:2px 0 10px">${list.length} commands</div>` + list.map(c => `<details class="cmd" id="${c.id}"${openId === c.id ? " open" : ""}><summary><span class="grow"><b>${esc(c.name)}</b><span class="s">${esc(c.purpose)}</span></span><span class="${c.kind === "mut" ? "mut" : c.kind === "hv" ? "mut hv" : "ro"}">${ic(c.kind === "ro" ? "eye" : "lock")}${MD.LABEL[c.kind]}</span>${ic("down", "i ch")}</summary><div class="body">
      <div><h4>Purpose</h4><p>${inl(c.purpose)}</p></div><div><h4>Syntax</h4>${MD.codeBlock(c.syntax, "bash", { kind: c.kind })}</div><div><h4>Example</h4>${MD.codeBlock(c.example, guessLang(c.example) === "bash" ? "bash" : guessLang(c.example), { kind: c.kind })}</div>
      <div><h4>Expected output</h4>${MD.codeBlock(c.output, "out", { kind: null })}</div><div><h4>How to interpret it</h4><p>${inl(c.interp)}</p></div><div><h4>Common mistakes</h4><p>${inl(c.mistakes)}</p></div>
      <div class="callout ${c.kind === "ro" ? "tip" : "warn"}" style="margin:0"><b class="t">Production safety</b>${inl(c.safety)}</div></div></details>`).join("");
  }
  function viewCmds(p) {
    if (p.c != null) CF.g = p.c; const groups = []; for (const c of PM.commands) if (!groups.some(g => g[0] === c.gid)) groups.push([c.gid, c.group]);
    return `${toolTabs("cmds")}<div class="page-h"><h1>Command library</h1><p>Every command is labelled <span class="ro">read-only</span>, <span class="mut hv">adds load</span> or <span class="mut">changes state</span>, with expected output and a production safety note. Always check which environment your shell points at.</p></div>
    <div class="sbox" style="height:48px;margin:12px 0">${ic("search")}<input id="cq" type="search" value="${esc(CF.q)}" placeholder="Search commands, e.g. heap dump, lag, locks" autocomplete="off" aria-label="Search commands"></div>
    <div id="cfilters">${cmdFilters(groups)}</div><div id="cmdlist">${cmdListHTML(p.id)}</div>`;
  }
  const cmdFilters = groups => chipRow([["", "All"], ...groups], CF.g, "cg") + chipRow([["", "All commands"], ["ro", "Read-only only"], ["mut", "Adds load / changes state"]], CF.kind, "ck");
  const toolTabs = cur => `<div class="seg" style="margin:10px 0 2px"><button class="${cur === "cmds" ? "on" : ""}" data-a="nav" data-href="#/cmds">Commands</button><button class="${cur === "tpl" ? "on" : ""}" data-a="nav" data-href="#/tpl">Templates</button></div>`;

  // ----- templates -----
  function tplMD(t) {
    const v = Store.tpl(t.id);
    if (t.type === "check") return `# ${t.title}\n\n` + t.groups.map(([g, items], gi) => `## ${g}\n` + items.map((x, i) => `- [${v[`${gi}.${i}`] ? "x" : " "}] ${x}`).join("\n")).join("\n\n") + "\n";
    return `# ${v.title || t.title}\n\n` + t.fields.filter(f => f.k !== "title" || t.id !== "postmortem").map(f => `## ${f.l}\n${v[f.k] || ""}\n`).join("\n");
  }
  function viewTplList() {
    return `${toolTabs("tpl")}<div class="page-h"><h1>Templates & cheat sheets</h1><p>Editable and exportable. Everything you type is saved on this device.</p></div><div class="grid g2" style="margin-top:14px">${TPL.map(t => `<a class="card mod tap" href="#/tpl/${t.id}"><span class="ico">${ic(t.icon)}</span><div><h3>${esc(t.title)}</h3><p>${esc(t.desc)}</p></div></a>`).join("")}</div>`;
  }
  function viewTpl(id) {
    const t = TPL.find(x => x.id === id); if (!t) return notFound(); const v = Store.tpl(id);
    let body;
    if (t.type === "check") {
      const total = t.groups.reduce((n, g) => n + g[1].length, 0), done = Object.keys(v).length;
      body = `<div class="card flat row" style="margin:12px 0"><div class="bar" style="flex:1"><i id="prcbar" style="width:${pct(done, total)}%"></i></div><b id="prcn" style="font-size:.86rem">${done}/${total}</b></div>` + t.groups.map(([g, items], gi) => `<h3 style="margin:22px 0 8px">${g}</h3><div class="card flat" style="padding:2px 0">${items.map((x, i) => `<div class="ck${v[`${gi}.${i}`] ? " done" : ""}" data-a="prc" data-id="${id}" data-k="${gi}.${i}" role="checkbox" tabindex="0" aria-checked="${!!v[`${gi}.${i}`]}"><span class="box">${ic("check")}</span><span class="tx"><span style="color:var(--text)">${esc(x)}</span></span></div>`).join("")}</div>`).join("");
    } else body = `<div class="tpl-f" data-tpl="${id}" style="margin-top:14px">${t.fields.map(f => `<div><label>${f.l}${f.h ? ` <span class="hint">· ${esc(f.h)}</span>` : ""}</label>${f.t === "text" ? `<input class="field" data-k="${f.k}" value="${esc(v[f.k] || "")}">` : f.t === "select" ? `<select class="field" data-k="${f.k}">${f.o.map(o => `<option${(v[f.k] || f.o[0]) === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>` : `<textarea class="field" data-k="${f.k}" rows="4">${esc(v[f.k] || "")}</textarea>`}</div>`).join("")}</div>`;
    return `${back("#/tpl", "Templates")}<div class="page-h"><h1>${esc(t.title)}</h1><p>${esc(t.desc)}</p></div>${body}
    <div class="row wrap" style="margin:20px 0"><button class="btn pri" data-a="tplcopy" data-id="${id}">${ic("copy")}Copy Markdown</button><button class="btn" data-a="tplexport" data-id="${id}">${ic("download")}Export .md</button><button class="btn ghost" data-a="tplclear" data-id="${id}">Clear</button></div>`;
  }

  // ----- you -----
  function viewYou() {
    const st = Store.get(), studied = Object.keys(st.studied).filter(id => SC[id]), saved = st.saved.map(id => SC[id]).filter(Boolean), recent = st.recent.map(id => SC[id]).filter(Boolean);
    const byCat = PM.cats.map(c => { const all = PM.scenarios.filter(s => s.cat === c.id); const d = all.filter(s => Store.studied(s.id)).length; return `<div style="margin:12px 0"><div class="row between" style="font-size:.88rem"><span>${esc(c.name)}</span><span class="muted">${d}/${all.length}</span></div><div class="bar" style="margin-top:6px"><i style="width:${pct(d, all.length)}%"></i></div></div>`; }).join("");
    return `<div class="page-h"><h1>Progress & saved</h1></div><div class="card"><div class="row" style="gap:18px"><div class="ring" style="--p:${pct(studied.length, PM.scenarios.length)}"><i>${pct(studied.length, PM.scenarios.length)}%</i></div><div><b>${studied.length} of ${PM.scenarios.length} studied</b><div class="muted" style="font-size:.88rem">${Object.keys(st.sim).length}/${PM.sims.length} simulations · ${Store.streak()}-day streak</div></div></div>${byCat}</div>
    ${sec("Saved scenarios")}${saved.length ? `<div class="card list-card">${saved.map(scRow).join("")}</div>` : `<div class="empty card flat">Tap Save on any scenario to keep it here.</div>`}
    ${recent.length ? sec("Recently viewed") + `<div class="card list-card">${recent.map(scRow).join("")}</div>` : ""}
    ${sec("Simulation results")}<div class="card list-card">${PM.sims.map(s => { const r = Store.sim(s.id); return `<a class="li" href="#/sim/${s.id}"><div class="grow"><b>${esc(s.title)}</b><span class="s">${cap(s.level)}${r ? ` · best ${r.best}/100 · ${r.runs} run${r.runs > 1 ? "s" : ""}` : " · not attempted"}</span></div><span class="go">${ic("right")}</span></a>`; }).join("")}</div>
    <div class="row wrap" style="margin-top:22px"><button class="btn" data-a="settings">${ic("sliders")}Settings & backup</button></div>`;
  }
  function openSettings() {
    const w = document.createElement("div"); w.className = "sheet-wrap"; w.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Settings"><div class="row between"><h2>Settings</h2><button class="ib" data-a="closesheet" aria-label="Close">${ic("x")}</button></div>
      <p class="eyebrow" style="margin:6px 0">Appearance</p><div class="seg" id="themeseg">${["system", "light", "dark"].map(t => `<button data-t="${t}" class="${Store.theme() === t ? "on" : ""}">${cap(t)}</button>`).join("")}</div>
      <p class="eyebrow" style="margin:22px 0 6px">Backup</p><p class="muted" style="font-size:.88rem;margin:0 0 10px">Progress, notes and templates live on this device only. Export a backup to move them between phone and web.</p>
      <div class="row wrap"><button class="btn" data-a="export">${ic("download")}Export backup</button><label class="btn" style="cursor:pointer">${ic("upload")}Import<input type="file" id="imp" accept="application/json,.json" class="sr"></label></div>
      <p class="eyebrow" style="margin:22px 0 6px">Danger zone</p><button class="btn" style="color:var(--bad)" data-a="reset">${ic("trash")}Reset all progress</button>
      <p class="muted" style="font-size:.78rem;margin-top:22px">Production Mastery · ${PM.scenarios.length} scenarios · works offline. Commands are guidance: verify the target environment before running anything that changes state.</p></div>`;
    w.addEventListener("click", e => { if (e.target === w) w.remove(); });
    document.body.appendChild(w);
    $("#themeseg", w).onclick = e => { const t = e.target.closest("button")?.dataset.t; if (!t) return; Store.setTheme(t); $$("#themeseg button", w).forEach(b => b.classList.toggle("on", b.dataset.t === t)); };
    $("#imp", w).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { Store.importJSON(await f.text()); toast("Backup imported"); w.remove(); route(); } catch (x) { toast(x.message); } };
  }

  const notFound = () => `<div class="empty" style="padding:70px 10px"><h2>Not found</h2><p>That page does not exist.</p><a class="btn pri" href="#/">Home</a></div>`;

  // ---------- router ----------
  const NAV = [["#/", "home", "Home", ["", "search"]], ["#/scenarios", "alert", "Scenarios", ["scenarios", "s"]], ["#/learn", "book", "Labs", ["learn"]], ["#/sim", "play", "Simulate", ["sim"]], ["#/cmds", "toolbox", "Toolkit", ["cmds", "tpl"]]];
  const RAIL = [["#/", "home", "Command center", ["", "search"]], ["#/scenarios", "alert", "Scenarios", ["scenarios", "s"]], ["#/learn", "book", "Deep-dive labs", ["learn"]], ["#/sim", "play", "Simulator", ["sim"]], ["#/cmds", "terminal", "Commands", ["cmds"]], ["#/tpl", "file", "Templates", ["tpl"]], ["#/you", "target", "Progress & saved", ["you"]]];
  function parse() { const h = location.hash.slice(1) || "/"; const [p, q = ""] = h.split("?"); return { parts: p.split("/").filter(Boolean), params: Object.fromEntries(new URLSearchParams(q)) }; }
  let lastKey = "";
  function route() {
    const { parts, params } = parse(), r = parts[0] || "";
    let html, title = "Production Mastery";
    if (r === "") html = viewHome();
    else if (r === "search") { html = viewSearch(params); title = "Search"; }
    else if (r === "scenarios") { html = viewScenarios(params); title = "Scenarios"; }
    else if (r === "s") { html = viewScenario(parts[1]); title = SC[parts[1]]?.name || title; }
    else if (r === "learn") { html = parts[1] ? viewModule(parts[1], params) : viewLearn(); title = "Labs"; }
    else if (r === "sim") { if (!parts[1]) S = null; html = parts[1] ? viewSim(parts[1]) : viewSimList(); title = "Simulator"; }
    else if (r === "cmds") { html = viewCmds(params); title = "Commands"; }
    else if (r === "tpl") { html = parts[1] ? viewTpl(parts[1]) : viewTplList(); title = "Templates"; }
    else if (r === "you") html = viewYou();
    else html = notFound();
    main.innerHTML = html; document.title = title === "Production Mastery" ? title : `${title} · Production Mastery`;
    const mark = (sel, defs) => $$(sel).forEach(a => a.classList.toggle("on", defs[a.getAttribute("href")]?.includes(r)));
    const mk = d => Object.fromEntries(d.map(x => [x[0], x[3]]));
    mark("#tabbar a", mk(NAV)); mark("#rail a", mk(RAIL));
    const key = parts.join("/"); if (key !== lastKey || params.s != null || params.id != null) {
      window.scrollTo(0, 0);
      if (r === "learn" && params.s != null) requestAnimationFrame(() => $(`#h2-${params.s}`)?.scrollIntoView({ block: "start" }));
      if (r === "cmds" && params.id) requestAnimationFrame(() => $(`#${CSS.escape(params.id)}`)?.scrollIntoView({ block: "center" }));
    }
    lastKey = key; after(r, parts, params);
  }
  function after(r, parts, params) {
    if (r === "learn" && parts[1]) $$("#prose h2").forEach((h, i) => { h.id = `h2-${i}`; });
    if (r === "search") { const i = $("#sq"); if (i && !i.value) i.focus(); }
    if (r === "s") { const nav = $(".sec-nav"); if (nav) spy(); }
    if (r === "sim" && parts[1] && S && S.stage > 0 && S.stage < 4) pickBind();
  }
  function pickBind() { const go = $("#pickgo"); if (!go) return; const upd = () => { go.disabled = !$('input[name="pick"]:checked'); }; $$('input[name="pick"]').forEach(i => i.onchange = upd); upd(); }
  function spy() {
    const ids = SECS.map(s => "b-" + s[0]); const chips = $$(".sec-nav .chip");
    const on = () => { let cur = 0; ids.forEach((id, i) => { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < 140) cur = i; }); chips.forEach((c, i) => c.classList.toggle("on", i === cur)); const a = chips[cur]; if (a) { const box = a.parentElement; box.scrollTo({ left: a.offsetLeft - 20, behavior: "smooth" }); } };
    spy.fn && window.removeEventListener("scroll", spy.fn); spy.fn = on; window.addEventListener("scroll", on, { passive: true });
  }

  // ---------- events ----------
  const navTo = h => { if (location.hash === h) route(); else location.hash = h; };
  function simReveal() { const y = window.scrollY; const keepOpen = document.activeElement; main.innerHTML = viewSim(S.id); window.scrollTo(0, y); }
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-a]"); if (!t) return; const a = t.dataset.a;
    if (a === "copy") { copyText($("code", t.closest("pre")).textContent); t.classList.add("ok"); t.lastChild.textContent = "Copied"; setTimeout(() => { t.classList.remove("ok"); t.lastChild.textContent = "Copy"; }, 1400); }
    else if (a === "copyq") { copyText(t.dataset.t); toast("Copied"); }
    else if (a === "theme") { Store.setTheme(Store.effective() === "dark" ? "light" : "dark"); }
    else if (a === "settings") openSettings();
    else if (a === "closesheet") t.closest(".sheet-wrap").remove();
    else if (a === "back") { if (navs > 0) { navs--; history.back(); } else navTo(t.dataset.href); }
    else if (a === "nav") navTo(t.dataset.href);
    else if (a === "try") navTo(`#/search?q=${encodeURIComponent(t.dataset.q)}`);
    else if (a === "save") { const on = Store.toggleSaved(t.dataset.id); t.querySelector("span").textContent = on ? "Saved" : "Save"; toast(on ? "Saved to your list" : "Removed from saved"); }
    else if (a === "studied") { const v = !Store.studied(t.dataset.id); Store.setStudied(t.dataset.id, v); t.classList.toggle("pri", v); t.querySelector("span").textContent = v ? "Studied" : "Mark studied"; if (v) toast("Marked as studied"); }
    else if (a === "f5") { const on = Store.f5Toggle(t.dataset.id, +t.dataset.i); t.classList.toggle("done", on); t.setAttribute("aria-checked", on); }
    else if (a === "prc") { const tv = Store.tpl(t.dataset.id); const on = !tv[t.dataset.k]; Store.setTpl(t.dataset.id, t.dataset.k, on ? 1 : 0); if (!on) { delete Store.get().tpl[t.dataset.id][t.dataset.k]; Store.save(); } t.classList.toggle("done", on); t.setAttribute("aria-checked", on); const total = $$(".ck").length, done = $$(".ck.done").length; $("#prcn").textContent = `${done}/${total}`; $("#prcbar").style.width = pct(done, total) + "%"; }
    else if (a === "goto") { const el = document.getElementById(t.dataset.t); if (el) { const y = el.getBoundingClientRect().top + scrollY - (innerWidth >= 900 ? 120 : 112); window.scrollTo({ top: y, behavior: "smooth" }); } }
    else if (a === "fcat") { F.cat = t.dataset.v; refreshList(); } else if (a === "fsev") { F.sev = +t.dataset.v; refreshList(); } else if (a === "fdiff") { F.diff = t.dataset.v; refreshList(); }
    else if (a === "cg") { CF.g = t.dataset.v; refreshCmds(); } else if (a === "ck") { CF.kind = t.dataset.v; refreshCmds(); }
    else if (a === "doccopy") { copyText(docMD(readDoc(t.dataset.id), SC[t.dataset.id].name)); toast("Copied as Markdown"); }
    else if (a === "docexport") exportText(`${t.dataset.id}-postmortem.md`, docMD(readDoc(t.dataset.id), SC[t.dataset.id].name));
    else if (a === "docreset") { delete Store.get().docs[t.dataset.id]; Store.save(); route(); $("#b-doc")?.scrollIntoView(); toast("Template restored"); }
    else if (a === "tplcopy") { copyText(tplMD(TPL.find(x => x.id === t.dataset.id))); toast("Copied as Markdown"); }
    else if (a === "tplexport") exportText(`${t.dataset.id}.md`, tplMD(TPL.find(x => x.id === t.dataset.id)));
    else if (a === "tplclear") { if (confirm("Clear everything you entered in this template?")) { Store.clearTpl(t.dataset.id); route(); } }
    else if (a === "export") exportText(`production-mastery-backup-${new Date().toISOString().slice(0, 10)}.json`, Store.exportJSON(), "application/json");
    else if (a === "reset") { if (confirm("Reset all progress, notes and templates on this device?")) { Store.reset(); document.querySelector(".sheet-wrap")?.remove(); toast("Reset"); route(); } }
    else if (a === "simact") { S.used.push(t.dataset.i); simReveal(); requestAnimationFrame(() => $("#evh")?.scrollIntoView({ block: "start", behavior: "smooth" })); }
    else if (a === "simnext") { S.stage = 1; route2(); } else if (a === "simrestart") { S = { id: S.id, used: [], stage: 0, rc: null, mit: null, prev: null }; route2(); }
    else if (a === "simrc" || a === "simmit" || a === "simprev") { const v = $('input[name="pick"]:checked')?.value; if (!v) return; if (a === "simrc") { S.rc = v; S.stage = 2; } else if (a === "simmit") { S.mit = v; S.stage = 3; } else { S.prev = v; S.stage = 4; const r = simScore(); Store.setSim(S.id, { score: r.score }); } route2(); }
  });
  const route2 = () => { main.innerHTML = viewSim(S.id); window.scrollTo(0, 0); if (S.stage > 0 && S.stage < 4) pickBind(); };
  document.addEventListener("keydown", e => {
    if ((e.key === " " || e.key === "Enter") && e.target.matches?.('.ck[data-a]')) { e.preventDefault(); e.target.click(); }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if ((e.key === "/" && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); navTo("#/search"); setTimeout(() => $("#sq")?.focus(), 30); }
  });
  function refreshList() { $("#filters").innerHTML = filtersHTML(); $("#list").innerHTML = listHTML(); }
  function refreshCmds() { const groups = []; for (const c of PM.commands) if (!groups.some(g => g[0] === c.gid)) groups.push([c.gid, c.group]); $("#cfilters").innerHTML = cmdFilters(groups); $("#cmdlist").innerHTML = cmdListHTML(); }
  const readDoc = id => { const o = Store.doc(id) || docDefaults(SC[id]); $$(`[data-doc="${id}"] [data-k]`).forEach(el => { o[el.dataset.k] = el.value; }); return o; };
  let timer;
  document.addEventListener("input", e => {
    const el = e.target;
    if (el.id === "sq") { clearTimeout(timer); timer = setTimeout(() => { const q = el.value.trim(); $("#results").innerHTML = q ? resultsHTML(q) : ""; history.replaceState(null, "", q ? `#/search?q=${encodeURIComponent(q)}` : "#/search"); }, 130); }
    else if (el.id === "fq") { clearTimeout(timer); timer = setTimeout(() => { F.q = el.value.trim(); $("#list").innerHTML = listHTML(); }, 130); }
    else if (el.id === "cq") { clearTimeout(timer); timer = setTimeout(() => { CF.q = el.value.trim(); $("#cmdlist").innerHTML = cmdListHTML(); }, 130); }
    else if (el.closest("[data-doc]")) { const id = el.closest("[data-doc]").dataset.doc; Store.setDoc(id, readDoc(id)); }
    else if (el.closest("[data-tpl]")) Store.setTpl(el.closest("[data-tpl]").dataset.tpl, el.dataset.k, el.value);
  });
  document.addEventListener("change", e => { const el = e.target; if (el.matches("select") && el.closest("[data-tpl]")) Store.setTpl(el.closest("[data-tpl]").dataset.tpl, el.dataset.k, el.value); });
  document.addEventListener("submit", e => { const f = e.target.closest("[data-form=search]"); if (!f) return; e.preventDefault(); const q = $("input", f).value.trim(); if (q) navTo(`#/search?q=${encodeURIComponent(q)}`); });
  let navs = 0; window.addEventListener("hashchange", () => { navs++; route(); });
  const themeIcon = () => $$('[data-a="theme"] [data-ic], .top [data-a="theme"]').forEach(el => { const n = Store.effective() === "dark" ? "sun" : "moon"; const host = el.dataset.ic ? el : $("[data-ic]", el); if (host) { host.dataset.ic = n; host.innerHTML = ic(n); } });
  document.addEventListener("themechange", themeIcon);
  window.addEventListener("scroll", () => $(".top").classList.toggle("scrolled", scrollY > 6), { passive: true });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => Store.theme() === "system" && Store.applyTheme());

  // ---------- boot ----------
  function boot() {
    $("#rail").innerHTML = RAIL.map(([h, i, l]) => `<a href="${h}">${ic(i)}<span>${l}</span></a>`).join("");
    $("#tabbar").innerHTML = NAV.map(([h, i, l]) => `<a href="${h}">${ic(i)}<span>${l}</span></a>`).join("");
    $$("[data-ic]").forEach(el => { el.innerHTML = ic(el.dataset.ic); });
    Store.applyTheme(); themeIcon(); route();
    window.Capacitor?.Plugins?.App?.addListener("backButton", () => { const { parts } = parse(); if (document.querySelector(".sheet-wrap")) document.querySelector(".sheet-wrap").remove(); else if (parts.length) history.back(); else window.Capacitor.Plugins.App.exitApp(); });
    if ("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.() && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => { });
  }
  boot();
})();
