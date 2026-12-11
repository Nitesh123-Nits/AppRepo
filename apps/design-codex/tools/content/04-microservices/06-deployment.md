---
id: deployment-strategies
title: Deployment, Configuration and Scaling (Kubernetes, Blue-Green, Canary)
summary: Containers and Kubernetes basics, zero-downtime release strategies, feature flags, config and secrets, autoscaling.
---
## Containers and Kubernetes in one page

- **Container image:** app + runtime + deps, immutable, built once, promoted across environments.
- **Pod:** one or more containers scheduled together; ephemeral.
- **Deployment:** desired replicas + rolling update strategy. **StatefulSet:** stable identity/storage (Kafka, DBs, ordinal-based worker ids).
- **Service:** stable virtual IP + DNS name load-balancing to healthy pods. **Ingress/Gateway API:** HTTP routing from outside.
- **ConfigMap / Secret:** configuration and credentials injected as env vars or files.
- **Probes:** *liveness* (restart if stuck), *readiness* (remove from load balancing until ready), *startup* (slow-starting JVMs).
- **HPA:** horizontal pod autoscaler on CPU/memory or custom metrics (RPS, Kafka lag via KEDA).
- **Requests/limits** for CPU/memory; PodDisruptionBudgets; anti-affinity to spread replicas across nodes/zones.

## Release strategies

| Strategy | How | Pros | Cons |
|---|---|---|---|
| Recreate | Stop old, start new | Simple | Downtime |
| **Rolling update** | Replace pods gradually (maxSurge/maxUnavailable) | No downtime, default in K8s | Two versions live at once; slow rollback |
| **Blue-green** | Full new environment (green); switch traffic at once; keep blue for instant rollback | Instant switch & rollback | Double resources; DB must work with both |
| **Canary** | Send 1% → 5% → 25% → 100% to the new version, watching metrics | Limits blast radius; data-driven | Needs traffic splitting + good metrics; automated analysis (Argo Rollouts, Flagger) |
| Shadow / mirroring | Copy live traffic to the new version, discard responses | Test with real load safely | Side effects must be disabled |
| Feature flags | Deploy dark, enable per user/segment at runtime | Decouple deploy from release; kill switches | Flag debt; testing combinations |

```mermaid
flowchart TB
  U[Traffic] --> R{Router / mesh}
  R -->|95%| V1[v1 pods]
  R -->|5%| V2[v2 canary pods]
  V2 --> M[Metrics: error rate, p99, business KPIs]
  M -->|healthy| P[Promote to 25% → 100%]
  M -->|regression| RB[Automatic rollback]
```

## Database changes without downtime: expand → migrate → contract

1. **Expand:** add the new column/table (nullable, backward compatible). Deploy code that writes both old and new.
2. **Migrate:** backfill in batches.
3. Switch reads to the new column; deploy.
4. **Contract:** stop writing the old column, then drop it in a later release.

Never ship a migration that the currently running version can't work with (e.g. dropping or renaming a column in the same deploy). Use Flyway/Liquibase.

## Configuration and secrets (12-factor)

- Config in the environment, not in the image; same image for every env.
- Secrets in a secret manager (Vault, AWS Secrets Manager, K8s Secrets with encryption + External Secrets), rotated, never in Git.
- Dynamic config (feature flags, limits) via a config service (Spring Cloud Config, LaunchDarkly/Unleash/Flagd) with safe defaults.

## Scaling the JVM service

- Stateless instances behind a load balancer; scale out horizontally.
- Right-size heap (container-aware JVM: `-XX:MaxRAMPercentage=75`), pick GC (G1 default; ZGC for low pauses).
- Graceful shutdown: `server.shutdown=graceful` + preStop hook so in-flight requests finish and the pod leaves load balancing before SIGTERM kills it.
- Warm-up (JIT, caches, connection pools) before readiness = true; consider CDS/CRaC or GraalVM native images for fast startup.
- Connection pool sizing: total connections = pods × pool size — make sure the DB can take it (use PgBouncer/RDS Proxy).
