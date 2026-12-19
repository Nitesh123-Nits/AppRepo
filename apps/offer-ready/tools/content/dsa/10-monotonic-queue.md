title: Monotonic Queue
blurb: A deque of candidates in sorted order to get the max or min of every sliding window in O(n).
group: Patterns

### Recognise it
- "Maximum/minimum of every window of size k", "shortest subarray with sum ≥ k" (with negatives), DP optimised by a window max.

### Template: window maximum
```java
Deque<Integer> dq = new ArrayDeque<>();          // indices, values decreasing
for (int i = 0; i < n; i++) {
    if (!dq.isEmpty() && dq.peekFirst() <= i - k) dq.pollFirst();   // out of window
    while (!dq.isEmpty() && a[dq.peekLast()] <= a[i]) dq.pollLast(); // can never be max again
    dq.offerLast(i);
    if (i >= k - 1) max = a[dq.peekFirst()];
}
```

## Sliding Window Maximum
level: Hard
lc: 239
leetcode: sliding-window-maximum
type: problem
time: 25
tags: monotonic queue, deque, sliding window
lists: top50, top75
related: daily-temperatures, top-k-frequent-elements

### Quick
Keep a deque of indices whose values are decreasing. Drop the front when it leaves the window and drop from the back any value ≤ the incoming one. The front is always the window max. `O(n)`.

### Problem
Return the maximum of every contiguous window of size `k`.

### Example
`nums = [1,3,-1,-3,5,3,6,7], k = 3` → `[3,3,5,5,6,7]`

### Constraints
`1 ≤ k ≤ n ≤ 10⁵`.

### Approach
Monotonic decreasing deque of indices.

### Intuition
1. A smaller element to the left of a bigger one can never be a future maximum: discard it.
2. The remaining candidates are in decreasing order, so the max is at the front.
3. Indices let us expire elements that slide out.

### Complexity
Time `O(n)`, space `O(k)`.

### Code
```java
class Solution {
    public int[] maxSlidingWindow(int[] nums, int k) {
        int n = nums.length;
        int[] res = new int[n - k + 1];
        Deque<Integer> dq = new ArrayDeque<>();
        for (int i = 0; i < n; i++) {
            if (!dq.isEmpty() && dq.peekFirst() <= i - k) dq.pollFirst();
            while (!dq.isEmpty() && nums[dq.peekLast()] <= nums[i]) dq.pollLast();
            dq.offerLast(i);
            if (i >= k - 1) res[i - k + 1] = nums[dq.peekFirst()];
        }
        return res;
    }
}
```

### Edge cases
- `k = 1` (the array itself); `k = n` (single max); duplicates.

### Mistakes
- A max-heap without lazy deletion returns stale maxima; with lazy deletion it's `O(n log n)`, acceptable but not optimal.

### Follow-ups
- Shortest subarray with sum at least k (deque over prefix sums, LC 862).
