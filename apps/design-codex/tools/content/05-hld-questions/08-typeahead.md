---
id: typeahead
title: Design Search Autocomplete / Typeahead
level: Medium
companies: Google, Amazon, Microsoft, LinkedIn, Flipkart, Uber
summary: Suggest top-k completions for a prefix within ~100 ms, using tries with cached top-k and an offline aggregation pipeline.
---
## 1. Requirements

**Functional**
- As the user types, return the top 5–10 suggestions for the current prefix, ranked by popularity (optionally personalised, trending, localised).
- Suggestions come from historical search queries.

**Non-functional**
- Latency: suggestions within ~100 ms end to end (users type fast) → server p99 ~20–50 ms.
- Huge read QPS (one request per keystroke), high availability.
- Suggestions can be minutes to hours stale (trending can be faster).
- Filter offensive/unsafe suggestions.

## 2. Estimates

- 100M DAU × 10 searches × ~6 keystrokes ≈ **6B requests/day ≈ 70k/s**, peak ~150k/s.
- Unique queries to index: hundreds of millions; top-k per prefix makes reads tiny.

## 3. High-level design

```mermaid
flowchart TB
  U[Client: debounce ~50ms, local cache] --> CDN[CDN / edge cache for short prefixes]
  CDN --> AS[Autocomplete service]
  AS --> TC[(In-memory trie shards with top-k per node)]
  SQ[Search service] --> LOG[[Kafka: query logs]]
  LOG --> AGG[Aggregation: Spark batch + streaming for trending]
  AGG --> FREQ[(Query frequency table)]
  FREQ --> BUILD[Trie builder]
  BUILD --> SNAP[(Trie snapshots in object store)]
  SNAP --> TC
```

Two paths:
- **Query path (online):** prefix → shard → trie lookup → top-k list → respond.
- **Data path (offline/near-line):** logs → aggregate frequencies (with time decay) → build tries → ship snapshots to serving nodes.

## 4. Deep dive — trie with cached top-k

A plain trie needs a subtree traversal to find the top-k completions — too slow for large subtrees. **Store the top-k completions at every node**:

```mermaid
flowchart TB
  R((root)) --> B((b))
  B --> BE((be: best, beer, bee))
  BE --> BES((bes: best, best buy, bestseller))
  BE --> BEE((bee: beer, bee, beef))
```

Lookup = walk the prefix O(len(prefix)) → return the stored list O(1). Memory goes up (k entries per node) — acceptable, and you can store only ids/pointers to query strings.

```java
record Scored(String query, double score) {}

final class TrieNode {
    final Map<Character, TrieNode> children = new HashMap<>();
    Scored terminal;                                   // non-null if a query ends here
    List<String> topK = List.of();                     // precomputed, sorted by score
}

public List<String> suggest(TrieNode root, String prefix) {
    TrieNode n = root;
    for (char c : prefix.toLowerCase().toCharArray()) {
        n = n.children.get(c);
        if (n == null) return List.of();
    }
    return n.topK;
}

// Builder (offline): insert each query with its score, then compute topK bottom-up
List<Scored> build(TrieNode n) {
    PriorityQueue<Scored> pq = new PriorityQueue<>(Comparator.comparingDouble(Scored::score));
    if (n.terminal != null) offer(pq, n.terminal);
    for (TrieNode child : n.children.values()) for (Scored s : build(child)) offer(pq, s);
    List<Scored> best = new ArrayList<>(pq); best.sort(Comparator.comparingDouble(Scored::score).reversed());
    n.topK = best.stream().map(Scored::query).toList();
    return best;
}
private static void offer(PriorityQueue<Scored> pq, Scored s) { pq.offer(s); if (pq.size() > K) pq.poll(); }
```

## 5. Building and updating

- Aggregate query logs into `(query, score)` where score uses **time decay** (e.g. exponentially weighted counts) so stale fads fade.
- Rebuild tries hourly/daily in batch; serve immutable snapshots; swap atomically (blue/green per node).
- **Trending** queries: a streaming job (Count-Min Sketch + heap over the last hour) produces a small "hot" overlay merged at query time.
- Apply filters (blocklist, safety classifiers) at build time.

## 6. Scaling and sharding

- A full trie may not fit one machine → shard by **prefix ranges** (`a–c`, `d–f`, …) balanced by traffic, not alphabet size (more queries start with `s` than `x`), or by hash of the first 2–3 characters.
- Replicate each shard for read throughput and availability.
- Alternative storage: a KV store `prefix → top-k list` (Redis/Cassandra) precomputed for all prefixes up to ~20 chars — simple and horizontally scalable.

## 7. Latency tricks

- Client: **debounce** keystrokes (~50 ms), cancel in-flight requests, cache prefix results locally (typing `bes` after `be` can filter locally).
- Edge: cache responses for short, popular prefixes at the CDN with a short TTL.
- Return results only for prefix length ≥ 1–2.

## 8. Personalisation and context

Blend global top-k with user's recent searches (on device or a per-user store), location (city-specific tries), and language. Re-rank a candidate set of ~50 with a lightweight model if needed.

> [!INTERVIEW] Key points: **trie with top-k cached per node**, **offline aggregation with decay + snapshot swaps**, **sharding by traffic-balanced prefix ranges**, and **client debounce + caching**.
