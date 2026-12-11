---
id: job-scheduler
title: Design a Distributed Job Scheduler (cron at scale)
level: Hard
companies: Amazon, Google, Microsoft, Uber, Airbnb, Atlassian, Netflix, Jio
summary: Schedule one-off and recurring jobs for millions of tenants, trigger them on time exactly once, and run them reliably on a worker fleet.
---
## 1. Requirements

**Functional**
- Submit jobs: run once at time T, or recurring (cron expression), with payload (HTTP callback, container/command, message to a queue).
- Retries with backoff, timeouts, max attempts; job history and status; cancel/pause.
- Optional dependencies (DAG) and priorities.

**Non-functional**
- Millions of scheduled jobs; tens of thousands firing per second at peak (top-of-the-hour spikes).
- Trigger accuracy within ~1 s; **no missed jobs**; avoid duplicate runs (at-least-once with idempotency, effectively-once where possible).
- Scheduler and workers horizontally scalable and highly available.

## 2. Separate the two problems

1. **Triggering** — knowing *when* each job is due and dispatching it exactly once.
2. **Execution** — running dispatched jobs on workers with retries/timeouts.

```mermaid
flowchart TB
  API[Job API] --> JDB[(Jobs DB: definitions, next_run_at)]
  SCH[Scheduler nodes: own partitions of time buckets] --> JDB
  SCH --> Q[[Ready queue: Kafka/SQS, by priority]]
  Q --> W[Worker fleet: autoscaled]
  W --> EX[Execute: HTTP call / container / message]
  W --> RUNS[(Job runs: status, attempts, logs)]
  W -->|retry with backoff| JDB
  COORD[Coordination: etcd/ZooKeeper partition leases] -.-> SCH
```

## 3. Data model

```sql
jobs(job_id PK, tenant_id, schedule_type, cron_expr, run_at, payload JSONB, timezone,
     max_attempts, timeout_s, status, next_run_at, version)
-- index for the trigger query; partition (logically) by bucket = job_id hash % 1024
CREATE INDEX idx_due ON jobs (partition_id, next_run_at) WHERE status = 'ACTIVE';
job_runs(run_id PK, job_id, scheduled_for, attempt, status, worker_id, started_at, finished_at, error)
-- UNIQUE (job_id, scheduled_for) → one run per scheduled occurrence
```

## 4. Deep dive — triggering exactly once

- Split jobs into **N logical partitions** (e.g. 1,024). Each scheduler node holds **leases** on a subset (via etcd/ZooKeeper or a DB lease table), rebalanced when nodes join/leave.
- Each node loops over its partitions: `SELECT … WHERE partition_id IN (mine) AND next_run_at <= now() + 5s ORDER BY next_run_at LIMIT 1000 FOR UPDATE SKIP LOCKED`.
- For each due job, in one transaction: insert `job_runs(job_id, scheduled_for)` (**unique constraint** prevents duplicates even if two schedulers race after a lease handover), compute the next `next_run_at` from the cron expression, then publish to the ready queue (via outbox).
- **Fencing:** scheduler writes include the lease epoch, rejected if stale.

**Alternative for huge scale / precise timing:** a **time-bucketed index** — e.g. Redis sorted set or table per minute (`bucket = floor(next_run_at / 60s)`), loaded into an in-memory **timing wheel** shortly before due time; or a hierarchical timing wheel per scheduler partition.

## 5. Execution

- Workers consume from the ready queue; each run has a **visibility timeout/lease**; heartbeats extend it for long jobs.
- On failure: schedule a retry with exponential backoff (new `next_attempt_at`), up to `max_attempts`, then mark FAILED + DLQ + alert.
- Job payloads must be **idempotent** (pass `run_id` as an idempotency key to the callback) because at-least-once execution is the realistic guarantee.
- Priorities: separate queues per priority; tenant fairness via per-tenant concurrency limits.

## 6. Handling spikes and time

- Top-of-hour spikes ("0 * * * *" for millions of jobs): pre-fetch due jobs a few seconds early, spread with jitter where tenants allow, autoscale workers ahead of known peaks.
- Time zones and DST: store cron + timezone; compute next run in that zone; define behaviour for skipped/repeated local times.
- Misfire policy if the system was down: run once immediately, run all missed, or skip.

## 7. Observability

Trigger lag (actual dispatch − scheduled time), queue depth, success/failure rate per tenant, run duration distributions, stuck runs (no heartbeat).

## 8. Off-the-shelf comparison

Quartz (clustered via DB locks) for a single app; Kubernetes CronJobs for infra tasks; Temporal/Airflow for workflows/DAGs; cloud schedulers (EventBridge Scheduler). The interview wants the internals above.

> [!INTERVIEW] Key ideas: **separate trigger from execution, partition jobs and lease partitions to scheduler nodes, unique (job, scheduled_for) to prevent duplicates, SKIP LOCKED / timing wheels for due-job scans, retries with idempotent payloads.**
