title: Hashing
blurb: Trade memory for O(1) lookups: complements, canonical keys, presence sets and cache structures.
group: Patterns

### Recognise it
- "Have I seen this before?", "pair with complement", "group by signature", "longest run of consecutive values".
- A brute force that searches the array again for each element.

### Template
```java
Map<Integer, Integer> indexOf = new HashMap<>();
for (int i = 0; i < n; i++) {
    Integer j = indexOf.get(target - a[i]);
    if (j != null) return new int[]{j, i};
    indexOf.put(a[i], i);
}
```

## Two Sum
level: Easy
lc: 1
leetcode: two-sum
type: problem
time: 10
tags: array, hashing, complement
lists: top50, top75
related: two-sum-ii-input-array-is-sorted, 3sum, subarray-sum-equals-k

### Quick
One pass with a map from value to index: for each `x`, check whether `target − x` was seen; if so return both indices. `O(n)` time and space.

### Problem
Return indices of the two numbers that add up to `target`. Exactly one solution; don't use the same element twice.

### Example
`nums = [2,7,11,15], target = 9` → `[0,1]`

### Constraints
`2 ≤ n ≤ 10⁴`, values in `[-10⁹, 10⁹]`.

### Approach
Complement lookup in a hash map, inserting after checking.

### Intuition
1. For the pair `(i, j)` with `i < j`, when we reach `j` the value `nums[i]` is already in the map.
2. Checking before inserting avoids pairing an element with itself.

### Complexity
Time `O(n)`, space `O(n)`.

### Code
```java
class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            Integer j = seen.get(target - nums[i]);
            if (j != null) return new int[]{j, i};
            seen.put(nums[i], i);
        }
        return new int[0];
    }
}
```

### Edge cases
- Duplicates (`[3,3]`, target 6); negative numbers.

### Mistakes
- Inserting all values first and then finding `x` itself as its own complement.

### Follow-ups
- Sorted input with `O(1)` space ([[two-sum-ii-input-array-is-sorted]]); return all unique pairs; data-stream version (Two Sum III: trade-off between add and find).

## Group Anagrams
level: Medium
lc: 49
leetcode: group-anagrams
type: problem
time: 15
tags: hashing, strings, canonical key
lists: top50, top75
related: two-sum

### Quick
Map each word to a canonical key (its 26-letter count signature, or sorted letters) and group by key. `O(n·k)` with counting.

### Problem
Group an array of strings into lists of anagrams, in any order.

### Example
`["eat","tea","tan","ate","nat","bat"]` → `[["bat"],["nat","tan"],["ate","eat","tea"]]`

### Constraints
`1 ≤ n ≤ 10⁴`, `0 ≤ k ≤ 100`, lowercase letters.

### Approach
Hash by a normalised signature.

### Intuition
1. Anagrams share the same letter counts.
2. Encode counts as a string key; words with the same key go in the same bucket.

### Complexity
Time `O(n·k)`, space `O(n·k)`. Sorting keys instead costs `O(n·k log k)`.

### Code
```java
class Solution {
    public List<List<String>> groupAnagrams(String[] strs) {
        Map<String, List<String>> groups = new HashMap<>();
        for (String s : strs) {
            char[] count = new char[26];
            for (int i = 0; i < s.length(); i++) count[s.charAt(i) - 'a']++;
            groups.computeIfAbsent(new String(count), k -> new ArrayList<>()).add(s);
        }
        return new ArrayList<>(groups.values());
    }
}
```

### Edge cases
- Empty strings group together; single word.

### Mistakes
- Using `Arrays.toString(int[])` keys: fine but slower; using the `int[]` itself as a key fails (identity equality).

### Follow-ups
- Unicode input: count with a `HashMap<Character,Integer>` or sort the code points.

## Longest Consecutive Sequence
level: Medium
lc: 128
leetcode: longest-consecutive-sequence
type: problem
time: 20
tags: hashing, set, sequence
lists: top50, top75
related: union-find

### Quick
Put all numbers in a `HashSet`; only start counting from numbers whose predecessor `x − 1` is absent, then walk `x + 1, x + 2…`. Each number is visited at most twice: `O(n)`.

### Problem
Return the length of the longest run of consecutive integers in an unsorted array, in `O(n)`.

### Example
`[100,4,200,1,3,2]` → `4` (`1,2,3,4`)

### Constraints
`0 ≤ n ≤ 10⁵`.

### Approach
Set membership with "sequence start" detection.

### Intuition
1. Sorting would be `O(n log n)`.
2. A number is the start of a run iff `x − 1` is not present.
3. From each start, extend while the next number exists; every number is part of exactly one extension.

### Complexity
Time `O(n)`, space `O(n)`.

### Code
```java
class Solution {
    public int longestConsecutive(int[] nums) {
        Set<Integer> set = new HashSet<>();
        for (int x : nums) set.add(x);
        int best = 0;
        for (int x : set) {
            if (set.contains(x - 1)) continue;
            int len = 1;
            while (set.contains(x + len)) len++;
            best = Math.max(best, len);
        }
        return best;
    }
}
```

### Edge cases
- Empty array → 0; duplicates; `Integer.MIN_VALUE` / `MAX_VALUE` (`x + len` overflow only matters if both extremes exist).

### Mistakes
- Iterating over the original array with duplicates and no start check → `O(n²)`.

### Follow-ups
- Solve with union-find (union `x` with `x+1`); stream of numbers arriving online.

## LRU Cache
level: Medium
lc: 146
leetcode: lru-cache
type: problem
time: 30
tags: design, hashing, doubly linked list, linkedhashmap
lists: top50, top75
related: lld-rate-limiter, hashmap-internals

### Quick
HashMap from key to node + doubly linked list ordered by recency: `get` moves the node to the front, `put` inserts at front and evicts from the tail when over capacity. Both `O(1)`. In Java, `LinkedHashMap(cap, 0.75f, true)` with `removeEldestEntry` is the one-liner, but interviewers expect the manual version.

### Problem
Design a cache with capacity `c` supporting `get(key)` and `put(key, value)` in `O(1)`, evicting the least recently used key when full.

### Example
`cap 2: put(1,1), put(2,2), get(1)=1, put(3,3)` evicts 2, `get(2) = -1`.

### Constraints
`1 ≤ capacity ≤ 3000`, up to `2·10⁵` calls.

### Approach
Hash map for lookup, doubly linked list with sentinel head/tail for ordering.

### Intuition
1. The map finds the node in `O(1)`.
2. The list keeps recency order; unlinking a known node is `O(1)` only in a doubly linked list.
3. Sentinels remove null checks at the ends.

### Complexity
`O(1)` per operation, `O(capacity)` space.

### Code
```java
class LRUCache {
    private static final class Node { int key, val; Node prev, next; Node(int k, int v) { key = k; val = v; } }
    private final int capacity;
    private final Map<Integer, Node> map = new HashMap<>();
    private final Node head = new Node(0, 0), tail = new Node(0, 0);

    public LRUCache(int capacity) {
        this.capacity = capacity;
        head.next = tail; tail.prev = head;
    }
    public int get(int key) {
        Node n = map.get(key);
        if (n == null) return -1;
        unlink(n); addFront(n);
        return n.val;
    }
    public void put(int key, int value) {
        Node n = map.get(key);
        if (n != null) { n.val = value; unlink(n); addFront(n); return; }
        if (map.size() == capacity) { Node lru = tail.prev; unlink(lru); map.remove(lru.key); }
        n = new Node(key, value);
        map.put(key, n); addFront(n);
    }
    private void unlink(Node n) { n.prev.next = n.next; n.next.prev = n.prev; }
    private void addFront(Node n) { n.next = head.next; n.prev = head; head.next.prev = n; head.next = n; }
}
```

### Edge cases
- Capacity 1; updating an existing key must refresh recency without evicting.

### Mistakes
- Forgetting to remove the evicted key from the map.
- Using a singly linked list (removal becomes `O(n)`).

### Follow-ups
- Make it thread-safe: a single lock is simplest; segment by key hash for throughput; mention Caffeine's approach (concurrent map + buffered recency updates).
- LFU cache (frequency buckets of linked lists).
