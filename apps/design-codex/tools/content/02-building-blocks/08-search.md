---
id: search-indexing
title: Search — Inverted Indexes and Elasticsearch
summary: How full-text search works, how to keep a search index in sync with the source of truth, and how it scales.
---
Databases are good at "find row by key"; they are poor at "find documents containing *distributed caching* ranked by relevance, filtered by price and category." That is the job of a **search engine** built on an **inverted index**.

## The inverted index

For every term, store the list of documents (and positions) that contain it.

| Term | Postings (docId: positions) |
|---|---|
| distributed | 1: [3], 4: [1, 9] |
| cache | 1: [4], 2: [7], 4: [10] |
| redis | 2: [1] |

A query `distributed cache` intersects the posting lists → docs 1 and 4; ranking (BM25: term frequency, inverse document frequency, field length) orders them.

### Analysis pipeline
Text is **analysed** at index and query time: tokenise → lowercase → remove stop words → stem/lemmatise (`running` → `run`) → synonyms → n-grams (for autocomplete) → language-specific analysers.

## Elasticsearch / OpenSearch architecture

- **Index** → split into **primary shards** (fixed at creation, or use rollover/aliases) → each has **replica shards** on other nodes.
- Writes go to the primary shard, then replicas. Documents become searchable after a **refresh** (default ~1 s) → **near-real-time**, not immediately consistent.
- A query fans out to one copy of every shard (**scatter-gather**), each returns its top-k, the coordinating node merges.
- Segments are immutable (LSM-like); merges happen in the background.

```mermaid
flowchart TB
  Q[Search query] --> Coord[Coordinating node]
  Coord --> S0[Shard 0 replica]
  Coord --> S1[Shard 1 primary]
  Coord --> S2[Shard 2 replica]
  S0 --> Coord
  S1 --> Coord
  S2 --> Coord
  Coord --> R[Merged top-k results]
```

## Keeping the index in sync

The search index is a **derived view**, never the source of truth.

1. **Dual write** from the app (write DB, then index) — simple but inconsistent on partial failure. Avoid.
2. **Outbox / events:** app writes DB + outbox row in one transaction; a relay publishes to Kafka; an indexer consumes and upserts into Elasticsearch. ✔
3. **CDC:** Debezium reads the DB's binlog/WAL → Kafka → indexer. ✔ No app changes.
4. **Periodic full reindex** into a new index + alias swap, for mapping changes and drift repair.

```mermaid
flowchart TB
  App[Product service] --> DB[(PostgreSQL)]
  DB -- WAL/binlog --> CDC[Debezium]
  CDC --> K[[Kafka: product-changes]]
  K --> IX[Indexer]
  IX --> ES[(Elasticsearch)]
  User[Search API] --> ES
```

## Search features and how they're built

| Feature | Technique |
|---|---|
| Autocomplete / typeahead | Edge n-grams, completion suggester (FST), or a dedicated trie service — see [[typeahead]] |
| Typo tolerance | Fuzzy queries (Levenshtein distance), phonetic analysers |
| Facets / filters | Aggregations on keyword fields; doc values |
| Ranking | BM25 + business signals (popularity, recency, CTR) via function_score or learning-to-rank |
| Geo search | `geo_point` + distance/bounding-box filters |
| Semantic search | Dense vector fields + kNN (HNSW), often hybrid with BM25 |

> [!INTERVIEW] Say: *"Search is served from Elasticsearch, fed asynchronously from the primary DB via CDC/Kafka, so it's eventually consistent by about a second — fine for product search. The product page itself reads from the primary store."*
