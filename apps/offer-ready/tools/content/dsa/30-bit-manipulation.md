title: Bit Manipulation
blurb: XOR cancellation, bit counting and masks for compact, constant-space answers.
group: Patterns

### Recognise it
- "Every element appears twice except one", counting set bits, powers of two, subsets as masks, `O(1)` space with integer tricks.

See [[dsa-bits-basics]] for the operator cheat sheet.

## Single Number
level: Easy
lc: 136
leetcode: single-number
type: problem
time: 5
tags: bits, xor
lists: top75
related: missing-number

### Quick
XOR all numbers: pairs cancel (`a ^ a = 0`) and `0 ^ x = x`, leaving the single one. `O(n)` time, `O(1)` space.

### Problem
Every element appears twice except one. Find it with linear time and constant space.

### Example
`[4,1,2,1,2]` → `4`

### Constraints
`1 ≤ n ≤ 3·10⁴`.

### Approach
XOR fold.

### Intuition
1. XOR is commutative and associative, so order doesn't matter and pairs cancel.

### Complexity
Time `O(n)`, space `O(1)`.

### Code
```java
class Solution {
    public int singleNumber(int[] nums) {
        int x = 0;
        for (int v : nums) x ^= v;
        return x;
    }
}
```

### Edge cases
- Single element; negative numbers.

### Mistakes
- Using a `HashSet` (violates the space constraint).

### Follow-ups
- Every other element appears three times: count bits modulo 3 per position.
- Two singles: XOR all, split by the lowest set bit `x & -x`, XOR each group.

## Counting Bits
level: Easy
lc: 338
leetcode: counting-bits
type: problem
time: 10
tags: bits, dp
lists: top75
related: single-number

### Quick
`bits[i] = bits[i >> 1] + (i & 1)`: dropping the last bit gives a smaller number already computed. `O(n)`.

### Problem
Return an array where `ans[i]` is the number of 1 bits in `i`, for `0 ≤ i ≤ n`.

### Example
`n = 5` → `[0,1,1,2,1,2]`

### Constraints
`0 ≤ n ≤ 10⁵`.

### Approach
DP over the binary representation.

### Intuition
1. `i >> 1` has the same bits as `i` except the last one.

### Complexity
Time `O(n)`, space `O(n)` output.

### Code
```java
class Solution {
    public int[] countBits(int n) {
        int[] bits = new int[n + 1];
        for (int i = 1; i <= n; i++) bits[i] = bits[i >> 1] + (i & 1);
        return bits;
    }
}
```

### Edge cases
- `n = 0` → `[0]`.

### Mistakes
- Calling `Integer.bitCount` for each i is fine but misses the `O(n)` DP the interviewer wants.

### Follow-ups
- Alternative recurrence `bits[i] = bits[i & (i − 1)] + 1`; Hamming distance (`bitCount(x ^ y)`).
