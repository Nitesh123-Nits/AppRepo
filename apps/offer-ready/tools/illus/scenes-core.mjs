// Scenes for HLD fundamentals and the Database module.
import { svg, card, zone, arrow, text, pill, icon, badge, g, rect, circle, lines, path } from "./kit.mjs";
import { row } from "./scenes-bb.mjs";

export const SCENES = {
  "hld-steps": () => {
    const S = [["Requirements", "5 min"], ["Estimates", "5 min"], ["API", "3 min"], ["Data model", "5 min"], ["Architecture", "10 min"], ["Deep dives", "15 min"], ["Scale & failures", "5 min"], ["Trade-offs", "3 min"]];
    const tones = ["ac", "ac", "info", "info", "ok", "warn", "bad", "mu"];
    return svg(600, 236, [
      ...S.map(([t, m], i) => {
        const r = Math.floor(i / 4), c = r ? 3 - (i % 4) : i % 4, x = 12 + c * 148, y = 14 + r * 112;
        return card(x, y, 132, 86, { title: t, sub: m, tone: tones[i], ts: 13.5, ss: 11.5 }) + badge(x + 16, y + 16, i + 1, tones[i]);
      }),
      ...[0, 1, 2].map(i => arrow([[144 + i * 148, 57], [160 + i * 148, 57]], { tone: "ac" })),
      arrow([[530, 100], [530, 126]], { tone: "ac" }),
      ...[0, 1, 2].map(i => arrow([[160 + i * 148, 169], [144 + i * 148, 169]], { tone: "ac" })),
    ].join(""), "The eight steps of the HLD framework with time budgets");
  },

  "estimation": () => svg(600, 250, [
    card(10, 20, 130, 76, { title: "100 M DAU", sub: "× 10 reads/day", tone: "ac" }),
    card(160, 20, 130, 76, { title: "1 B reads/day", sub: "÷ 86,400 s", tone: "info" }),
    card(310, 20, 130, 76, { title: "≈ 12 K QPS", sub: "average", tone: "ok" }),
    card(460, 20, 130, 76, { title: "≈ 30 K QPS", sub: "peak (×2–3)", tone: "warn" }),
    ...[0, 1, 2].map(i => arrow([[140 + i * 150, 58], [160 + i * 150, 58]], { tone: "ac", flow: true })),
    zone(10, 120, 580, 120, { title: "Numbers worth memorising", tone: "mu" }),
    pill(110, 162, "1 day ≈ 86,400 s ≈ 10⁵ s", "info"), pill(310, 162, "1 M req/day ≈ 12 req/s", "info"), pill(490, 162, "1 KB × 1 B = 1 TB", "info"),
    pill(120, 205, "RAM read ≈ 100 ns", "ok"), pill(300, 205, "SSD read ≈ 100 µs", "warn"), pill(480, 205, "cross-region ≈ 100 ms", "bad"),
  ].join(""), "Back-of-the-envelope chain from daily users to peak QPS"),

  "estimate-decisions": () => {
    const R = [["Peak QPS > one instance (~1K)", "Horizontal scaling + LB + autoscaling", "ac"], ["Reads ≫ writes, DB reads > ~10K/s", "Cache + read replicas + CDN", "ok"],
      ["Writes > ~5–10K/s on one primary", "Shard / partition, or Cassandra, DynamoDB", "warn"], ["Data > a few TB, billions of rows", "Partition, archive, tiered storage", "warn"],
      ["Hot set > one node's RAM", "Redis cluster (sharded cache)", "bad"], ["Files, egress > a few Gbps", "Object storage + CDN", "info"],
      ["Peak / average > 5×", "Queue + workers + autoscaling", "ac"], ["Pods × pool > DB max connections", "Smaller pools or PgBouncer", "mu"]];
    return svg(600, R.length * 42 + 36, [
      text(130, 20, "ESTIMATE SAYS…", { s: 11.5, w: 700, k: "t2", cls: "cap" }), text(440, 20, "…SO THE DESIGN NEEDS", { s: 11.5, w: 700, k: "t2", cls: "cap" }),
      ...R.map(([a, b, tone], i) => { const y = 32 + i * 42; return card(10, y, 246, 34, { title: a, ts: 12.5, tone: "mu" }) + arrow([[256, y + 17], [292, y + 17]], { tone, flow: true }) + card(292, y, 298, 34, { title: b, ts: 12.5, tone }); }),
    ].join(""), "How estimated numbers turn into design decisions");
  },

  "littles-law": () => svg(600, 260, [
    card(10, 90, 120, 74, { title: "Arrivals", sub: "λ = 4,000 req/s", tone: "ac", ts: 13.5, ss: 11.5 }),
    zone(160, 40, 280, 170, { title: "Inside the server", tone: "warn" }), text(300, 30, "L = λ × W", { s: 15, w: 700 }),
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => g("warn", rect(178 + (i % 5) * 50, 80 + Math.floor(i / 5) * 54, 40, 42, { rx: 6, cls: i < 8 ? "o" : "b" }))),
    text(300, 198, "200 threads busy at once", { s: 12, w: 600, k: "t2" }),
    card(470, 90, 120, 74, { title: "Done", sub: "W = 50 ms each", tone: "ok", ts: 13.5, ss: 11.5 }),
    arrow([[130, 127], [160, 127]], { tone: "ac", flow: true }), arrow([[440, 127], [470, 127]], { tone: "ok", flow: true }),
    pill(300, 236, "4,000/s × 0.05 s = 200 in flight  ·  if W → 500 ms, 200 threads cap you at 400/s", "bad", { s: 11.5 }),
  ].join(""), "Little's Law: requests in flight equal arrival rate times time in system"),

  "amdahl": () => {
    const X = n => 50 + Math.log2(n) / Math.log2(256) * 500, Y = v => 220 - v / 80 * 190;
    const curve = p => [1, 2, 4, 8, 16, 32, 64, 128, 256].map(n => [X(n), Y(Math.min(80, 1 / ((1 - p) + p / n)))]);
    const pl = pts => "M" + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L");
    return svg(600, 260, [
      g("mu", path("M50,220 H560 M50,220 V24", "s")),
      ...[1, 4, 16, 64, 256].map(n => text(X(n), 238, String(n), { s: 11, w: 500, k: "t2" })), text(305, 256, "servers / cores (N)", { s: 11.5, w: 550, k: "t2" }),
      ...[0, 20, 40, 80].map(v => text(42, Y(v) + 4, v + "×", { s: 11, w: 500, k: "t2", a: "end" })),
      g("mu", `<path d="${pl([1, 2, 4, 8, 16, 32, 64].map(n => [X(n), Y(n)]))}" class="ln dsh"/>`), text(X(64) + 8, Y(64) + 4, "ideal (linear)", { s: 11.5, w: 600, k: "t2", a: "start" }),
      g("ok", `<path d="${pl(curve(0.99))}" class="ln" stroke-width="3"/>`), g("ok", text(X(256) - 4, Y(1 / (0.01 + 0.99 / 256)) - 10, "99% parallel → max 100×", { s: 12, w: 650, k: "c", a: "end" })),
      g("warn", `<path d="${pl(curve(0.95))}" class="ln" stroke-width="3"/>`), g("warn", text(X(256) - 4, Y(1 / (0.05 + 0.95 / 256)) - 10, "95% parallel → max 20×", { s: 12, w: 650, k: "c", a: "end" })),
      g("bad", `<path d="${pl(curve(0.8))}" class="ln" stroke-width="3"/>`), g("bad", text(X(256) - 4, Y(5) - 10, "80% parallel → max 5×", { s: 12, w: 650, k: "c", a: "end" })),
    ].join(""), "Amdahl's Law: the serial fraction caps the speedup from adding servers");
  },

  "scale-vh": () => svg(600, 270, [
    zone(10, 10, 270, 250, { title: "Vertical: bigger machine", tone: "warn" }),
    card(30, 170, 60, 60, { title: "4 CPU", ts: 11.5, tone: "warn" }), card(104, 130, 72, 100, { title: "16 CPU", ts: 12, tone: "warn" }), card(190, 70, 76, 160, { title: "64 CPU", sub: "ceiling", ts: 12.5, ss: 10.5, tone: "warn" }),
    arrow([[60, 160], [140, 120], [228, 62]], { tone: "warn", dash: true }),
    zone(300, 10, 290, 250, { title: "Horizontal: more machines", tone: "ok" }),
    card(320, 120, 70, 64, { title: "LB", icon: "lb", tone: "info", ts: 12, iconScale: 0.5 }),
    ...[0, 1, 2, 3].map(i => card(440, 38 + i * 48, 130, 38, { title: `server ${i + 1}`, ts: 12.5, tone: "ok", dash: i === 3 })),
    ...[0, 1, 2, 3].map(i => arrow([[390, 152], [440, 57 + i * 48]], { tone: "ok", flow: true })),
    text(445, 252, "add nodes, no ceiling, needs stateless apps", { s: 11, w: 500, k: "t2" }),
  ].join(""), "Vertical scaling versus horizontal scaling"),

  "nines": () => {
    const N = [["99%", "3.65 days / year", 1, "bad"], ["99.9%", "8.77 hours / year", 0.62, "warn"], ["99.99%", "52.6 minutes / year", 0.34, "info"], ["99.999%", "5.26 minutes / year", 0.12, "ok"]];
    return svg(600, 220, [
      text(14, 22, "ALLOWED DOWNTIME", { s: 11.5, w: 700, k: "t2", a: "start", cls: "cap" }),
      ...N.map(([a, b, f, tone], i) => { const y = 38 + i * 44; return g(tone, rect(14, y, 90, 34, { rx: 8 }) + text(59, y + 22, a, { s: 14, w: 650 }) + rect(116, y + 6, 320 * f, 22, { rx: 6, cls: "o" })) + text(126 + 320 * f, y + 22, b, { s: 12.5, w: 550, a: "start", k: "t2" }); }),
    ].join(""), "Downtime allowed per year at each availability level");
  },

  "cap": () => svg(600, 300, [
    path("M300,30 L520,260 L80,260 Z", "s", ' stroke-width="2"'),
    g("ok", circle(300, 34, 30) + text(300, 40, "C", { s: 20, w: 700, k: "c" })), text(300, 82, "Consistency", { s: 12.5, k: "t2" }),
    g("info", circle(80, 258, 30) + text(80, 264, "A", { s: 20, w: 700, k: "c" })), text(80, 296, "Availability", { s: 12.5, k: "t2" }),
    g("warn", circle(520, 258, 30) + text(520, 264, "P", { s: 20, w: 700, k: "c" })), text(520, 296, "Partition tolerance", { s: 12.5, k: "t2" }),
    pill(445, 140, "CP: ZooKeeper, etcd, HBase", "ok"), pill(150, 140, "AP: Cassandra, CouchDB", "info"), pill(300, 236, "CA: only without partitions", "mu"),
    text(300, 175, "a real network partitions, so you", { s: 12, w: 500, k: "t2" }), text(300, 192, "pick C or A while it lasts", { s: 12, w: 500, k: "t2" }),
  ].join(""), "CAP triangle with examples on each edge"),

  "lb": () => svg(600, 260, [
    icon("users", 46, 130, 1, "ac"),
    card(110, 92, 110, 80, { title: "Load balancer", icon: "lb", tone: "info", ts: 13 }),
    arrow([[74, 130], [110, 130]], { tone: "ac", flow: true }),
    ...[0, 1, 2].map(i => card(300, 24 + i * 76, 130, 60, { title: `server ${i + 1}`, sub: i === 2 ? "health check failed" : "healthy", tone: i === 2 ? "bad" : "ok", ts: 13, ss: 11 })),
    arrow([[220, 120], [300, 54]], { tone: "ok", flow: true }), arrow([[220, 132], [300, 130]], { tone: "ok", flow: true }), arrow([[220, 144], [300, 206]], { tone: "bad", dash: true }),
    icon("cross", 268, 186, 0.5, "bad"),
    zone(450, 20, 140, 224, { title: "Algorithms", tone: "mu" }),
    ...["Round robin", "Least conns", "Weighted", "IP / hash", "Latency"].map((t, i) => pill(520, 64 + i * 38, t, "info")),
  ].join(""), "Load balancer spreading traffic over healthy servers"),

  "proxy": () => svg(600, 240, [
    zone(10, 8, 580, 104, { title: "Forward proxy: acts for clients", tone: "warn" }),
    icon("laptop", 60, 64, 0.8, "ac"), icon("laptop", 120, 64, 0.8, "ac"),
    card(220, 36, 130, 56, { title: "Forward proxy", sub: "egress filter", tone: "warn", ts: 13, ss: 11 }),
    icon("globe", 500, 64, 0.9, "info"), text(500, 102, "internet", { s: 11, k: "t2" }),
    arrow([[140, 64], [220, 64]], { tone: "warn", flow: true }), arrow([[350, 64], [475, 64]], { tone: "warn", flow: true }),
    zone(10, 128, 580, 104, { title: "Reverse proxy: acts for servers", tone: "ok" }),
    icon("globe", 70, 184, 0.9, "info"),
    card(220, 156, 130, 56, { title: "Reverse proxy", sub: "TLS, cache, route", tone: "ok", ts: 13, ss: 11 }),
    ...[0, 1, 2].map(i => card(430 + i * 54, 164, 46, 40, { title: "", icon: "server", tone: "ok", iconScale: 0.55 })),
    arrow([[95, 184], [220, 184]], { tone: "ok", flow: true }), arrow([[350, 184], [430, 184]], { tone: "ok", flow: true }),
  ].join(""), "Forward proxy versus reverse proxy"),

  "cache-aside": () => svg(600, 230, [
    card(20, 80, 120, 80, { title: "Service", icon: "pod", tone: "ac" }),
    card(260, 14, 140, 80, { title: "Cache", sub: "Redis, ~1 ms", icon: "cache", tone: "warn", ts: 14, ss: 11.5 }),
    card(260, 140, 140, 80, { title: "Database", sub: "~10 ms", icon: "db", tone: "ok", ts: 14, ss: 11.5 }),
    arrow([[140, 100], [260, 48]], { tone: "warn", flow: true, label: "1 · GET (miss)", lx: 190, ly: 62 }),
    arrow([[140, 140], [260, 180]], { tone: "ok", flow: true, label: "2 · SELECT", lx: 190, ly: 176 }),
    arrow([[330, 140], [330, 94]], { tone: "warn", label: "3 · SET with TTL", lx: 400, ly: 122 }),
    zone(440, 14, 150, 206, { title: "Next read", tone: "ok" }),
    lines(515, 110, ["hits the cache:", "no DB round trip", "until the TTL", "expires or the", "key is deleted"], { s: 12, w: 500, k: "t2" }),
  ].join(""), "Cache-aside read path: miss, read database, populate cache"),

  "cdn": () => {
    const pops = [[110, 70, "Frankfurt"], [490, 70, "Tokyo"], [80, 200, "São Paulo"], [520, 200, "Sydney"], [300, 255, "Mumbai"]];
    return svg(600, 300, [
      g("mu", `<ellipse cx="300" cy="150" rx="270" ry="130" class="z"/>`),
      card(240, 110, 120, 70, { title: "Origin", sub: "us-east", icon: "server", tone: "ac", ts: 13, ss: 11, iconScale: 0.5 }),
      ...pops.map(([x, y, n]) => card(x - 48, y - 22, 96, 44, { title: n, sub: "edge PoP", tone: "info", ts: 12, ss: 10 })),
      ...pops.map(([x, y]) => arrow([[x + (x < 300 ? 48 : -48) * 0.6, y + (y < 150 ? 22 : -22)], [300 + (x - 300) * 0.25, 145 + (y - 150) * 0.3]], { tone: "mu", dash: true, head: false })),
      icon("user", 30, 30, 0.6, "ok"), arrow([[46, 40], [72, 52]], { tone: "ok", flow: true }),
      icon("user", 575, 270, 0.6, "ok"), arrow([[560, 262], [540, 228]], { tone: "ok", flow: true }),
      pill(300, 30, "users hit the nearest edge (~20 ms); misses go to origin", "ok"),
    ].join(""), "CDN: edge locations near users cache content from one origin");
  },

  "replication": () => svg(600, 250, [
    card(20, 40, 120, 60, { title: "Writes", icon: "pod", tone: "ac", ts: 13, iconScale: 0.45 }),
    card(20, 150, 120, 60, { title: "Reads", icon: "pod", tone: "info", ts: 13, iconScale: 0.45 }),
    card(230, 30, 140, 84, { title: "Leader", sub: "primary", icon: "db", tone: "warn", ts: 14, ss: 11 }),
    icon("crown", 300, 24, 0.4, "warn"),
    card(430, 30, 150, 70, { title: "Follower 1", sub: "sync: no data loss", tone: "ok", ts: 13, ss: 11 }),
    card(430, 140, 150, 70, { title: "Follower 2", sub: "async: may lag", tone: "info", ts: 13, ss: 11 }),
    arrow([[140, 70], [230, 70]], { tone: "ac", flow: true }),
    arrow([[370, 64], [430, 64]], { tone: "ok", flow: true, label: "WAL", lx: 400, ly: 56 }),
    arrow([[370, 96], [430, 160]], { tone: "info", flow: true, dash: true }),
    arrow([[140, 180], [430, 180]], { tone: "info", flow: true, label: "read from replicas (may be stale)", lx: 285, ly: 172 }),
    text(300, 236, "failover: promote the most up-to-date follower when the leader dies", { s: 12, w: 500, k: "t2" }),
  ].join(""), "Leader-follower replication with sync and async followers"),

  "sharding": () => svg(600, 260, [
    card(220, 10, 160, 56, { title: "Router", sub: "hash(user_id) % 4", tone: "ac", ts: 13.5, ss: 11.5 }),
    ...[0, 1, 2, 3].map(i => card(14 + i * 148, 130, 132, 112, { title: `Shard ${i}`, sub: ["users " + ["0,4,8…", "1,5,9…", "2,6,10…", "3,7,11…"][i], i === 2 ? "hot? split it" : "own CPU, disk"], icon: "db", tone: ["ok", "info", "warn", "ac"][i], ts: 13.5, ss: 11, iconScale: 0.6 })),
    ...[0, 1, 2, 3].map(i => arrow([[300, 66], [80 + i * 148, 130]], { tone: ["ok", "info", "warn", "ac"][i], flow: true })),
  ].join(""), "Hash sharding: a router sends each key to one of four shards"),

  "hash-ring": () => {
    const R = 100, C = [190, 140];
    const pt = deg => [C[0] + R * Math.cos((deg - 90) * Math.PI / 180), C[1] + R * Math.sin((deg - 90) * Math.PI / 180)];
    const nodes = [[20, "A", "ac"], [140, "B", "ok"], [250, "C", "warn"]];
    const keys = [[70, "k1", "ok"], [190, "k2", "warn"], [300, "k3", "ac"], [100, "k4", "ok"]];
    return svg(600, 280, [
      g("mu", `<circle cx="${C[0]}" cy="${C[1]}" r="${R}" class="s" stroke-width="3"/>`),
      ...nodes.map(([d, n, t]) => { const [x, y] = pt(d); return g(t, circle(x, y, 18, "o") + text(x, y + 5, n, { s: 14, w: 700, k: "on" })); }),
      ...keys.map(([d, k, t]) => { const [x, y] = pt(d); const [ox, oy] = [C[0] + (R + 30) * Math.cos((d - 90) * Math.PI / 180), C[1] + (R + 30) * Math.sin((d - 90) * Math.PI / 180)]; return g(t, circle(x, y, 6, "w")) + text(ox, oy + 4, k, { s: 12, w: 600, k: "t2" }); }),
      g("ac", `<path d="M${pt(300)[0]},${pt(300)[1]} A${R},${R} 0 0 1 ${pt(375)[0] - 3},${pt(375)[1]}" class="ln flow"/>`),
      zone(360, 20, 230, 240, { title: "How it works", tone: "mu" }),
      lines(475, 145, ["hash nodes and keys", "onto the same ring", "", "a key belongs to the", "next node clockwise", "", "add or remove a node:", "only ~1/N keys move", "(vs almost all with % N)"], { s: 12, w: 500, k: "t2" }),
    ].join(""), "Consistent hashing ring: keys map to the next node clockwise");
  },

  "mq": () => svg(600, 230, [
    ...[0, 1].map(i => card(14, 30 + i * 90, 110, 60, { title: `Producer ${i + 1}`, ts: 12.5, tone: "ac" })),
    card(190, 70, 200, 80, { title: "Queue", sub: "buffers bursts", icon: "queue", tone: "warn", ts: 14, ss: 11 }),
    ...[0, 1].map(i => arrow([[124, 60 + i * 90], [190, 110]], { tone: "ac", flow: true })),
    ...[0, 1, 2].map(i => card(450, 14 + i * 64, 136, 50, { title: `Consumer ${i + 1}`, ts: 12.5, tone: "ok" })),
    ...[0, 1, 2].map(i => arrow([[390, 110], [450, 39 + i * 64]], { tone: "ok", flow: true })),
    card(220, 178, 140, 44, { title: "Dead-letter queue", ts: 12.5, tone: "bad" }),
    arrow([[290, 150], [290, 178]], { tone: "bad", dash: true, label: "after N failures", lx: 360, ly: 168, ls: 10.5 }),
  ].join(""), "Message queue decoupling producers from competing consumers, with a dead-letter queue"),

  "object-store": () => svg(600, 250, [
    card(14, 90, 100, 70, { title: "Client", icon: "phone", tone: "ac", ts: 13, iconScale: 0.5 }),
    card(200, 14, 140, 66, { title: "API service", sub: "signs URL", tone: "info", ts: 13, ss: 11 }),
    card(420, 14, 166, 66, { title: "Metadata DB", sub: "owner, key, size", icon: "db", tone: "ok", ts: 13, ss: 11, iconScale: 0.45 }),
    card(200, 150, 140, 90, { title: "Object store", sub: "S3 bucket", icon: "bucket", tone: "warn", ts: 13, ss: 11, iconScale: 0.55 }),
    card(420, 160, 166, 66, { title: "CDN", sub: "serves downloads", icon: "cloud", tone: "info", ts: 13, ss: 11, iconScale: 0.45 }),
    arrow([[114, 110], [200, 50]], { tone: "info", flow: true, label: "1 · ask upload", lx: 138, ly: 66 }),
    arrow([[340, 47], [420, 47]], { tone: "ok" }),
    arrow([[114, 140], [200, 190]], { tone: "warn", flow: true, label: "2 · PUT bytes direct", lx: 138, ly: 186 }),
    arrow([[340, 194], [420, 194]], { tone: "info", flow: true }),
  ].join(""), "Object storage with pre-signed uploads, metadata database and CDN"),

  "dr": () => svg(600, 260, [
    zone(10, 10, 280, 150, { title: "Primary region · active", tone: "ok" }),
    zone(310, 10, 280, 150, { title: "DR region · standby", tone: "mu" }),
    card(30, 44, 110, 96, { title: "App", icon: "pod", tone: "ok", ts: 13 }), card(160, 44, 110, 96, { title: "DB", icon: "db", tone: "ok", ts: 13 }),
    card(330, 44, 110, 96, { title: "App (scaled down)", icon: "pod", tone: "mu", ts: 11.5, dash: true }), card(460, 44, 110, 96, { title: "DB replica", icon: "db", tone: "info", ts: 13 }),
    arrow([[215, 140], [215, 150], [515, 150], [515, 140]], { tone: "info", flow: true, label: "async replication", lx: 365, ly: 148, ls: 11 }),
    g("mu", path("M30,214 H570", "s", ' stroke-width="2"')),
    g("bad", circle(300, 214, 7, "o")), text(300, 248, "disaster", { s: 12, w: 600, k: "t2" }),
    g("warn", rect(158, 196, 130, 36, { rx: 6, cls: "b" }) + text(223, 219, "RPO: data lost", { s: 12, w: 600 })),
    g("ok", rect(312, 196, 150, 36, { rx: 6, cls: "b" }) + text(387, 219, "RTO: time to recover", { s: 12, w: 600 })),
  ].join(""), "Disaster recovery across regions, with RPO and RTO on a timeline"),

  // ---------- database ----------
  "sql-joins": () => {
    const v = (x, label, sql, fillL, fillMid, fillR) => {
      const a = x + 48, b = x + 86, y = 70;
      return g("ac", `<circle cx="${a}" cy="${y}" r="38" class="${fillL ? "b" : "s"}"/><circle cx="${b}" cy="${y}" r="38" class="${fillR ? "b" : "s"}"/>` +
        (fillMid ? `<path d="M${(a + b) / 2},${y - 32.9} A38,38 0 0 1 ${(a + b) / 2},${y + 32.9} A38,38 0 0 1 ${(a + b) / 2},${y - 32.9} Z" class="o" opacity=".8"/>` : "")) +
        text(x + 67, 140, label, { s: 13.5 }) + text(x + 67, 158, sql, { s: 10.5, w: 500, k: "t2" });
    };
    return svg(600, 170, [v(10, "INNER", "matches only", false, true, false), v(158, "LEFT", "all of A", true, true, false), v(306, "RIGHT", "all of B", false, true, true), v(454, "FULL", "everything", true, true, true),
      text(40, 74, "A", { s: 12, w: 700, k: "t2" }), text(134, 74, "B", { s: 12, w: 700, k: "t2" })].join(""), "SQL join types as Venn diagrams");
  },

  "btree": () => svg(600, 250, [
    card(240, 10, 120, 40, { title: "[ 30 | 60 ]", ts: 13, tone: "ac" }),
    ...[["[ 10 | 20 ]", 60], ["[ 40 | 50 ]", 240], ["[ 70 | 80 ]", 420]].map(([t, x]) => card(x, 90, 120, 40, { title: t, ts: 13, tone: "info" })),
    arrow([[260, 50], [120, 90]], { tone: "ac" }), arrow([[300, 50], [300, 90]], { tone: "ac" }), arrow([[340, 50], [480, 90]], { tone: "ac" }),
    ...[0, 1, 2, 3, 4, 5].map(i => card(14 + i * 98, 170, 86, 40, { title: `${(i + 1) * 10}…`, sub: "→ row ptr", tone: "ok", ts: 12, ss: 9.5 })),
    ...[0, 1, 2, 3, 4].map(i => arrow([[100 + i * 98, 190], [112 + i * 98, 190]], { tone: "ok", both: true })),
    ...[0, 1, 2].map(i => [arrow([[90 + i * 180, 130], [57 + i * 196, 170]], { tone: "info" }), arrow([[150 + i * 180, 130], [155 + i * 196, 170]], { tone: "info" })].join("")),
    text(300, 236, "root → internal → leaf in ~3–4 page reads; leaves are linked for range scans", { s: 12, w: 500, k: "t2" }),
  ].join(""), "B+ tree index: root, internal nodes and linked leaves"),

  "acid": () => {
    const A = [["A", "Atomicity", "all or nothing", "ac"], ["C", "Consistency", "rules always hold", "info"], ["I", "Isolation", "no dirty interference", "warn"], ["D", "Durability", "committed = on disk", "ok"]];
    return svg(600, 150, A.map(([l, t, s, tone], i) => g(tone, rect(10 + i * 148, 10, 136, 130, { rx: 14 }) + circle(78 + i * 148, 52, 24, "o") + text(78 + i * 148, 60, l, { s: 22, w: 750, k: "on" })) +
      text(78 + i * 148, 100, t, { s: 14 }) + text(78 + i * 148, 120, s, { s: 11.5, w: 500, k: "t2" })).join(""), "The four ACID properties");
  },

  "deadlock": () => svg(600, 254, [
    card(40, 30, 140, 70, { title: "Transaction 1", sub: "holds row A", tone: "ac", ts: 13.5, ss: 11.5 }),
    card(420, 30, 140, 70, { title: "Transaction 2", sub: "holds row B", tone: "warn", ts: 13.5, ss: 11.5 }),
    card(60, 150, 100, 60, { title: "Row A", icon: "lock", tone: "ac", ts: 12.5, iconScale: 0.45 }), card(440, 150, 100, 60, { title: "Row B", icon: "lock", tone: "warn", ts: 12.5, iconScale: 0.45 }),
    arrow([[110, 150], [110, 100]], { tone: "ac" }), arrow([[490, 150], [490, 100]], { tone: "warn" }),
    arrow([[180, 80], [440, 170]], { tone: "bad", flow: true, label: "T1 waits for B", lx: 205, ly: 76 }),
    arrow([[420, 80], [160, 170]], { tone: "bad", flow: true, label: "T2 waits for A", lx: 395, ly: 76 }),
    pill(300, 236, "DB detects the cycle and rolls one back", "bad"),
  ].join(""), "Deadlock: two transactions each wait for the other's lock"),

  "nosql-shapes": () => svg(600, 230, [
    zone(10, 10, 136, 210, { title: "Key-value", tone: "warn" }),
    ...[0, 1, 2].map(i => g("warn", rect(22, 46 + i * 54, 46, 34, { rx: 6 }) + text(45, 68 + i * 54, `k${i + 1}`, { s: 12 }) + rect(76, 46 + i * 54, 58, 34, { rx: 6, cls: "o" }))),
    zone(156, 10, 136, 210, { title: "Document", tone: "info" }),
    g("info", rect(170, 42, 108, 164, { rx: 8 })), lines(224, 124, ["{", "  id: 7,", "  name: \"Ana\",", "  tags: […],", "  addr: {…}", "}"], { s: 11.5, w: 500, k: "t2", a: "middle" }),
    zone(302, 10, 136, 210, { title: "Wide-column", tone: "ac" }),
    ...[0, 1, 2].map(i => g("ac", rect(314, 46 + i * 54, 30, 34, { rx: 5, cls: "o" }) + [0, 1, 2].slice(0, 3 - (i % 2)).map(j => rect(350 + j * 27, 46 + i * 54, 23, 34, { rx: 4 })).join(""))),
    zone(448, 10, 142, 210, { title: "Graph", tone: "ok" }),
    arrow([[480, 80], [550, 70]], { tone: "ok", head: false }), arrow([[480, 80], [500, 160]], { tone: "ok", head: false }), arrow([[550, 70], [560, 170]], { tone: "ok", head: false }), arrow([[500, 160], [560, 170]], { tone: "ok", head: false }),
    ...[[480, 80], [550, 70], [500, 160], [560, 170]].map(([x, y]) => g("ok", circle(x, y, 13, "b"))),
  ].join(""), "The shape of data in key-value, document, wide-column and graph stores"),
};
