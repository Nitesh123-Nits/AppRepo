title: Subsets and Permutations
blurb: Generate every subset, permutation or combination systematically, with duplicate handling.
group: Patterns

### Recognise it
- "Return all subsets / permutations / letter combinations", n ≤ ~10 for permutations, ≤ ~20 for subsets.
- Subsets: `O(2ⁿ)` outputs; permutations: `O(n!)`.

> [!TIP] With duplicates in the input, sort first and skip `nums[i] == nums[i-1]` when `i > start` (subsets) or when the previous equal element is unused (permutations).

## Subsets
level: Medium
lc: 78
leetcode: subsets
type: problem
time: 15
tags: backtracking, subsets, bitmask
lists: top50, top75
related: permutations, combination-sum

### Quick
Backtrack with a start index and record the path at **every** node of the recursion tree (each node is a subset). Or iterate bitmasks `0..2ⁿ−1`. `O(n·2ⁿ)`.

### Problem
Return all subsets (the power set) of an array of distinct integers.

### Example
`[1,2,3]` → `[[],[1],[1,2],[1,2,3],[1,3],[2],[2,3],[3]]`

### Constraints
`1 ≤ n ≤ 10`.

### Approach
Include/exclude via start-index backtracking.

### Intuition
1. Each element is either in or out: 2ⁿ subsets.
2. Choosing only from later indices avoids generating the same set in another order.

### Complexity
Time `O(n·2ⁿ)`, space `O(n)` recursion (output excluded).

### Code
```java
class Solution {
    public List<List<Integer>> subsets(int[] nums) {
        List<List<Integer>> res = new ArrayList<>();
        bt(nums, 0, new ArrayList<>(), res);
        return res;
    }
    private void bt(int[] nums, int start, List<Integer> path, List<List<Integer>> res) {
        res.add(new ArrayList<>(path));
        for (int i = start; i < nums.length; i++) {
            path.add(nums[i]);
            bt(nums, i + 1, path, res);
            path.remove(path.size() - 1);
        }
    }
}
```

### Edge cases
- Empty set must be included.

### Mistakes
- Adding `path` without copying.

### Follow-ups
- Subsets II with duplicates (sort + skip); bitmask version for an iterative answer.

## Permutations
level: Medium
lc: 46
leetcode: permutations
type: problem
time: 15
tags: backtracking, permutations
lists: top50, top75
related: subsets, n-queens

### Quick
Backtrack over all positions with a `used[]` array: at each level pick any unused element; record when the path has n elements. `O(n·n!)`.

### Problem
Return all permutations of an array of distinct integers.

### Example
`[1,2,3]` → 6 permutations

### Constraints
`1 ≤ n ≤ 6`.

### Approach
Backtracking with a used-marker.

### Intuition
1. Position k can hold any element not used in positions `0..k−1`.

### Complexity
Time `O(n·n!)`, space `O(n)`.

### Code
```java
class Solution {
    public List<List<Integer>> permute(int[] nums) {
        List<List<Integer>> res = new ArrayList<>();
        bt(nums, new boolean[nums.length], new ArrayList<>(), res);
        return res;
    }
    private void bt(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> res) {
        if (path.size() == nums.length) { res.add(new ArrayList<>(path)); return; }
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;
            used[i] = true; path.add(nums[i]);
            bt(nums, used, path, res);
            used[i] = false; path.remove(path.size() - 1);
        }
    }
}
```

### Edge cases
- Single element.

### Mistakes
- Using `path.contains` instead of a `used` array (`O(n)` per check).

### Follow-ups
- Permutations II with duplicates (sort; skip `i` if `nums[i] == nums[i-1] && !used[i-1]`); next permutation in place.

## Letter Combinations of a Phone Number
level: Medium
lc: 17
leetcode: letter-combinations-of-a-phone-number
type: problem
time: 15
tags: backtracking, strings
lists: top75
related: subsets

### Quick
Map each digit to its letters and backtrack one digit per level, appending each letter to a `StringBuilder` and removing it after recursion. `O(4ⁿ·n)`.

### Problem
Given digits `2–9`, return all letter combinations they could represent on a phone keypad.

### Example
`"23"` → `["ad","ae","af","bd","be","bf","cd","ce","cf"]`

### Constraints
`0 ≤ n ≤ 4`.

### Approach
Cartesian product via backtracking.

### Intuition
1. Each digit contributes one letter; depth = number of digits.

### Complexity
Time `O(4ⁿ·n)`, space `O(n)`.

### Code
```java
class Solution {
    private static final String[] KEYS = {"", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"};
    public List<String> letterCombinations(String digits) {
        List<String> res = new ArrayList<>();
        if (!digits.isEmpty()) bt(digits, 0, new StringBuilder(), res);
        return res;
    }
    private void bt(String d, int i, StringBuilder sb, List<String> res) {
        if (i == d.length()) { res.add(sb.toString()); return; }
        for (char c : KEYS[d.charAt(i) - '0'].toCharArray()) {
            sb.append(c);
            bt(d, i + 1, sb, res);
            sb.deleteCharAt(sb.length() - 1);
        }
    }
}
```

### Edge cases
- Empty input → empty list (not `[""]`).

### Mistakes
- Returning `[""]` for empty input.

### Follow-ups
- Iterative BFS-style build (queue of partial strings).
