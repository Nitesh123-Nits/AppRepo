title: Two Pointers
blurb: Two indices moving toward each other or in the same direction over a sorted array or string.
group: Patterns

### Recognise it
- Sorted array (or you can sort it) and you need a pair/triplet meeting a condition.
- Palindromes, reversing in place, partitioning (Dutch flag), removing duplicates in place.
- Brute force is `O(n²)` over pairs and moving one end clearly improves or worsens the condition.

![Two pointers on a sorted array](illus:two-pointers)

### Template
```java
int lo = 0, hi = n - 1;
while (lo < hi) {
    int sum = a[lo] + a[hi];
    if (sum == target) { /* record */ lo++; hi--; }
    else if (sum < target) lo++;   // need bigger
    else hi--;                     // need smaller
}
```

> [!KEY] Each step discards a whole row/column of the pair matrix, which is why `O(n²)` pairs collapse to `O(n)` moves.

## Two Sum II - Input Array Is Sorted
level: Medium
lc: 167
leetcode: two-sum-ii-input-array-is-sorted
type: problem
time: 15
tags: array, two pointers, sorted
lists: top75
related: two-sum, 3sum

### Quick
Start one pointer at each end; if the sum is too small move the left pointer right, if too big move the right pointer left. `O(n)` time, `O(1)` space.

### Problem
Given a 1-indexed array of integers sorted in non-decreasing order, return the indices of the two numbers that add up to `target`. Exactly one solution exists; you may not use the same element twice and must use constant extra space.

### Example
`numbers = [2,7,11,15], target = 9` → `[1,2]`

### Constraints
`2 ≤ n ≤ 3·10⁴`, values and target in `[-1000, 1000]`, exactly one answer.

### Approach
Converging two pointers. Sortedness tells us which pointer to move.

### Intuition
1. Sum of the two ends is the largest possible with the smallest element.
2. If that sum is still too small, the smallest element can't be part of any answer: drop it (`lo++`).
3. Symmetrically, if the sum is too big, drop the largest (`hi--`).
4. Each step eliminates one candidate, so we finish in at most n steps.

### Complexity
Time `O(n)`, space `O(1)`.

### Code
```java
class Solution {
    public int[] twoSum(int[] numbers, int target) {
        int lo = 0, hi = numbers.length - 1;
        while (lo < hi) {
            int sum = numbers[lo] + numbers[hi];
            if (sum == target) return new int[]{lo + 1, hi + 1};
            if (sum < target) lo++; else hi--;
        }
        return new int[]{-1, -1};
    }
}
```

### Edge cases
- Negative numbers and duplicates (e.g. `[0,0,3,4]`, target 0).
- Answer at the extreme ends.

### Mistakes
- Returning 0-based indices.
- Using a HashMap: works but violates the constant-space requirement.

### Follow-ups
- Unsorted input? (Hash map, [[two-sum]].)
- Count all pairs below a target? (When `sum < target`, all pairs `(lo, lo+1..hi)` qualify: add `hi - lo`.)

## 3Sum
level: Medium
lc: 15
leetcode: 3sum
type: problem
time: 25
tags: array, two pointers, sorting, duplicates
lists: top50, top75
related: two-sum-ii-input-array-is-sorted, two-sum

### Quick
Sort, fix the first element, run two-pointer Two Sum on the rest for `-nums[i]`, skipping duplicates at every level. `O(n²)` time.

### Problem
Return all unique triplets `[a, b, c]` from the array such that `a + b + c = 0`. The result must not contain duplicate triplets.

### Example
`nums = [-1,0,1,2,-1,-4]` → `[[-1,-1,2],[-1,0,1]]`

### Constraints
`3 ≤ n ≤ 3000`, values in `[-10⁵, 10⁵]`.

### Approach
Sorting makes both the two-pointer scan and duplicate skipping easy.

### Intuition
1. Sort so equal values are adjacent and two pointers work.
2. For each index `i` (skip if `nums[i] == nums[i-1]`), find pairs in `i+1..n-1` summing to `-nums[i]`.
3. After recording a pair, advance both pointers past equal values.
4. Early exit when `nums[i] > 0`: nothing after it can sum to zero.

### Complexity
Time `O(n²)` (sort `O(n log n)` is dominated), space `O(1)` extra beyond the output (sort uses `O(log n)`).

### Code
```java
class Solution {
    public List<List<Integer>> threeSum(int[] nums) {
        Arrays.sort(nums);
        List<List<Integer>> res = new ArrayList<>();
        for (int i = 0; i < nums.length - 2 && nums[i] <= 0; i++) {
            if (i > 0 && nums[i] == nums[i - 1]) continue;
            int lo = i + 1, hi = nums.length - 1;
            while (lo < hi) {
                int sum = nums[i] + nums[lo] + nums[hi];
                if (sum == 0) {
                    res.add(List.of(nums[i], nums[lo], nums[hi]));
                    while (lo < hi && nums[lo] == nums[lo + 1]) lo++;
                    while (lo < hi && nums[hi] == nums[hi - 1]) hi--;
                    lo++; hi--;
                } else if (sum < 0) lo++;
                else hi--;
            }
        }
        return res;
    }
}
```

### Edge cases
- All zeros `[0,0,0,0]` → one triplet.
- No solution.
- Many duplicates of negative numbers.

### Mistakes
- Using a `Set<List<Integer>>` to dedupe: works but hides the reasoning and costs memory.
- Skipping duplicates of `i` by comparing with `i + 1` (drops valid triplets like `[-1,-1,2]`).

### Follow-ups
- 3Sum Closest, 4Sum (add another loop, `O(n³)`), k-Sum recursion.

## Container With Most Water
level: Medium
lc: 11
leetcode: container-with-most-water
type: problem
time: 15
tags: array, two pointers, greedy
lists: top50, top75
related: largest-rectangle-in-histogram

### Quick
Start at both ends; area = `min(h[l], h[r]) * (r - l)`; always move the shorter line inward, because moving the taller one can never increase the area.

### Problem
Given heights of n vertical lines, find two lines that together with the x-axis form a container holding the most water. Return the max area.

### Example
`height = [1,8,6,2,5,4,8,3,7]` → `49`

### Constraints
`2 ≤ n ≤ 10⁵`, `0 ≤ height[i] ≤ 10⁴`.

### Approach
Converging pointers with a greedy discard argument.

### Intuition
1. The widest container is the two ends.
2. The area is limited by the shorter side.
3. Any container using the shorter side with a closer partner is narrower and no taller, so it can't win: discard the shorter side.
4. Repeat until pointers meet, tracking the max.

### Complexity
Time `O(n)`, space `O(1)`.

### Code
```java
class Solution {
    public int maxArea(int[] height) {
        int lo = 0, hi = height.length - 1, best = 0;
        while (lo < hi) {
            int h = Math.min(height[lo], height[hi]);
            best = Math.max(best, h * (hi - lo));
            if (height[lo] < height[hi]) lo++; else hi--;
        }
        return best;
    }
}
```

### Edge cases
- Two lines only; equal heights; zeros.

### Mistakes
- Confusing it with Trapping Rain Water (which sums water over every bar).
- Moving the taller pointer.

### Follow-ups
- Prove correctness (exchange argument above).
- Trapping Rain Water: two pointers tracking `leftMax`/`rightMax`.

## Valid Palindrome
level: Easy
lc: 125
leetcode: valid-palindrome
type: problem
time: 10
tags: string, two pointers
lists: top75
related: two-sum-ii-input-array-is-sorted

### Quick
Two pointers from both ends, skip non-alphanumeric characters, compare lower-cased characters. `O(n)` time, `O(1)` space.

### Problem
A phrase is a palindrome if, after lower-casing and removing all non-alphanumeric characters, it reads the same forward and backward. Return whether `s` is a palindrome.

### Example
`"A man, a plan, a canal: Panama"` → `true`; `"race a car"` → `false`

### Constraints
`1 ≤ s.length ≤ 2·10⁵`, printable ASCII.

### Approach
Compare in place rather than building a cleaned copy.

### Intuition
1. Move `lo` right past non-alphanumerics, `hi` left likewise.
2. Compare lower-cased characters; mismatch → false.
3. Meet in the middle → true.

### Complexity
Time `O(n)`, space `O(1)`.

### Code
```java
class Solution {
    public boolean isPalindrome(String s) {
        int lo = 0, hi = s.length() - 1;
        while (lo < hi) {
            char a = s.charAt(lo), b = s.charAt(hi);
            if (!Character.isLetterOrDigit(a)) lo++;
            else if (!Character.isLetterOrDigit(b)) hi--;
            else {
                if (Character.toLowerCase(a) != Character.toLowerCase(b)) return false;
                lo++; hi--;
            }
        }
        return true;
    }
}
```

### Edge cases
- String with only punctuation → true.
- Digits mixed with letters (`"0P"` → false).

### Mistakes
- Building a new string with regex: `O(n)` extra space and slower.

### Follow-ups
- Valid Palindrome II: allow deleting one character (on mismatch, try skipping either side once).
