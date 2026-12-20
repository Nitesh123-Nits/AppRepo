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

### Explanation
The Collections Framework is a set of interfaces (what a collection can do) and implementations (how it's stored). Knowing the interfaces tells you which behaviours you get; knowing the implementations tells you the cost of each operation.

**The main interfaces**
- `List`: ordered, index-based, allows duplicates ("a shopping list").
- `Set`: no duplicates ("the unique tags on a post").
- `Queue` / `Deque`: hold elements for processing; FIFO queues, stacks (LIFO) and double-ended queues.
- `Map`: key → value lookups ("user id → user"). It's part of the framework but **doesn't extend `Collection`**.

**How to choose: ask what you'll do most often.**
- Need to read by position and append? `ArrayList`.
- Need "does this exist?" checks fast? `HashSet` / `HashMap` (average O(1)).
- Need sorted order or "everything between A and B"? `TreeSet` / `TreeMap` (O(log n), red-black tree).
- Need predictable iteration order (insertion order) or an LRU cache? `LinkedHashMap`.
- Need a stack or queue? `ArrayDeque` (faster than `Stack` and `LinkedList`).
- Need "always give me the smallest/largest next"? `PriorityQueue` (a binary heap).
- Shared between threads? `ConcurrentHashMap`, `CopyOnWriteArrayList`, `BlockingQueue` implementations.

**Example decisions in a backend**: de-duplicating event ids within a batch → `HashSet`; keeping the last 1,000 used items → `LinkedHashMap` with access order and `removeEldestEntry`; a job queue between producer and worker threads → `ArrayBlockingQueue` (bounded, so producers slow down instead of exhausting memory).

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

### How to say it in the interview
"The framework has List for ordered sequences, Set for uniqueness, Queue and Deque for processing order, and Map for key-value lookups, which isn't a Collection. I choose by access pattern: ArrayList and HashMap by default, TreeMap when I need sorting or range queries, LinkedHashMap for insertion order or LRU, ArrayDeque for stacks and queues, PriorityQueue for heaps, and the concurrent implementations when data is shared across threads."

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

### Explanation
**`ArrayList`** stores elements in one contiguous array. Reading element `i` is a direct jump to position `i` (O(1)). Appending is usually O(1); when the array is full, it allocates a bigger one (about 1.5×) and copies everything, which happens rarely enough that the average stays O(1) ("amortized"). Inserting or removing in the middle shifts all later elements (O(n)), but that shift is a single, very fast memory copy.

**`LinkedList`** is a chain of nodes, each holding an element plus pointers to the previous and next node. Inserting or removing is O(1) **once you're at the right node**, but getting there means walking the chain (O(n)). Every node is a separate object with extra memory (~24–32 bytes overhead), scattered across the heap.

**Why ArrayList almost always wins in practice:** modern CPUs are fast at reading memory sequentially (the data is already in the CPU cache), and slow at chasing pointers to random locations (cache misses). Iterating an `ArrayList` is much faster than a `LinkedList` of the same size, and even "insert in the middle" is often faster on an `ArrayList` for typical sizes, because finding the position in a linked list costs more than shifting an array.

**When to think about LinkedList-like structures**: when you already hold a reference to the node you'll remove (an LRU cache's doubly linked list, which `LinkedHashMap` implements for you). For queues and stacks use `ArrayDeque`.

### Answer
- `ArrayList` grows by 1.5× when full (`Arrays.copyOf`); pre-size with `new ArrayList<>(expected)` for big lists.
- `LinkedList.get(i)` walks from the nearer end: `O(n)`.
- Even "insert in the middle" is often faster in `ArrayList` for moderate sizes because `System.arraycopy` is memory-bandwidth fast while linked nodes cause cache misses.
- `LinkedList` implements `Deque`, but `ArrayDeque` is faster for queue/stack use.

### How to say it in the interview
"ArrayList is a resizable array: O(1) random access and amortized O(1) appends, with O(n) middle inserts that are still fast because they're a memory copy. LinkedList gives O(1) insert and remove only once you have the node, but reaching it is O(n) and each node costs extra memory and cache misses. In practice I use ArrayList, or ArrayDeque for queues; linked structures make sense when you already hold the node, like in an LRU cache."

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

### Explanation
A `HashMap` is like a set of numbered drawers (buckets). To store a key, it turns the key into a number (`hashCode()`), uses that number to pick a drawer, and puts the entry there. To find the key again, it computes the same number, opens the same drawer and compares keys with `equals()`. If keys are spread evenly across drawers, each drawer holds about one entry, so lookups are **O(1) on average**.

![Buckets, collisions and treeification](illus:hashmap)

**Step by step for `put(key, value)`**
1. Compute `key.hashCode()` and mix its high bits into its low bits (so keys whose hashes differ only in high bits still spread out).
2. Bucket index = `hash & (capacity − 1)` (capacity is always a power of two, so this is a fast modulo).
3. If the bucket is empty, store a new node. Otherwise walk the bucket: if a node's key `equals` this key, replace its value; else add a new node.
4. If the number of entries exceeds `capacity × loadFactor` (default 0.75), **resize**: double the array and redistribute entries.

**Collisions**: different keys can land in the same bucket. Java stores them as a linked list; if one bucket gets more than 8 entries (and the table has at least 64 buckets), it converts that bucket into a **red-black tree**, so worst-case lookup in that bucket becomes O(log n) instead of O(n). This protects against bad hash functions and hash-flooding attacks.

**Practical consequences**
- Keys must have consistent `equals`/`hashCode`, and shouldn't change while in the map.
- If you know the size, pre-size the map (`new HashMap<>(expected / 0.75 + 1)`, or `HashMap.newHashMap(n)` in Java 19+) to avoid repeated resizing.
- `HashMap` allows one `null` key and is **not thread-safe**: concurrent writes can lose updates; use `ConcurrentHashMap`.
- Iteration order is not guaranteed; use `LinkedHashMap` if you need it.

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

### How to say it in the interview
"HashMap is an array of buckets. It hashes the key, spreads the bits, and picks a bucket with hash & (n − 1). Collisions are chained in a list that becomes a red-black tree beyond eight entries, and when size exceeds capacity times the 0.75 load factor the table doubles and entries are redistributed. Gets and puts are O(1) on average if equals and hashCode are consistent; it isn't thread-safe, so I use ConcurrentHashMap for shared state."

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

### Explanation
A `HashSet` is a thin wrapper around a `HashMap`: every element you add becomes a **key** in an internal map, with a shared dummy object as the value. So `set.add(x)` is really `map.put(x, PRESENT)`, and `set.contains(x)` is `map.containsKey(x)`. Everything you know about `HashMap` applies:
- Uniqueness is decided by `hashCode()` (which bucket) and `equals()` (same element?). If you forget to override them for your class, two "identical" objects both get added.
- Collisions (different elements in the same bucket) are handled by chaining, turning into a red-black tree for big buckets.
- Average O(1) add/remove/contains; iteration order is unpredictable.

Variants: `LinkedHashSet` keeps insertion order (backed by `LinkedHashMap`), `TreeSet` keeps elements sorted (backed by `TreeMap`, uses `compareTo`/`Comparator` instead of `equals` to decide duplicates), and `ConcurrentHashMap.newKeySet()` gives a thread-safe set.

**Example**: removing duplicate order ids from a Kafka batch before processing: `Set<String> seen = new HashSet<>(); if (!seen.add(id)) continue;` because `add` returns `false` when the element is already present.

### Answer
- `add(e)` returns `map.put(e, PRESENT) == null`.
- `LinkedHashSet` wraps a `LinkedHashMap` (insertion order); `TreeSet` wraps a `TreeMap` (sorted, uses `compareTo`, so consistency with `equals` matters).
- Collision strategies in general: **separate chaining** (Java), **open addressing** (linear/quadratic probing, used by some high-performance maps like fastutil, Python dict), cuckoo hashing.

### How to say it in the interview
"HashSet is backed by a HashMap where elements are the keys and the value is a dummy constant, so it relies on hashCode for the bucket and equals for duplicates, with the same chaining and treeification for collisions and O(1) average operations. LinkedHashSet adds insertion order, and TreeSet keeps sorted order using compareTo."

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

### Explanation
A plain `HashMap` breaks under concurrent writes: two threads putting at the same time can overwrite each other's entries, and during a resize entries can be lost. `Collections.synchronizedMap` fixes that with one lock around every operation, but then only one thread can use the map at a time.

`ConcurrentHashMap` (Java 8+) allows many threads to read and write at once:
- **Reads don't lock**. Bucket references and node values are `volatile`, so a reader always sees a fully published entry.
- **Writes lock only one bucket**. Putting into an empty bucket uses a CAS (compare-and-set) with no lock at all; putting into a non-empty bucket synchronises on that bucket's first node. Threads writing to different buckets never block each other.
- **Resizing is cooperative**: when the table grows, threads that touch the map help move buckets to the new table.
- Counting uses striped counters (like `LongAdder`), so `size()` is approximate while updates are in flight.

**Atomic compound operations** are the most important practical point. This is **not** thread-safe even on a `ConcurrentHashMap`:
`if (!map.containsKey(k)) map.put(k, v);` because another thread can insert between the check and the put. Use the atomic methods instead: `putIfAbsent`, `computeIfAbsent`, `compute`, `merge` (e.g. `counts.merge(word, 1, Integer::sum)`).

Other rules: no `null` keys or values (a `null` from `get` must mean "absent"); iterators are weakly consistent (they don't throw `ConcurrentModificationException` and may or may not show concurrent updates).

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

### How to say it in the interview
"ConcurrentHashMap lets reads proceed without locking and locks only the affected bucket on writes, using CAS for empty buckets, so different keys don't contend, and threads help with resizing. The key practical rule is to use its atomic methods like computeIfAbsent and merge instead of check-then-act sequences. It rejects nulls and has weakly consistent iterators."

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

### Explanation
**`TreeMap`** keeps its keys **sorted** in a red-black tree (a self-balancing binary search tree). Every operation is O(log n), slower than `HashMap`'s O(1), but you gain ordered navigation:
- `firstKey()`, `lastKey()`; `floorKey(x)` (largest ≤ x), `ceilingKey(x)` (smallest ≥ x);
- `headMap`, `tailMap`, `subMap` for ranges.
Real uses: time-ordered events ("what happened just before 10:05?"), price levels in an order book, meeting-room calendars (find the booking just before a new start time), consistent-hash rings (the first node clockwise = `ceilingEntry`). Keys need a natural order (`Comparable`) or a `Comparator`, and that comparison defines duplicates.

**`LinkedHashMap`** is a `HashMap` that also links entries in a doubly-linked list, so iteration follows **insertion order** (or **access order** if you construct it with `accessOrder = true`). With access order and `removeEldestEntry` overridden, it becomes a tiny **LRU cache**:
every `get` moves the entry to the end; when size exceeds the limit, the least recently used entry (at the front) is evicted automatically.

**Choosing**: `HashMap` for pure lookups; `LinkedHashMap` when order matters for output (JSON with stable field order) or LRU; `TreeMap` when you need sorting or "closest key" queries. Thread-safe sorted alternative: `ConcurrentSkipListMap`.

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

### How to say it in the interview
"TreeMap is a red-black tree with O(log n) operations that keeps keys sorted and supports navigation like floorKey, ceilingKey and range views, which I use for time-ordered or nearest-key lookups. LinkedHashMap adds a linked list to a HashMap to preserve insertion or access order, and with access order plus removeEldestEntry it gives a simple LRU cache."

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

### Explanation
When you loop over a collection while someone (another thread, or your own loop body) changes it structurally (adds or removes elements), two behaviours exist:

**Fail-fast iterators** (`ArrayList`, `HashMap`, most `java.util` collections) detect the change and throw `ConcurrentModificationException` on the next `next()` call. They do this with a modification counter (`modCount`): the iterator remembers the value when it starts and compares on each step. It's a bug detector, not a thread-safety guarantee (it's "best effort").

The classic single-threaded mistake:
removing items inside a for-each loop over a list → `ConcurrentModificationException`. Fixes: `list.removeIf(x -> x.isExpired())`, or use the iterator's own `remove()` (which updates the expected count), or collect items to remove and remove them after the loop.

**Fail-safe (more precisely, weakly consistent or snapshot) iterators** (`ConcurrentHashMap`, `CopyOnWriteArrayList`, `ConcurrentLinkedQueue`) never throw:
- `CopyOnWriteArrayList` iterates over a **snapshot** of the array taken when iteration started; later changes are invisible to that iterator.
- `ConcurrentHashMap` iterators are **weakly consistent**: they reflect the state at some point during iteration and may or may not show concurrent updates, but never fail.

### Answer
- CME is thrown on a best-effort basis even in **single-threaded** code: modifying a list inside a for-each loop.
- Fix: `iterator.remove()`, `list.removeIf(predicate)`, or collect then remove.
- `CopyOnWriteArrayList` iterators see a snapshot at creation time; `ConcurrentHashMap` iterators are weakly consistent.

### How to say it in the interview
"Fail-fast iterators, used by ArrayList and HashMap, check a modification counter and throw ConcurrentModificationException if the collection is structurally modified during iteration, except through the iterator itself; it's a bug detector. Concurrent collections have fail-safe iterators: CopyOnWriteArrayList iterates a snapshot and ConcurrentHashMap is weakly consistent, so neither throws. To remove while iterating I use iterator.remove() or removeIf."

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

### Explanation
Sorting needs a rule for "which comes first". Java offers two places to put that rule:

- **`Comparable`** is implemented by the class itself (`class Employee implements Comparable<Employee>`), defining its **natural order** in `compareTo`. There's only one natural order per class. `String`, `Integer`, `LocalDate` are `Comparable`, which is why `Collections.sort(listOfStrings)` just works.
- **`Comparator`** is a separate object describing an **ordering from outside** the class. You can have as many as you like ("by salary", "by name then age"), and use them for classes you can't modify.

Since Java 8, comparators are built fluently:
`Comparator.comparing(Employee::department).thenComparing(Employee::salary, Comparator.reverseOrder()).thenComparing(Employee::id)`
and `nullsFirst`/`nullsLast` handle missing values.

**The contract**: `compare(a, b)` returns negative if a comes first, zero if equal, positive otherwise; it must be consistent (transitive). Two common bugs:
- `return a.salary - b.salary;` overflows for large or negative values; use `Integer.compare` / `Long.compare`.
- An ordering **inconsistent with equals** breaks sorted collections: a `TreeSet` ordered only by salary treats two different employees with the same salary as duplicates and silently drops one. Add a tie-breaker (like id).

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

### How to say it in the interview
"Comparable defines a class's single natural ordering through compareTo; Comparator defines external orderings, so I can sort the same class many ways or sort classes I don't own. I build comparators with Comparator.comparing and thenComparing, use Integer.compare instead of subtraction to avoid overflow, and add a tie-breaker so the order is consistent with equals, otherwise TreeSet and TreeMap will treat distinct objects as duplicates."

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

### Explanation
An **`Iterator`** walks forward through any collection: `hasNext()`, `next()`, and optionally `remove()` to delete the element just returned safely during iteration.

A **`ListIterator`** is a richer iterator available only for `List`s:
- moves **both directions** (`hasPrevious()`, `previous()`),
- knows the **index** (`nextIndex()`, `previousIndex()`),
- can **replace** the current element (`set(e)`) and **insert** at the current position (`add(e)`) while iterating.

**Example**: normalising a list of strings in place without creating a new list: get `list.listIterator()`, and for each element call `it.set(s.trim().toLowerCase())`. Or inserting a separator after certain elements with `it.add("---")`. With a plain `Iterator` you could only remove.

For most modern code, streams or `replaceAll(String::trim)` express this more simply; `ListIterator` is useful for in-place edits that depend on neighbours or positions.

### Answer
- Use `ListIterator.set` to replace elements in place while iterating, `add` to insert at the cursor.
- The enhanced for-loop uses an `Iterator` under the hood (so modifying the list in it throws CME).
- `Spliterator` (Java 8) supports splitting for parallel streams.

### How to say it in the interview
"Iterator works with any collection and only moves forward, with an optional safe remove. ListIterator works only on lists, moves in both directions, exposes indexes and can set or add elements during iteration, so it's useful for in-place modifications; for simple transformations I'd use replaceAll or streams."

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

### Explanation
Normally, if an object is a key in a map, the map keeps it alive: the garbage collector can't free it while the map references it. That's a common **memory leak** source: caches keyed by objects that the rest of the program has stopped using.

Java has four reference strengths:
- **Strong** (normal references): the object stays alive.
- **Soft** (`SoftReference`): kept while memory is plentiful, cleared before an `OutOfMemoryError`. Sometimes used for memory-sensitive caches, though bounded caches (Caffeine) are more predictable.
- **Weak** (`WeakReference`): doesn't keep the object alive at all; once no strong references remain, the GC may clear it at the next collection.
- **Phantom** (`PhantomReference`): for post-mortem cleanup actions (used by `Cleaner`), never returns the object.

**`WeakHashMap`** holds its **keys** weakly. When a key object is no longer referenced anywhere else, the GC clears it and the map drops the entry automatically. Use case: attaching metadata to objects you don't own (e.g. per-`ClassLoader` or per-session data) without preventing them from being garbage collected.

Caveats: the **values** are held strongly (if a value references its own key, the entry never goes away); keys are compared with `equals`, so don't use it with `String` literals (interned, always strongly reachable) expecting cleanup; it isn't thread-safe. For general caching, prefer a bounded cache with size/time eviction.

### Answer
- Reference strengths: strong → soft (cleared under memory pressure) → weak (cleared at next GC) → phantom (post-mortem cleanup, used by `Cleaner`).
- Pitfall: if the **value** strongly references its key, the entry never clears (leak).
- String literal keys are interned and never collected.
- For real caches use Caffeine (size/time-based eviction); soft-reference caches cause GC thrash and unpredictable latency.

### How to say it in the interview
"Java has strong, soft, weak and phantom references. WeakHashMap holds keys weakly, so when nothing else references a key, the GC can collect it and the entry disappears, which avoids leaks when attaching data to objects you don't own. Values are still strong, so they mustn't reference their keys. For real caching I'd use a bounded cache like Caffeine instead."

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

### Explanation
`CopyOnWriteArrayList` makes reads completely lock-free by never modifying its internal array in place: every **write** (add, set, remove) copies the whole array, applies the change to the copy, and swaps the reference. Readers and iterators keep using the array they started with, so they never see a half-applied change and never throw `ConcurrentModificationException`.

**Trade-off**: reads are as fast as an `ArrayList`, but each write is O(n) and allocates a new array. That's perfect when reads vastly outnumber writes and the list is small:
- listener/observer lists (registered at startup, iterated on every event),
- configuration lists refreshed occasionally,
- routing tables read on every request, updated rarely.

It's a bad choice for lists that change often or are large (every write copies everything, creating garbage and CPU work).

**Example**: an event publisher with `List<Listener> listeners = new CopyOnWriteArrayList<>()`. Thousands of events per second iterate the list without locking, while a new listener registering occasionally simply triggers one copy. A listener unsubscribing during iteration is safe too.

### Answer
- Iterators never throw CME and never see later writes.
- `CopyOnWriteArraySet` is built on it (`O(n)` contains).
- Alternatives: `ConcurrentLinkedQueue` (lock-free queue), `Collections.synchronizedList` (single lock, iteration must be synchronized manually).

### How to say it in the interview
"CopyOnWriteArrayList copies the underlying array on every write and swaps it in, so reads and iteration are lock-free and iterators work on a snapshot without ConcurrentModificationException. Writes are O(n), so I use it only for small, read-mostly lists such as listener lists or rarely refreshed configuration."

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

### Explanation
The **producer–consumer** pattern separates the threads that create work from the threads that do it, with a queue in between. A `BlockingQueue` adds the coordination you need:
- `put(e)` **waits** if the queue is full, so fast producers slow down instead of exhausting memory (**backpressure**).
- `take()` **waits** if the queue is empty, so consumers sleep instead of spinning.
- Timed variants `offer(e, timeout)` / `poll(timeout)` let threads give up and do something else.

**Implementations**
| Queue | Structure | Use |
|---|---|---|
| `ArrayBlockingQueue` | Fixed-size array, one lock | Bounded buffer with predictable memory |
| `LinkedBlockingQueue` | Linked nodes, separate put/take locks | Higher throughput; **unbounded by default**, so always give a capacity |
| `PriorityBlockingQueue` | Heap | Process most urgent first (unbounded) |
| `DelayQueue` | Heap by delay | Elements become available after a delay (timeouts, retries) |
| `SynchronousQueue` | No storage | Direct hand-off; used by cached thread pools |

`ThreadPoolExecutor` is itself a producer–consumer system: tasks you submit go into its work queue and worker threads take them.

**Shutdown**: a common way to stop consumers is a **poison pill** (a special "stop" object), or interrupting consumer threads blocked in `take()`.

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

### How to say it in the interview
"A BlockingQueue implements producer–consumer: put blocks when the queue is full, giving backpressure, and take blocks when it's empty, so consumers don't spin. I prefer a bounded ArrayBlockingQueue or a LinkedBlockingQueue with a capacity, since an unbounded queue turns a slow consumer into an OutOfMemoryError. Thread pools use the same mechanism for their work queues."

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
