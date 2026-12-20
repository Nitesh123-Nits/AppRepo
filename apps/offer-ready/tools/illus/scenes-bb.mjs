// Scenes for the "System Design Building Blocks" chapter.
import { svg, card, zone, arrow, text, pill, icon, badge, g, rect, circle, lines, ICON } from "./kit.mjs";

// Evenly spaced cards in a row.
export function row(x, y, w, h, items, gap = 10) {
  const cw = (w - gap * (items.length - 1)) / items.length;
  return items.map((it, i) => card(x + i * (cw + gap), y, cw, h, { ts: 13.5, ss: 11.5, ...it })).join("");
}
const cx = (x, w, n, i, gap = 10) => { const cw = (w - gap * (n - 1)) / n; return x + i * (cw + gap) + cw / 2; };

export const SCENES = {
  "bb-map": () => svg(600, 540, [
    text(300, 22, "Clients", { s: 12, w: 650, k: "t2" }),
    icon("user", 220, 50, 0.8, "ac"), icon("phone", 300, 50, 0.8, "ac"), icon("laptop", 380, 50, 0.8, "ac"),
    arrow([[300, 74], [300, 96]], { tone: "ac", flow: true }),
    zone(14, 98, 452, 100, { title: "Edge & traffic", tone: "info" }),
    row(26, 120, 428, 68, [
      { title: "DNS", icon: "globe", tone: "info" }, { title: "CDN", icon: "cloud", tone: "info" }, { title: "WAF", icon: "shield", tone: "info" },
      { title: "Load balancer", icon: "lb", tone: "info" }, { title: "API gateway", icon: "gateway", tone: "info" }]),
    arrow([[240, 198], [240, 218]], { tone: "ac", flow: true }),
    zone(14, 220, 452, 100, { title: "Compute (stateless services)", tone: "ac" }),
    row(26, 242, 428, 68, [
      { title: "Order svc", icon: "pod", tone: "ac" }, { title: "Payment svc", icon: "pod", tone: "ac" }, { title: "User svc", icon: "pod", tone: "ac" },
      { title: "Auth", icon: "key", tone: "ac" }, { title: "Discovery", icon: "compass", tone: "ac" }]),
    arrow([[150, 320], [150, 340]], { tone: "warn", flow: true }), arrow([[330, 320], [330, 340]], { tone: "ac", flow: true }),
    zone(14, 342, 452, 74, { title: "Async", tone: "warn" }),
    row(26, 364, 428, 42, [{ title: "Queue / event stream", tone: "warn" }, { title: "Workers & consumers", tone: "warn" }, { title: "Schedulers", tone: "warn" }]),
    arrow([[240, 416], [240, 436]], { tone: "ok", flow: true }),
    zone(14, 438, 452, 96, { title: "Data", tone: "ok" }),
    row(26, 460, 428, 66, [
      { title: "SQL", icon: "db", tone: "ok" }, { title: "NoSQL", icon: "db", tone: "ok" }, { title: "Cache", icon: "cache", tone: "ok" },
      { title: "Search", icon: "search", tone: "ok" }, { title: "Objects", icon: "bucket", tone: "ok" }]),
    // cross-cutting columns
    zone(478, 98, 52, 436, { title: "", tone: "bad" }), zone(538, 98, 52, 436, { title: "", tone: "mu" }),
    g("bad", `<text transform="translate(509,316) rotate(-90)" font-size="13" font-weight="650" text-anchor="middle" class="tc">SECURITY · IAM · SECRETS · TLS</text>`),
    g("mu", `<text transform="translate(569,316) rotate(-90)" font-size="13" font-weight="650" text-anchor="middle" class="tc">OBSERVABILITY · LOGS · METRICS · TRACES</text>`),
    icon("lock", 504, 124, 0.55, "bad"), icon("chart", 564, 124, 0.55, "mu"),
  ].join(""), "Map of system design building blocks by layer"),

  "bb-edge": () => svg(600, 300, [
    card(14, 30, 92, 80, { title: "User", icon: "user", tone: "ac" }),
    card(146, 30, 110, 80, { title: "DNS", sub: "name → IP", icon: "globe", tone: "info" }),
    card(296, 30, 130, 80, { title: "CDN edge", sub: "static, cached", icon: "cloud", tone: "info" }),
    card(466, 30, 120, 80, { title: "WAF + DDoS", sub: "block bad traffic", icon: "shield", tone: "bad" }),
    arrow([[106, 70], [146, 70]], { tone: "ac", flow: true, label: "1", lx: 126, ly: 60 }),
    arrow([[256, 70], [296, 70]], { tone: "ac", flow: true, label: "2", lx: 276, ly: 60 }),
    arrow([[426, 70], [466, 70]], { tone: "ac", flow: true, label: "3", lx: 446, ly: 60, ls: 11 }),
    arrow([[526, 110], [526, 150], [526, 176]], { tone: "ac", flow: true }),
    card(456, 176, 130, 86, { title: "Load balancer", sub: "L4 / L7, health checks", icon: "lb", tone: "info" }),
    card(266, 176, 150, 86, { title: "API gateway", sub: "auth, rate limit, route", icon: "gateway", tone: "ac" }),
    arrow([[456, 219], [416, 219]], { tone: "ac", flow: true }),
    arrow([[266, 219], [226, 219]], { tone: "ac", flow: true }),
    zone(14, 160, 212, 120, { title: "Services", tone: "ok" }),
    card(28, 190, 84, 76, { title: "Svc A", icon: "pod", tone: "ok" }), card(126, 190, 84, 76, { title: "Svc B", icon: "pod", tone: "ok" }),
    text(300, 145, "dynamic API calls skip the CDN cache and travel on to the origin", { s: 12, w: 450, k: "t2" }),
  ].join(""), "Request path through the edge: DNS, CDN, WAF, load balancer, API gateway"),

  "bb-scale": () => svg(600, 330, [
    card(14, 120, 84, 80, { title: "LB", icon: "lb", tone: "info" }),
    zone(130, 20, 230, 290, { title: "Auto-scaling group", tone: "ac" }),
    ...[0, 1, 2, 3].map(i => card(150, 50 + i * 63, 190, 52, { title: i === 3 ? "instance 4 (new)" : `instance ${i + 1}`, sub: "stateless", tone: i === 3 ? "ok" : "ac", dash: i === 3, ts: 13.5, ss: 11 })),
    ...[0, 1, 2, 3].map(i => arrow([[98, 160], [150, 76 + i * 63]], { tone: i === 3 ? "ok" : "ac", flow: true })),
    card(392, 24, 194, 74, { title: "Autoscaler", sub: "CPU > 70% → add one", icon: "chart", tone: "warn", iconScale: 0.5 }),
    arrow([[392, 62], [362, 62], [362, 300], [345, 300]], { tone: "warn", dash: true, head: false }),
    card(392, 120, 194, 56, { title: "Shared cache", sub: "sessions & hot data", tone: "ok" }),
    card(392, 196, 194, 52, { title: "DB primary", sub: "writes", tone: "ok" }),
    card(392, 262, 92, 48, { title: "Replica", ts: 13, tone: "ok" }), card(494, 262, 92, 48, { title: "Replica", ts: 13, tone: "ok" }),
    arrow([[340, 148], [392, 148]], { tone: "ok" }), arrow([[340, 222], [392, 222]], { tone: "ok" }),
    arrow([[438, 248], [438, 262]], { tone: "ok", dash: true }), arrow([[540, 248], [540, 262]], { tone: "ok", dash: true }),
  ].join(""), "Horizontal scaling: stateless instances behind a load balancer, state pushed to cache and database"),

  "bb-data": () => {
    const items = [
      ["Relational", "PostgreSQL, MySQL", "db"], ["Key-value", "Redis, DynamoDB", "key"], ["Document", "MongoDB", "doc"], ["Wide-column", "Cassandra", "layers"], ["Search", "Elasticsearch", "search"],
      ["Time-series", "Prometheus", "chart"], ["Graph", "Neo4j", "compass"], ["Object", "S3, GCS", "bucket"], ["Vector", "pgvector", "spark"], ["Warehouse", "BigQuery", "cpu"]];
    const tones = ["ok", "warn", "info", "ac", "bad", "warn", "ac", "info", "ok", "mu"];
    return svg(600, 270, items.map(([t, s, ic], i) => card(10 + (i % 5) * 118, 12 + Math.floor(i / 5) * 128, 110, 116, { title: t, sub: s, icon: ic, tone: tones[i], ts: 13.5, ss: 11, iconScale: 0.7 })).join(""), "Ten kinds of data stores and an example of each");
  },

  "bb-messaging": () => svg(600, 346, [
    card(14, 20, 120, 56, { title: "Client", sub: "REST / gRPC", tone: "ac" }),
    card(230, 20, 140, 56, { title: "Order service", tone: "ac" }),
    arrow([[134, 40], [230, 40]], { tone: "ac", flow: true, label: "sync call", lx: 182, ly: 32 }),
    arrow([[230, 58], [134, 58]], { tone: "ac", label: "reply", lx: 182, ly: 72, dash: true }),
    arrow([[300, 76], [300, 118]], { tone: "warn", flow: true, label: "publish OrderPlaced", lx: 370, ly: 102 }),
    zone(120, 120, 360, 120, { title: "Topic: orders (event stream)", tone: "warn" }),
    ...[0, 1, 2].map(i => g("warn", rect(140, 150 + i * 28, 320, 22, { rx: 6 }) + text(150, 165 + i * 28, `partition ${i}`, { s: 11.5, w: 600, a: "start", k: "c" }) +
      [0, 1, 2, 3, 4, 5].slice(0, 6 - i).map(j => rect(250 + j * 30, 154 + i * 28, 24, 14, { rx: 3, cls: "o" })).join(""))),
    zone(14, 262, 280, 76, { title: "Group: payment", tone: "ok" }),
    card(26, 292, 120, 34, { title: "consumer 1", ts: 12.5, tone: "ok" }), card(160, 292, 120, 34, { title: "consumer 2", ts: 12.5, tone: "ok" }),
    zone(306, 262, 280, 76, { title: "Group: email", tone: "info" }),
    card(386, 292, 120, 34, { title: "consumer", ts: 12.5, tone: "info" }),
    arrow([[230, 240], [150, 262]], { tone: "ok", flow: true }), arrow([[370, 240], [446, 262]], { tone: "info", flow: true }),
    text(540, 70, "each group gets", { s: 11.5, w: 450, k: "t2" }), text(540, 85, "every event", { s: 11.5, w: 450, k: "t2" }),
  ].join(""), "Sync request versus an event published to a partitioned topic and read by two consumer groups"),

  "bb-resilience": () => {
    const steps = [["Timeout", "clock", "info"], ["Retry + jitter", "wheel", "ac"], ["Circuit breaker", "bolt", "warn"], ["Bulkhead", "layers", "ok"], ["Fallback", "check", "ok"]];
    return svg(600, 300, [
      card(10, 96, 70, 76, { title: "Caller", icon: "pod", tone: "ac", ts: 12.5 }),
      ...steps.map(([t, ic, tone], i) => card(96 + i * 84, 92, 76, 84, { title: t.split(" ")[0], sub: t.split(" ").slice(1).join(" "), icon: ic, tone, ts: 12, ss: 11, iconScale: 0.55 })),
      ...steps.map((_, i) => i ? arrow([[96 + i * 84 - 8, 134], [96 + i * 84, 134]], { tone: "ac" }) : arrow([[80, 134], [96, 134]], { tone: "ac" })),
      arrow([[512, 134], [530, 134]], { tone: "bad", dash: true }),
      card(530, 96, 62, 76, { title: "Slow", sub: "dep", icon: "fire", tone: "bad", ts: 12, ss: 11, iconScale: 0.55 }),
      // breaker state machine
      zone(40, 196, 520, 96, { title: "", tone: "warn" }),
      pill(120, 246, "CLOSED", "ok", { solid: true }), pill(300, 246, "OPEN", "bad", { solid: true }), pill(480, 246, "HALF-OPEN", "warn", { solid: true }),
      text(120, 272, "calls flow", { s: 11, w: 500, k: "t2" }), text(300, 272, "fail fast", { s: 11, w: 500, k: "t2" }), text(480, 272, "let one call try", { s: 11, w: 500, k: "t2" }),
      arrow([[160, 246], [268, 246]], { tone: "bad", label: "errors > 50%", lx: 214, ly: 238, ls: 10.5 }),
      arrow([[332, 246], [432, 246]], { tone: "warn", label: "after 30 s", lx: 382, ly: 238, ls: 10.5 }),
      arrow([[480, 233], [480, 218], [120, 218], [120, 233]], { tone: "ok", label: "probe ok → close", lx: 300, ly: 222, ls: 10.5 }),
      text(300, 40, "Each guard limits the damage a slow or failing dependency can do", { s: 13, w: 500, k: "t2" }),
    ].join(""), "Chain of resilience guards and the circuit breaker state machine");
  },

  "bb-coordination": () => svg(600, 320, [
    zone(14, 14, 300, 196, { title: "Consensus (Raft · etcd)", tone: "ac" }),
    card(124, 54, 80, 58, { title: "node 1", sub: "leader", tone: "warn", ts: 13 }), icon("crown", 164, 48, 0.42, "warn"),
    card(34, 130, 80, 62, { title: "node 2", sub: "follower", tone: "ac", ts: 13 }), card(214, 130, 80, 62, { title: "node 3", sub: "follower", tone: "ac", ts: 13 }),
    arrow([[134, 112], [94, 130]], { tone: "warn", flow: true }), arrow([[194, 112], [234, 130]], { tone: "warn", flow: true }),
    text(164, 128, "heartbeats +", { s: 10.5, w: 500, k: "t2" }), text(164, 141, "log replication", { s: 10.5, w: 500, k: "t2" }),
    card(336, 14, 250, 92, { title: "Distributed lock (lease)", sub: ["SET lock:order-42 owner NX PX 30000", "+ fencing token on every write"], tone: "bad", ss: 11 }),
    card(336, 118, 250, 92, { title: "Leader election", sub: ["one scheduler runs the job,", "others stand by and take over"], tone: "warn", ss: 11.5 }),
    zone(14, 226, 572, 86, { title: "Unique IDs without a central counter (Snowflake-style, 64 bits)", tone: "ok" }),
    g("ok", rect(30, 256, 300, 40, { rx: 6 }) + text(180, 281, "timestamp · 41 bits", { s: 13 })),
    g("info", rect(334, 256, 120, 40, { rx: 6 }) + text(394, 281, "machine · 10", { s: 13 })),
    g("warn", rect(458, 256, 112, 40, { rx: 6 }) + text(514, 281, "sequence · 12", { s: 13 })),
  ].join(""), "Coordination building blocks: consensus cluster, distributed lock, leader election and ID generation"),

  "bb-observability": () => svg(600, 330, [
    zone(14, 20, 130, 290, { title: "Services", tone: "ac" }),
    ...[0, 1, 2].map(i => card(30, 52 + i * 86, 98, 70, { title: `svc ${"ABC"[i]}`, sub: "OTel SDK", icon: "pod", tone: "ac", ts: 12.5, ss: 10.5, iconScale: 0.5 })),
    card(176, 128, 104, 78, { title: "Collector", sub: "OpenTelemetry", icon: "gear", tone: "mu", ts: 13, ss: 10.5, iconScale: 0.55 }),
    ...[0, 1, 2].map(i => arrow([[128, 87 + i * 86], [176, 167]], { tone: "ac", flow: true })),
    card(318, 26, 130, 76, { title: "Metrics", sub: "Prometheus", icon: "chart", tone: "ok", ts: 13, ss: 11, iconScale: 0.5 }),
    card(318, 130, 130, 76, { title: "Logs", sub: "Loki / ELK", icon: "logs", tone: "info", ts: 13, ss: 11, iconScale: 0.5 }),
    card(318, 234, 130, 76, { title: "Traces", sub: "Tempo / Jaeger", icon: "trace", tone: "warn", ts: 13, ss: 11, iconScale: 0.5 }),
    arrow([[280, 152], [318, 64]], { tone: "ok", flow: true }), arrow([[280, 167], [318, 168]], { tone: "info", flow: true }), arrow([[280, 182], [318, 272]], { tone: "warn", flow: true }),
    card(484, 60, 102, 86, { title: "Grafana", sub: "dashboards", icon: "eye", tone: "ac", ts: 13, ss: 11, iconScale: 0.5 }),
    card(484, 186, 102, 86, { title: "Alerting", sub: "SLO burn → page", icon: "bell", tone: "bad", ts: 13, ss: 10.5, iconScale: 0.5 }),
    arrow([[448, 64], [484, 96]], { tone: "ac" }), arrow([[448, 168], [484, 110]], { tone: "ac" }), arrow([[448, 272], [484, 124]], { tone: "ac" }),
    arrow([[535, 146], [535, 186]], { tone: "bad" }),
    text(222, 236, "trace_id ties", { s: 11, w: 500, k: "t2" }), text(222, 250, "all three together", { s: 11, w: 500, k: "t2" }),
  ].join(""), "Telemetry pipeline: services to OpenTelemetry collector to metrics, logs and traces, then dashboards and alerts"),

  "bb-security": () => {
    const layers = [["Edge: WAF, DDoS protection, TLS termination", "bad"], ["Network: VPC, private subnets, security groups, mTLS", "warn"], ["Identity: OAuth2 / OIDC, JWT, IAM roles", "ac"], ["Application: validation, authorisation, rate limits", "info"], ["Data: encryption at rest, KMS, Vault, masking", "ok"]];
    return svg(600, 360, [
      ...layers.map(([t, tone], i) => g(tone, rect(14 + i * 30, 14 + i * 30, 572 - i * 60, 332 - i * 60, { rx: 16 }) + text(30 + i * 30, 36 + i * 30, t, { s: 12.5, w: 600, a: "start", k: "c" }))),
      icon("db", 290, 178, 0.7, "ok"), icon("lock", 316, 190, 0.45, "ok"),
      text(300, 213, "sensitive data", { s: 12, w: 600, k: "t2" }),
    ].join(""), "Defence in depth: edge, network, identity, application and data layers around sensitive data");
  },

  "bb-crosscutting": () => {
    const col = (x, title, tone, where, ex) => [
      zone(x, 14, 182, 300, { title, tone, a: "middle" }),
      text(x + 91, 54, where, { s: 11.5, w: 500, k: "t2" }),
    ].join("") + ex;
    return svg(600, 330, [
      col(10, "In-process library", "ac", "same JVM as your code",
        card(30, 72, 142, 160, { title: "", tone: "ac" }) + text(101, 96, "Your service", { s: 13 }) +
        card(44, 108, 114, 30, { title: "filters / AOP", ts: 12, tone: "ok" }) + card(44, 146, 114, 30, { title: "Resilience4j", ts: 12, tone: "ok" }) + card(44, 184, 114, 30, { title: "Micrometer", ts: 12, tone: "ok" }) +
        lines(101, 270, ["+ fast, simple", "− per language, redeploy"], { s: 11.5, w: 500, k: "t2" })),
      col(209, "Sidecar / service mesh", "warn", "proxy next to each pod",
        card(226, 80, 76, 140, { title: "App", icon: "pod", tone: "ac", ts: 12.5 }) + card(310, 80, 76, 140, { title: "Proxy", sub: ["mTLS", "retries", "metrics"], icon: "shield", tone: "warn", ts: 12.5, ss: 10.5, iconScale: 0.5 }) +
        arrow([[302, 150], [310, 150]], { tone: "warn", both: true }) +
        lines(300, 270, ["+ any language, central policy", "− extra hop, ops cost"], { s: 11.5, w: 500, k: "t2" })),
      col(408, "Edge gateway", "info", "once, in front of all services",
        card(426, 80, 146, 54, { title: "API gateway", sub: "authn, quotas", tone: "info", ts: 13, ss: 11 }) +
        [0, 1, 2].map(i => card(426 + i * 50, 170, 46, 46, { title: "", icon: "pod", tone: "ac", iconScale: 0.45 })).join("") +
        [0, 1, 2].map(i => arrow([[499, 134], [449 + i * 50, 170]], { tone: "info" })).join("") +
        lines(499, 270, ["+ one place to enforce", "− only north-south traffic"], { s: 11.5, w: 500, k: "t2" })),
    ].join(""), "Three places to implement cross-cutting concerns: library, sidecar, gateway");
  },

  "bb-k8s": () => svg(600, 400, [
    card(14, 20, 92, 74, { title: "kubectl", sub: "CI/CD", icon: "terminal", tone: "mu", ts: 12.5, ss: 11, iconScale: 0.5 }),
    zone(130, 10, 456, 116, { title: "Control plane", tone: "ac" }),
    row(146, 38, 424, 76, [
      { title: "API server", sub: "front door", icon: "gateway", tone: "ac" }, { title: "etcd", sub: "cluster state", icon: "db", tone: "ac" },
      { title: "Scheduler", sub: "pod → node", icon: "compass", tone: "ac" }, { title: "Controllers", sub: "desired = actual", icon: "gear", tone: "ac" }], 8),
    arrow([[106, 57], [146, 70]], { tone: "mu", flow: true }),
    ...[0, 1].map(n => {
      const x = 14 + n * 290;
      return zone(x, 160, 282, 180, { title: `Worker node ${n + 1}`, tone: "ok" }) +
        card(x + 12, 186, 82, 40, { title: "kubelet", ts: 12, tone: "ok" }) + card(x + 100, 186, 82, 40, { title: "kube-proxy", ts: 12, tone: "ok" }) + card(x + 188, 186, 82, 40, { title: "runtime", ts: 12, tone: "ok" }) +
        [0, 1, 2].map(i => card(x + 12 + i * 88, 240, 82, 88, { title: "Pod", sub: n === 1 && i === 2 ? "Redis" : "app", icon: "pod", tone: n === 1 && i === 2 ? "warn" : "info", ts: 12.5, ss: 10.5, iconScale: 0.55 })).join("");
    }),
    arrow([[230, 126], [150, 160]], { tone: "ac", dash: true }), arrow([[450, 126], [450, 160]], { tone: "ac", dash: true }),
    pill(150, 365, "Service → stable IP over pods", "info"), pill(360, 365, "Ingress → HTTP routing", "info"), pill(520, 365, "HPA → scale", "warn"),
  ].join(""), "Kubernetes cluster: control plane components and worker nodes running pods"),

  "bb-cloud": () => svg(600, 360, [
    card(220, 6, 160, 44, { title: "Route 53 / CDN", ts: 13, tone: "info" }),
    arrow([[300, 50], [300, 74]], { tone: "info", flow: true }),
    zone(10, 66, 580, 286, { title: "Region (e.g. ap-south-1)", tone: "mu" }),
    card(150, 88, 300, 40, { title: "Application load balancer (spans all AZs)", ts: 12.5, tone: "info" }),
    ...[0, 1, 2].map(i => {
      const x = 22 + i * 190;
      return zone(x, 142, 176, 200, { title: `AZ ${"abc"[i]}`, tone: "ac" }) +
        card(x + 14, 170, 70, 62, { title: "app", icon: "pod", tone: "ac", ts: 12, iconScale: 0.5 }) + card(x + 92, 170, 70, 62, { title: "app", icon: "pod", tone: "ac", ts: 12, iconScale: 0.5 }) +
        (i < 2 ? card(x + 14, 250, 148, 78, { title: i ? "DB standby" : "DB primary", sub: i ? "sync replica" : "writes", icon: "db", tone: "ok", ts: 12.5, ss: 10.5, iconScale: 0.5 })
          : card(x + 14, 250, 148, 78, { title: "S3 (regional)", sub: "11 nines durable", icon: "bucket", tone: "warn", ts: 12.5, ss: 10.5, iconScale: 0.5 }));
    }),
    arrow([[260, 128], [75, 170]], { tone: "info" }), arrow([[300, 128], [300, 170]], { tone: "info" }), arrow([[340, 128], [525, 170]], { tone: "info" }),
    arrow([[184, 289], [226, 289]], { tone: "ok", flow: true, label: "replicate", lx: 205, ly: 280, ls: 10 }),
  ].join(""), "Cloud deployment across three availability zones in one region"),

  "bb-patterns": () => {
    const P = [["Sidecar", "pod", "warn"], ["Ambassador", "gateway", "warn"], ["Strangler fig", "layers", "ok"], ["Anti-corruption", "shield", "ok"],
      ["BFF", "phone", "ac"], ["Gateway routing", "lb", "ac"], ["CQRS", "db", "info"], ["Event sourcing", "logs", "info"],
      ["Saga", "wheel", "ac"], ["Outbox", "doc", "ac"], ["Competing consumers", "queue", "warn"], ["Load leveling", "funnel", "warn"],
      ["Cache-aside", "cache", "ok"], ["Valet key", "key", "bad"], ["Claim check", "bucket", "info"], ["Health endpoint", "heart", "bad"]];
    return svg(600, 380, P.map(([t, ic, tone], i) => card(10 + (i % 4) * 146, 8 + Math.floor(i / 4) * 92, 138, 84, { title: t, icon: ic, tone, ts: 12.5, iconScale: 0.6 })).join(""), "Sixteen cloud design patterns");
  },

  "bb-strangler": () => svg(600, 250, [
    card(14, 96, 80, 60, { title: "Clients", ts: 13, tone: "ac" }),
    card(130, 86, 120, 80, { title: "Facade", sub: "gateway routes", icon: "gateway", tone: "info", ts: 13, ss: 11, iconScale: 0.5 }),
    arrow([[94, 126], [130, 126]], { tone: "ac", flow: true }),
    zone(300, 16, 286, 102, { title: "Legacy monolith (shrinking)", tone: "bad" }),
    card(316, 44, 80, 60, { title: "orders", ts: 12, tone: "bad", dash: true }), card(404, 44, 80, 60, { title: "billing", ts: 12, tone: "bad" }), card(492, 44, 80, 60, { title: "reports", ts: 12, tone: "bad" }),
    zone(300, 134, 286, 102, { title: "New services (growing)", tone: "ok" }),
    card(316, 162, 120, 60, { title: "Order service", ts: 12.5, tone: "ok" }), card(448, 162, 124, 60, { title: "next: billing", ts: 12.5, tone: "ok", dash: true }),
    arrow([[250, 108], [300, 82]], { tone: "bad", label: "/billing, /reports", lx: 236, ly: 62, ls: 10.5 }),
    arrow([[250, 142], [316, 192]], { tone: "ok", flow: true, label: "/orders", lx: 280, ly: 182, ls: 10.5 }),
  ].join(""), "Strangler fig: a facade moves routes one at a time from the monolith to new services"),

  "bb-nfr": () => {
    const L = [["Low latency reads", "Cache + CDN + read replicas", "ok"], ["99.99% availability", "Replicas, multi-AZ, health checks", "info"], ["Huge write volume", "Sharding, LSM stores, queues", "warn"],
      ["Spiky traffic", "Queue + autoscaling + rate limits", "warn"], ["Global users", "Geo-DNS, CDN, regional cells", "info"], ["Strong consistency", "Single leader SQL, consensus", "ac"],
      ["Audit / compliance", "Append-only log, encryption", "bad"], ["Full-text search", "Search index fed by CDC", "ok"]];
    return svg(600, 8 * 42 + 40, [
      text(120, 20, "REQUIREMENT", { s: 11.5, w: 700, k: "t2", cls: "cap" }), text(430, 20, "BUILDING BLOCKS", { s: 11.5, w: 700, k: "t2", cls: "cap" }),
      ...L.map(([a, b, tone], i) => {
        const y = 34 + i * 42;
        return card(14, y, 212, 34, { title: a, ts: 13, tone: "mu" }) + arrow([[226, y + 17], [276, y + 17]], { tone, flow: true }) + card(276, y, 310, 34, { title: b, ts: 13, tone });
      }),
    ].join(""), "Mapping non-functional requirements to building blocks");
  },

  "bb-12factor": () => {
    const F = ["Codebase", "Dependencies", "Config in env", "Backing services", "Build, release, run", "Stateless processes", "Port binding", "Concurrency", "Disposability", "Dev/prod parity", "Logs as streams", "Admin processes"];
    return svg(600, 236, F.map((t, i) => {
      const x = 10 + (i % 4) * 146, y = 8 + Math.floor(i / 4) * 76;
      const tone = ["ac", "info", "ok", "warn"][i % 4];
      return card(x, y, 138, 68, { tone }) + badge(x + 20, y + 20, i + 1, tone) + text(x + 69, y + 52, t, { s: Math.min(13, 124 / (t.length * 0.56)) });
    }).join(""), "The twelve factors of cloud-native apps");
  },
};
