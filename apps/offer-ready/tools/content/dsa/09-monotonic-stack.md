title: Monotonic Stack
blurb: A stack kept in increasing or decreasing order to answer "next/previous greater or smaller" in O(n).
group: Patterns

### Recognise it
- "Next greater element", "days until warmer", "span", "largest rectangle", "remove k digits".
- For every element you need the nearest element to the left/right that beats it.
- Also plain stack problems: matching brackets, evaluating expressions.

![The stack only keeps candidates that can still be an answer](illus:mono-stack)

### Template: next greater element (indices)
```java
int[] next = new int[n];
Arrays.fill(next, -1);
Deque<Integer> st = new ArrayDeque<>();      // indices, values decreasing
for (int i = 0; i < n; i++) {
    while (!st.isEmpty() && a[st.peek()] < a[i]) next[st.pop()] = i;
    st.push(i);
}
```

> [!KEY] Each index is pushed and popped once, so the nested loop is `O(n)` overall.

## Valid Parentheses
level: Easy
lc: 20
leetcode: valid-parentheses
type: problem
time: 10
tags: stack, string, matching
lists: top50, top75
related: daily-temperatures

### Quick
Push expected closing brackets for each opener; on a closer, pop and compare. Valid iff every pop matches and the stack ends empty. `O(n)`.

### Problem
Given a string of `()[]{}`, determine whether brackets are closed in the correct order.

### Example
`"()[]{}"` → `true`; `"(]"` → `false`; `"([)]"` → `false`

### Constraints
`1 ≤ n ≤ 10⁴`.

### Approach
Stack of expected closers.

### Intuition
1. The most recent unmatched opener must be closed first: LIFO.
2. Pushing the expected closer makes the comparison a simple equality.

### Complexity
Time `O(n)`, space `O(n)`.

### Code
```java
class Solution {
    public boolean isValid(String s) {
        Deque<Character> st = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if (c == '(') st.push(')');
            else if (c == '[') st.push(']');
            else if (c == '{') st.push('}');
            else if (st.isEmpty() || st.pop() != c) return false;
        }
        return st.isEmpty();
    }
}
```

### Edge cases
- Starts with a closer; odd length (early exit possible); only openers.

### Mistakes
- Returning true without checking the stack is empty at the end.

### Follow-ups
- Minimum additions to make valid (count unmatched); longest valid parentheses (stack of indices).

## Daily Temperatures
level: Medium
lc: 739
leetcode: daily-temperatures
type: problem
time: 15
tags: monotonic stack, array
lists: top50, top75
related: largest-rectangle-in-histogram, sliding-window-maximum

### Quick
Keep a stack of indices with decreasing temperatures; when a warmer day arrives, pop every colder day and set its answer to `i − idx`. `O(n)`.

### Problem
For each day, return how many days until a warmer temperature, or 0 if none.

### Example
`[73,74,75,71,69,72,76,73]` → `[1,1,4,2,1,1,0,0]`

### Constraints
`1 ≤ n ≤ 10⁵`, `30 ≤ t ≤ 100`.

### Approach
Next-greater-element with a decreasing stack.

### Intuition
1. Days waiting for a warmer day sit on the stack, coldest on top.
2. A warmer day resolves all colder waiting days at once.

### Complexity
Time `O(n)`, space `O(n)`.

### Code
```java
class Solution {
    public int[] dailyTemperatures(int[] t) {
        int[] res = new int[t.length];
        Deque<Integer> st = new ArrayDeque<>();
        for (int i = 0; i < t.length; i++) {
            while (!st.isEmpty() && t[st.peek()] < t[i]) {
                int j = st.pop();
                res[j] = i - j;
            }
            st.push(i);
        }
        return res;
    }
}
```

### Edge cases
- Strictly decreasing → all zeros; equal temperatures are not "warmer".

### Mistakes
- Storing values instead of indices (you need the distance).

### Follow-ups
- Stock span (previous greater); next greater element in a circular array (iterate `2n` with `i % n`).

## Largest Rectangle in Histogram
level: Hard
lc: 84
leetcode: largest-rectangle-in-histogram
type: problem
time: 30
tags: monotonic stack, array
lists: top50, top75
related: daily-temperatures, container-with-most-water

### Quick
For each bar, the widest rectangle of its height spans to the nearest shorter bar on each side. An increasing stack gives both boundaries when a bar is popped: area = `h[top] × (i − newTop − 1)`. `O(n)`.

### Problem
Given bar heights of width 1, return the area of the largest rectangle in the histogram.

### Example
`[2,1,5,6,2,3]` → `10`

### Constraints
`1 ≤ n ≤ 10⁵`, `0 ≤ h ≤ 10⁴`.

### Approach
Increasing stack of indices with a sentinel height 0 at the end to flush the stack.

### Intuition
1. When bar `i` is shorter than the top, the top's right boundary is `i`.
2. Its left boundary is the new top after popping (the previous shorter bar).
3. Width = `i − left − 1`.

### Complexity
Time `O(n)`, space `O(n)`.

### Code
```java
class Solution {
    public int largestRectangleArea(int[] h) {
        Deque<Integer> st = new ArrayDeque<>();
        int best = 0, n = h.length;
        for (int i = 0; i <= n; i++) {
            int cur = i == n ? 0 : h[i];
            while (!st.isEmpty() && h[st.peek()] >= cur) {
                int height = h[st.pop()];
                int left = st.isEmpty() ? -1 : st.peek();
                best = Math.max(best, height * (i - left - 1));
            }
            st.push(i);
        }
        return best;
    }
}
```

### Edge cases
- All equal heights; strictly increasing; zeros.

### Mistakes
- Forgetting to flush the stack at the end (the sentinel `i == n` does it).

### Follow-ups
- Maximal rectangle in a binary matrix: build histogram per row, reuse this, `O(rows·cols)`.
