title: Binary Search
blurb: Halve the search space using a monotonic condition: sorted arrays, rotated arrays, boundaries.
group: Patterns

### Recognise it
- Sorted (or rotated sorted) input, "find first/last position", "find peak", `O(log n)` required.
- Any index range where a predicate flips once from false to true.

![Each comparison halves the search space](illus:binary-search)

### Template: first index where `ok(mid)` is true
```java
int lo = 0, hi = n;            // hi = n means "not found"
while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (ok(mid)) hi = mid;     // mid could be the answer
    else lo = mid + 1;         // answer is right of mid
}
return lo;
```

> [!TIP] Use one template everywhere and adapt the predicate. Half-open `[lo, hi)` with `lo < hi` never loops forever because `mid < hi`.

## Search in Rotated Sorted Array
level: Medium
lc: 33
leetcode: search-in-rotated-sorted-array
type: problem
time: 20
tags: array, binary search, rotated
lists: top50, top75
related: find-minimum-in-rotated-sorted-array

### Quick
At each step one half is sorted. Check whether the target lies inside the sorted half's range; if so search there, otherwise search the other half. `O(log n)`.

### Problem
A sorted array of distinct integers was rotated at an unknown pivot. Return the index of `target`, or -1. Must run in `O(log n)`.

### Example
`nums = [4,5,6,7,0,1,2], target = 0` → `4`

### Constraints
`1 ≤ n ≤ 5000`, distinct values.

### Approach
Modified binary search that identifies the sorted half.

### Intuition
1. Compare `nums[lo]` with `nums[mid]`: if `nums[lo] ≤ nums[mid]`, the left half is sorted.
2. In a sorted half, a simple range check tells us if the target is there.
3. Otherwise the target must be in the other half.

### Complexity
Time `O(log n)`, space `O(1)`.

### Code
```java
class Solution {
    public int search(int[] nums, int target) {
        int lo = 0, hi = nums.length - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] == target) return mid;
            if (nums[lo] <= nums[mid]) {
                if (nums[lo] <= target && target < nums[mid]) hi = mid - 1; else lo = mid + 1;
            } else {
                if (nums[mid] < target && target <= nums[hi]) lo = mid + 1; else hi = mid - 1;
            }
        }
        return -1;
    }
}
```

### Edge cases
- Not rotated; single element; target at the pivot.

### Mistakes
- Using `<` instead of `<=` in `nums[lo] <= nums[mid]` (breaks when `lo == mid`).

### Follow-ups
- With duplicates (LC 81): when `nums[lo] == nums[mid] == nums[hi]` you can only shrink both ends, worst case `O(n)`.

## Find Minimum in Rotated Sorted Array
level: Medium
lc: 153
leetcode: find-minimum-in-rotated-sorted-array
type: problem
time: 15
tags: array, binary search, rotated
lists: top50, top75
related: search-in-rotated-sorted-array

### Quick
Compare `nums[mid]` with `nums[hi]`: if bigger, the minimum is to the right of mid; otherwise it's at mid or to the left. `O(log n)`.

### Problem
Return the minimum element of a rotated sorted array of distinct values in `O(log n)`.

### Example
`[3,4,5,1,2]` → `1`

### Constraints
`1 ≤ n ≤ 5000`, distinct.

### Approach
Binary search on the predicate "`nums[i] ≤ nums[last]`", which is false then true.

### Intuition
1. Every element of the right (smaller) segment is `≤ nums[hi]`; every element of the left segment is greater.
2. The minimum is the first index of the right segment.

### Complexity
Time `O(log n)`, space `O(1)`.

### Code
```java
class Solution {
    public int findMin(int[] nums) {
        int lo = 0, hi = nums.length - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] > nums[hi]) lo = mid + 1; else hi = mid;
        }
        return nums[lo];
    }
}
```

### Edge cases
- Not rotated; two elements.

### Mistakes
- Comparing with `nums[lo]` instead of `nums[hi]` (fails for unrotated arrays).

### Follow-ups
- Return the rotation count (the index of the min).
