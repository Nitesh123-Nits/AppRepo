title: Cyclic Sort
blurb: When values are in the range 1..n (or 0..n), put each value at its own index in O(n) and O(1) space.
group: Patterns

### Recognise it
- Array of length n containing numbers from `1..n` or `0..n`: find missing, duplicate, or first missing positive.
- `O(1)` extra space is required, which rules out a set.

### Template
```java
int i = 0;
while (i < n) {
    int j = a[i] - 1;                                  // where a[i] belongs
    if (a[i] > 0 && a[i] <= n && a[i] != a[j]) swap(a, i, j);
    else i++;
}
// now the first index with a[i] != i + 1 tells you what's missing
```

## Missing Number
level: Easy
lc: 268
leetcode: missing-number
type: problem
time: 10
tags: array, math, xor, cyclic sort
lists: top75
related: first-missing-positive, single-number

### Quick
The values are `0..n` with one missing: XOR all indices `0..n` with all values (pairs cancel), or use `n(n+1)/2 − sum`. `O(n)` time, `O(1)` space.

### Problem
Given `n` distinct numbers from `[0, n]`, return the one missing.

### Example
`[3,0,1]` → `2`

### Constraints
`1 ≤ n ≤ 10⁴`.

### Approach
XOR cancellation (no overflow risk) — cyclic sort also works.

### Intuition
1. XOR of every index `0..n` and every value leaves exactly the number that appears once: the missing one.

### Complexity
Time `O(n)`, space `O(1)`.

### Code
```java
class Solution {
    public int missingNumber(int[] nums) {
        int x = nums.length;
        for (int i = 0; i < nums.length; i++) x ^= i ^ nums[i];
        return x;
    }
}
```

### Edge cases
- Missing 0 or missing n.

### Mistakes
- Sum formula with `int` overflow for large n (fine here, but mention `long`).

### Follow-ups
- Find all numbers disappeared in an array (cyclic sort or sign marking).

## First Missing Positive
level: Hard
lc: 41
leetcode: first-missing-positive
type: problem
time: 25
tags: array, cyclic sort, in-place
related: missing-number

### Quick
The answer is in `1..n+1`. Cyclic-sort every value `v` in `1..n` to index `v − 1`, ignoring others; the first index `i` with `a[i] != i + 1` gives `i + 1`. `O(n)` time, `O(1)` space.

### Problem
Return the smallest positive integer missing from an unsorted array, in `O(n)` time and `O(1)` extra space.

### Example
`[3,4,-1,1]` → `2`; `[7,8,9]` → `1`

### Constraints
`1 ≤ n ≤ 10⁵`, any 32-bit values.

### Approach
Place values at their "home" index by swapping.

### Intuition
1. With n slots, at most values `1..n` can be present, so the answer is ≤ n + 1.
2. Swapping each in-range value home takes at most n swaps in total (each swap fixes one value).
3. Scan for the first slot that isn't home.

### Complexity
Time `O(n)`, space `O(1)`.

### Code
```java
class Solution {
    public int firstMissingPositive(int[] a) {
        int n = a.length;
        for (int i = 0; i < n; i++) {
            while (a[i] > 0 && a[i] <= n && a[a[i] - 1] != a[i]) {
                int j = a[i] - 1;
                int t = a[i]; a[i] = a[j]; a[j] = t;
            }
        }
        for (int i = 0; i < n; i++) if (a[i] != i + 1) return i + 1;
        return n + 1;
    }
}
```

### Edge cases
- Duplicates (the `a[a[i]-1] != a[i]` check prevents infinite swaps); all negatives; `1..n` present → `n + 1`.

### Mistakes
- Sorting (`O(n log n)`) or a `HashSet` (`O(n)` space) when the constraints forbid them.

### Follow-ups
- Why is it `O(n)` despite the nested `while`? (Each swap places one value permanently.)
