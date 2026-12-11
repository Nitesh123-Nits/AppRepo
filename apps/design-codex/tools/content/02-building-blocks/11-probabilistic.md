---
id: probabilistic-data-structures
title: Probabilistic Data Structures — Bloom Filter, HyperLogLog, Count-Min Sketch
summary: Trading a little accuracy for huge memory savings: membership, distinct counts, frequencies and top-k.
---
At large scale, exact answers can cost terabytes of memory. These structures give **approximate answers with bounded error in kilobytes to megabytes**.

| Structure | Answers | Error type | Typical use |
|---|---|---|---|
| Bloom filter | "Is X possibly in the set?" | False positives, **no false negatives** | Skip disk lookups (LSM SSTables), crawler URL-seen, cache penetration guard, username taken? |
| Counting / cuckoo filter | Same + deletions | False positives | Sets with removals |
| HyperLogLog | "How many distinct X?" | ~0.8% std error with 12 KB (Redis) | Unique visitors, distinct search queries |
| Count-Min Sketch | "How often did X occur?" | Overestimates only | Heavy hitters, trending topics, rate limiting by key |
| Top-k (heavy hitters) | "Most frequent k items" | Approximate | Trending hashtags, top products |
| Skip list | Ordered set (exact) | — | Redis sorted sets, memtables |
| Merkle tree | Which ranges differ between replicas (exact) | — | Anti-entropy in Dynamo/Cassandra, Git, blockchains |

## Bloom filter

A bit array of *m* bits and *k* hash functions. **Add**: set the *k* bits. **Query**: if any of the *k* bits is 0 → definitely absent; if all are 1 → probably present.

False positive rate ≈ (1 − e^(−kn/m))^k. Optimal k = (m/n)·ln 2. Rule of thumb: **~10 bits per element gives ~1% false positives.** 1 billion URLs → ~1.2 GB instead of tens of GB for the raw set.

```java
public final class BloomFilter {
    private final BitSet bits; private final int m, k;
    public BloomFilter(int expected, double fpRate) {
        m = (int) Math.ceil(-expected * Math.log(fpRate) / (Math.log(2) * Math.log(2)));
        k = Math.max(1, (int) Math.round((double) m / expected * Math.log(2)));
        bits = new BitSet(m);
    }
    public void add(String s)          { for (int i = 0; i < k; i++) bits.set(index(s, i)); }
    public boolean mightContain(String s) {
        for (int i = 0; i < k; i++) if (!bits.get(index(s, i))) return false;
        return true;
    }
    private int index(String s, int i) {             // double hashing: h1 + i*h2
        int h1 = s.hashCode(), h2 = (h1 >>> 16) | 1;
        return Math.floorMod(h1 + i * h2, m);
    }
}
```

(In production use Guava's `BloomFilter` or Redis Bloom.)

## HyperLogLog

Hash each element; track, per bucket, the maximum number of leading zeros seen. Rare long runs of zeros imply many distinct elements. Redis: `PFADD visitors:2026-12-11 user42`, `PFCOUNT`, and `PFMERGE` to union days — mergeability is why HLL is great for distributed counting.

## Count-Min Sketch

A *d × w* table of counters with *d* hash functions. **Increment**: add 1 to one counter per row. **Estimate**: take the minimum across rows (collisions only inflate counts). Combine with a min-heap of size k to track **top-k heavy hitters** in a stream — the classic trending-topics design.

> [!INTERVIEW] Good places to drop these in: web crawler (Bloom filter for seen URLs), analytics (HLL for unique users), trending/top-k (Count-Min + heap), cache penetration (Bloom of valid keys), Cassandra reads (Bloom per SSTable).
