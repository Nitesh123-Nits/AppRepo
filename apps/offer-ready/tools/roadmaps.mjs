// Learning roadmaps, one per module. tools/build.mjs adds the links from roadmap-links.mjs and ships them in js/content.js;
// tools/add-roadmaps.mjs writes the placeholder into each module's first chapter.

// Stage: [title, chapterId, chapterLabel, mustKnow[], goDeeper[]]
export const ROADMAPS = {
  dsa: { title: "DSA", stages: [
    ["Foundations", "dsa-fundamentals", "DSA Fundamentals", ["Big-O time & space", "Arrays & strings", "HashMap & HashSet", "Stack & queue"], ["Java collection costs", "Recursion basics"]],
    ["Array patterns", "two-pointers", "Two Pointers", ["Two pointers", "Sliding window", "Prefix sum", "Hashing"], ["Fast & slow pointers", "Cyclic sort"]],
    ["Searching", "binary-search", "Binary Search", ["Binary search", "Search on answer"], ["Rotated arrays", "Sorting & searching"]],
    ["Stacks & queues", "monotonic-stack", "Monotonic Stack", ["Monotonic stack", "Monotonic queue"], ["Next greater element", "Sliding window max"]],
    ["Intervals", "merge-intervals", "Merge Intervals", ["Merge intervals", "Interval scheduling"], ["Insert interval", "Meeting rooms"]],
    ["Heaps", "top-k-elements", "Top K Elements", ["Top K elements", "K-way merge"], ["Two heaps (median)", "Heap scheduling"]],
    ["Trees", "tree-dfs", "Tree DFS", ["Tree DFS", "Tree BFS", "BST properties"], ["Lowest common ancestor", "Trie"]],
    ["Graphs", "graph-bfs", "Graph BFS", ["Graph BFS", "Graph DFS", "Topological sort", "Union-find"], ["Dijkstra", "Bellman-Ford"]],
    ["Backtracking", "backtracking", "Backtracking", ["Subsets", "Permutations", "Combinations"], ["Pruning", "N-Queens & Sudoku"]],
    ["Dynamic programming", "dp-1d", "1D Dynamic Programming", ["1D DP", "2D DP", "Knapsack"], ["LIS", "DP on strings"]],
    ["Bit manipulation", "bit-manipulation", "Bit Manipulation", ["XOR tricks", "Bit masks"], ["Subsets via masks"]],
  ]},
  java: { title: "Java", stages: [
    ["Language basics", "java-fundamentals", "Java Fundamentals", ["JDK, JRE, JVM", "Primitives & wrappers", "String immutability", "equals & hashCode"], ["Generics & erasure", "Records & sealed types"]],
    ["OOP & exceptions", "java-fundamentals", "Java Fundamentals", ["Interfaces vs abstract", "Composition", "Checked vs unchecked"], ["Immutable classes", "Inner classes"]],
    ["Collections", "collections", "Collections Framework", ["List, Set, Map", "HashMap internals", "ArrayList vs LinkedList"], ["ConcurrentHashMap", "TreeMap & ordering", "Fail-fast iterators"]],
    ["Java 8+", "java8-features", "Java 8+ Features", ["Lambdas", "Stream API", "Optional", "Collectors"], ["Parallel streams", "CompletableFuture"]],
    ["Concurrency", "concurrency", "Multithreading and Concurrency", ["Thread lifecycle", "synchronized", "volatile", "ExecutorService", "Thread pools"], ["Locks", "Atomics & CAS", "Java memory model", "Virtual threads"]],
    ["JVM internals", "jvm-internals", "JVM Internals", ["Memory areas", "Garbage collection", "Class loading"], ["GC tuning", "JIT compiler", "Heap & thread dumps"]],
  ]},
  spring: { title: "Spring Boot", stages: [
    ["Core container", "spring-core", "Spring Core", ["IoC & DI", "Bean lifecycle", "Bean scopes", "Stereotypes"], ["Proxies & AOP", "BeanPostProcessor"]],
    ["Spring Boot", "spring-boot", "Spring Boot", ["Auto-configuration", "Starters", "Profiles & properties", "Actuator"], ["Conditional annotations", "Custom starters"]],
    ["REST layer", "spring-boot", "Spring Boot", ["MVC request lifecycle", "Validation", "Exception handling", "Filters vs interceptors"], ["Embedded servers", "API design in Boot"]],
    ["Data & persistence", "spring-data-persistence", "Spring Data and Persistence", ["JPA & repositories", "@Transactional", "N+1 problem", "Propagation", "Isolation"], ["Locking", "Connection pool tuning"]],
    ["Security", "spring-security", "Spring Security", ["Filter chain", "JWT authentication", "OAuth2 / OIDC", "Method security"], ["CSRF & CORS", "Resource server"]],
    ["Testing", "spring-boot", "Spring Boot", ["Unit vs slice tests", "@SpringBootTest"], ["Testcontainers"]],
    ["Microservices", "microservices", "Microservices Architecture", ["API gateway", "Service discovery", "Resilience4j", "Kafka with Spring"], ["Observability", "Config management"]],
  ]},
  backend: { title: "Backend", stages: [
    ["API design", "api-design", "API Design", ["REST semantics", "Status codes", "Idempotency", "Pagination", "Versioning"], ["REST vs gRPC", "GraphQL", "API security"]],
    ["Microservices", "microservices", "Microservices Architecture", ["Service boundaries", "Service discovery", "API gateway", "Sync vs async"], ["Bounded contexts", "Service mesh"]],
    ["Messaging & consistency", "messaging-and-consistency", "Messaging and Data Consistency", ["Kafka basics", "Outbox pattern", "Saga", "Idempotent consumers"], ["CQRS", "Event sourcing"]],
    ["Resilience", "resilience", "Resilience Patterns", ["Timeouts", "Retries & backoff", "Circuit breaker", "Bulkhead", "Rate limiting"], ["Load shedding", "Fallback design"]],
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
    ["Fundamentals", "hld-fundamentals", "HLD Framework and Fundamentals", ["Scalability", "CAP & consistency", "Load balancing", "Caching", "CDN"], ["Consistent hashing", "Replication", "Sharding"]],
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
    ["Containers", "containers-kubernetes", "Docker and Kubernetes", ["Docker images", "Dockerfile best practice"], ["Multi-stage & non-root"]],
    ["Kubernetes", "containers-kubernetes", "Docker and Kubernetes", ["Pods & Deployments", "Services & Ingress", "Probes", "HPA"], ["Helm", "Troubleshooting"]],
    ["Delivery", "cicd-and-iac", "CI/CD, Deployments and Infrastructure as Code", ["CI/CD pipelines", "Blue-green & canary", "Terraform"], ["GitOps"]],
    ["Operate", "observability-and-debugging", "Observability and Debugging Toolkit", ["Metrics & logs", "K8s troubleshooting"], ["Autoscaling"]],
  ]},
  ai: { title: "AI Engineering", stages: [
    ["LLM foundations", "ai-fundamentals", "AI and LLM Fundamentals", ["AI vs ML vs DL", "How LLMs work", "Tokens & context", "Embeddings"], ["Sampling settings", "Fine-tuning vs RAG"]],
    ["Prompting & quality", "ai-fundamentals", "AI and LLM Fundamentals", ["Prompt engineering", "Hallucinations", "Evaluation"], ["Eval datasets"]],
    ["RAG", "ai-application-architecture", "AI Application Architecture", ["RAG end to end", "Chunking", "Hybrid search"], ["Reranking"]],
    ["Agents & tools", "ai-application-architecture", "AI Application Architecture", ["Tool calling", "Agent loops", "MCP basics"], ["Agentic workflows"]],
    ["Safe & observable", "ai-application-architecture", "AI Application Architecture", ["Guardrails", "Prompt injection", "LLM observability"], ["Red teaming"]],
    ["Java + AI", "java-backend-and-ai", "Java Backend and AI", ["Spring AI", "RAG service in Java", "Streaming responses"], ["Cost optimisation", "Response caching", "Async AI jobs"]],
  ]},
  production: { title: "Production", stages: [
    ["Toolkit first", "observability-and-debugging", "Observability and Debugging Toolkit", ["Metrics, logs, traces", "Thread & heap dumps", "Linux commands"], ["JFR & GC logs", "Docker debugging", "K8s debugging"]],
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

// Markdown block for a module's first chapter. The app replaces the <div> with the interactive roadmap.
export function roadmapMarkdown(key) {
  return `### ${ROADMAPS[key].title} roadmap\nWork down the line in order and finish the **must know** topics at each stop before moving on. The **go deeper** topics separate a good answer from a senior one. Tap any topic to open it.\n\n<div class="rmap" data-rm="${key}"></div>\n\n`;
}
