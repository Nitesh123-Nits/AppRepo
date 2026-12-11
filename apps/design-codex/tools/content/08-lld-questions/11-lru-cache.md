---
id: lru-cache
title: Design an LRU Cache (and LFU, TTL, thread-safe)
level: Medium
companies: Amazon, Google, Microsoft, Meta, Apple, Uber, Flipkart, Atlassian
summary: O(1) get/put with a hash map + doubly linked list, pluggable eviction policies, TTL, and thread safety.
---
## 1. Requirements

- `get(key)` → value or empty; `put(key, value)`; fixed capacity.
- When full, evict the **least recently used** entry. Both operations **O(1)**.
- Follow-ups: thread safety, TTL expiry, LFU policy, pluggable eviction, metrics.

## 2. Data structure

- **HashMap<K, Node>** for O(1) lookup.
- **Doubly linked list** ordered by recency: head = most recent, tail = least recent. Moving a node to the front and removing the tail are O(1) with prev/next pointers.
- Sentinel head/tail nodes remove null checks.

```mermaid
flowchart TB
  subgraph Map[HashMap key → node]
    k1[k1] 
    k2[k2]
    k3[k3]
  end
  H[HEAD sentinel] <--> N3[k3: most recent] <--> N1[k1] <--> N2[k2: least recent] <--> T[TAIL sentinel]
  k1 -.-> N1
  k2 -.-> N2
  k3 -.-> N3
```

## 3. Code — LRU from scratch

```java
public final class LruCache<K, V> {
    private static final class Node<K, V> { K key; V value; Node<K, V> prev, next; Node(K k, V v) { key = k; value = v; } }

    private final int capacity;
    private final Map<K, Node<K, V>> map = new HashMap<>();
    private final Node<K, V> head = new Node<>(null, null), tail = new Node<>(null, null);

    public LruCache(int capacity) {
        if (capacity <= 0) throw new IllegalArgumentException("capacity must be > 0");
        this.capacity = capacity; head.next = tail; tail.prev = head;
    }

    public synchronized Optional<V> get(K key) {
        Node<K, V> n = map.get(key);
        if (n == null) return Optional.empty();
        moveToFront(n);
        return Optional.of(n.value);
    }

    public synchronized void put(K key, V value) {
        Node<K, V> n = map.get(key);
        if (n != null) { n.value = value; moveToFront(n); return; }
        if (map.size() == capacity) {                 // evict LRU
            Node<K, V> lru = tail.prev;
            unlink(lru); map.remove(lru.key);
        }
        n = new Node<>(key, value);
        map.put(key, n); addFront(n);
    }

    public synchronized int size() { return map.size(); }

    private void moveToFront(Node<K, V> n) { unlink(n); addFront(n); }
    private void unlink(Node<K, V> n) { n.prev.next = n.next; n.next.prev = n.prev; }
    private void addFront(Node<K, V> n) { n.next = head.next; n.prev = head; head.next.prev = n; head.next = n; }
}
```

## 4. Pluggable eviction policy (Strategy) + LFU

For the "make the policy pluggable" follow-up, separate **storage** from **eviction bookkeeping**:

```java
public interface EvictionPolicy<K> {
    void onAccess(K key);          // get or update
    void onInsert(K key);
    void onRemove(K key);
    K evict();                     // choose and forget a victim
}

public final class LruPolicy<K> implements EvictionPolicy<K> {
    private final LinkedHashSet<K> order = new LinkedHashSet<>();    // insertion order = recency order
    public void onAccess(K k) { order.remove(k); order.add(k); }
    public void onInsert(K k) { order.add(k); }
    public void onRemove(K k) { order.remove(k); }
    public K evict() { K victim = order.iterator().next(); order.remove(victim); return victim; }
}

/** O(1) LFU: freq → keys in LRU order; track the current minimum frequency. */
public final class LfuPolicy<K> implements EvictionPolicy<K> {
    private final Map<K, Integer> freq = new HashMap<>();
    private final Map<Integer, LinkedHashSet<K>> buckets = new HashMap<>();
    private int minFreq = 0;
    public void onInsert(K k) { freq.put(k, 1); buckets.computeIfAbsent(1, f -> new LinkedHashSet<>()).add(k); minFreq = 1; }
    public void onAccess(K k) {
        int f = freq.get(k);
        buckets.get(f).remove(k);
        if (f == minFreq && buckets.get(f).isEmpty()) minFreq = f + 1;
        freq.put(k, f + 1);
        buckets.computeIfAbsent(f + 1, x -> new LinkedHashSet<>()).add(k);
    }
    public void onRemove(K k) { Integer f = freq.remove(k); if (f != null) buckets.get(f).remove(k); }
    public K evict() {
        K victim = buckets.get(minFreq).iterator().next();             // least frequent, oldest among ties
        onRemove(victim); return victim;
    }
}

public final class Cache<K, V> {
    private final int capacity; private final Map<K, V> store = new HashMap<>(); private final EvictionPolicy<K> policy;
    private final ReentrantLock lock = new ReentrantLock();
    public Cache(int capacity, EvictionPolicy<K> policy) { this.capacity = capacity; this.policy = policy; }

    public Optional<V> get(K key) {
        lock.lock();
        try { V v = store.get(key); if (v != null) policy.onAccess(key); return Optional.ofNullable(v); }
        finally { lock.unlock(); }
    }
    public void put(K key, V value) {
        lock.lock();
        try {
            if (store.containsKey(key)) { store.put(key, value); policy.onAccess(key); return; }
            if (store.size() == capacity) store.remove(policy.evict());
            store.put(key, value); policy.onInsert(key);
        } finally { lock.unlock(); }
    }
}

public class Main {
    public static void main(String[] args) {
        LruCache<Integer, String> lru = new LruCache<>(2);
        lru.put(1, "one"); lru.put(2, "two"); lru.get(1); lru.put(3, "three");   // evicts 2
        System.out.println("LRU has 2? " + lru.get(2).isPresent() + ", has 1? " + lru.get(1).isPresent());

        Cache<String, Integer> lfu = new Cache<>(2, new LfuPolicy<>());
        lfu.put("a", 1); lfu.put("b", 2); lfu.get("a"); lfu.get("a"); lfu.put("c", 3);  // evicts b (freq 1)
        System.out.println("LFU has b? " + lfu.get("b").isPresent() + ", has a? " + lfu.get("a").isPresent());
    }
}
```

## 5. Follow-ups

- **Java shortcut:** `new LinkedHashMap<>(cap, 0.75f, true) { protected boolean removeEldestEntry(Map.Entry e) { return size() > cap; } }` — access-order LinkedHashMap is an LRU in 5 lines; say it, then implement from scratch if asked.
- **Thread safety:** a single lock is simplest (gets mutate recency, so a read lock isn't enough). For high concurrency: **segmented caches** (N independent LRUs by key hash) or approximate LRU (Caffeine's W-TinyLFU with buffered access recording) — mention Caffeine for production.
- **TTL:** store `expiresAt` in the node; on `get`, treat expired as a miss and remove; a background sweeper or a `DelayQueue` cleans up proactively.
- **Metrics:** hit/miss/eviction counters (Decorator around the cache).
- **Distributed version:** Redis with `maxmemory-policy allkeys-lru` — see [[caching]].
