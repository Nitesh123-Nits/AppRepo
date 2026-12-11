---
id: top-k-trending
title: Design Top-K / Trending (Twitter trends, top songs, most viewed)
level: Medium
companies: Twitter/X, Google, Amazon, Spotify, Meta, LinkedIn
summary: Find the k most frequent items over sliding time windows on a massive stream — exact vs approximate approaches.
---
## 1. Requirements

**Functional**
- Return the top k (e.g. 10–100) items — hashtags, videos, songs, products — over the last 1 minute, 1 hour, 1 day; optionally per region.

**Non-functional**
- Stream of ~1M events/s; results refreshed every few seconds to a minute.
- Approximate counts acceptable for "trending"; exact required for billing-like uses (then reconcile in batch).
- Low read latency (results are precomputed and cached).

## 2. Approaches

| Approach | How | Memory | Accuracy |
|---|---|---|---|
| Exact hash map + heap on one node | Count every item, keep min-heap of size k | O(distinct items) — too big at scale | Exact |
| Partitioned exact counting | Partition by item (Kafka key) → each partition counts its items exactly → local top-k → merge | Spread across nodes | Exact per window (merge of local top-k is exact because items don't span partitions) |
| **Count-Min Sketch + heap** | Sketch estimates frequencies in fixed memory; heap holds current top-k candidates | O(w × d) fixed | Overestimates; good for heavy hitters |
| Lossy Counting / Space-Saving | Track bounded number of counters, evict smallest | Bounded | Approximate with error bounds |
| Batch (MapReduce/Spark) | Count over a day from logs | — | Exact, delayed — use for daily charts and reconciliation |

## 3. High-level design

```mermaid
flowchart TB
  EV[Events: plays, views, hashtags] --> K[[Kafka partitioned by item id]]
  K --> AGG[Stream job: per-partition windowed counts]
  AGG --> LTK[Local top-k per partition per window]
  LTK --> MERGE[Merger: global top-k]
  MERGE --> STORE[(Redis / KV: top-k per window and region)]
  API[Trending API] --> STORE
  K --> LAKE[(Data lake)] --> BATCH[Daily batch: exact counts] --> STORE
```

1. Partition the stream **by item id** so each item's counts live on one worker.
2. Each worker keeps counts per **1-minute tumbling window** (event time) and computes its local top-k each window.
3. A merger combines local top-k lists into a global top-k (exact, since partitions are disjoint by item).
4. Longer windows (1 h, 24 h) are computed by **summing minute buckets** (keep 60 or 1,440 minute buckets per item for active items, or roll minute → hour aggregates) — a sliding window is the sum of the last N buckets.
5. Results stored per `(window, region)` and served from cache.

## 4. "Trending" ≠ "most popular"

Trending means **unusual growth**, not raw volume (otherwise the same evergreen items always win). Score by velocity vs baseline, e.g. `z = (count_last_hour − mean_hourly_past_week) / stddev`, or ratio to an exponentially decayed historical rate. Add spam/bot filtering and per-region baselines.

## 5. Scaling hot items

A viral hashtag concentrates on one partition → pre-aggregate on the producer side or use two-stage aggregation with salted keys (`item#0..#7`) merged downstream.

## 6. When memory is the constraint

If the number of distinct items is enormous (all URLs on the internet), use **Count-Min Sketch + min-heap** per worker: update the sketch for each event, query the estimate, and if it's larger than the heap minimum, insert/update the item in the heap. Sketches are mergeable (add matrices), so per-node sketches combine into a global one. See [[probabilistic-data-structures]].

> [!INTERVIEW] Show you know **exact partitioned counting vs approximate sketches**, **windowing with minute buckets for sliding windows**, and that **trending is about growth relative to a baseline**.
