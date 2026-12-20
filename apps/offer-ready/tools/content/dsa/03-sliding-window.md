title: Sliding Window
blurb: A contiguous range that grows on the right and shrinks on the left while maintaining a condition.
group: Patterns

### Recognise it
- "Longest / shortest / count of **contiguous** subarray or substring such that…"
- The condition can be updated incrementally when one element enters or leaves.
- Fixed window size k (averages, max of each window) or variable size (at most k distinct, no repeats).

![The window grows on the right and shrinks on the left](illus:sliding-window)

### Template (variable window)
```java
int left = 0, best = 0;
for (int right = 0; right < n; right++) {
    add(a[right]);
    while (windowInvalid()) remove(a[left++]);
    best = Math.max(best, right - left + 1);
}
```

> [!KEY] Both pointers only move forward, so the whole scan is `O(n)` even with the inner `while`.

> [!WARN] Variable windows need the condition to be monotonic: shrinking must never make an invalid window "more invalid". With negative numbers in a sum, use [[prefix-sum]] instead.

## Longest Substring Without Repeating Characters
level: Medium
lc: 3
leetcode: longest-substring-without-repeating-characters
type: problem
time: 20
tags: string, sliding window, hashing
lists: top50, top75
related: longest-repeating-character-replacement, minimum-window-substring

### Quick
Expand the right end; when the new character is already in the window, jump `left` past its last index (stored in a map/array). Track the max window length. `O(n)`.

### Problem
Given a string `s`, find the length of the longest substring without repeating characters.

### Example
`"abcabcbb"` → `3` (`"abc"`); `"pwwkew"` → `3` (`"wke"`)

### Constraints
`0 ≤ s.length ≤ 5·10⁴`; letters, digits, symbols and spaces.

### Approach
Variable sliding window with "last seen index" to move `left` in one jump.

### Intuition
1. The window `[left, right]` always holds distinct characters.
2. When `s[right]` was last seen at index `j ≥ left`, any window containing both is invalid, so `left = j + 1`.
3. Update the last-seen index and the best length every step.

### Complexity
Time `O(n)`, space `O(min(n, alphabet))`: 128 ints for ASCII.

### Code
```java
class Solution {
    public int lengthOfLongestSubstring(String s) {
        int[] last = new int[128];
        Arrays.fill(last, -1);
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (last[c] >= left) left = last[c] + 1;
            last[c] = right;
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}
```

### Edge cases
- Empty string → 0; all same characters → 1; spaces count as characters.

### Mistakes
- Moving `left` backwards when the repeated character's last index is before the window (hence the `>= left` check).

### Follow-ups
- At most k distinct characters (count map, shrink while `map.size() > k`).
- Return the substring itself (track start index of the best window).

## Minimum Window Substring
level: Hard
lc: 76
leetcode: minimum-window-substring
type: problem
time: 30
tags: string, sliding window, hashing
lists: top50, top75
related: longest-substring-without-repeating-characters

### Quick
Count what `t` needs; expand right until all requirements are met (`missing == 0`), then shrink left as far as possible while still valid, recording the smallest window. `O(|s| + |t|)`.

### Problem
Given strings `s` and `t`, return the minimum window substring of `s` such that every character in `t` (including duplicates) is included. Return `""` if none exists.

### Example
`s = "ADOBECODEBANC", t = "ABC"` → `"BANC"`

### Constraints
`1 ≤ |s|, |t| ≤ 10⁵`, upper- and lower-case letters.

### Approach
Variable window with a need-count array and a single `missing` counter so validity is checked in `O(1)`.

### Intuition
1. `need[c]` = how many more of `c` the window still needs; `missing` = total still needed.
2. Adding `s[right]`: if `need[c] > 0`, `missing--`; then `need[c]--` (can go negative = surplus).
3. While `missing == 0`, the window is valid: record it, then remove `s[left]`: `need[c]++`, and if it becomes positive, `missing++`.

### Complexity
Time `O(|s| + |t|)`, space `O(1)` (128-entry array).

### Code
```java
class Solution {
    public String minWindow(String s, String t) {
        int[] need = new int[128];
        for (char c : t.toCharArray()) need[c]++;
        int missing = t.length(), left = 0, bestStart = 0, bestLen = Integer.MAX_VALUE;
        for (int right = 0; right < s.length(); right++) {
            if (need[s.charAt(right)]-- > 0) missing--;
            while (missing == 0) {
                if (right - left + 1 < bestLen) { bestLen = right - left + 1; bestStart = left; }
                if (++need[s.charAt(left++)] > 0) missing++;
            }
        }
        return bestLen == Integer.MAX_VALUE ? "" : s.substring(bestStart, bestStart + bestLen);
    }
}
```

### Edge cases
- `t` longer than `s`; `t` has duplicates (`"AA"`); answer is the whole string.

### Mistakes
- Comparing two full maps on every step (`O(52)` per step is fine, but a map comparison is slow and error-prone).
- Forgetting duplicates in `t`.

### Follow-ups
- Find all anagrams of `p` in `s` (fixed window of size `|p|`).

## Longest Repeating Character Replacement
level: Medium
lc: 424
leetcode: longest-repeating-character-replacement
type: problem
time: 20
tags: string, sliding window
lists: top75
related: longest-substring-without-repeating-characters

### Quick
A window is valid if `windowLength - maxFreq ≤ k` (the non-majority characters can be replaced). Expand right, shrink left once when invalid; `maxFreq` never needs to decrease. `O(n)`.

### Problem
You may replace at most `k` characters of `s` (uppercase letters). Return the length of the longest substring containing a single repeated letter after the replacements.

### Example
`s = "AABABBA", k = 1` → `4`

### Constraints
`1 ≤ n ≤ 10⁵`, `0 ≤ k ≤ n`.

### Approach
Sliding window with a frequency array and the historical max frequency.

### Intuition
1. Replacements needed = window size − count of the most frequent letter.
2. If that exceeds k, slide `left` by one (the window size never shrinks, it just moves).
3. A stale (too high) `maxFreq` only keeps the window from growing, never produces a wrong larger answer, because the answer only increases when a real higher frequency appears.

### Complexity
Time `O(n)`, space `O(26)`.

### Code
```java
class Solution {
    public int characterReplacement(String s, int k) {
        int[] cnt = new int[26];
        int left = 0, maxFreq = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            maxFreq = Math.max(maxFreq, ++cnt[s.charAt(right) - 'A']);
            if (right - left + 1 - maxFreq > k) cnt[s.charAt(left++) - 'A']--;
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}
```

### Edge cases
- `k = 0` (longest run); `k ≥ n` (whole string).

### Mistakes
- Recomputing `maxFreq` by scanning 26 counts every step: correct but unnecessary; explaining why the stale max is safe is the senior-level insight.

### Follow-ups
- Max consecutive ones III (flip at most k zeros): same pattern with a zero counter.

## Best Time to Buy and Sell Stock
level: Easy
lc: 121
leetcode: best-time-to-buy-and-sell-stock
type: problem
time: 10
tags: array, sliding window, greedy
lists: top50, top75
related: maximum-subarray

### Quick
Track the minimum price seen so far; at each day the best profit is `price - minSoFar`. One pass, `O(1)` space.

### Problem
Given daily prices, choose one day to buy and a later day to sell to maximise profit. Return the max profit, or 0 if no profit is possible.

### Example
`[7,1,5,3,6,4]` → `5` (buy at 1, sell at 6)

### Constraints
`1 ≤ n ≤ 10⁵`, `0 ≤ price ≤ 10⁴`.

### Approach
A window whose left end is always the cheapest day so far.

### Intuition
1. Selling on day i, the best buy is the minimum before i.
2. Maintain that minimum while scanning, and the best difference.

### Complexity
Time `O(n)`, space `O(1)`.

### Code
```java
class Solution {
    public int maxProfit(int[] prices) {
        int min = Integer.MAX_VALUE, best = 0;
        for (int p : prices) {
            min = Math.min(min, p);
            best = Math.max(best, p - min);
        }
        return best;
    }
}
```

### Edge cases
- Strictly decreasing prices → 0; single day → 0.

### Mistakes
- Taking `max - min` over the whole array (the max might come before the min).

### Follow-ups
- Unlimited transactions (sum of positive differences), at most k transactions, cooldown, fees: state-machine DP.
