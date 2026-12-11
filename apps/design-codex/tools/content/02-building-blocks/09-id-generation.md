---
id: unique-id-generation
title: Unique ID Generation at Scale
summary: Auto-increment, UUIDv4/v7, ticket servers, Snowflake — trade-offs in ordering, size, coordination and collisions.
companies: Twitter, Amazon, Uber, Flipkart, Microsoft
---
Every distributed system needs IDs that are **unique across many machines**, generated **fast** without a central bottleneck, and often **roughly time-ordered** (so newest-first sorting and B-tree inserts are cheap).

## Options

| Approach | Size | Sortable by time | Coordination | Notes |
|---|---|---|---|---|
| DB auto-increment | 64-bit | Yes | Single DB = bottleneck/SPOF | Fine until you shard |
| Auto-increment with step (`id = k*N + shard`) | 64-bit | Roughly | Fixed N | Hard to add servers |
| UUIDv4 (random) | 128-bit | No | None | Random inserts fragment B-tree indexes; large keys |
| **UUIDv7** | 128-bit | Yes (ms timestamp prefix) | None | Modern default when 128 bits is fine (RFC 9562) |
| ULID | 128-bit | Yes | None | Similar idea, Crockford base32 string |
| Ticket server / range allocation | 64-bit | Roughly | Central, but rarely hit | Each app server leases a block of 1,000 ids |
| **Snowflake** | 64-bit | Yes | Worker-id assignment only | Twitter's design; very fast |

## Snowflake layout

```
| 1 bit sign | 41 bits timestamp (ms since custom epoch) | 10 bits machine id | 12 bits sequence |
```

- 41 bits of milliseconds ≈ **69 years** from the custom epoch.
- 10 bits → **1,024** generators (often split 5 bits datacenter + 5 bits worker).
- 12 bits → **4,096 ids per millisecond per generator** (~4M/s).

```java
public final class SnowflakeIdGenerator {
    private static final long EPOCH = 1704067200000L;        // 2024-01-01T00:00:00Z
    private static final long WORKER_BITS = 10, SEQ_BITS = 12;
    private static final long MAX_SEQ = (1L << SEQ_BITS) - 1;
    private final long workerId;
    private long lastTs = -1L, sequence = 0L;

    public SnowflakeIdGenerator(long workerId) {
        if (workerId < 0 || workerId >= (1L << WORKER_BITS)) throw new IllegalArgumentException("workerId out of range");
        this.workerId = workerId;
    }

    public synchronized long nextId() {
        long ts = System.currentTimeMillis();
        if (ts < lastTs) {                         // clock moved backwards
            long drift = lastTs - ts;
            if (drift > 5) throw new IllegalStateException("Clock moved back " + drift + " ms");
            ts = waitUntil(lastTs);                // small drift: wait it out
        }
        if (ts == lastTs) {
            sequence = (sequence + 1) & MAX_SEQ;
            if (sequence == 0) ts = waitUntil(lastTs + 1);   // 4096 used this ms
        } else {
            sequence = 0;
        }
        lastTs = ts;
        return ((ts - EPOCH) << (WORKER_BITS + SEQ_BITS)) | (workerId << SEQ_BITS) | sequence;
    }

    private long waitUntil(long target) {
        long ts;
        while ((ts = System.currentTimeMillis()) < target) Thread.onSpinWait();
        return ts;
    }
}
```

### Snowflake pitfalls
- **Worker id uniqueness:** assign via ZooKeeper/etcd leases, Kubernetes StatefulSet ordinal, or a DB table — never hard-code in an autoscaled fleet.
- **Clock skew:** NTP can move the clock backwards; detect and wait or refuse.
- **IDs leak information** (creation time, volume). Don't use them where that matters (e.g. guessable order numbers); expose a separate random public id if needed.
- **Not strictly monotonic across machines** — only roughly time-ordered (k-sorted).

## Which to pick

- Single relational DB, modest scale → **auto-increment / identity**.
- Need ids generated anywhere with no coordination and 128 bits is fine → **UUIDv7**.
- Need compact 64-bit, time-sortable ids at very high rate (tweets, messages, orders) → **Snowflake-style**.
- Short public codes (URL shortener, booking refs) → encode a counter/id in **base62**, or random codes with collision check — see [[url-shortener]].

> [!INTERVIEW] Interviewers love the follow-up "what if the clock goes backwards?" and "how do you assign worker ids in Kubernetes?" Have both answers ready.
