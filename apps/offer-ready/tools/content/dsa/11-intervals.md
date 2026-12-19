title: Intervals
blurb: Sort by start or end, then sweep: overlaps, insertions, removals and room counting.
group: Patterns

### Recognise it
- Input is `[start, end]` pairs: meetings, bookings, ranges.
- Overlap test: `a.start < b.end && b.start < a.end` (adjust `<`/`≤` for closed intervals).
- Sorting by **start** for merging, by **end** for "max non-overlapping"; a min-heap of end times for "rooms needed".

> [!TIP] When intervals are points in time, a sweep line (`+1` at start, `−1` at end, sorted) answers "max concurrent" without a heap.

## Insert Interval
level: Medium
lc: 57
leetcode: insert-interval
type: problem
time: 20
tags: intervals, array
lists: top50, top75
related: merge-intervals

### Quick
Three phases in one pass: copy intervals ending before the new one, merge everything overlapping into the new interval, copy the rest. `O(n)`.

### Problem
Given sorted, non-overlapping intervals and a new interval, insert it and merge if necessary.

### Example
`[[1,3],[6,9]]`, new `[2,5]` → `[[1,5],[6,9]]`

### Constraints
`0 ≤ n ≤ 10⁴`, intervals sorted by start.

### Approach
Linear scan exploiting the sorted, disjoint input.

### Intuition
1. Intervals with `end < newStart` are entirely before: keep.
2. Intervals with `start ≤ newEnd` overlap: extend the new interval's bounds.
3. The rest are after: keep.

### Complexity
Time `O(n)`, space `O(n)` for the output.

### Code
```java
class Solution {
    public int[][] insert(int[][] intervals, int[] add) {
        List<int[]> res = new ArrayList<>();
        int i = 0, n = intervals.length;
        while (i < n && intervals[i][1] < add[0]) res.add(intervals[i++]);
        int s = add[0], e = add[1];
        while (i < n && intervals[i][0] <= e) {
            s = Math.min(s, intervals[i][0]);
            e = Math.max(e, intervals[i][1]);
            i++;
        }
        res.add(new int[]{s, e});
        while (i < n) res.add(intervals[i++]);
        return res.toArray(new int[0][]);
    }
}
```

### Edge cases
- Empty list; new interval before all or after all; touching endpoints (`[1,2]` and `[2,3]` merge).

### Mistakes
- Re-sorting and running full merge: correct but `O(n log n)`.

### Follow-ups
- Remove an interval from a set of intervals; calendar booking with a `TreeMap` (floor/ceiling).

## Non-overlapping Intervals
level: Medium
lc: 435
leetcode: non-overlapping-intervals
type: problem
time: 20
tags: intervals, greedy, sorting
lists: top75
related: meeting-rooms-ii, merge-intervals

### Quick
Sort by end time; greedily keep each interval that starts at or after the last kept end; everything else must be removed. Answer = `n − kept`. `O(n log n)`.

### Problem
Return the minimum number of intervals to remove so the rest don't overlap (touching at endpoints is fine).

### Example
`[[1,2],[2,3],[3,4],[1,3]]` → `1`

### Constraints
`1 ≤ n ≤ 10⁵`.

### Approach
Activity selection greedy.

### Intuition
1. Keeping the interval that ends earliest leaves the most room for the rest (exchange argument).
2. Maximising kept intervals minimises removals.

### Complexity
Time `O(n log n)`, space `O(log n)` for sorting.

### Code
```java
class Solution {
    public int eraseOverlapIntervals(int[][] intervals) {
        Arrays.sort(intervals, Comparator.comparingInt(a -> a[1]));
        int kept = 0, end = Integer.MIN_VALUE;
        for (int[] in : intervals) {
            if (in[0] >= end) { kept++; end = in[1]; }
        }
        return intervals.length - kept;
    }
}
```

### Edge cases
- All identical intervals; already disjoint → 0.

### Mistakes
- Sorting by start and keeping the first: fails when a long early interval blocks several short ones.

### Follow-ups
- Minimum arrows to burst balloons (same greedy, closed intervals).

## Meeting Rooms II
level: Medium
lc: 253
leetcode: meeting-rooms-ii
premium: yes
type: problem
time: 20
tags: intervals, heap, sweep line
lists: top50, top75
related: non-overlapping-intervals, merge-intervals

### Quick
Sort by start; keep a min-heap of end times of rooms in use. Before adding a meeting, free the room whose end ≤ its start. The heap's max size is the answer. `O(n log n)`.

### Problem
Given meeting intervals, return the minimum number of conference rooms required.

### Example
`[[0,30],[5,10],[15,20]]` → `2`

### Constraints
`1 ≤ n ≤ 10⁴`.

### Approach
Greedy room reuse with a min-heap (or a two-array sweep of sorted starts and ends).

### Intuition
1. Process meetings in start order.
2. The room that frees up earliest is the only one worth checking.
3. If it isn't free, we need a new room.

### Complexity
Time `O(n log n)`, space `O(n)`.

### Code
```java
class Solution {
    public int minMeetingRooms(int[][] intervals) {
        Arrays.sort(intervals, Comparator.comparingInt(a -> a[0]));
        PriorityQueue<Integer> ends = new PriorityQueue<>();
        for (int[] m : intervals) {
            if (!ends.isEmpty() && ends.peek() <= m[0]) ends.poll();
            ends.offer(m[1]);
        }
        return ends.size();
    }
}
```

### Edge cases
- Back-to-back meetings (`end == start`) can share a room.

### Mistakes
- Popping all finished rooms is fine but unnecessary; popping zero when one is free over-counts.

### Follow-ups
- Return which room each meeting gets (heap of `[end, roomId]` plus a free-room heap: LC 2402).
- See the LLD version: [[lld-meeting-room-booking]].
