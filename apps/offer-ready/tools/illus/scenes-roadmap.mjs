// roadmap.sh-style learning roadmaps, one per module. The same data feeds the SVG (scene "roadmap-<module>")
// and the markdown list that tools/add-roadmaps.mjs writes into each module's first chapter.
import { svg, card, text, pill, badge, g, rect, path } from "./kit.mjs";

// Stage: [title, chapterId, chapterLabel, mustKnow[], goDeeper[]]
export const ROADMAPS = {
  dsa: { title: "DSA", stages: [
    ["Foundations", "dsa-fundamentals", "DSA Fundamentals", ["Big-O time & space", "Arrays & strings", "HashMap & HashSet", "Stack & queue"], ["Java collection costs", "Recursion basics"]],
    ["Array patterns", "two-pointers", "Two Pointers", ["Two pointers", "Sliding window", "Prefix sum", "Hashing"], ["Fast & slow pointers", "Cyclic sort"]],
    ["Searching", "binary-search", "Binary Search", ["Binary search", "Search on answer"], ["Rotated arrays", "Search in a matrix"]],
    ["Stacks & queues", "monotonic-stack", "Monotonic Stack", ["Monotonic stack", "Monotonic queue"], ["Next greater element", "Sliding window max"]],
    ["Intervals", "merge-intervals", "Merge Intervals", ["Merge intervals", "Interval scheduling"], ["Sweep line", "Meeting rooms"]],
    ["Heaps", "top-k-elements", "Top K Elements", ["Top K elements", "K-way merge"], ["Two heaps (median)", "Heap scheduling"]],
    ["Trees", "tree-dfs", "Tree DFS", ["Tree DFS", "Tree BFS", "BST properties"], ["Lowest common ancestor", "Trie"]],
    ["Graphs", "graph-bfs", "Graph BFS", ["Graph BFS & DFS", "Topological sort", "Union-find"], ["Dijkstra", "Bellman-Ford"]],
    ["Backtracking", "backtracking", "Backtracking", ["Subsets", "Permutations", "Combinations"], ["Pruning", "N-Queens & Sudoku"]],
    ["Dynamic programming", "dp-1d", "1D Dynamic Programming", ["1D DP", "2D DP", "Knapsack"], ["LIS", "DP on strings"]],
    ["Bit manipulation", "bit-manipulation", "Bit Manipulation", ["XOR tricks", "Bit masks"], ["Subsets via masks"]],
  ]},
  java: { title: "Java", stages: [
    ["Language basics", "java-fundamentals", "Java Fundamentals", ["JDK, JRE, JVM", "Primitives & wrappers", "String immutability", "equals & hashCode"], ["Generics & erasure", "Records & sealed types"]],
    ["OOP & exceptions", "java-fundamentals", "Java Fundamentals", ["Interfaces vs abstract", "Composition", "Checked vs unchecked"], ["static & final", "Inner classes"]],
    ["Collections", "collections", "Collections Framework", ["List, Set, Map", "HashMap internals", "ArrayList vs LinkedList"], ["ConcurrentHashMap", "TreeMap & ordering", "Fail-fast iterators"]],
    ["Java 8+", "java8-features", "Java 8+ Features", ["Lambdas", "Stream API", "Optional", "Collectors"], ["Parallel streams", "CompletableFuture"]],
    ["Concurrency", "concurrency", "Multithreading and Concurrency", ["Thread lifecycle", "synchronized & volatile", "ExecutorService", "Thread pools"], ["Locks & atomics", "Java memory model", "Virtual threads"]],
    ["JVM internals", "jvm-internals", "JVM Internals", ["Memory areas", "Garbage collection", "Class loading"], ["GC tuning", "JIT compiler", "Heap & thread dumps"]],
  ]},
  spring: { title: "Spring Boot", stages: [
    ["Core container", "spring-core", "Spring Core", ["IoC & DI", "Bean lifecycle", "Bean scopes", "Stereotypes"], ["Proxies & AOP", "BeanPostProcessor"]],
    ["Spring Boot", "spring-boot", "Spring Boot", ["Auto-configuration", "Starters", "Profiles & properties", "Actuator"], ["Conditional annotations", "Custom starters"]],
    ["REST layer", "spring-boot", "Spring Boot", ["MVC request lifecycle", "Validation", "Exception handling", "Filters vs interceptors"], ["Embedded servers", "API design in Boot"]],
    ["Data & persistence", "spring-data-persistence", "Spring Data and Persistence", ["JPA & repositories", "@Transactional", "N+1 problem", "Propagation & isolation"], ["Locking", "Connection pool tuning"]],
    ["Security", "spring-security", "Spring Security", ["Filter chain", "JWT authentication", "OAuth2 / OIDC", "Method security"], ["CSRF & CORS", "Resource server"]],
    ["Testing", "spring-boot", "Spring Boot", ["Unit vs slice tests", "@SpringBootTest"], ["Testcontainers"]],
    ["Microservices", "microservices", "Microservices Architecture", ["Gateway & discovery", "Resilience4j", "Kafka with Spring"], ["Observability", "Config management"]],
  ]},
  backend: { title: "Backend", stages: [
    ["API design", "api-design", "API Design", ["REST semantics", "Status codes", "Idempotency", "Pagination & versioning"], ["gRPC & GraphQL", "API security"]],
    ["Microservices", "microservices", "Microservices Architecture", ["Service boundaries", "Service discovery", "API gateway", "Sync vs async"], ["Bounded contexts", "Service mesh"]],
    ["Messaging & consistency", "messaging-and-consistency", "Messaging and Data Consistency", ["Kafka basics", "Outbox pattern", "Saga", "Idempotent consumers"], ["CQRS", "Event sourcing"]],
    ["Resilience", "resilience", "Resilience Patterns", ["Timeouts & retries", "Circuit breaker", "Bulkhead", "Rate limiting"], ["Load shedding", "Fallback design"]],
    ["Caching & data", "caching-and-data", "Caching, Redis and Database Access", ["Cache-aside", "Redis", "Cache invalidation", "Connection pools"], ["Distributed locks", "Read replicas"]],
    ["Observability", "observability-and-debugging", "Observability and Debugging Toolkit", ["Logs, metrics, traces", "Correlation IDs"], ["SLOs & alerting", "OpenTelemetry"]],
  ]},
  lld: { title: "LLD", stages: [
    ["The LLD framework", "lld-concepts", "LLD Framework and Core Concepts", ["Clarify requirements", "Find entities", "Relationships", "Code the core flow"], ["Extensibility talk"]],
    ["OOP & SOLID", "lld-concepts", "LLD Framework and Core Concepts", ["Encapsulation", "Polymorphism", "SOLID principles", "Composition first"], ["Coupling & cohesion", "UML class diagrams"]],
    ["Creational patterns", "creational-patterns", "Creational Patterns", ["Singleton", "Factory", "Builder"], ["Abstract factory", "Prototype"]],
    ["Structural patterns", "structural-patterns", "Structural Patterns", ["Adapter", "Decorator", "Facade", "Proxy"], ["Composite", "Flyweight"]],
    ["Behavioral patterns", "behavioral-patterns", "Behavioral Patterns", ["Strategy", "Observer", "State", "Command"], ["Chain of responsibility", "Template method"]],
    ["Booking & mobility", "lld-problems-booking-and-mobility", "LLD Problems: Booking, Commerce and Mobility", ["Parking lot", "Elevator", "BookMyShow", "Splitwise"], ["Cab booking", "Payment gateway"]],
    ["Platforms & games", "lld-problems-platform", "LLD Problems: Platforms, Games and Infrastructure", ["Vending machine", "Rate limiter", "Logging framework", "Chess"], ["Task scheduler", "In-memory pub/sub"]],
  ]},
  hld: { title: "HLD", stages: [
    ["The HLD framework", "hld-fundamentals", "HLD Framework and Fundamentals", ["Requirements & NFRs", "Estimation", "API & data model", "Trade-offs"], ["Capacity planning"]],
    ["Fundamentals", "hld-fundamentals", "HLD Framework and Fundamentals", ["Scalability", "CAP & consistency", "Load balancing", "Caching & CDN"], ["Consistent hashing", "Replication & sharding"]],
    ["Building blocks", "system-design-building-blocks", "System Design Building Blocks", ["Edge & traffic", "Data stores", "Messaging", "Reliability"], ["Coordination", "Security", "Kubernetes & cloud"]],
    ["Core systems", "hld-problems-core", "HLD Problems: Core Systems", ["URL shortener", "Rate limiter", "Distributed cache", "Notifications"], ["Job scheduler", "Leaderboard"]],
    ["Social & media", "hld-problems-social-media", "HLD Problems: Social, Messaging and Media", ["WhatsApp", "Instagram", "News feed"], ["YouTube", "Netflix"]],
    ["Commerce & infra", "hld-problems-commerce-infra", "HLD Problems: Commerce, Payments, Storage and Infrastructure", ["Uber", "Payment system", "Ticket booking"], ["Google Drive", "Metrics platform"]],
  ]},
  database: { title: "Database", stages: [
    ["SQL querying", "sql-querying", "SQL Querying", ["Joins", "GROUP BY & HAVING", "Subqueries & CTEs", "Window functions"], ["Semi & anti joins"]],
    ["Interview queries", "sql-interview-queries", "Frequently Asked SQL Queries", ["Nth highest salary", "Duplicate rows", "Top N per group"], ["Gaps and islands", "Running totals"]],
    ["Indexes & performance", "indexes-and-performance", "Indexes and Query Performance", ["B+ tree indexes", "Composite indexes", "Reading EXPLAIN"], ["Covering indexes", "Partitioning"]],
    ["Transactions", "transactions-and-locking", "Transactions, Isolation and Locking", ["ACID", "Isolation levels", "Locks & deadlocks"], ["MVCC", "Optimistic locking"]],
    ["NoSQL", "nosql", "NoSQL Databases", ["NoSQL types", "Partition keys", "Replication"], ["MongoDB", "Cassandra", "DynamoDB"]],
    ["Database design", "database-design", "Database Design Questions", ["SQL vs NoSQL choice", "Schema design"], ["Normalisation trade-offs"]],
  ]},
  cloud: { title: "Cloud & DevOps", stages: [
    ["Cloud basics", "cloud-fundamentals", "Cloud Fundamentals", ["IaaS, PaaS, SaaS", "Regions & AZs", "Compute & storage", "IAM"], ["VPC networking", "Autoscaling & LB"]],
    ["AWS for Java", "aws-services", "AWS Focus", ["EC2, S3, RDS", "SQS & SNS", "API Gateway & CDN"], ["CloudWatch", "Secrets Manager"]],
    ["Containers", "containers-kubernetes", "Docker and Kubernetes", ["Docker images", "Dockerfile best practice"], ["Image size & security"]],
    ["Kubernetes", "containers-kubernetes", "Docker and Kubernetes", ["Pods & Deployments", "Services & Ingress", "Probes", "HPA"], ["Helm", "Troubleshooting"]],
    ["Delivery", "cicd-and-iac", "CI/CD, Deployments and Infrastructure as Code", ["CI/CD pipelines", "Blue-green & canary", "Terraform"], ["GitOps"]],
    ["Operate", "observability-and-debugging", "Observability and Debugging Toolkit", ["Metrics & logs", "K8s troubleshooting"], ["Cost awareness"]],
  ]},
  ai: { title: "AI Engineering", stages: [
    ["LLM foundations", "ai-fundamentals", "AI and LLM Fundamentals", ["AI vs ML vs DL", "How LLMs work", "Tokens & context", "Embeddings"], ["Sampling settings", "Fine-tuning vs RAG"]],
    ["Prompting & quality", "ai-fundamentals", "AI and LLM Fundamentals", ["Prompt engineering", "Hallucinations", "Evaluation"], ["Eval datasets"]],
    ["RAG", "ai-application-architecture", "AI Application Architecture", ["RAG end to end", "Chunking", "Hybrid search"], ["Reranking"]],
    ["Agents & tools", "ai-application-architecture", "AI Application Architecture", ["Tool calling", "Agent loops", "MCP basics"], ["Agentic workflows"]],
    ["Safe & observable", "ai-application-architecture", "AI Application Architecture", ["Guardrails", "Prompt injection", "LLM observability"], ["Red teaming"]],
    ["Java + AI", "java-backend-and-ai", "Java Backend and AI", ["Spring AI", "RAG service in Java", "Streaming responses"], ["Cost optimisation", "Caching & async AI"]],
  ]},
  production: { title: "Production", stages: [
    ["Toolkit first", "observability-and-debugging", "Observability and Debugging Toolkit", ["Metrics, logs, traces", "Thread & heap dumps", "Linux commands"], ["JFR & GC logs", "Docker & K8s debug"]],
    ["The 10-step template", "jvm-and-resource-incidents", "JVM and Resource Incidents", ["Symptoms → dashboards", "Narrow down", "Evidence → fix"], ["Prevention", "Telling the story"]],
    ["JVM & resources", "jvm-and-resource-incidents", "JVM and Resource Incidents", ["High CPU", "Memory leaks", "GC pauses", "Pool exhaustion"], ["Deadlocks", "Crashes"]],
    ["Data & latency", "distributed-system-incidents", "Distributed System and Platform Incidents", ["Slow queries", "Latency spikes", "Timeouts"], ["Network latency", "Cache inconsistency"]],
    ["Messaging", "distributed-system-incidents", "Distributed System and Platform Incidents", ["Kafka consumer lag", "Duplicates", "Processing failures"], ["Redis outage"]],
    ["Platform", "distributed-system-incidents", "Distributed System and Platform Incidents", ["Pod restarts", "OOMKilled", "Bad deploys"], ["Disk exhaustion", "Traffic spikes"]],
  ]},
  behavioral: { title: "Behavioral", stages: [
    ["Answer structure", "behavioral", "Behavioral and Managerial Interviews", ["STAR method", "Numbers & impact"], ["Senior framing"]],
    ["Build a story bank", "behavioral", "Behavioral and Managerial Interviews", ["6–8 real stories", "Map stories to themes"], ["Practise out loud"]],
    ["Openers", "behavioral", "Behavioral and Managerial Interviews", ["Tell me about yourself", "Project you're proud of", "Your architecture"], []],
    ["Ownership", "behavioral", "Behavioral and Managerial Interviews", ["Technical challenge", "Incident ownership", "Failure & learning"], ["Tight deadlines"]],
    ["Working with people", "behavioral", "Behavioral and Managerial Interviews", ["Conflict resolution", "Cross-team work", "Leading without authority"], ["Mentoring", "Decisions under uncertainty"]],
  ]},
};

export function roadmapSvg(key) {
  const R = ROADMAPS[key];
  const W = 600, NX = 202, NW = 196, IW = 176, LX = 10, RX = W - 10 - IW, IH = 26, GAP = 32;
  const out = [];
  out.push(pill(96, 16, "Core path", "warn", { solid: true, s: 11.5 }), pill(300, 16, "← Must know", "ok", { s: 11.5 }), pill(500, 16, "Go deeper →", "info", { s: 11.5 }));
  let y = 46, prevBottom = null;
  let prevLabel = "";
  R.stages.forEach(([title, , label, must, deeper], i) => {
    const sub = label.length <= 30 && label !== title && label !== prevLabel ? label : "";
    prevLabel = label;
    const rows = Math.max(must.length, deeper.length, 1), bh = Math.max(rows * GAP, 56);
    const ny = y + bh / 2 - 24;
    if (prevBottom != null) out.push(g("warn", `<path d="M300,${prevBottom} V${ny}" class="ln" stroke-width="3"/>`));
    const sideItems = (arr, x, tone, left) => arr.forEach((t, j) => {
      const iy = y + bh / 2 - (arr.length * GAP) / 2 + j * GAP + (GAP - IH) / 2;
      const ex = left ? x + IW : x, nx = left ? NX : NX + NW, mx = left ? NX - 8 : NX + NW + 8;
      out.push(g(tone, `<path d="M${ex},${iy + IH / 2} H${mx} V${ny + 24} H${nx}" class="ln dsh" stroke-width="1.3"/>`));
      out.push(card(x, iy, IW, IH, { title: t, ts: 12, tone, rx: 7 }));
    });
    sideItems(must, LX, "ok", true); sideItems(deeper, RX, "info", false);
    out.push(card(NX, ny, NW, 48, { title, sub, tone: "warn", ts: 14, ss: 10.5, rx: 10 }), badge(NX + 2, ny + 2, i + 1, "warn"));
    prevBottom = ny + 48; y += bh + 18;
  });
  const fy = y + 6;
  out.push(g("ok", `<path d="M300,${prevBottom} V${fy}" class="ln flow" stroke-width="3"/>`));
  out.push(g("ok", rect(NX, fy, NW, 40, { rx: 20, cls: "o" }) + text(300, fy + 25, "Interview ready", { s: 14, w: 700, k: "on" })));
  return svg(W, fy + 50, out.join(""), `${R.title} roadmap`);
}

export const SCENES = Object.fromEntries(Object.keys(ROADMAPS).map(k => [`roadmap-${k}`, () => roadmapSvg(k)]));

// Markdown block for a module's first chapter.
export function roadmapMarkdown(key) {
  const R = ROADMAPS[key];
  const lines = R.stages.map(([title, ch, label, must, deeper], i) =>
    `${i + 1}. **${title}** · [[${ch}|${label}]]: ${must.join(", ")}.${deeper.length ? ` *Go deeper:* ${deeper.join(", ")}.` : ""}`);
  return `### ${R.title} roadmap\nWork down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.\n\n![${R.title} roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-${key})\n\n${lines.join("\n")}\n`;
}
