---
id: ad-click-aggregation
title: Design an Ad Click Event Aggregator
level: Hard
companies: Google, Meta, Amazon, Microsoft, Criteo, InMobi, Flipkart
summary: Count billions of ad clicks per ad per minute accurately and in near real time, with dedupe, late events and reconciliation.
---
## 1. Requirements

**Functional**
- Ingest ad click events `{clickId, adId, userId, ts, ip, country}`.
- Query: clicks per ad over the last M minutes; top N most-clicked ads in the last minute; filter by country/device.
- Data feeds **billing** → must be accurate.

**Non-functional**
- 1B clicks/day → ~10k/s average, ~50k/s peak.
- Aggregates available within a minute or two.
- Correctness: no double counting, no loss; handle late and duplicate events; reprocessable.

## 2. High-level design

```mermaid
flowchart TB
  CL[Click redirect servers] --> K1[[Kafka: raw-clicks, partition by adId]]
  K1 --> RAW[(Raw event archive: S3 / data lake)]
  K1 --> AGG[Stream aggregation: Flink]
  AGG --> K2[[Kafka: aggregated counts]]
  K2 --> OLAP[(OLAP store: ClickHouse / Druid / Pinot)]
  Q[Query API / dashboards] --> OLAP
  RAW --> BATCH[Daily batch recompute: Spark]
  BATCH --> REC[Reconciliation vs stream results]
  REC --> OLAP
```

## 3. Ingestion

- Clicks hit a redirect endpoint (logs the click then 302s to the advertiser's landing page). Assign a unique `clickId` and server timestamp.
- Publish to Kafka keyed by `adId` (all clicks for an ad on one partition → stateful aggregation without shuffles; watch hot ads → key salting `adId#n`).
- Also archive raw events immutably for reprocessing and audits.

## 4. Stream aggregation

- **Windows:** 1-minute tumbling windows on **event time**; watermark allows ~30–60 s lateness; later events go to a side output and are fixed by reconciliation.
- **Dedupe:** by `clickId` with keyed state (TTL ~ a few minutes) — handles producer retries and client double-clicks. Fraud/bot filtering (same user/IP clicking repeatedly) as a separate rule stage.
- **Top-N per minute:** per window, maintain counts per ad and a heap; or Count-Min Sketch + heap if the ad space is enormous.
- **Exactly-once:** Flink checkpoints + transactional Kafka sink (or idempotent upserts keyed by `(adId, windowStart)` into the OLAP store).

```text
(adId=a1, window=12:01) → 1,240 clicks
(adId=a2, window=12:01) →   932 clicks
```

## 5. Storage and querying

- Aggregates written to an **OLAP column store** (ClickHouse/Druid/Pinot): fast group-by over time ranges and dimensions.
- Pre-aggregate common dimensions (ad, country, device) at minute granularity; roll up to hourly/daily.
- Raw data in the lake for ad-hoc analysis.

## 6. Correctness: reconciliation (Lambda-style safety net)

Billing needs exact numbers: a daily batch job recomputes aggregates from the raw archive (with full dedupe and late data included), compares with streamed results, and corrects them. The stream gives freshness; the batch gives truth. With a replayable log (Kappa), you can instead replay through a corrected streaming job.

## 7. Scale and failure handling

- Kafka partitions sized for peak (e.g. 64–256); Flink parallelism = partitions.
- Hot ads: two-stage aggregation (pre-aggregate on salted keys, then merge).
- Aggregator failure → restore from checkpoint and reprocess from committed offsets.
- Backfills: replay raw events from the lake into a separate job/output, then swap.

> [!INTERVIEW] The phrases interviewers wait for: **event-time tumbling windows with watermarks, dedupe by click id, exactly-once via checkpoints + idempotent/transactional sinks, OLAP store for queries, and batch reconciliation for billing accuracy.**
