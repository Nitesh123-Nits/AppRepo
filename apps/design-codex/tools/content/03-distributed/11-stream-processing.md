---
id: batch-and-stream-processing
title: Batch and Stream Processing
summary: MapReduce/Spark vs Flink/Kafka Streams, windows, watermarks, late data, and Lambda vs Kappa architectures.
---
Data systems often need derived data: aggregates, analytics, search indexes, ML features, billing. There are two ways to compute it.

| | Batch | Stream |
|---|---|---|
| Input | Bounded dataset (files, tables) | Unbounded events (Kafka topics) |
| Latency | Minutes–hours | Milliseconds–seconds |
| Tools | Hadoop MapReduce, Spark, Hive, BigQuery, dbt | Flink, Kafka Streams, Spark Structured Streaming, Beam/Dataflow |
| Correctness | Easy: recompute from scratch | Harder: ordering, late data, state, exactly-once |
| Use | Daily reports, ML training, backfills, reconciliation | Fraud detection, live dashboards, alerting, real-time features, ad click counting |

## MapReduce in one picture

```mermaid
flowchart TB
  I[Input splits] --> M1[Map: emit word,1]
  I --> M2[Map]
  I --> M3[Map]
  M1 --> SH[Shuffle & sort by key]
  M2 --> SH
  M3 --> SH
  SH --> R1[Reduce: sum per word]
  SH --> R2[Reduce]
  R1 --> O[(Output)]
  R2 --> O
```

Spark keeps intermediate data in memory and builds a DAG of transformations, which is why it replaced classic MapReduce for most workloads.

## Stream processing concepts

- **Event time vs processing time:** when it happened vs when we saw it. Mobile clients send events late; always aggregate by **event time** for correctness.
- **Windows:** *tumbling* (fixed, non-overlapping: per minute), *sliding/hopping* (overlapping: last 5 min every 1 min), *session* (activity gaps).
- **Watermarks:** the processor's estimate that "no more events older than T will arrive" — closes windows. Events after the watermark are **late**: drop, send to a side output, or update the result (allowed lateness).
- **State:** counts, joins and dedupe need state, stored locally (RocksDB in Flink/Kafka Streams) and checkpointed for recovery.
- **Exactly-once:** Flink checkpoints (Chandy–Lamport snapshots) + transactional sinks; Kafka Streams with EOS.

```java
// Kafka Streams: clicks per ad per minute (tumbling window, event time)
KStream<String, Click> clicks = builder.stream("ad-clicks", Consumed.with(Serdes.String(), clickSerde)
        .withTimestampExtractor((rec, prev) -> ((Click) rec.value()).eventTimeMillis()));
clicks.groupByKey()                                              // key = adId
      .windowedBy(TimeWindows.ofSizeAndGrace(Duration.ofMinutes(1), Duration.ofSeconds(30)))
      .count(Materialized.as("clicks-per-minute"))
      .toStream()
      .to("ad-click-counts", Produced.with(WindowedSerdes.timeWindowedSerdeFrom(String.class, 60_000L), Serdes.Long()));
```

## Lambda vs Kappa

- **Lambda architecture:** a batch layer (accurate, recomputes everything) + a speed layer (fast, approximate) merged at query time. Two codebases to keep consistent.
- **Kappa architecture:** one streaming pipeline; to recompute, replay the Kafka log (long retention or tiered storage) through a new version of the job. Simpler; the modern default when the log is the source of truth.

## Where this shows up in interviews

- Ad click aggregation, metrics/monitoring, trending topics, leaderboards (stream with windows).
- Recommendation and analytics pipelines (batch + stream).
- "How do you reconcile?" — a nightly batch job compares stream results against source-of-truth data (payments ledger vs PSP reports).
