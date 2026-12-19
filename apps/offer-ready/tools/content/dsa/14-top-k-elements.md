title: Top K Elements
blurb: A size-k heap, bucket sort or QuickSelect to find the k largest, smallest or most frequent.
group: Patterns

### Recognise it
- "k largest/smallest/most frequent/closest".
- Choose: heap `O(n log k)` (streams, small k), bucket sort `O(n)` (bounded counts), QuickSelect `O(n)` average (one-off, array in memory).

### Template
```java
PriorityQueue<Integer> heap = new PriorityQueue<>();   // min-heap holds the k largest
for (int x : nums) {
    heap.offer(x);
    if (heap.size() > k) heap.poll();
}
// heap.peek() is the k-th largest
```

## Top K Frequent Elements
level: Medium
lc: 347
leetcode: top-k-frequent-elements
type: problem
time: 20
tags: heap, hashing, bucket sort, top k
lists: top50, top75
related: kth-largest-element-in-an-array, group-anagrams

### Quick
Count frequencies in a map, then bucket by frequency (index = count, `O(n)`) and read buckets from high to low until k elements are collected. A size-k min-heap on counts is the `O(n log k)` alternative.

### Problem
Return the `k` most frequent elements (any order). The answer is unique.

### Example
`nums = [1,1,1,2,2,3], k = 2` → `[1,2]`

### Constraints
`1 ≤ n ≤ 10⁵`, `k` ≤ number of distinct values.

### Approach
Frequency map + bucket sort.

### Intuition
1. A frequency is at most n, so frequencies index an array of buckets.
2. Walking buckets from n down yields elements in decreasing frequency.

### Complexity
Time `O(n)`, space `O(n)`.

### Code
```java
class Solution {
    public int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> freq = new HashMap<>();
        for (int x : nums) freq.merge(x, 1, Integer::sum);
        List<Integer>[] buckets = new List[nums.length + 1];
        for (var e : freq.entrySet()) {
            int f = e.getValue();
            if (buckets[f] == null) buckets[f] = new ArrayList<>();
            buckets[f].add(e.getKey());
        }
        int[] res = new int[k];
        int idx = 0;
        for (int f = nums.length; f > 0 && idx < k; f--) {
            if (buckets[f] == null) continue;
            for (int x : buckets[f]) { if (idx == k) break; res[idx++] = x; }
        }
        return res;
    }
}
```

### Edge cases
- `k` equals the number of distinct values; all equal values.

### Mistakes
- Sorting the whole entry set (`O(n log n)`), fine but not what "better than n log n" asks for.

### Follow-ups
- Top k frequent words with ties broken alphabetically (heap with a two-key comparator).
- Streaming heavy hitters at scale: Count-Min Sketch + heap (see [[hld-real-time-leaderboard]]).

## Kth Largest Element in an Array
level: Medium
lc: 215
leetcode: kth-largest-element-in-an-array
type: problem
time: 20
tags: heap, quickselect, top k
lists: top50, top75
related: top-k-frequent-elements, find-median-from-data-stream

### Quick
Keep a min-heap of size k: its top is the k-th largest (`O(n log k)`). QuickSelect gives `O(n)` average by partitioning around a random pivot and recursing into one side.

### Problem
Return the k-th largest element (in sorted order, not distinct) without fully sorting.

### Example
`[3,2,1,5,6,4], k = 2` → `5`

### Constraints
`1 ≤ k ≤ n ≤ 10⁵`.

### Approach
Min-heap of size k (shown); mention QuickSelect.

### Intuition
1. The heap holds the k largest seen so far; anything smaller than its top can't be in the top k.
2. After the scan, the smallest of the top k is the answer.

### Complexity
Heap: time `O(n log k)`, space `O(k)`. QuickSelect: `O(n)` average, `O(n²)` worst (randomise the pivot).

### Code
```java
class Solution {
    public int findKthLargest(int[] nums, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        for (int x : nums) {
            heap.offer(x);
            if (heap.size() > k) heap.poll();
        }
        return heap.peek();
    }
}
```

### Edge cases
- Duplicates count separately; `k = 1` (max); `k = n` (min).

### Mistakes
- Using a max-heap of all n elements and polling k times: `O(n + k log n)`, acceptable but say why the size-k heap is better for streams.

### Follow-ups
- Implement QuickSelect with Lomuto/Hoare partition; discuss worst case and randomisation.
