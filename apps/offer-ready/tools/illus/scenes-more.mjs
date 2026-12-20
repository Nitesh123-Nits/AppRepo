// Scenes for Backend, Cloud & DevOps, Java, Spring, AI and Production.
import { svg, card, zone, arrow, text, pill, icon, badge, g, rect, circle, lines, path } from "./kit.mjs";
import { row } from "./scenes-bb.mjs";

// Numbered horizontal pipeline (wraps to rows of `per`).
function steps(items, { per = 4, w = 600, h = 70, gap = 18, top = 12, rowGap = 30 } = {}) {
  const cw = (w - 20 - gap * (per - 1)) / per;
  const out = [];
  items.forEach(([t, sub, tone], i) => {
    const r = Math.floor(i / per), c = r % 2 ? per - 1 - (i % per) : i % per, x = 10 + c * (cw + gap), y = top + r * (h + rowGap);
    out.push(card(x, y, cw, h, { title: t, sub, tone, ts: 13, ss: 11 }) + badge(x + 16, y, i + 1, tone));
    if (i < items.length - 1) {
      const nr = Math.floor((i + 1) / per);
      if (nr !== r) out.push(arrow([[x + cw / 2, y + h], [x + cw / 2, y + h + rowGap]], { tone: "ac", flow: true }));
      else out.push(r % 2 ? arrow([[x, y + h / 2], [x - gap, y + h / 2]], { tone: "ac", flow: true }) : arrow([[x + cw, y + h / 2], [x + cw + gap, y + h / 2]], { tone: "ac", flow: true }));
    }
  });
  const rows = Math.ceil(items.length / per);
  return { body: out.join(""), height: top * 2 + rows * h + (rows - 1) * rowGap };
}
const stepsSvg = (items, label, o) => { const s = steps(items, o); return svg(600, s.height, s.body, label); };

export const SCENES = {
  // ---------- backend ----------
  "gateway-hub": () => {
    const R = [["Auth (JWT)", "bad"], ["Rate limits", "warn"], ["Routing", "ac"], ["TLS", "ok"], ["Aggregation", "info"], ["Logging & tracing", "mu"]];
    return svg(600, 280, [
      card(220, 100, 160, 80, { title: "API gateway", icon: "gateway", tone: "ac", ts: 14 }),
      ...R.map(([t, tone], i) => { const a = (i / R.length) * Math.PI * 2 - Math.PI / 2, x = 300 + Math.cos(a) * 230, y = 140 + Math.sin(a) * 112; return arrow([[300 + Math.cos(a) * 92, 140 + Math.sin(a) * 46], [x - Math.cos(a) * 60, y - Math.sin(a) * 14]], { tone, dash: true, head: false }) + pill(x, y, t, tone, { s: 12.5 }); }),
    ].join(""), "API gateway responsibilities around one entry point");
  },

  "idempotency": () => svg(600, 250, [
    card(14, 90, 110, 70, { title: "Client", icon: "phone", tone: "ac", ts: 13, iconScale: 0.5 }),
    card(230, 90, 140, 70, { title: "Payment API", tone: "info", ts: 13.5 }),
    card(440, 20, 146, 76, { title: "Idempotency store", sub: "key → response", icon: "key", tone: "warn", ts: 12.5, ss: 11, iconScale: 0.45 }),
    card(440, 160, 146, 70, { title: "Charge once", icon: "dollar", tone: "ok", ts: 13, iconScale: 0.5 }),
    arrow([[124, 110], [230, 110]], { tone: "ac", flow: true, label: "POST · Key: abc-1", lx: 177, ly: 100 }),
    arrow([[124, 145], [230, 145]], { tone: "warn", flow: true, label: "retry · same key", lx: 177, ly: 176 }),
    arrow([[370, 110], [440, 60]], { tone: "warn" }), arrow([[370, 140], [440, 190]], { tone: "ok" }),
    text(230, 212, "the retry finds the key and gets the stored", { s: 11.5, w: 500, k: "t2" }), text(230, 228, "response: no second charge", { s: 11.5, w: 600, k: "t2" }),
  ].join(""), "Idempotency key turns a retried request into a safe replay"),

  "outbox": () => svg(600, 250, [
    card(14, 90, 120, 70, { title: "Order service", icon: "pod", tone: "ac", ts: 12.5, iconScale: 0.5 }),
    zone(170, 20, 220, 210, { title: "One DB transaction", tone: "ok" }),
    card(190, 54, 180, 70, { title: "orders", sub: "INSERT order", icon: "db", tone: "ok", ts: 13, ss: 11, iconScale: 0.4 }),
    card(190, 144, 180, 70, { title: "outbox", sub: "INSERT event", icon: "doc", tone: "warn", ts: 13, ss: 11, iconScale: 0.4 }),
    arrow([[134, 115], [190, 89]], { tone: "ac" }), arrow([[134, 135], [190, 179]], { tone: "ac" }),
    card(420, 144, 80, 70, { title: "Relay", sub: "or CDC", tone: "mu", ts: 12.5, ss: 10.5 }),
    card(520, 130, 70, 98, { title: "Kafka", icon: "queue", tone: "warn", ts: 12.5, iconScale: 0.45 }),
    arrow([[370, 179], [420, 179]], { tone: "warn", flow: true }), arrow([[500, 179], [520, 179]], { tone: "warn", flow: true }),
    text(490, 60, "no dual write:", { s: 12, w: 600, k: "t2" }), text(490, 78, "the event exists only", { s: 11.5, w: 500, k: "t2" }), text(490, 94, "if the order committed", { s: 11.5, w: 500, k: "t2" }),
  ].join(""), "Transactional outbox: order and event in one transaction, relayed to Kafka"),

  "saga": () => svg(600, 230, [
    ...[["Order", "created", "ac"], ["Payment", "charged", "ok"], ["Inventory", "out of stock", "bad"]].map(([t, s, tone], i) => card(20 + i * 200, 30, 160, 70, { title: t, sub: s, tone, ts: 14, ss: 11.5 })),
    arrow([[180, 55], [220, 55]], { tone: "ok", flow: true }), arrow([[380, 55], [420, 55]], { tone: "ok", flow: true }),
    arrow([[500, 100], [500, 150], [300, 150], [300, 100]], { tone: "bad", dash: true, label: "refund (compensate)", lx: 400, ly: 146 }),
    arrow([[300, 150], [100, 150], [100, 100]], { tone: "bad", dash: true, label: "cancel order", lx: 200, ly: 146 }),
    text(300, 200, "each step commits locally; a failure runs compensating steps backwards", { s: 12, w: 500, k: "t2" }),
  ].join(""), "Saga: local transactions with compensations on failure"),

  "token-bucket": () => svg(600, 240, [
    g("ok", path("M190,60 L210,200 H310 L330,60", "b")),
    ...[0, 1, 2, 3, 4, 5, 6].map(i => g("ok", circle(218 + (i % 4) * 28, 180 - Math.floor(i / 4) * 28, 10, "o"))),
    text(260, 40, "bucket: capacity 10", { s: 12.5, w: 600, k: "t2" }),
    card(380, 20, 200, 56, { title: "Refill", sub: "+5 tokens / second", icon: "clock", tone: "info", ts: 13, ss: 11, iconScale: 0 }),
    arrow([[380, 48], [330, 70]], { tone: "info", flow: true }),
    card(14, 100, 120, 56, { title: "Requests", tone: "ac", ts: 13 }),
    arrow([[134, 128], [205, 150]], { tone: "ac", flow: true }),
    card(400, 120, 180, 44, { title: "token? → 200 OK", ts: 12.5, tone: "ok" }), card(400, 176, 180, 44, { title: "empty → 429 + Retry-After", ts: 12, tone: "bad" }),
    arrow([[320, 150], [400, 142]], { tone: "ok" }), arrow([[315, 185], [400, 198]], { tone: "bad" }),
  ].join(""), "Token bucket rate limiter"),

  "monolith-ms": () => svg(600, 260, [
    zone(10, 10, 250, 240, { title: "Monolith", tone: "warn" }),
    card(30, 44, 210, 140, { title: "", tone: "warn" }),
    ...["orders", "payments", "users", "catalog"].map((t, i) => card(44 + (i % 2) * 100, 58 + Math.floor(i / 2) * 60, 90, 50, { title: t, ts: 12.5, tone: "warn" })),
    card(80, 196, 110, 46, { title: "one DB", icon: "db", tone: "warn", ts: 12, iconScale: 0 }),
    zone(280, 10, 310, 240, { title: "Microservices", tone: "ok" }),
    ...["orders", "payments", "users", "catalog"].map((t, i) => card(296 + i * 72, 44, 64, 60, { title: t, icon: "pod", tone: "ok", ts: 11, iconScale: 0.4 }) + card(300 + i * 72, 170, 56, 60, { title: "", icon: "db", tone: "info", iconScale: 0.55 }) + arrow([[328 + i * 72, 104], [328 + i * 72, 170]], { tone: "info" })),
    text(435, 140, "each service owns its data", { s: 11.5, w: 500, k: "t2" }),
  ].join(""), "Monolith with one database versus microservices with a database each"),

  "trace-waterfall": () => {
    const S = [["gateway", 0, 520, "ac"], ["order-service", 30, 440, "info"], ["SELECT orders", 50, 90, "ok"], ["payment-service", 160, 260, "warn"], ["POST /charge (bank)", 180, 220, "bad"], ["Kafka publish", 450, 40, "mu"]];
    return svg(600, 246, [
      text(14, 22, "trace_id 4bf92f… · 1 request across 3 services", { s: 12, w: 600, a: "start", k: "t2" }),
      ...S.map(([n, st, d, tone], i) => { const y = 38 + i * 34; return text(14 + (i > 1 ? 12 : i * 6), y + 18, n, { s: 12, w: 550, a: "start" }) + g(tone, rect(170 + st * 0.78, y + 4, d * 0.78, 20, { rx: 5, cls: "o" })); }),
      text(586, 22, "0 → 520 ms", { s: 11, w: 500, k: "t2", a: "end" }),
    ].join(""), "Distributed trace waterfall with nested spans");
  },

  "cqrs": () => svg(600, 230, [
    card(14, 30, 120, 56, { title: "Commands", sub: "PlaceOrder", tone: "ac", ts: 13, ss: 11 }),
    card(14, 144, 120, 56, { title: "Queries", sub: "GET /orders", tone: "info", ts: 13, ss: 11 }),
    card(180, 24, 150, 68, { title: "Write model", sub: "normalised SQL", icon: "db", tone: "ok", ts: 13, ss: 11, iconScale: 0 }),
    card(180, 138, 150, 68, { title: "Read model", sub: "denormalised view", icon: "db", tone: "info", ts: 13, ss: 11, iconScale: 0 }),
    card(400, 80, 180, 68, { title: "Events", sub: "OrderPlaced…", icon: "queue", tone: "warn", ts: 13, ss: 11, iconScale: 0 }),
    arrow([[134, 58], [180, 58]], { tone: "ac", flow: true }), arrow([[134, 172], [180, 172]], { tone: "info", flow: true }),
    arrow([[330, 58], [400, 100]], { tone: "warn", flow: true }), arrow([[400, 130], [330, 172]], { tone: "warn", flow: true, label: "project (eventually)", lx: 380, ly: 182 }),
  ].join(""), "CQRS: separate write and read models connected by events"),

  "discovery": () => svg(600, 240, [
    card(220, 20, 160, 70, { title: "Service registry", sub: "Eureka / Consul / K8s DNS", icon: "compass", tone: "warn", ts: 13, ss: 10.5, iconScale: 0 }),
    ...[0, 1, 2].map(i => card(330 + i * 90, 150, 80, 60, { title: `payment ${i + 1}`, ts: 11.5, tone: "ok" })),
    card(30, 150, 130, 60, { title: "order service", ts: 13, tone: "ac" }),
    ...[0, 1, 2].map(i => arrow([[370 + i * 90, 150], [330 + i * 10, 90]], { tone: "ok", dash: true })),
    text(465, 228, "instances register + heartbeat", { s: 11, w: 500, k: "t2" }),
    arrow([[110, 150], [230, 80]], { tone: "warn", label: "1 · where is payment?", lx: 128, ly: 108, ls: 11 }),
    arrow([[160, 190], [330, 190]], { tone: "ac", flow: true, label: "2 · call an instance", lx: 245, ly: 182, ls: 11 }),
  ].join(""), "Service discovery: instances register, callers look them up"),

  // ---------- cloud ----------
  "service-models": () => {
    const L = ["Application", "Data", "Runtime", "OS", "Virtualisation", "Servers", "Network"];
    const you = [7, 4, 2, 0], cols = ["On-prem", "IaaS", "PaaS", "SaaS"];
    return svg(600, 300, [
      ...cols.map((c, ci) => text(80 + ci * 145, 20, c, { s: 13.5, w: 650 }) + L.map((l, li) => g(li < you[ci] ? "ac" : "ok", rect(18 + ci * 145, 32 + li * 34, 124, 28, { rx: 6 }) + text(80 + ci * 145, 51 + li * 34, l, { s: 11.5, w: 550 }))).join("")),
      pill(200, 286, "you manage", "ac", { solid: true }), pill(400, 286, "provider manages", "ok", { solid: true }),
    ].join(""), "Who manages what in on-premises, IaaS, PaaS and SaaS");
  },

  "docker-layers": () => {
    const L = [["Base image: eclipse-temurin:21-jre", "mu"], ["OS packages", "info"], ["Dependencies (lib/*.jar)", "ok"], ["Spring Boot loader", "warn"], ["Your classes (changes often)", "ac"]];
    return svg(600, 250, [
      ...L.map(([t, tone], i) => g(tone, rect(40, 200 - i * 40, 330, 34, { rx: 6 }) + text(205, 222 - i * 40, t, { s: 12.5, w: 600 }))),
      zone(400, 20, 186, 214, { title: "Why the order", tone: "mu" }),
      lines(493, 128, ["layers are cached;", "a code change rebuilds", "only the top layer,", "so builds and pulls", "stay fast"], { s: 12, w: 500, k: "t2" }),
      text(205, 20, "read-only image layers (bottom = least changing)", { s: 11.5, w: 500, k: "t2" }),
    ].join(""), "Docker image layers ordered from least to most frequently changing");
  },

  "k8s-objects": () => svg(600, 300, [
    card(14, 14, 160, 56, { title: "Ingress", sub: "/orders → svc", tone: "info", ts: 13.5, ss: 11 }),
    card(14, 120, 160, 56, { title: "Service", sub: "selector app=order", tone: "info", ts: 13.5, ss: 11 }),
    arrow([[94, 70], [94, 120]], { tone: "info", flow: true }),
    card(230, 14, 160, 56, { title: "Deployment", sub: "replicas: 3", tone: "ac", ts: 13.5, ss: 11 }),
    card(420, 14, 166, 56, { title: "ReplicaSet", sub: "keeps 3 running", tone: "ac", ts: 13.5, ss: 11 }),
    arrow([[390, 42], [420, 42]], { tone: "ac" }),
    ...[0, 1, 2].map(i => card(230 + i * 122, 120, 110, 90, { title: "Pod", sub: "app=order", icon: "pod", tone: "ok", ts: 13, ss: 10.5, iconScale: 0.5 })),
    ...[0, 1, 2].map(i => arrow([[503, 70], [285 + i * 122, 120]], { tone: "ac", dash: true })),
    arrow([[174, 148], [230, 165]], { tone: "info", flow: true }),
    pill(150, 250, "ConfigMap / Secret → env & files", "warn"), pill(430, 250, "HPA → changes replicas", "warn"),
    text(300, 285, "you declare the desired state; controllers keep reality matching it", { s: 12, w: 500, k: "t2" }),
  ].join(""), "Kubernetes objects: Ingress, Service, Deployment, ReplicaSet, Pods"),

  "probes": () => svg(600, 210, [
    ...[["Startup", "has the JVM finished booting?", "fail → keep waiting", "info"], ["Readiness", "can it take traffic now?", "fail → removed from Service", "warn"], ["Liveness", "is it stuck for good?", "fail → container restarted", "bad"]].map(([t, q, f, tone], i) => {
      const y = 14 + i * 64;
      return card(14, y, 120, 54, { title: t, tone, ts: 14 }) + card(150, y, 220, 54, { title: q, ts: 12.5, tone: "mu" }) + card(400, y, 186, 54, { title: f, ts: 12, tone }) + arrow([[370, y + 27], [400, y + 27]], { tone });
    }),
  ].join(""), "Startup, readiness and liveness probes and what happens when each fails"),

  "cicd": () => stepsSvg([["Commit", "PR + review", "ac"], ["Build", "mvn package", "info"], ["Test", "unit + IT", "ok"], ["Scan", "SAST, deps, image", "bad"], ["Image", "push to registry", "warn"], ["Staging", "deploy + smoke", "info"], ["Approve", "gate", "mu"], ["Production", "canary → 100%", "ok"]], "CI/CD pipeline from commit to production"),

  "deploy-strats": () => svg(600, 250, [
    zone(10, 10, 280, 230, { title: "Blue-green", tone: "info" }),
    card(30, 50, 110, 60, { title: "Router", tone: "mu", ts: 13 }),
    card(170, 40, 100, 60, { title: "Blue v1", sub: "idle", tone: "info", ts: 13, ss: 11 }), card(170, 130, 100, 60, { title: "Green v2", sub: "live", tone: "ok", ts: 13, ss: 11 }),
    arrow([[140, 80], [170, 160]], { tone: "ok", flow: true }), arrow([[140, 74], [170, 70]], { tone: "info", dash: true }),
    text(150, 222, "switch all traffic at once; instant rollback", { s: 11, w: 500, k: "t2" }),
    zone(310, 10, 280, 230, { title: "Canary", tone: "warn" }),
    ...[["v1 · 95%", 0.95, "info"], ["v2 · 5%", 0.05, "warn"]].map(([t, f, tone], i) => g(tone, rect(330, 60 + i * 50, 170 * f + 10, 32, { rx: 6, cls: "o" })) + text(340 + 170 * f + 12, 81 + i * 50, t, { s: 12.5, w: 600, a: "start" })),
    text(450, 170, "watch errors & latency,", { s: 11.5, w: 500, k: "t2" }), text(450, 186, "then 25% → 50% → 100%", { s: 11.5, w: 500, k: "t2" }),
  ].join(""), "Blue-green deployment versus canary release"),

  "terraform": () => svg(600, 190, [
    card(14, 50, 120, 80, { title: "main.tf", sub: "desired infra", icon: "code", tone: "ac", ts: 13, ss: 11, iconScale: 0.5 }),
    card(170, 50, 120, 80, { title: "plan", sub: "diff vs state", icon: "search", tone: "info", ts: 13, ss: 11, iconScale: 0.5 }),
    card(326, 50, 120, 80, { title: "apply", sub: "create / change", icon: "gear", tone: "ok", ts: 13, ss: 11, iconScale: 0.5 }),
    card(482, 50, 104, 80, { title: "Cloud", sub: "VPC, RDS, EKS", icon: "cloud", tone: "warn", ts: 13, ss: 10.5, iconScale: 0.5 }),
    arrow([[134, 90], [170, 90]], { tone: "ac", flow: true }), arrow([[290, 90], [326, 90]], { tone: "ac", flow: true }), arrow([[446, 90], [482, 90]], { tone: "ac", flow: true }),
    card(190, 150, 236, 34, { title: "state file (remote, locked)", ts: 12, tone: "mu" }),
    arrow([[386, 130], [386, 150]], { tone: "mu", both: true }), arrow([[230, 130], [230, 150]], { tone: "mu", both: true }),
  ].join(""), "Terraform workflow: write, plan, apply, with remote state"),

  // ---------- java ----------
  "hashmap": () => svg(600, 322, [
    text(52, 22, "table[]", { s: 12, w: 600, k: "t2" }),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => g("ac", rect(20, 32 + i * 28, 64, 24, { rx: 5 }) + text(52, 49 + i * 28, String(i), { s: 12, w: 600 }))),
    ...[[1, ["\"cat\"=1"]], [3, ["\"dog\"=2", "\"god\"=7"]], [6, ["\"sun\"=4"]]].map(([b, nodes]) => nodes.map((n, j) => card(120 + j * 120, 30 + b * 28, 104, 26, { title: n, ts: 11.5, tone: j ? "warn" : "ok", rx: 6 }) + arrow([[j ? 224 : 84, 43 + b * 28], [120 + j * 120, 43 + b * 28]], { tone: j ? "warn" : "ok" })).join("")),
    text(356, 128, "collision → linked list", { s: 11.5, w: 500, k: "t2", a: "start" }),
    zone(380, 160, 206, 100, { title: "Treeified bucket", tone: "info" }),
    ...[[483, 196], [440, 236], [526, 236]].map(([x, y]) => g("info", circle(x, y, 12, "b"))),
    arrow([[476, 205], [446, 226]], { tone: "info", head: false }), arrow([[490, 205], [520, 226]], { tone: "info", head: false }),
    lines(300, 296, ["index = (h ^ h>>>16) & (n−1) · resize ×2 when size > 0.75 n", "8+ nodes in one bucket (and table ≥ 64) → red-black tree"], { s: 11.5, w: 500, k: "t2" }),
  ].join(""), "HashMap internals: bucket array, chained collisions and treeified buckets"),

  "jvm-memory": () => svg(600, 280, [
    zone(10, 10, 380, 260, { title: "Heap (-Xmx) · shared, garbage collected", tone: "ok" }),
    zone(24, 40, 200, 220, { title: "Young gen", tone: "info" }),
    card(36, 70, 176, 90, { title: "Eden", sub: "new objects", tone: "info", ts: 14, ss: 11 }),
    card(36, 172, 84, 76, { title: "S0", sub: "survivor", tone: "info", ts: 13, ss: 10.5 }), card(128, 172, 84, 76, { title: "S1", sub: "survivor", tone: "info", ts: 13, ss: 10.5 }),
    card(236, 40, 140, 220, { title: "Old gen", sub: ["long-lived", "objects"], tone: "ok", ts: 14, ss: 11 }),
    arrow([[212, 210], [236, 180]], { tone: "ok", label: "promote", lx: 222, ly: 158, ls: 10 }),
    zone(404, 10, 186, 260, { title: "Off-heap", tone: "warn" }),
    card(416, 40, 162, 54, { title: "Metaspace", sub: "class metadata", tone: "warn", ts: 13, ss: 10.5 }),
    card(416, 102, 162, 54, { title: "Thread stacks", sub: "1 per thread (-Xss)", tone: "ac", ts: 13, ss: 10.5 }),
    card(416, 164, 162, 46, { title: "Code cache (JIT)", ts: 12.5, tone: "mu" }),
    card(416, 218, 162, 42, { title: "Direct buffers", ts: 12.5, tone: "mu" }),
  ].join(""), "JVM memory areas: young and old generation heap plus off-heap regions"),

  "thread-pool": () => svg(600, 230, [
    card(14, 80, 100, 64, { title: "submit()", sub: "tasks", tone: "ac", ts: 13, ss: 11 }),
    zone(140, 60, 200, 104, { title: "Work queue (bounded)", tone: "warn" }),
    ...[0, 1, 2, 3, 4].map(i => g("warn", rect(156 + i * 36, 100, 28, 44, { rx: 5, cls: i < 4 ? "o" : "b" }))),
    arrow([[114, 112], [140, 112]], { tone: "ac", flow: true }),
    zone(380, 10, 206, 166, { title: "Worker threads", tone: "ok" }),
    ...[0, 1, 2].map(i => card(396, 38 + i * 44, 174, 36, { title: `pool-1-thread-${i + 1}`, ts: 12, tone: "ok" })),
    ...[0, 1, 2].map(i => arrow([[340, 112], [396, 56 + i * 44]], { tone: "ok", flow: true })),
    card(140, 186, 200, 38, { title: "full → RejectedExecutionHandler", ts: 11.5, tone: "bad" }),
    arrow([[240, 164], [240, 186]], { tone: "bad", dash: true }),
  ].join(""), "ThreadPoolExecutor: queue feeds worker threads, overflow is rejected"),

  "thread-states": () => svg(600, 262, [
    pill(70, 110, "NEW", "mu", { solid: true }), pill(240, 110, "RUNNABLE", "ok", { solid: true }), pill(240, 214, "TERMINATED", "mu", { solid: true }),
    pill(460, 30, "BLOCKED", "bad", { solid: true }), pill(460, 110, "WAITING", "warn", { solid: true }), pill(460, 190, "TIMED_WAITING", "info", { solid: true }),
    arrow([[96, 110], [194, 110]], { tone: "mu", label: "start()", lx: 145, ly: 100, ls: 11 }),
    arrow([[286, 102], [414, 36]], { tone: "bad", label: "lock held by other", lx: 340, ly: 50, ls: 10.5 }),
    arrow([[286, 110], [414, 110]], { tone: "warn", label: "wait() / park()", lx: 350, ly: 102, ls: 10.5 }),
    arrow([[286, 118], [400, 186]], { tone: "info", label: "sleep(ms)", lx: 330, ly: 166, ls: 10.5 }),
    arrow([[240, 122], [240, 200]], { tone: "mu", label: "run() returns", lx: 175, ly: 166, ls: 10.5 }),
    lines(460, 238, ["all three return to RUNNABLE when the lock", "frees, a notify arrives or the time runs out"], { s: 11, w: 500, k: "t2" }),
  ].join(""), "Java thread states and the transitions between them"),

  // ---------- spring ----------
  "spring-mvc": () => stepsSvg([["Filters", "security, CORS", "bad"], ["DispatcherServlet", "front controller", "ac"], ["HandlerMapping", "find @GetMapping", "info"], ["Interceptors", "preHandle", "warn"], ["Controller", "@RestController", "ac"], ["Service", "@Transactional", "ok"], ["Repository", "JPA / JDBC", "ok"], ["Message converter", "object → JSON", "info"]], "Spring MVC request lifecycle"),

  "security-chain": () => svg(600, 200, [
    card(10, 70, 80, 60, { title: "Request", ts: 12.5, tone: "ac" }),
    ...[["CORS", "info"], ["CSRF", "warn"], ["Bearer token", "ac"], ["Authorization", "bad"], ["Exception translation", "mu"]].map(([t, tone], i) => card(110 + i * 80, 60, 72, 80, { title: t.split(" ")[0], sub: t.split(" ").slice(1).join(" "), icon: "shield", tone, ts: 11.5, ss: 10, iconScale: 0.45 })),
    ...[0, 1, 2, 3, 4].map(i => arrow([[i ? 102 + i * 80 : 90, 100], [110 + i * 80, 100]], { tone: "ac", flow: true })),
    card(520, 70, 70, 60, { title: "Controller", ts: 11, tone: "ok" }), arrow([[502, 100], [520, 100]], { tone: "ok", flow: true }),
    text(300, 30, "SecurityFilterChain: each filter can stop the request (401 / 403)", { s: 12, w: 500, k: "t2" }),
    text(300, 172, "SecurityContextHolder carries the authenticated user to your code", { s: 11.5, w: 500, k: "t2" }),
  ].join(""), "Spring Security filter chain in front of the controller"),

  "spring-ioc": () => svg(600, 240, [
    zone(150, 10, 300, 220, { title: "ApplicationContext (IoC container)", tone: "ac" }),
    card(170, 50, 120, 54, { title: "OrderService", ts: 12.5, tone: "ok" }), card(310, 50, 120, 54, { title: "PaymentClient", ts: 12.5, tone: "info" }),
    card(170, 150, 120, 54, { title: "OrderRepository", ts: 12, tone: "warn" }), card(310, 150, 120, 54, { title: "DataSource", ts: 12.5, tone: "mu" }),
    arrow([[290, 77], [310, 77]], { tone: "info" }),
    arrow([[230, 104], [230, 150]], { tone: "warn" }), arrow([[290, 177], [310, 177]], { tone: "mu" }),
    card(14, 60, 116, 110, { title: "@Component", sub: ["@Bean", "@Configuration", "auto-config"], tone: "mu", ts: 12.5, ss: 11 }),
    arrow([[130, 115], [150, 115]], { tone: "ac", flow: true }),
    card(470, 60, 116, 110, { title: "you ask for", sub: ["constructor", "parameters,", "never `new`"], tone: "ok", ts: 12.5, ss: 11 }),
    arrow([[470, 115], [450, 115]], { tone: "ok", flow: true }),
  ].join(""), "Spring IoC container creating beans and injecting dependencies"),

  "tx-proxy": () => svg(600, 200, [
    card(14, 70, 110, 60, { title: "Controller", ts: 13, tone: "ac" }),
    card(170, 50, 170, 100, { title: "CGLIB proxy", sub: ["1 · begin tx", "3 · commit / rollback"], icon: "layers", tone: "warn", ts: 13, ss: 11, iconScale: 0 }),
    card(400, 70, 186, 60, { title: "OrderService (real)", sub: "2 · your method", ts: 13, ss: 11, tone: "ok" }),
    arrow([[124, 100], [170, 100]], { tone: "ac", flow: true }), arrow([[340, 100], [400, 100]], { tone: "warn", flow: true }),
    text(300, 182, "this.otherMethod() bypasses the proxy, so its @Transactional is ignored", { s: 11.5, w: 500, k: "t2" }),
  ].join(""), "How @Transactional works through a proxy"),

  // ---------- ai ----------
  "rag": () => svg(600, 290, [
    zone(10, 10, 580, 120, { title: "Indexing (offline)", tone: "info" }),
    row(24, 40, 552, 76, [{ title: "Documents", icon: "doc", tone: "info" }, { title: "Chunk", sub: "300–800 tokens", icon: "layers", tone: "info" }, { title: "Embed", sub: "model → vector", icon: "spark", tone: "info" }, { title: "Vector DB", sub: "pgvector", icon: "db", tone: "info" }], 30),
    ...[0, 1, 2].map(i => arrow([[24 + i * 145.5 + 115.5, 78], [24 + (i + 1) * 145.5, 78]], { tone: "info", flow: true })),
    zone(10, 150, 580, 130, { title: "Answering (per request)", tone: "ok" }),
    row(24, 182, 552, 82, [{ title: "Question", icon: "user", tone: "ac" }, { title: "Retrieve", sub: "top-k similar", icon: "search", tone: "ok" }, { title: "LLM", sub: "question + chunks", icon: "spark", tone: "warn" }, { title: "Answer", sub: "with citations", icon: "check", tone: "ok" }], 30),
    ...[0, 1, 2].map(i => arrow([[24 + i * 145.5 + 115.5, 223], [24 + (i + 1) * 145.5, 223]], { tone: "ok", flow: true })),
    arrow([[507, 116], [507, 140], [240, 140], [240, 182]], { tone: "info", dash: true }),
  ].join(""), "RAG: an offline indexing pipeline and the per-request answering path"),

  "agent-loop": () => svg(600, 260, [
    card(14, 100, 110, 60, { title: "Goal", sub: "user request", tone: "ac", ts: 13, ss: 11 }),
    card(220, 90, 160, 80, { title: "LLM", sub: "reason · pick tool", icon: "spark", tone: "warn", ts: 14, ss: 11, iconScale: 0.5 }),
    arrow([[124, 130], [220, 130]], { tone: "ac", flow: true }),
    ...[["search_orders", 20], ["refund(id)", 100], ["send_email", 180]].map(([t, y]) => card(460, y, 126, 54, { title: t, icon: "wrench", tone: "info", ts: 11.5, iconScale: 0 })),
    arrow([[380, 110], [460, 50]], { tone: "info", flow: true, label: "act", lx: 420, ly: 66 }),
    arrow([[460, 140], [380, 140]], { tone: "ok", flow: true, label: "observe", lx: 420, ly: 132 }),
    arrow([[300, 170], [300, 215], [170, 215], [170, 160]], { tone: "warn", dash: true, label: "loop until done or max steps", lx: 235, ly: 230, ls: 11 }),
  ].join(""), "Agent loop: the model reasons, calls tools, observes results and repeats"),

  "embeddings": () => {
    const P = [[120, 80, "dog", "ok"], [150, 110, "puppy", "ok"], [100, 125, "cat", "ok"], [420, 90, "car", "info"], [460, 130, "truck", "info"], [440, 60, "bus", "info"], [280, 210, "invoice", "warn"], [320, 230, "receipt", "warn"]];
    return svg(600, 270, [
      g("mu", path("M30,250 H580 M30,250 V20", "s")),
      ...P.map(([x, y, t, tone]) => g(tone, circle(x, y, 7, "o")) + text(x + 12, y + 4, t, { s: 12.5, w: 550, a: "start" })),
      g("ok", `<ellipse cx="128" cy="104" rx="70" ry="48" class="z"/>`), g("info", `<ellipse cx="445" cy="95" rx="70" ry="55" class="z"/>`), g("warn", `<ellipse cx="305" cy="220" rx="75" ry="34" class="z"/>`),
      text(300, 16, "similar meaning → nearby vectors (cosine similarity)", { s: 12, w: 500, k: "t2" }),
    ].join(""), "Embeddings: words with similar meaning land close together");
  },

  // ---------- production ----------
  "incident-cycle": () => {
    const S = [["Detect", "alert fires", "bad"], ["Triage", "impact, severity", "warn"], ["Mitigate", "rollback, scale", "ok"], ["Diagnose", "metrics → traces → logs", "info"], ["Fix", "root cause", "ac"], ["Postmortem", "blameless, actions", "mu"]];
    return svg(600, 300, [
      ...S.map(([t, s, tone], i) => { const a = (i / S.length) * Math.PI * 2 - Math.PI / 2, x = 300 + Math.cos(a) * 210, y = 150 + Math.sin(a) * 110; return card(x - 72, y - 28, 144, 56, { title: t, sub: s, tone, ts: 13.5, ss: 10.5 }); }),
      ...S.map((_, i) => { const a1 = (i / S.length) * Math.PI * 2 - Math.PI / 2 + 0.38, a2 = ((i + 1) / S.length) * Math.PI * 2 - Math.PI / 2 - 0.38; return arrow([[300 + Math.cos(a1) * 150, 150 + Math.sin(a1) * 76], [300 + Math.cos(a2) * 150, 150 + Math.sin(a2) * 76]], { tone: "ac", curve: -0.12, flow: true }); }),
      text(300, 146, "mitigate first,", { s: 13, w: 600 }), text(300, 164, "debug second", { s: 13, w: 600 }),
    ].join(""), "Incident lifecycle from detection to postmortem");
  },
};
