title: Binary Search on Answer
blurb: Search the range of possible answers when checking a candidate is easy but finding it directly is not.
group: Patterns

### Recognise it
- "Minimum capacity / speed / time / largest minimum distance such that a plan is feasible."
- Feasibility is **monotonic**: if speed `x` works, any speed `> x` works too.
- Constraints with huge value ranges (10⁹) but a linear-time check.

### Template
```java
long lo = minPossible, hi = maxPossible;
while (lo < hi) {
    long mid = lo + (hi - lo) / 2;
    if (feasible(mid)) hi = mid;   // try smaller
    else lo = mid + 1;
}
return lo;
```

> [!INTERVIEW] Say the three parts explicitly: the answer range, the feasibility check and its complexity, and why feasibility is monotonic. Total cost = `O(check · log(range))`.

## Koko Eating Bananas
level: Medium
lc: 875
leetcode: koko-eating-bananas
type: problem
time: 20
tags: binary search on answer, array
lists: top50, top75
related: capacity-to-ship-packages-within-d-days

### Quick
Binary search the eating speed `k` in `[1, max(piles)]`; a speed is feasible if `Σ ceil(pile / k) ≤ h`. `O(n log max)`.

### Problem
Koko has `h` hours to eat all piles; each hour she eats up to `k` bananas from one pile. Return the minimum integer `k` that lets her finish.

### Example
`piles = [3,6,7,11], h = 8` → `4`

### Constraints
`1 ≤ n ≤ 10⁴`, `n ≤ h ≤ 10⁹`, `1 ≤ piles[i] ≤ 10⁹`.

### Approach
Binary search on speed with a linear feasibility check.

### Intuition
1. At speed `max(piles)` she always finishes in n hours ≤ h; speed 1 is the slowest.
2. Higher speed never takes more hours → monotonic.
3. Find the first feasible speed.

### Complexity
Time `O(n log M)` with `M = max(piles)`, space `O(1)`.

### Code
```java
class Solution {
    public int minEatingSpeed(int[] piles, int h) {
        int lo = 1, hi = 0;
        for (int p : piles) hi = Math.max(hi, p);
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            long hours = 0;
            for (int p : piles) hours += (p + mid - 1) / mid;
            if (hours <= h) hi = mid; else lo = mid + 1;
        }
        return lo;
    }
}
```

### Edge cases
- `h == n` → answer is the max pile; huge piles → `long` for the hour sum.

### Mistakes
- `int` overflow when summing hours.
- Floating-point `Math.ceil` instead of integer `(p + k - 1) / k`.

### Follow-ups
- Minimum days to make m bouquets; split array largest sum (same pattern).

## Capacity To Ship Packages Within D Days
level: Medium
lc: 1011
leetcode: capacity-to-ship-packages-within-d-days
type: problem
time: 20
tags: binary search on answer, greedy
related: koko-eating-bananas

### Quick
Binary search the capacity in `[max(weights), sum(weights)]`; check feasibility by greedily filling days in order. `O(n log sum)`.

### Problem
Packages must be shipped in the given order within `days` days. Return the least ship capacity that makes it possible.

### Example
`weights = [1..10], days = 5` → `15`

### Constraints
`1 ≤ days ≤ n ≤ 5·10⁴`, `1 ≤ w ≤ 500`.

### Approach
Answer-space binary search with a greedy day counter.

### Intuition
1. Capacity below the heaviest package is impossible; capacity = total weight ships in one day.
2. For a capacity, greedily pack each day until the next package doesn't fit: this minimises the number of days.
3. More capacity never needs more days → monotonic.

### Complexity
Time `O(n log(sum))`, space `O(1)`.

### Code
```java
class Solution {
    public int shipWithinDays(int[] weights, int days) {
        int lo = 0, hi = 0;
        for (int w : weights) { lo = Math.max(lo, w); hi += w; }
        while (lo < hi) {
            int cap = lo + (hi - lo) / 2;
            int need = 1, load = 0;
            for (int w : weights) {
                if (load + w > cap) { need++; load = 0; }
                load += w;
            }
            if (need <= days) hi = cap; else lo = cap + 1;
        }
        return lo;
    }
}
```

### Edge cases
- `days == n` → max weight; `days == 1` → total.

### Mistakes
- Starting `lo` at 1 and then failing the greedy check on a package heavier than the capacity.

### Follow-ups
- Split Array Largest Sum (identical check), Aggressive Cows / Magnetic Force (maximise the minimum distance).
