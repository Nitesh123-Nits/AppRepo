title: Fast and Slow Pointers
blurb: Two pointers at different speeds to find cycles, middles and k-th from the end in O(1) space.
group: Patterns

### Recognise it
- Linked list or "functional graph" (each value points to a next index) and you must use `O(1)` space.
- Detect a cycle, find where it starts, find the middle, check a palindrome list, k-th node from the end.

![Floyd's tortoise and hare](illus:fast-slow)

### Template
```java
ListNode slow = head, fast = head;
while (fast != null && fast.next != null) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow == fast) { /* cycle */ }
}
// without a cycle, slow is the middle (second middle for even length)
```

> [!KEY] Floyd's insight: once they meet inside a cycle, resetting one pointer to `head` and moving both one step at a time makes them meet at the cycle's entrance.

## Linked List Cycle
level: Easy
lc: 141
leetcode: linked-list-cycle
type: problem
time: 10
tags: linked list, fast slow pointers, floyd
lists: top75
related: linked-list-cycle-ii

### Quick
Move `slow` one step and `fast` two; if they ever meet there is a cycle, if `fast` hits null there isn't. `O(n)` time, `O(1)` space.

### Problem
Given the head of a linked list, determine whether it contains a cycle.

### Example
`3 → 2 → 0 → -4 → (back to 2)` → `true`

### Constraints
Up to `10⁴` nodes.

### Approach
Floyd's tortoise and hare.

### Intuition
1. Inside a cycle, fast gains one node per step on slow.
2. So the gap shrinks by one each step and must reach zero: they meet.
3. Without a cycle, fast reaches the end first.

### Complexity
Time `O(n)`, space `O(1)`.

### Code
```java
class Solution {
    public boolean hasCycle(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) return true;
        }
        return false;
    }
}
```

### Edge cases
- Empty list; single node pointing to itself.

### Mistakes
- Checking `fast.next.next` without checking `fast.next` first (NPE).

### Follow-ups
- Return the node where the cycle begins ([[linked-list-cycle-ii]]).
- Find the duplicate number in an array of n+1 values in `[1, n]` (same algorithm on indices).

## Linked List Cycle II
level: Medium
lc: 142
leetcode: linked-list-cycle-ii
type: problem
time: 15
tags: linked list, floyd, cycle start
lists: top50, top75
related: linked-list-cycle

### Quick
Run Floyd until slow and fast meet, then move a new pointer from `head` and `slow` one step at a time; where they meet is the cycle start.

### Problem
Return the node where the cycle begins, or `null` if there is no cycle. Do not modify the list.

### Example
`3 → 2 → 0 → -4 → (back to 2)` → node with value `2`

### Constraints
Up to `10⁴` nodes; `O(1)` memory expected.

### Approach
Floyd phase 1 (meet) then phase 2 (find entrance).

### Intuition
1. Let `a` = distance head→entrance, `b` = entrance→meeting point, `c` = cycle length.
2. Fast travelled twice as far: `2(a + b) = a + b + kc` → `a = kc − b`.
3. So walking `a` steps from head reaches the entrance, and walking `a` steps from the meeting point also lands on the entrance.

### Complexity
Time `O(n)`, space `O(1)`.

### Code
```java
class Solution {
    public ListNode detectCycle(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) {
                ListNode p = head;
                while (p != slow) { p = p.next; slow = slow.next; }
                return p;
            }
        }
        return null;
    }
}
```

### Edge cases
- Cycle starting at head; no cycle.

### Mistakes
- Using a `HashSet` of visited nodes: correct but `O(n)` space, which the follow-up rules out.

### Follow-ups
- Prove the `a = kc − b` relation on a whiteboard (it's the whole question at senior level).

## Reorder List
level: Medium
lc: 143
leetcode: reorder-list
type: problem
time: 20
tags: linked list, middle, reversal, merge
lists: top75
related: linked-list-cycle, merge-two-sorted-lists

### Quick
Find the middle with fast/slow, reverse the second half, then interleave the two halves. `O(n)` time, `O(1)` space.

### Problem
Reorder `L0 → L1 → … → Ln` into `L0 → Ln → L1 → Ln-1 → …` in place.

### Example
`1 → 2 → 3 → 4 → 5` → `1 → 5 → 2 → 4 → 3`

### Constraints
`1 ≤ n ≤ 5·10⁴`.

### Approach
Three classic list operations composed: middle, reverse, merge.

### Intuition
1. Slow stops at the end of the first half; cut the list there.
2. Reverse the second half so its nodes come back in `Ln, Ln-1…` order.
3. Alternate nodes from the two halves.

### Complexity
Time `O(n)`, space `O(1)`.

### Code
```java
class Solution {
    public void reorderList(ListNode head) {
        if (head == null || head.next == null) return;
        ListNode slow = head, fast = head;
        while (fast.next != null && fast.next.next != null) { slow = slow.next; fast = fast.next.next; }
        ListNode second = reverse(slow.next);
        slow.next = null;
        ListNode first = head;
        while (second != null) {
            ListNode n1 = first.next, n2 = second.next;
            first.next = second;
            second.next = n1;
            first = n1;
            second = n2;
        }
    }
    private ListNode reverse(ListNode head) {
        ListNode prev = null;
        while (head != null) { ListNode next = head.next; head.next = prev; prev = head; head = next; }
        return prev;
    }
}
```

### Edge cases
- One or two nodes; even vs odd length.

### Mistakes
- Not cutting the first half (`slow.next = null`) → creates a cycle.

### Follow-ups
- Palindrome linked list (same middle + reverse, then compare).
