title: Heap-based Problems
blurb: Two heaps for medians, heaps for greedy scheduling and simulation.
group: Patterns

### Recognise it
- Repeatedly need the current min/max while elements are added (and maybe removed).
- Running median → two heaps. Scheduling with cooldowns or deadlines → greedy with a max-heap.

> [!TIP] For "remove arbitrary element" use lazy deletion: keep a map of pending deletions and skip them when they surface at the top.

![The smallest element is always at the root](illus:heap)

## Find Median from Data Stream
level: Hard
lc: 295
leetcode: find-median-from-data-stream
type: problem
time: 25
tags: heap, two heaps, design, streaming
lists: top50, top75
related: kth-largest-element-in-an-array, sliding-window-maximum

### Quick
Max-heap for the lower half, min-heap for the upper half; keep sizes equal or the lower one bigger by one. Median is the max-heap top or the average of both tops. `addNum` `O(log n)`, `findMedian` `O(1)`.

### Problem
Design `addNum(int)` and `findMedian()` over a stream of integers.

### Example
`add 1, add 2 → 1.5; add 3 → 2.0`

### Constraints
Up to `5·10⁴` calls; values in `[-10⁵, 10⁵]`.

### Approach
Two balanced heaps.

### Intuition
1. The median splits the data into a lower and an upper half.
2. Push each number into the lower heap, then move the lower heap's max to the upper heap (keeps order), then rebalance sizes.

### Complexity
`addNum` `O(log n)`, `findMedian` `O(1)`, space `O(n)`.

### Code
```java
class MedianFinder {
    private final PriorityQueue<Integer> low = new PriorityQueue<>(Comparator.reverseOrder());
    private final PriorityQueue<Integer> high = new PriorityQueue<>();

    public void addNum(int num) {
        low.offer(num);
        high.offer(low.poll());
        if (high.size() > low.size()) low.offer(high.poll());
    }
    public double findMedian() {
        return low.size() > high.size() ? low.peek() : (low.peek() + (long) high.peek()) / 2.0;
    }
}
```

### Edge cases
- Even vs odd count; negative values; overflow when adding two tops (use `long`).

### Mistakes
- Not routing every insert through both heaps, which breaks the "all of low ≤ all of high" invariant.

### Follow-ups
- All values in `[0, 100]`: counting array, `O(100)` median.
- Median of a sliding window: two heaps with lazy deletion, or two `TreeMap`s.

## Task Scheduler
level: Medium
lc: 621
leetcode: task-scheduler
type: problem
time: 20
tags: greedy, heap, counting
lists: top75
related: top-k-frequent-elements

### Quick
The most frequent task dictates the frame: `(maxFreq − 1) × (n + 1) + countOfTasksWithMaxFreq`; the answer is the max of that and the number of tasks. `O(N)`.

### Problem
Tasks (letters) take one unit each; identical tasks need `n` units of cooldown between them. Return the minimum units to finish all tasks (idling allowed).

### Example
`tasks = [A,A,A,B,B,B], n = 2` → `8` (`A B idle A B idle A B`)

### Constraints
`1 ≤ tasks ≤ 10⁴`, `0 ≤ n ≤ 100`.

### Approach
Counting formula (the heap simulation is the alternative to mention).

### Intuition
1. Lay the most frequent task out with gaps of n: `maxFreq − 1` full blocks of size `n + 1`, plus a final partial block.
2. Other tasks fill the gaps; tasks tied at `maxFreq` extend the last block.
3. If there are more tasks than slots, no idling is needed: the answer is the task count.

### Complexity
Time `O(N)`, space `O(26)`.

### Code
```java
class Solution {
    public int leastInterval(char[] tasks, int n) {
        int[] cnt = new int[26];
        for (char t : tasks) cnt[t - 'A']++;
        int max = 0, maxCount = 0;
        for (int c : cnt) {
            if (c > max) { max = c; maxCount = 1; }
            else if (c == max) maxCount++;
        }
        return Math.max(tasks.length, (max - 1) * (n + 1) + maxCount);
    }
}
```

### Edge cases
- `n = 0` → number of tasks; one task type.

### Mistakes
- Forgetting the `max(tasks.length, …)` case when there are many distinct tasks.

### Follow-ups
- Return an actual schedule: max-heap of counts + a cooldown queue of `(count, readyTime)`.
