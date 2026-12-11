---
id: metrics-monitoring
title: Design a Metrics Monitoring & Alerting System (Prometheus / Datadog)
level: Hard
companies: Google, Amazon, Microsoft, Datadog, Uber, Atlassian, Netflix
summary: Collect, store, query and alert on billions of time-series data points with downsampling and high availability.
---
## 1. Requirements

**Functional**
- Collect metrics (CPU, memory, request rate, latency histograms, business KPIs) from thousands of hosts/services.
- Query and visualise (dashboards) with aggregations over labels and time.
- Alert rules evaluated continuously; notify via email, Slack, PagerDuty with dedup/grouping.

**Non-functional**
- 10M active time series, 10 s resolution → **1M samples/s** ingest.
- Retention: raw 7–30 days, downsampled 1 year.
- Query latency: dashboard queries < 1 s for recent data.
- Monitoring must be **more available than what it monitors**; alerting must work even during incidents.

## 2. Data model

A **time series** = metric name + label set; samples are `(timestamp, value)`:

```text
http_requests_total{service="checkout", method="POST", status="500", region="ap-south-1"}  @t → 1027
```

Cardinality = number of unique label combinations — the main scaling danger (never put user ids in labels).

## 3. High-level design

```mermaid
flowchart TB
  subgraph Sources
    A1[Services: /metrics endpoint]
    A2[Agents on hosts: node exporter / OTel collector]
  end
  A1 --> COL[Collectors: pull scrape or push receive]
  A2 --> COL
  COL --> K[[Kafka: buffering & fan-out]]
  K --> ING[Ingesters: compress in memory, WAL]
  ING --> TSDB[(TSDB blocks on object storage: S3)]
  ING --> IDX[(Inverted index: labels → series ids)]
  Q[Query service: PromQL] --> ING
  Q --> TSDB
  Q --> CACHE[(Query result cache)]
  DASH[Dashboards: Grafana] --> Q
  RULES[Rule evaluator] --> Q
  RULES --> AM[Alert manager: dedupe, group, route, silence]
  AM --> N[PagerDuty / Slack / email]
  COMP[Compactor + downsampler] --> TSDB
```

## 4. Collection: pull vs push

| | Pull (Prometheus scrapes targets) | Push (agents send to collectors) |
|---|---|---|
| Pros | Easy to know if a target is down (scrape fails); central control of rate | Works for short-lived jobs, through firewalls, mobile/IoT |
| Cons | Needs service discovery; hard across networks | Harder to detect dead sources; collectors must handle bursts |

Most large systems support both (Prometheus + remote write, OTel collectors).

## 5. Storage — time-series database

- Writes are append-only and time-ordered; reads are range scans of recent data → an LSM-like, time-partitioned design.
- **Compression** (Gorilla): delta-of-delta timestamps + XOR-encoded float values → ~1.3 bytes per sample instead of 16.
- In-memory head block (last ~2 h) + **WAL** for durability → flushed into immutable blocks (2 h) → compacted into larger blocks → stored in object storage (Thanos/Cortex/Mimir architecture).
- **Inverted index** from label pairs to series ids for fast selection (`service="checkout" AND status=~"5.."`).
- **Downsampling:** 10 s raw → 5 min aggregates (min/max/sum/count) after 30 days → 1 h after 90 days.

Estimate: 1M samples/s × 1.3 B ≈ 1.3 MB/s ≈ 110 GB/day raw compressed → ~3 TB/month raw; object storage makes this cheap.

## 6. Querying

- Query service fans out to ingesters (recent) and store gateways (historical), merges, and applies functions (`rate`, `sum by`, `histogram_quantile`).
- Split long-range queries by day and cache results; limit series/samples per query to protect the system.

## 7. Alerting

- Rules: `rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m]) > 0.02 for 10m`.
- Evaluator runs every 15–60 s; alert states pending → firing → resolved.
- **Alert manager:** deduplicate (HA evaluators fire the same alert), **group** related alerts into one page, route by team/severity, silences and inhibition (don't page for 50 services when the DB is down).
- Run alerting **independently** of dashboards and in multiple zones; a "dead man's switch" alert that always fires proves the pipeline works.

## 8. Scale and reliability

- Shard ingesters by hash of series (consistent hashing ring), replicate each series to 3 ingesters (dedupe on query).
- Kafka buffer absorbs bursts and lets ingesters restart without data loss.
- Separate tenants with quotas (cardinality, ingest rate).
- Meta-monitoring: monitor the monitoring system from outside.

> [!INTERVIEW] Strong answers cover: **label model + cardinality risk, Gorilla compression + time-partitioned blocks, inverted index for labels, downsampling, and an alert manager with dedupe/grouping that stays up during incidents.**
