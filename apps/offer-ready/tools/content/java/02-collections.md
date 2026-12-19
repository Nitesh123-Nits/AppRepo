title: Collections Framework
blurb: Choosing the right collection and explaining how HashMap, ConcurrentHashMap and friends work inside.
group: Core Java

## How is the Collections Framework organised, and how do you choose a collection?
id: java-collections-hierarchy
level: Easy
time: 6
tags: collections, list, set, queue, map, hierarchy
related: arraylist-vs-linkedlist, hashmap-internals

### Quick
`Collection` → `List` (ordered, indexed, duplicates), `Set` (unique), `Queue`/`Deque` (FIFO/LIFO, priority); `Map` is separate (key → value). Pick by access pattern: `ArrayList`, `HashMap`/`HashSet` by default; `LinkedHashMap` for insertion/access order; `TreeMap` for sorted/range queries; `ArrayDeque` for stacks/queues; `PriorityQueue` for heaps; concurrent variants for shared state.

### Answer
| Need | Choose | Core ops |
|---|---|---|
| Indexed list | `ArrayList` | get `O(1)`, add amortized `O(1)` |
| Unique, fast lookup | `HashSet` | `O(1)` average |
| Sorted / ranges | `TreeSet`, `TreeMap` | `O(log n)` |
| Insertion or LRU order | `LinkedHashMap` | `O(1)` |
| Stack or queue | `ArrayDeque` | `O(1)` |
| Priority | `PriorityQueue` | `O(log n)` |
| Enum keys | `EnumMap`, `EnumSet` | array/bit-vector fast |
| Concurrent map | `ConcurrentHashMap` | lock-free reads |
| Producer/consumer | `BlockingQueue` | blocking put/take |

Immutable factories `List.of`, `Set.of`, `Map.of` (Java 9) reject nulls and throw on mutation.

### Key points
- Map is not a Collection
- Choose by access pattern and complexity
- Immutable factories reject null

### Mistakes
- Using `Vector`/`Hashtable`/`Stack` (legacy synchronized classes) in new code.

### Follow-ups
- What's the difference between `Collections.unmodifiableList` and `List.copyOf`?

## ArrayList vs LinkedList
id: arraylist-vs-linkedlist
level: Easy
time: 5
tags: arraylist, linkedlist, cache locality
related: java-collections-hierarchy

### Quick
`ArrayList` is a resizable array: `O(1)` random access, amortized `O(1)` append, `O(n)` middle insert/delete, and excellent CPU-cache locality. `LinkedList` is doubly linked: `O(1)` insert/remove at a known node but `O(n)` to reach it, plus ~24+ bytes of overhead per node. In practice `ArrayList` (or `ArrayDeque`) wins almost always.

### Answer
- `ArrayList` grows by 1.5× when full (`Arrays.copyOf`); pre-size with `new ArrayList<>(expected)` for big lists.
- `LinkedList.get(i)` walks from the nearer end: `O(n)`.
- Even "insert in the middle" is often faster in `ArrayList` for moderate sizes because `System.arraycopy` is memory-bandwidth fast while linked nodes cause cache misses.
- `LinkedList` implements `Deque`, but `ArrayDeque` is faster for queue/stack use.

### Key points
- Complexity table and cache locality
- Growth factor and pre-sizing
- ArrayDeque for queues

### Mistakes
- Claiming LinkedList is better for inserts without considering the cost of finding the position.

### Follow-ups
- When would a linked structure still be right? (LRU cache nodes you already hold, intrusive lists.)

## How does HashMap work internally?
id: hashmap-internals
level: Medium
time: 12
tags: hashmap, hashing, buckets, collision, treeify, resize, load factor
related: java-equals-hashcode, concurrenthashmap, hashset-internals

### Quick
An array of buckets (`Node<K,V>[] table`). `hash(key)` spreads the hashCode (`h ^ (h >>> 16)`), index = `hash & (n − 1)` (n is a power of two). Collisions chain in a linked list; when a bucket exceeds 8 nodes (and the table has ≥ 64 slots) it becomes a red-black tree. When size exceeds `capacity × loadFactor` (0.75), the table doubles and entries are redistributed.

### Answer
**put(k, v)**
1. Compute `hash = k.hashCode() ^ (k.hashCode() >>> 16)` (mixes high bits into the low bits used for indexing); null key → bucket 0.
2. Index `i = hash & (table.length − 1)`.
3. Empty bucket → new node. Otherwise walk the bucket comparing `hash` then `equals`; replace the value if found, else append.
4. Bucket length ≥ 8 → **treeify** (if capacity < 64, resize instead). Trees shrink back to lists at ≤ 6.
5. `++size > threshold` → **resize** to 2×. Each node either stays at index `i` or moves to `i + oldCap` (one bit decides), so no rehashing is needed.

**get(k)**: same hash/index, then compare within the bucket: `O(1)` average, `O(log n)` worst case with treeified buckets (Java 8+; `O(n)` before).

Other facts: default capacity 16 (lazily allocated), allows one null key and null values, iteration order is not guaranteed, not thread-safe (concurrent `put` can lose updates; in Java 7 a concurrent resize could even create a cycle and infinite loop).

### Code
```java
static int spread(Object key) {           // what HashMap.hash() does
    int h;
    return key == null ? 0 : (h = key.hashCode()) ^ (h >>> 16);
}
```

### Key points
- Power-of-two table, `hash & (n-1)` indexing, hash spreading
- equals + hashCode lookup within a bucket
- Treeify at 8 (when capacity ≥ 64), untreeify at 6
- Load factor 0.75, doubling, split into lo/hi lists
- Not thread-safe; use ConcurrentHashMap

### Mistakes
- Saying collisions make lookups `O(n)` in modern Java.
- Forgetting the treeify capacity condition.

### Follow-ups
- Why is capacity a power of two? (Cheap modulo with a mask; clean split on resize.)
- What happens with a poor `hashCode` that returns a constant? (Everything in one bucket; treeified if keys are `Comparable`, still slow.)
- How would you pre-size a map for 1,000 entries? (`HashMap.newHashMap(1000)` in Java 19+, or `1000 / 0.75 + 1`.)

## How does HashSet work, and how are collisions handled?
id: hashset-internals
level: Easy
time: 4
tags: hashset, hashmap, collision
related: hashmap-internals

### Quick
`HashSet` is a wrapper around a `HashMap<E, Object>` that stores each element as a key with a shared dummy value (`PRESENT`). Uniqueness, complexity and collision handling are exactly HashMap's: chaining in buckets, treeification of long buckets.

### Answer
- `add(e)` returns `map.put(e, PRESENT) == null`.
- `LinkedHashSet` wraps a `LinkedHashMap` (insertion order); `TreeSet` wraps a `TreeMap` (sorted, uses `compareTo`, so consistency with `equals` matters).
- Collision strategies in general: **separate chaining** (Java), **open addressing** (linear/quadratic probing, used by some high-performance maps like fastutil, Python dict), cuckoo hashing.

### Key points
- HashSet = HashMap keys with a dummy value
- TreeSet uniqueness is by compareTo, not equals

### Mistakes
- A `TreeSet` with a comparator that returns 0 for distinct objects silently drops them.

### Follow-ups
- Compare chaining with open addressing (cache behaviour, deletion with tombstones, load factor limits).

## How does ConcurrentHashMap achieve thread safety?
id: concurrenthashmap
level: Hard
time: 12
tags: concurrenthashmap, cas, concurrency, locking, compute
related: hashmap-internals, java-atomic-cas, java-synchronized

### Quick
Java 8+ `ConcurrentHashMap` uses the same bucket array as HashMap but: reads are lock-free (volatile reads of nodes), inserting into an empty bucket uses **CAS**, and updates to a non-empty bucket lock only that bucket's head node (`synchronized`). Resizing is cooperative: threads help transfer bins. It disallows null keys and values. Use `compute`/`merge` for atomic read-modify-write.

### Answer
- **Java 7** used 16 segments, each a `ReentrantLock`ed mini hash table (concurrency level fixed at creation).
- **Java 8+**: per-bin locking with CAS for empty bins, treeified bins (`TreeBin`), `size()` computed from striped counters (`CounterCell`s, like `LongAdder`), so it's an estimate under concurrent updates.
- **No nulls**: `get(k) == null` must unambiguously mean "absent" (with concurrency you can't follow up with `containsKey` atomically).
- **Atomic compound operations**: `putIfAbsent`, `computeIfAbsent`, `compute`, `merge`. The function runs while the bin is locked, so keep it short and never touch the same map from inside it.
- Iterators are **weakly consistent**: no `ConcurrentModificationException`, may or may not reflect concurrent updates.

```java
ConcurrentHashMap<String, LongAdder> hits = new ConcurrentHashMap<>();
hits.computeIfAbsent(path, k -> new LongAdder()).increment();   // atomic and contention-friendly
```

### Key points
- Lock-free reads, CAS on empty bins, synchronized on bin head
- Cooperative resizing
- Null keys/values forbidden and why
- compute/merge for atomic updates; check-then-act is still a race
- Weakly consistent iteration

### Mistakes
- `if (!map.containsKey(k)) map.put(k, v);` on a concurrent map (race; use `putIfAbsent`).
- Long-running or recursive work inside `computeIfAbsent` (blocks the bin; recursive updates can throw `IllegalStateException`).

### Follow-ups
- `Collections.synchronizedMap` vs `ConcurrentHashMap`? (Single lock vs fine-grained; compound ops still need external locking on the synchronized map.)
- How would you implement a per-key rate counter at high throughput? (`LongAdder` values.)

## TreeMap and LinkedHashMap: when and how?
id: treemap-linkedhashmap
level: Medium
time: 7
tags: treemap, linkedhashmap, red-black tree, lru, navigablemap
compile: yes
related: hashmap-internals, lru-cache

### Quick
`TreeMap` is a red-black tree: keys sorted, `O(log n)` operations, plus navigation (`floorKey`, `ceilingEntry`, `headMap`, `subMap`). `LinkedHashMap` is a HashMap with a doubly linked list through entries, keeping insertion order or, with `accessOrder = true`, access order, which makes a simple LRU cache.

### Answer
```java
class LruCache<K, V> extends LinkedHashMap<K, V> {
    private final int capacity;
    LruCache(int capacity) { super(16, 0.75f, true); this.capacity = capacity; }
    @Override protected boolean removeEldestEntry(Map.Entry<K, V> eldest) { return size() > capacity; }
}
```
- TreeMap use cases: time-series lookups ("price at or before t" with `floorEntry`), interval booking, leaderboards by score, consistent-hash rings (`ceilingEntry` on a hash).
- TreeMap requires `Comparable` keys or a comparator; it uses `compareTo`, not `equals`.
- LinkedHashMap iteration is `O(n)` regardless of capacity (HashMap's is `O(capacity + n)`).

### Key points
- TreeMap navigation methods and use cases
- LinkedHashMap insertion vs access order
- removeEldestEntry LRU

### Mistakes
- Using that LRU subclass from multiple threads without synchronisation.

### Follow-ups
- How would you build a consistent-hashing ring in Java? (`TreeMap<Long, Node>` + `ceilingEntry`, wrap around to `firstEntry`.)

## Fail-fast vs fail-safe iterators
id: fail-fast-fail-safe
level: Easy
time: 5
tags: iterator, concurrentmodificationexception, modcount, fail-safe
related: copyonwritearraylist, concurrenthashmap

### Quick
Fail-fast iterators (`ArrayList`, `HashMap`) track a `modCount` and throw `ConcurrentModificationException` if the collection is structurally modified outside the iterator. Fail-safe (weakly consistent) iterators of concurrent collections (`ConcurrentHashMap`, `CopyOnWriteArrayList`) never throw: they iterate a snapshot or tolerate concurrent changes.

### Answer
- CME is thrown on a best-effort basis even in **single-threaded** code: modifying a list inside a for-each loop.
- Fix: `iterator.remove()`, `list.removeIf(predicate)`, or collect then remove.
- `CopyOnWriteArrayList` iterators see a snapshot at creation time; `ConcurrentHashMap` iterators are weakly consistent.

### Key points
- modCount mechanism
- Single-threaded CME case and fixes
- Snapshot vs weakly consistent iteration

### Mistakes
- Treating CME as a thread-safety guarantee; it's a bug detector, not a lock.

### Follow-ups
- Why doesn't `ConcurrentHashMap` throw CME?

## Comparable vs Comparator
id: comparable-vs-comparator
level: Easy
time: 5
tags: comparable, comparator, sorting
compile: yes
related: dsa-sorting-searching

### Quick
`Comparable` defines a class's **natural order** (`compareTo`, one per class). `Comparator` defines external, multiple orderings and composes fluently. Keep them consistent with `equals` when used in sorted sets/maps.

### Answer
```java
record Employee(String name, String dept, int salary) {}
class Sorts {
    static final Comparator<Employee> BY_DEPT_THEN_SALARY_DESC =
        Comparator.comparing(Employee::dept)
                  .thenComparing(Employee::salary, Comparator.reverseOrder())
                  .thenComparing(Employee::name);
}
```
- Never subtract to compare (`a - b` overflows); use `Integer.compare` or `Comparator.comparingInt`.
- `Comparator.nullsFirst(...)` handles null keys.

### Key points
- Natural vs external ordering
- Fluent composition
- Overflow-safe comparisons

### Mistakes
- Inconsistent comparator (not transitive) → `IllegalArgumentException: Comparison method violates its general contract` from TimSort.

### Follow-ups
- How does sorting stability matter when chaining sorts?

## Iterator vs ListIterator
id: iterator-vs-listiterator
level: Easy
time: 3
tags: iterator, listiterator
related: fail-fast-fail-safe

### Quick
`Iterator` moves forward and can `remove`. `ListIterator` (lists only) moves both ways, knows indices (`nextIndex`), and can `set` and `add` during iteration.

### Answer
- Use `ListIterator.set` to replace elements in place while iterating, `add` to insert at the cursor.
- The enhanced for-loop uses an `Iterator` under the hood (so modifying the list in it throws CME).
- `Spliterator` (Java 8) supports splitting for parallel streams.

### Key points
- Direction, index awareness, set/add
- Enhanced for-loop uses Iterator
- Spliterator for streams

### Mistakes
- Calling `remove()` twice without `next()` (`IllegalStateException`).

### Follow-ups
- How do you remove elements matching a condition most cleanly? (`removeIf`.)

## WeakHashMap and reference types
id: weakhashmap
level: Medium
time: 6
tags: weakhashmap, weak reference, soft reference, memory leak, cache
related: memory-leaks-oom

### Quick
`WeakHashMap` holds keys through `WeakReference`s: once a key has no strong references elsewhere, GC can clear it and the entry disappears. Useful for metadata attached to objects you don't own. It is not a general cache (entries vanish unpredictably, keys compared by `equals`).

### Answer
- Reference strengths: strong → soft (cleared under memory pressure) → weak (cleared at next GC) → phantom (post-mortem cleanup, used by `Cleaner`).
- Pitfall: if the **value** strongly references its key, the entry never clears (leak).
- String literal keys are interned and never collected.
- For real caches use Caffeine (size/time-based eviction); soft-reference caches cause GC thrash and unpredictable latency.

### Key points
- Weak keys, entry removed after GC
- Reference strength ladder
- Value referencing key defeats it
- Prefer Caffeine for caches

### Mistakes
- Using WeakHashMap as an LRU cache.

### Follow-ups
- How does `ThreadLocal` use weak references, and why can it still leak in thread pools?

## CopyOnWriteArrayList: when is it the right choice?
id: copyonwritearraylist
level: Medium
time: 5
tags: copyonwritearraylist, concurrency, snapshot iteration
related: fail-fast-fail-safe, concurrenthashmap

### Quick
Every write copies the whole backing array under a lock; reads and iteration are lock-free over an immutable snapshot. Perfect for **read-mostly** lists like listener/observer registries; terrible for write-heavy lists (`O(n)` per write plus garbage).

### Answer
- Iterators never throw CME and never see later writes.
- `CopyOnWriteArraySet` is built on it (`O(n)` contains).
- Alternatives: `ConcurrentLinkedQueue` (lock-free queue), `Collections.synchronizedList` (single lock, iteration must be synchronized manually).

### Key points
- Copy on every write, lock-free snapshot reads
- Observer/listener lists
- Write cost O(n)

### Mistakes
- Using it for a large, frequently updated list.

### Follow-ups
- How would you implement a thread-safe event listener registry? (COW list, or `ConcurrentHashMap.newKeySet()` if order doesn't matter.)

## BlockingQueue and the producer-consumer pattern
id: blockingqueue
level: Medium
time: 8
tags: blockingqueue, producer consumer, arrayblockingqueue, linkedblockingqueue, backpressure
compile: yes
run: yes
related: thread-pool-executor, java-wait-notify-conditions

### Quick
A `BlockingQueue` makes producers block on `put` when full and consumers block on `take` when empty, giving built-in back-pressure. `ArrayBlockingQueue` is bounded with one lock; `LinkedBlockingQueue` has separate put/take locks (and is unbounded by default: always pass a capacity); `SynchronousQueue` hands off directly; `DelayQueue` and `PriorityBlockingQueue` order elements.

### Answer
```java
class Main {
    public static void main(String[] args) throws Exception {
        BlockingQueue<Integer> q = new ArrayBlockingQueue<>(10);
        final int POISON = -1;
        Thread producer = new Thread(() -> {
            try { for (int i = 1; i <= 20; i++) q.put(i); q.put(POISON); }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });
        Thread consumer = new Thread(() -> {
            try {
                int sum = 0;
                for (int x; (x = q.take()) != POISON; ) sum += x;
                if (sum != 210) throw new IllegalStateException("lost items: " + sum);
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });
        producer.start(); consumer.start();
        producer.join(); consumer.join();
    }
}
```
- Graceful shutdown: a **poison pill** per consumer, or interrupt + `poll(timeout)`.
- `ThreadPoolExecutor` is itself a producer-consumer over a `BlockingQueue` of tasks.
- `offer(e, timeout)` lets producers shed load instead of blocking forever.

### Key points
- Blocking put/take gives back-pressure
- Bounded vs unbounded (OOM risk)
- Poison pill / interrupt for shutdown
- Restore the interrupt flag

### Mistakes
- Unbounded `LinkedBlockingQueue` in front of a slow consumer → heap exhaustion.
- Swallowing `InterruptedException`.

### Follow-ups
- Implement a bounded blocking queue yourself with `ReentrantLock` and two `Condition`s ([[java-wait-notify-conditions]]).
