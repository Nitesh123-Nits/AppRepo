title: Prefix Sum
blurb: Precompute running totals so any range sum costs O(1); combine with a hash map to count subarrays.
group: Patterns

### Recognise it
- Many range-sum queries; subarray sums equal to / divisible by k; negative numbers rule out sliding window.
- "Product except self" and 2D region sums are the same idea.

![Precompute once, answer range sums in O(1)](illus:prefix-sum)

### Template
```java
// prefix[i] = sum of a[0..i-1]; sum(l..r) = prefix[r+1] - prefix[l]
Map<Integer, Integer> seen = new HashMap<>();
seen.put(0, 1);                 // empty prefix
int sum = 0, count = 0;
for (int x : a) {
    sum += x;
    count += seen.getOrDefault(sum - k, 0);
    seen.merge(sum, 1, Integer::sum);
}
```

> [!KEY] "Subarray ending here sums to k" ⇔ "some earlier prefix equals `sum − k`".

## Subarray Sum Equals K
level: Medium
lc: 560
leetcode: subarray-sum-equals-k
type: problem
time: 20
tags: prefix sum, hashing, subarray
lists: top50, top75
related: product-of-array-except-self, two-sum

### Quick
Keep a running sum and a map of how many times each prefix sum has occurred; at each index add `count[sum − k]`. Seed the map with `{0: 1}`. `O(n)`.

### Problem
Return the number of contiguous subarrays whose sum equals `k`. Values may be negative.

### Example
`nums = [1,1,1], k = 2` → `2`

### Constraints
`1 ≤ n ≤ 2·10⁴`, `-1000 ≤ nums[i] ≤ 1000`, `-10⁷ ≤ k ≤ 10⁷`.

### Approach
Prefix sums + hash map counting (Two Sum on prefixes).

### Intuition
1. `sum(i+1..j) = prefix[j] − prefix[i]`.
2. We want `prefix[i] = prefix[j] − k` for earlier i.
3. A map of prefix counts answers that in `O(1)`.

### Complexity
Time `O(n)`, space `O(n)`.

### Code
```java
class Solution {
    public int subarraySum(int[] nums, int k) {
        Map<Integer, Integer> seen = new HashMap<>();
        seen.put(0, 1);
        int sum = 0, count = 0;
        for (int x : nums) {
            sum += x;
            count += seen.getOrDefault(sum - k, 0);
            seen.merge(sum, 1, Integer::sum);
        }
        return count;
    }
}
```

### Edge cases
- `k = 0` with zeros in the array; negative numbers; the whole array.

### Mistakes
- Using a sliding window (fails with negatives).
- Forgetting the `{0: 1}` seed (misses subarrays starting at index 0).

### Follow-ups
- Subarray sum divisible by k (map of `((sum % k) + k) % k`).
- Longest subarray with sum k (store first index of each prefix).

## Product of Array Except Self
level: Medium
lc: 238
leetcode: product-of-array-except-self
type: problem
time: 15
tags: prefix product, array
lists: top50, top75
related: subarray-sum-equals-k

### Quick
Answer[i] = product of everything left of i × product of everything right of i. Fill left products in the output array, then multiply by a running right product in a reverse pass. No division, `O(1)` extra space.

### Problem
Return an array where each element is the product of all other elements, in `O(n)` without division.

### Example
`[1,2,3,4]` → `[24,12,8,6]`

### Constraints
`2 ≤ n ≤ 10⁵`; products fit in 32 bits.

### Approach
Prefix and suffix products, the suffix kept in one variable.

### Intuition
1. First pass: `res[i]` = product of `nums[0..i-1]`.
2. Second pass from the right: keep `right` = product of `nums[i+1..]`, multiply into `res[i]`.

### Complexity
Time `O(n)`, space `O(1)` extra (output excluded).

### Code
```java
class Solution {
    public int[] productExceptSelf(int[] nums) {
        int n = nums.length;
        int[] res = new int[n];
        res[0] = 1;
        for (int i = 1; i < n; i++) res[i] = res[i - 1] * nums[i - 1];
        int right = 1;
        for (int i = n - 1; i >= 0; i--) { res[i] *= right; right *= nums[i]; }
        return res;
    }
}
```

### Edge cases
- One zero (only that index is non-zero); two zeros (all zero).

### Mistakes
- Using division: fails with zeros and is explicitly disallowed.

### Follow-ups
- 2D prefix sums for submatrix queries (`sum = P[r2][c2] − P[r1][c2] − P[r2][c1] + P[r1][c1]`).
