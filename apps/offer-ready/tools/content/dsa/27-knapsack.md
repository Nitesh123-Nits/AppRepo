title: Knapsack Patterns
blurb: Choose items under a capacity: 0/1 (each once, iterate capacity downward) and unbounded (reuse, iterate upward).
group: Patterns

### Recognise it
- "Can a subset reach sum S?", "number of ways to reach a target with + and −", "max value within weight W".
- n × target fits in memory (≈ 10⁷ cells).

### Template (0/1, boolean)
```java
boolean[] dp = new boolean[S + 1];
dp[0] = true;
for (int x : nums)
    for (int s = S; s >= x; s--)        // downward: each item used at most once
        dp[s] |= dp[s - x];
```

> [!KEY] Iterating capacity **downward** makes a 1D array behave like 0/1 knapsack; **upward** allows reuse (unbounded, e.g. coin change).

## Partition Equal Subset Sum
level: Medium
lc: 416
leetcode: partition-equal-subset-sum
type: problem
time: 20
tags: dp, knapsack, subset sum
lists: top50, top75
related: target-sum, coin-change

### Quick
If the total is odd → false. Otherwise it's subset-sum to `total / 2`: 0/1 knapsack on a boolean array iterated downward. `O(n·S)`.

### Problem
Return whether the array can be split into two subsets with equal sums.

### Example
`[1,5,11,5]` → `true` (`[1,5,5]` and `[11]`)

### Constraints
`1 ≤ n ≤ 200`, `1 ≤ nums[i] ≤ 100`.

### Approach
Subset-sum DP.

### Intuition
1. Equal halves ⇔ some subset sums to half the total.
2. `dp[s]` = some subset of the items seen so far sums to s.

### Complexity
Time `O(n·S)`, space `O(S)` with `S = total/2`.

### Code
```java
class Solution {
    public boolean canPartition(int[] nums) {
        int total = 0;
        for (int x : nums) total += x;
        if (total % 2 == 1) return false;
        int target = total / 2;
        boolean[] dp = new boolean[target + 1];
        dp[0] = true;
        for (int x : nums)
            for (int s = target; s >= x; s--) dp[s] |= dp[s - x];
        return dp[target];
    }
}
```

### Edge cases
- Single element; an element larger than half (immediately false).

### Mistakes
- Iterating upward (reuses an item multiple times).

### Follow-ups
- Use a `BitSet` shift-or for a fast implementation; partition into k equal subsets (backtracking with pruning).

## Target Sum
level: Medium
lc: 494
leetcode: target-sum
type: problem
time: 25
tags: dp, knapsack, counting
related: partition-equal-subset-sum

### Quick
Assigning + to set P and − to set N: `P − N = target` and `P + N = total` → `P = (total + target) / 2`. Count subsets summing to P with 0/1 knapsack counting. `O(n·P)`.

### Problem
Put `+` or `−` before each number; count expressions that evaluate to `target`.

### Example
`nums = [1,1,1,1,1], target = 3` → `5`

### Constraints
`1 ≤ n ≤ 20`, `0 ≤ nums[i] ≤ 1000`, `|target| ≤ 1000`.

### Approach
Algebraic reduction to subset-count.

### Intuition
1. The sign problem is equivalent to choosing the positive subset.
2. Invalid when `total + target` is odd or `|target| > total`.

### Complexity
Time `O(n·P)`, space `O(P)`.

### Code
```java
class Solution {
    public int findTargetSumWays(int[] nums, int target) {
        int total = 0;
        for (int x : nums) total += x;
        if (Math.abs(target) > total || (total + target) % 2 != 0) return 0;
        int p = (total + target) / 2;
        int[] dp = new int[p + 1];
        dp[0] = 1;
        for (int x : nums)
            for (int s = p; s >= x; s--) dp[s] += dp[s - x];
        return dp[p];
    }
}
```

### Edge cases
- Zeros in the input double the count (handled naturally: `s >= 0` includes x = 0); negative target.

### Mistakes
- Brute-force `2ⁿ` recursion is fine for n = 20 but say why DP scales better.

### Follow-ups
- Last Stone Weight II (minimise `|P − N|`, same reduction).
