title: Longest Increasing Subsequence
blurb: O(n²) DP and the O(n log n) patience-sorting "tails" array, plus 2D extensions.
group: Patterns

### Recognise it
- Longest chain where each element beats the previous: increasing subsequence, nested envelopes, box stacking, longest divisible subset.

### Template (n log n)
```java
List<Integer> tails = new ArrayList<>();     // tails[k] = smallest tail of an increasing subsequence of length k+1
for (int x : nums) {
    int i = Collections.binarySearch(tails, x);
    if (i < 0) i = -(i + 1);                 // first index with tails[i] >= x
    if (i == tails.size()) tails.add(x); else tails.set(i, x);
}
return tails.size();
```

## Longest Increasing Subsequence
id: longest-increasing-subsequence-lis
level: Medium
lc: 300
leetcode: longest-increasing-subsequence
type: problem
time: 20
tags: dp, binary search, lis
lists: top50, top75
related: russian-doll-envelopes, longest-common-subsequence

### Quick
Keep `tails[k]` = the smallest possible tail of an increasing subsequence of length k+1. For each number, binary-search the first tail ≥ it and replace it (or append). The length of `tails` is the answer. `O(n log n)`.

### Problem
Return the length of the longest strictly increasing subsequence.

### Example
`[10,9,2,5,3,7,101,18]` → `4` (`2,3,7,18`)

### Constraints
`1 ≤ n ≤ 2500`.

### Approach
`O(n²)` DP (`dp[i] = 1 + max dp[j]` for `j < i, a[j] < a[i]`) is the starting point; patience sorting is the optimisation.

### Intuition
1. A smaller tail for the same length is always at least as useful for extending later.
2. `tails` is sorted, so the position for each number is found by binary search.
3. `tails` is not itself an LIS, only its length is meaningful.

### Complexity
Time `O(n log n)`, space `O(n)`.

### Code
```java
class Solution {
    public int lengthOfLIS(int[] nums) {
        int[] tails = new int[nums.length];
        int size = 0;
        for (int x : nums) {
            int lo = 0, hi = size;
            while (lo < hi) {
                int mid = (lo + hi) >>> 1;
                if (tails[mid] < x) lo = mid + 1; else hi = mid;
            }
            tails[lo] = x;
            if (lo == size) size++;
        }
        return size;
    }
}
```

### Edge cases
- Duplicates (strictly increasing: use "first ≥ x"); decreasing array → 1.

### Mistakes
- Claiming `tails` is the subsequence.

### Follow-ups
- Reconstruct the sequence (store predecessor indices); number of LIS (`O(n²)` DP with counts).

## Russian Doll Envelopes
level: Hard
lc: 354
leetcode: russian-doll-envelopes
type: problem
time: 25
tags: lis, sorting, binary search
related: longest-increasing-subsequence-lis

### Quick
Sort by width ascending and, for equal widths, height **descending**; then the answer is the LIS of heights. The descending tie-break stops same-width envelopes from nesting. `O(n log n)`.

### Problem
An envelope fits into another if both width and height are strictly smaller. Return the max number of nested envelopes.

### Example
`[[5,4],[6,4],[6,7],[2,3]]` → `3`

### Constraints
`1 ≤ n ≤ 10⁵`.

### Approach
Reduce 2D to 1D LIS with a clever sort.

### Intuition
1. After sorting by width, we only need increasing heights.
2. Equal widths can't nest; sorting their heights descending makes an increasing run among them impossible.

### Complexity
Time `O(n log n)`, space `O(n)`.

### Code
```java
class Solution {
    public int maxEnvelopes(int[][] env) {
        Arrays.sort(env, (a, b) -> a[0] != b[0] ? Integer.compare(a[0], b[0]) : Integer.compare(b[1], a[1]));
        int[] tails = new int[env.length];
        int size = 0;
        for (int[] e : env) {
            int lo = 0, hi = size;
            while (lo < hi) {
                int mid = (lo + hi) >>> 1;
                if (tails[mid] < e[1]) lo = mid + 1; else hi = mid;
            }
            tails[lo] = e[1];
            if (lo == size) size++;
        }
        return size;
    }
}
```

### Edge cases
- All same width → 1; duplicates.

### Mistakes
- Ascending tie-break on height (counts same-width envelopes as nested).

### Follow-ups
- 3D box stacking (sort + `O(n²)` DP).
