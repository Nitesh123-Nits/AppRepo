title: K-way Merge
blurb: Merge k sorted sequences by always taking the smallest current head from a min-heap.
group: Patterns

### Recognise it
- k sorted lists/arrays/files; "smallest range covering k lists"; k-th smallest in a sorted matrix; external sort.

### Template
```java
PriorityQueue<ListNode> pq = new PriorityQueue<>(Comparator.comparingInt(n -> n.val));
for (ListNode h : lists) if (h != null) pq.offer(h);
while (!pq.isEmpty()) {
    ListNode n = pq.poll();
    tail.next = n; tail = n;
    if (n.next != null) pq.offer(n.next);
}
```

> [!NOTE] Cost is `O(N log k)` for N total elements: the heap never holds more than k entries.

## Merge Two Sorted Lists
level: Easy
lc: 21
leetcode: merge-two-sorted-lists
type: problem
time: 10
tags: linked list, merge, two pointers
lists: top50, top75
related: merge-k-sorted-lists, reorder-list

### Quick
Dummy head, compare the two heads, link the smaller, advance; attach the leftover list at the end. `O(n + m)`, `O(1)` space.

### Problem
Merge two sorted linked lists into one sorted list by splicing their nodes.

### Example
`1→2→4` and `1→3→4` → `1→1→2→3→4→4`

### Constraints
`0 ≤ n, m ≤ 50`.

### Approach
Iterative splice with a dummy node.

### Intuition
1. The smallest remaining node is always one of the two heads.
2. When one list runs out, the rest of the other is already sorted.

### Complexity
Time `O(n + m)`, space `O(1)`.

### Code
```java
class Solution {
    public ListNode mergeTwoLists(ListNode a, ListNode b) {
        ListNode dummy = new ListNode(0), tail = dummy;
        while (a != null && b != null) {
            if (a.val <= b.val) { tail.next = a; a = a.next; }
            else { tail.next = b; b = b.next; }
            tail = tail.next;
        }
        tail.next = a != null ? a : b;
        return dummy.next;
    }
}
```

### Edge cases
- One or both lists empty.

### Mistakes
- Using `<` instead of `<=` breaks stability (doesn't matter here, but matters for merge sort of objects).

### Follow-ups
- Sort a linked list in `O(n log n)` (merge sort with this merge).

## Merge k Sorted Lists
level: Hard
lc: 23
leetcode: merge-k-sorted-lists
type: problem
time: 25
tags: heap, linked list, k-way merge, divide and conquer
lists: top50, top75
related: merge-two-sorted-lists, kth-largest-element-in-an-array

### Quick
Min-heap of the current head of each list; poll the smallest, append it, push its successor. `O(N log k)`. Alternatively merge lists pairwise in rounds (divide and conquer), same complexity, no heap.

### Problem
Merge k sorted linked lists into one sorted list.

### Example
`[[1,4,5],[1,3,4],[2,6]]` → `1→1→2→3→4→4→5→6`

### Constraints
`0 ≤ k ≤ 10⁴`, total nodes ≤ `10⁴`.

### Approach
Heap-based k-way merge.

### Intuition
1. The next output node is the minimum of the k heads.
2. A heap gives that minimum in `O(log k)`.
3. Only one node per list is in the heap at any time.

### Complexity
Time `O(N log k)`, space `O(k)`.

### Code
```java
class Solution {
    public ListNode mergeKLists(ListNode[] lists) {
        PriorityQueue<ListNode> pq = new PriorityQueue<>(Comparator.comparingInt(n -> n.val));
        for (ListNode h : lists) if (h != null) pq.offer(h);
        ListNode dummy = new ListNode(0), tail = dummy;
        while (!pq.isEmpty()) {
            ListNode n = pq.poll();
            tail.next = n; tail = n;
            if (n.next != null) pq.offer(n.next);
        }
        return dummy.next;
    }
}
```

### Edge cases
- Empty array; arrays containing null lists.

### Mistakes
- Merging lists one by one into an accumulator: `O(N·k)`.

### Follow-ups
- Lists don't fit in memory (external merge sort, buffered readers per file).
- Smallest range covering elements from k lists (heap + track current max).
