---
id: web-crawler
title: Design a Web Crawler
level: Medium
companies: Google, Microsoft, Amazon, Apple, OpenAI
summary: Crawl billions of pages politely and efficiently — URL frontier, politeness, dedupe, DNS, fault tolerance.
---
## 1. Requirements

**Functional**
- Start from seed URLs, download pages, extract links, crawl new links; store raw HTML (for a search indexer / ML corpus).
- Respect `robots.txt` and per-site crawl delays.
- Recrawl pages periodically based on how often they change.

**Non-functional**
- Scale: ~1 billion pages/month.
- **Politeness:** never overload a host (one connection, delays).
- Robust to traps (infinite calendars, spider traps), malformed HTML, slow servers.
- Extensible: plug in new content types/processors.

## 2. Estimates

- 1B pages/month ≈ **400 pages/s** average, ~800 peak.
- 500 KB average page → 200 MB/s download → **~500 TB/month** raw (compress ~5×).
- URL frontier: billions of URLs → disk-backed, not in RAM.

## 3. High-level design

```mermaid
flowchart TB
  SEED[Seed URLs] --> FR[URL frontier: priority + politeness queues]
  FR --> FE[Fetcher workers]
  FE --> DNS[DNS resolver + cache]
  FE --> RB[robots.txt cache]
  FE --> CS[(Content store: S3 / HDFS)]
  FE --> PA[Parser / link extractor]
  PA --> CD{Content seen? hash/SimHash}
  PA --> UF[URL filter + normaliser]
  UF --> US{URL seen? Bloom filter + store}
  US -->|new| FR
  CS --> IDX[Downstream: indexer / ML pipelines]
```

1. Frontier hands a URL to a fetcher (respecting per-host politeness).
2. Fetcher resolves DNS (cached), checks robots rules (cached per host), downloads with timeouts and size limits.
3. Store raw content; parse HTML; extract and normalise links.
4. Drop duplicate content (exact hash / near-duplicate SimHash) and already-seen URLs; enqueue new URLs with priority.

## 4. Deep dive — the URL frontier

Two goals: **prioritise** important pages and be **polite** per host. The Mercator design uses two layers of queues:

```mermaid
flowchart TB
  IN[New URLs] --> P[Prioritiser: PageRank, freshness, domain quality]
  P --> F1[Front queue: high]
  P --> F2[Front queue: medium]
  P --> F3[Front queue: low]
  F1 --> BS[Back-queue selector: biased random by priority]
  F2 --> BS
  F3 --> BS
  BS --> B1[Back queue: host a.com]
  BS --> B2[Back queue: host b.org]
  BS --> B3[Back queue: host c.in]
  B1 --> H[Min-heap of next-allowed fetch time per back queue]
  B2 --> H
  B3 --> H
  H --> W[Fetcher worker]
```

- **Front queues** = priority levels.
- **Back queues** = one per host (mapping table host → queue); a worker takes from a back queue only when the heap says that host's delay has elapsed. This enforces one-at-a-time, delayed fetching per host.
- Frontier is mostly **on disk** with in-memory buffers at the head and tail of each queue; partitioned across crawler nodes **by host hash**, so politeness state for a host lives on one node.

## 5. Deep dive — deduplication

- **URL normalisation:** lowercase host, remove default ports, sort query params, strip fragments and session ids.
- **URL seen test:** Bloom filter in memory (fast negative), backed by a persistent store for exact checks — billions of URLs.
- **Content dedupe:** SHA-256 for exact duplicates; **SimHash/MinHash** for near-duplicates (mirrors, templated pages) — ~30% of the web is duplicate.

## 6. Freshness and recrawl

- Track per-URL change frequency (via `ETag`/`Last-Modified`, content hash comparisons). Recrawl news sites every minutes–hours, static pages every weeks.
- Use conditional GETs (`If-Modified-Since`) to save bandwidth.

## 7. Robustness

- **Spider traps:** cap URL length and depth, cap pages per host per crawl, detect repeating path patterns.
- **Timeouts and size caps** on fetches; skip binary types you don't need.
- **Checkpoint** frontier state; fetchers are stateless and retry failed URLs with backoff; failed hosts get exponential back-off.
- **DNS** is a hidden bottleneck — run a local caching resolver.

## 8. Distribution

- Partition hosts across crawler nodes via consistent hashing on host. Each node owns frontier, politeness and seen-set shards for its hosts; links pointing to other hosts are forwarded to the owning node (batched).
- Geographically distribute fetchers close to the hosts they crawl.

## 9. Follow-ups

- *JavaScript-heavy pages?* A headless-browser rendering tier for a subset (expensive).
- *Prioritise?* PageRank-like link scores, domain authority, freshness, sitemaps.
- *Ethics/legal:* robots.txt, rate limits, identify the crawler in the User-Agent, honour takedowns.

> [!INTERVIEW] The parts that make this answer senior: **two-level frontier (priority + per-host politeness), Bloom filter URL dedupe, SimHash content dedupe, host-hash partitioning, and trap defences.**
