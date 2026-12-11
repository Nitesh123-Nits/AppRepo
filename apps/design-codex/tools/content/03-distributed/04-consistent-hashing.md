---
id: consistent-hashing
title: Consistent Hashing
summary: Distributing keys across a changing set of nodes while moving as few keys as possible — with virtual nodes and Java code.
companies: Amazon, Google, Microsoft, Uber, Flipkart
---
## The problem with `hash(key) % N`

With modulo hashing, changing the number of servers from N to N+1 remaps **almost every key** (~N/(N+1) of them). For a cache that means a near-total miss storm; for a database, moving nearly all data.

## The ring

Map both **nodes** and **keys** onto the same hash space (e.g. 0 … 2³²−1) arranged as a ring. A key belongs to the **first node clockwise** from its hash.

```mermaid
flowchart TB
  subgraph Ring[Hash ring, clockwise]
    direction LR
    A((Node A @ 10)) --> K1[key k1 @ 25] --> B((Node B @ 40)) --> K2[key k2 @ 55] --> C((Node C @ 70)) --> K3[key k3 @ 90] --> A
  end
```

k1 → B, k2 → C, k3 → A (wraps around).

- **Add a node** D at 60: only keys in (40, 60] move from C to D.
- **Remove** B: only B's keys move, to C.
- On average only **K/N keys move** when one node joins or leaves.

## Virtual nodes

With few physical nodes, positions on the ring are uneven → unbalanced load. Give each physical node **many virtual nodes** (100–256 positions). Benefits:
- Smoother distribution (variance drops as vnodes increase).
- When a node leaves, its load spreads across **many** nodes instead of one neighbour.
- **Heterogeneous capacity:** a bigger machine gets more vnodes.

## Java implementation

```java
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.ConcurrentSkipListMap;

public final class ConsistentHashRing<N> {
    private final NavigableMap<Long, N> ring = new ConcurrentSkipListMap<>();
    private final int vnodes;

    public ConsistentHashRing(int vnodes) { this.vnodes = vnodes; }

    public void addNode(N node) {
        for (int i = 0; i < vnodes; i++) ring.put(hash(node + "#" + i), node);
    }
    public void removeNode(N node) {
        for (int i = 0; i < vnodes; i++) ring.remove(hash(node + "#" + i));
    }
    /** Owner = first vnode clockwise from the key's hash (wrap to the start). */
    public N nodeFor(String key) {
        if (ring.isEmpty()) throw new IllegalStateException("no nodes");
        Map.Entry<Long, N> e = ring.ceilingEntry(hash(key));
        return (e != null ? e : ring.firstEntry()).getValue();
    }
    /** N distinct physical nodes clockwise: the replica set for this key. */
    public List<N> replicasFor(String key, int n) {
        List<N> out = new ArrayList<>(n);
        for (N node : ring.tailMap(hash(key)).values()) { if (!out.contains(node)) out.add(node); if (out.size() == n) return out; }
        for (N node : ring.values())                     { if (!out.contains(node)) out.add(node); if (out.size() == n) return out; }
        return out;
    }
    private static long hash(String s) {
        try {   // first 8 bytes of MD5: well distributed (MurmurHash3/xxHash are faster in production)
            byte[] d = MessageDigest.getInstance("MD5").digest(s.getBytes(StandardCharsets.UTF_8));
            long h = 0; for (int i = 0; i < 8; i++) h = (h << 8) | (d[i] & 0xff);
            return h;
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
}
```

Lookup is O(log V) where V = total vnodes.

## Where it's used

- **Dynamo, Cassandra, Riak:** data partitioning + replica placement (next N distinct nodes on the ring).
- **Distributed caches:** Memcached client libraries (ketama), Envoy/NGINX `hash` load balancing for cache affinity.
- **Load balancers:** sticky routing of a user/session to the same backend.
- **Discord, Akamai** and many sharded services.

## Alternatives

- **Fixed hash slots** (Redis Cluster: 16,384 slots assigned to nodes) — simpler rebalancing by moving slots.
- **Rendezvous (highest random weight) hashing** — for each key pick the node with the highest `hash(key, node)`; no ring, minimal movement, O(N) per lookup.
- **Jump consistent hash** — tiny, fast, perfectly balanced; nodes must be numbered 0..N−1 (no arbitrary removal).

> [!INTERVIEW] Expected follow-ups: *"Why virtual nodes?"* (balance + spreading load on failure), *"How do replicas work?"* (walk clockwise to the next N distinct physical nodes, ideally in different racks/AZs), *"What moves when a node joins?"* (only the arc it takes over).
