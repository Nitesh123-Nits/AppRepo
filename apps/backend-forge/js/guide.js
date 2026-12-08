// Backend Forge: the playbook chapters shown in the Guide tab (static, trusted HTML written for this app).
window.BF = window.BF || {};
BF.guide = [
{ id: "use", icon: "🧭", title: "How to use Backend Forge", html: `
<p>Every topic has three states. Tap the circle to move it along:</p>
<ul>
<li><b>○ To learn</b>: not started.</li>
<li><b>◐ Learning</b>: you've studied it but can't yet teach it cold.</li>
<li><b>● Mastered</b>: you can <i>explain</i> it in two minutes, <i>use</i> it in code, <i>debug</i> it in production and name its <i>trade-offs</i>. If any of the four is missing, it's still Learning.</li>
</ul>
<p>Pick one roadmap and start it from the Roadmap tab. Each day or week links to checklist sections; the progress you mark there counts everywhere. The three roadmaps cover the <b>same complete syllabus</b>, at different depths.</p>
<p><b>Review</b> brings back topics you marked, oldest first. Rate yourself honestly: "Shaky" drops a mastered topic back to Learning.</p>
<p>Levels: <span class="lv l1">Core</span> every backend engineer, <span class="lv l2">Advanced</span> senior level, <span class="lv l3">Expert</span> staff level / deep specialisation.</p>` },

{ id: "mastery", icon: "🎯", title: "What 'hardcore backend + AI engineer' means", html: `
<p>Not knowing every framework. It means four abilities, applied to any system:</p>
<ol>
<li><b>First principles</b>: you know what the OS, network, JVM and database are doing under your code, so new tools are just new APIs over familiar ideas.</li>
<li><b>Production instinct</b>: you design for failure (timeouts, retries, idempotency, back-pressure) and can debug from metrics, traces and dumps.</li>
<li><b>Trade-off fluency</b>: every design answer is "it depends on X; here I chose Y and gave up Z".</li>
<li><b>AI leverage</b>: you can add LLM features to real systems safely (RAG, tools, evals, fallbacks, cost control) and you use AI agents daily to build faster, while verifying everything they produce.</li>
</ol>
<p>Java and Spring Boot are your home base. Go deep there; then everything else maps onto it.</p>` },

{ id: "polyglot", icon: "🗺️", title: "Learn any language fast: the concept map", html: `
<p>When you meet a new language, don't start with syntax. Answer these questions, mapping each to Java:</p>
<table>
<tr><th>Question</th><th>Java</th><th>Go</th><th>Python</th><th>TypeScript</th></tr>
<tr><td>Typing</td><td>Static, nominal</td><td>Static, structural interfaces</td><td>Dynamic, optional hints</td><td>Static, structural, erased at runtime</td></tr>
<tr><td>Memory</td><td>GC (G1/ZGC)</td><td>GC, value types, pointers</td><td>Ref counting + cycle GC</td><td>V8 GC</td></tr>
<tr><td>Concurrency</td><td>Threads, virtual threads, CompletableFuture</td><td>Goroutines + channels</td><td>asyncio; GIL (free-threaded builds are newer)</td><td>Single-threaded event loop, async/await</td></tr>
<tr><td>Errors</td><td>Exceptions</td><td>Error values, panic for bugs</td><td>Exceptions</td><td>Exceptions, rejected promises</td></tr>
<tr><td>Packages</td><td>Maven/Gradle</td><td>Go modules</td><td>pip/uv, pyproject</td><td>npm/pnpm</td></tr>
<tr><td>Web stack</td><td>Spring Boot</td><td>net/http, Gin, Echo</td><td>FastAPI, Django</td><td>Express, NestJS, Fastify</td></tr>
<tr><td>Testing</td><td>JUnit, Mockito</td><td>go test, table tests</td><td>pytest</td><td>Vitest, Jest</td></tr>
</table>
<p><b>The weekend recipe</b>: (1) official tour/tutorial, 2–3 hours; (2) rebuild one small service you already know (REST + DB + tests); (3) read one idiomatic open-source project; (4) note five places it differs from Java. That's how language stops being a barrier.</p>` },

{ id: "ai-arch", icon: "🧠", title: "Adding AI to an existing backend: the blueprint", html: `
<ol>
<li><b>Pick a narrow, valuable task</b>: classify, extract, summarise, search, or assist. If rules or SQL solve it, don't use an LLM.</li>
<li><b>Define success first</b>: 30–100 real examples with expected outputs. This becomes your eval set.</li>
<li><b>Isolate the model behind an interface</b> (a port in hexagonal terms; a service in your layered app): <code>TicketClassifier</code>, not raw API calls scattered around.</li>
<li><b>Structured output</b>: ask for JSON matching a schema, map to a Java record, validate, retry once on failure.</li>
<li><b>Go async where you can</b>: put AI work on a queue or Kafka topic; the user flow shouldn't wait on a 5-second model call.</li>
<li><b>Ground it</b>: RAG over your own data with permission filtering and citations.</li>
<li><b>Fail safe</b>: timeouts, retries with backoff on rate limits, a fallback model, and a non-AI path.</li>
<li><b>Guard it</b>: treat retrieved content and user text as untrusted (prompt injection), redact PII, require human approval for write actions.</li>
<li><b>Observe it</b>: log prompts/outputs (redacted), tokens, latency, cost per feature; trace with OpenTelemetry.</li>
<li><b>Ship like code</b>: prompts versioned in git, evals in CI, feature flag + canary for prompt or model changes.</li>
</ol>` },

{ id: "routine", icon: "⏱️", title: "The quick-learner daily loop", html: `
<ol>
<li><b>Preview (10 min)</b>: skim the day's topics and write the questions you can't answer yet.</li>
<li><b>Learn (60–90 min)</b>: one primary source per topic (docs, a book chapter, a paper). Avoid tutorial-hopping.</li>
<li><b>Build (60–120 min)</b>: do the build task. Breaking things on purpose teaches more than happy paths.</li>
<li><b>Explain (10 min)</b>: say each topic out loud as if in an interview. Stumbles mean Learning, not Mastered.</li>
<li><b>Capture (5 min)</b>: one line per topic in your notes; add flashcards for facts you'll forget.</li>
<li><b>Review (10 min)</b>: run Review in this app on yesterday's and last week's topics.</li>
</ol>
<p>Use AI as a tutor: ask it to quiz you, explain differently, or critique your explanation. Then verify against the official docs. Never let it replace building.</p>` },

{ id: "explain", icon: "🎤", title: "Explain anything in 2 minutes", html: `
<ol>
<li><b>What problem</b> does it solve? (one sentence)</li>
<li><b>How</b> does it work? (the mechanism, with one diagram you could draw)</li>
<li><b>Where</b> have you used it or seen it fail? (a real example)</li>
<li><b>Trade-offs</b>: what does it cost, and what's the alternative?</li>
<li><b>When not</b> to use it.</li>
</ol>
<p>Example, circuit breaker: protects callers from a failing dependency → counts failures, opens to fail fast, half-opens to probe → used on our payment client during a PSP outage → adds tuning complexity and can hide partial recovery; alternatives are timeouts + load shedding → not for calls you can't fall back from.</p>` },

{ id: "books", icon: "📚", title: "Core sources (read the originals)", html: `
<ul>
<li><b>Designing Data-Intensive Applications</b>, Martin Kleppmann: the distributed data bible.</li>
<li><b>Java Concurrency in Practice</b>, Brian Goetz et al. and <b>Effective Java</b>, Joshua Bloch.</li>
<li><b>Database Internals</b>, Alex Petrov: storage engines and distributed DB algorithms.</li>
<li><b>Release It!</b>, Michael Nygard: stability patterns and production failure stories.</li>
<li><b>Site Reliability Engineering</b>, Google (free at sre.google).</li>
<li><b>Building Microservices</b>, Sam Newman.</li>
<li><b>System Design Interview</b> vol. 1–2, Alex Xu: practice problems.</li>
<li><b>AI Engineering</b>, Chip Huyen: building applications on foundation models.</li>
<li>Official docs: docs.spring.io, kafka.apache.org/documentation, postgresql.org/docs, kubernetes.io/docs, opentelemetry.io/docs, modelcontextprotocol.io, your model provider's docs.</li>
<li>Anthropic's "Building effective agents" essay for agent patterns; raft.github.io for Raft.</li>
</ul>
<p>Versions move fast (Spring Boot, JDK, AI SDKs). When a topic says "check current docs", do it: it's part of the skill.</p>` }
];
