title: Merge Intervals
blurb: Sort by start and fold overlapping intervals into the last merged one.
group: Patterns

![Sort by start, then merge overlaps in one pass](illus:intervals)

### Template
```java
Arrays.sort(iv, Comparator.comparingInt(a -> a[0]));
List<int[]> out = new ArrayList<>();
for (int[] cur : iv) {
    if (out.isEmpty() || out.get(out.size() - 1)[1] < cur[0]) out.add(cur);
    else out.get(out.size() - 1)[1] = Math.max(out.get(out.size() - 1)[1], cur[1]);
}
```

> [!KEY] After sorting by start, an interval can only overlap the **last** merged interval, so one comparison per interval is enough.

## Merge Intervals
level: Medium
lc: 56
leetcode: merge-intervals
type: problem
time: 15
tags: intervals, sorting
lists: top50, top75
related: insert-interval, meeting-rooms-ii

### Quick
Sort by start; if the current interval starts after the last merged end, append it; otherwise extend the last end to `max(lastEnd, curEnd)`. `O(n log n)`.

### Problem
Merge all overlapping intervals and return the non-overlapping result.

### Example
`[[1,3],[2,6],[8,10],[15,18]]` → `[[1,6],[8,10],[15,18]]`

### Constraints
`1 ≤ n ≤ 10⁴`.

### Approach
Sort then a single fold.

### Intuition
1. Sorted by start, overlaps are contiguous.
2. Keep extending the current block until a gap appears.
3. Use `max` for the end because an earlier interval may fully contain later ones.

### Complexity
Time `O(n log n)`, space `O(n)` output.

### Code
```java
class Solution {
    public int[][] merge(int[][] intervals) {
        Arrays.sort(intervals, Comparator.comparingInt(a -> a[0]));
        List<int[]> out = new ArrayList<>();
        for (int[] cur : intervals) {
            if (out.isEmpty() || out.get(out.size() - 1)[1] < cur[0]) out.add(cur);
            else out.get(out.size() - 1)[1] = Math.max(out.get(out.size() - 1)[1], cur[1]);
        }
        return out.toArray(new int[0][]);
    }
}
```

### Edge cases
- Nested intervals (`[1,10],[2,3]`); touching intervals merge; single interval.

### Mistakes
- Setting the end to `cur[1]` instead of the max.
- Comparator `(a, b) -> a[0] - b[0]` can overflow with extreme values; prefer `comparingInt`.

### Follow-ups
- Intervals arrive as a stream: keep a `TreeMap<start, end>` and merge neighbours on insert (`O(log n)`).
- Employee free time (merge all schedules, then report gaps).
