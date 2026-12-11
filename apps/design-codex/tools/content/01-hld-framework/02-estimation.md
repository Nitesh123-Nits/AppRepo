---
id: estimation
title: Back-of-the-Envelope Estimation
summary: The numbers every engineer should know, shortcut formulas, and worked estimates for QPS, storage, bandwidth and cache size.
---
Estimates answer one question: **does this design need to be distributed, and where?** Round aggressively, state assumptions, and turn each number into a decision.

## Numbers to memorise

### Powers of two and data sizes

| Power | Exact | Approx | Name |
|---|---|---|---|
| 2¹⁰ | 1,024 | 1 thousand | 1 KB |
| 2²⁰ | 1,048,576 | 1 million | 1 MB |
| 2³⁰ | | 1 billion | 1 GB |
| 2⁴⁰ | | 1 trillion | 1 TB |
| 2⁵⁰ | | 1 quadrillion | 1 PB |

Typical object sizes: a UUID 16 B, a long id 8 B, a tweet-sized text row ~300 B–1 KB, a JSON API response 1–10 KB, a compressed photo 200 KB–2 MB, a minute of 1080p video ~50–100 MB raw upload, far less after encoding.

### Latency numbers (order of magnitude)

| Operation | Time |
|---|---|
| L1 cache reference | ~1 ns |
| Main memory reference | ~100 ns |
| Compress 1 KB (fast codec) | ~2 µs |
| Read 1 MB sequentially from memory | ~10 µs |
| Round trip within a datacenter | ~0.5 ms |
| Random SSD read | ~100 µs |
| Read 1 MB sequentially from SSD | ~1 ms |
| Disk (HDD) seek | ~10 ms |
| Round trip across a continent | ~50–80 ms |
| Round trip India ↔ US | ~200–250 ms |

Rules of thumb: **memory is ~100× faster than SSD random reads; a network hop inside a DC costs ~0.5 ms; cross-region is tens to hundreds of ms**, so latency-critical paths must avoid synchronous cross-region calls.

### Capacity rules of thumb (single node, ballpark)

| Component | Ballpark throughput |
|---|---|
| Stateless app server (Spring Boot, simple endpoint) | 1k–10k RPS |
| Redis (single shard) | ~100k ops/s |
| PostgreSQL/MySQL on good hardware | ~5k–20k simple writes/s, more reads with indexes + replicas |
| Cassandra node | ~10k+ writes/s |
| Kafka broker | hundreds of MB/s; a partition handles ~10 MB/s comfortably |
| 1 Gbps NIC | ~125 MB/s |

> [!WARN] These depend heavily on hardware, payload and query shape. Use them to decide "one box or many", and say "roughly" when you quote them.

### Availability ("nines")

| Availability | Downtime / year | Downtime / month |
|---|---|---|
| 99% | 3.65 days | 7.3 h |
| 99.9% | 8.8 h | 43.8 min |
| 99.99% | 52.6 min | 4.4 min |
| 99.999% | 5.3 min | 26 s |

Components in series multiply: two 99.9% services both on the request path give ≈ 99.8%. Redundant components in parallel: 1 − (1 − a)ⁿ.

## Shortcut formulas

- **Seconds per day:** 86,400 ≈ 10⁵.
- **Average QPS** = (DAU × requests per user per day) / 10⁵.
- **Peak QPS** ≈ 2–3 × average (state your multiplier; flash sales and live events can be 10×+).
- **Storage per year** = new objects per day × size × 365. Multiply by replication (×3) and add indexes (~+20–30%).
- **Bandwidth** = QPS × response size.
- **Cache size** (80/20 rule): cache ~20% of the daily read working set.
- **Servers needed** = peak QPS / per-server QPS, plus headroom (×1.5–2) and N+1 redundancy.

## Worked example — Twitter-like timeline

Assumptions: 300M DAU, each user posts 2 tweets/day and reads the timeline 20 times/day; 20 tweets per timeline page; tweet 300 B text + metadata; 10% of tweets carry a 500 KB image.

| Quantity | Calculation | Result |
|---|---|---|
| Write QPS | 300M × 2 / 10⁵ | ~6,000/s (peak ~15k) |
| Read QPS (timeline) | 300M × 20 / 10⁵ | ~60,000/s (peak ~150k) |
| Read:write | 60k : 6k | 10:1 → read-optimise |
| Text storage/day | 600M × 300 B | ~180 GB/day → ~65 TB/year |
| Media storage/day | 60M × 500 KB | ~30 TB/day → ~11 PB/year → blob store + CDN |
| Timeline egress | 150k × 20 tweets × 1 KB | ~3 GB/s peak → CDN for media, compress JSON |

**Decisions this forces:** media must live in object storage behind a CDN; 150k read QPS needs a cache-backed precomputed timeline; 65 TB/year of tweets needs a sharded store (by tweet id or user id).

## Worked example — URL shortener

100M new URLs/month, read:write = 100:1, 5-year retention, 500 B per record.

- Writes: 100M / (30 × 10⁵) ≈ **40/s**; reads ≈ **4,000/s** (peak ~10k).
- Records in 5 years: 100M × 60 = **6 billion** → key space: base62 with 7 chars = 62⁷ ≈ **3.5 trillion**, plenty.
- Storage: 6B × 500 B = **3 TB** → fits in a few sharded nodes; a cache of the hottest 20% of daily reads is a few GB.

## Worked example — chat system

50M DAU, 40 messages sent per user per day, 100 B per message.

- Message QPS: 50M × 40 / 10⁵ = **20k/s** average, ~60k peak.
- Storage: 2B messages/day × 100 B = **200 GB/day** → ~73 TB/year → wide-column store partitioned by conversation id.
- Concurrent connections: if 30% online at peak → 15M WebSocket connections; at ~50k–100k connections per gateway node → **150–300 gateway servers**.

> [!INTERVIEW] Keep estimates to ~3 minutes. Say: *"Read QPS ~60k average, ~150k peak — too much for one DB, so reads go through a cache and precomputed timelines. Storage grows ~65 TB/year, so we shard."* That sentence is the whole point.
