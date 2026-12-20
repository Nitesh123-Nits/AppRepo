title: DSA Fundamentals
blurb: The data-structure facts every coding round assumes: costs, trade-offs and the Java classes to reach for.
group: Fundamentals

<!-- roadmap:start -->
### DSA roadmap
Work down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.

![DSA roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-dsa)

1. **Foundations** · [[dsa-fundamentals|DSA Fundamentals]]: Big-O time & space, Arrays & strings, HashMap & HashSet, Stack & queue. *Go deeper:* Java collection costs, Recursion basics.
2. **Array patterns** · [[two-pointers|Two Pointers]]: Two pointers, Sliding window, Prefix sum, Hashing. *Go deeper:* Fast & slow pointers, Cyclic sort.
3. **Searching** · [[binary-search|Binary Search]]: Binary search, Search on answer. *Go deeper:* Rotated arrays, Search in a matrix.
4. **Stacks & queues** · [[monotonic-stack|Monotonic Stack]]: Monotonic stack, Monotonic queue. *Go deeper:* Next greater element, Sliding window max.
5. **Intervals** · [[merge-intervals|Merge Intervals]]: Merge intervals, Interval scheduling. *Go deeper:* Sweep line, Meeting rooms.
6. **Heaps** · [[top-k-elements|Top K Elements]]: Top K elements, K-way merge. *Go deeper:* Two heaps (median), Heap scheduling.
7. **Trees** · [[tree-dfs|Tree DFS]]: Tree DFS, Tree BFS, BST properties. *Go deeper:* Lowest common ancestor, Trie.
8. **Graphs** · [[graph-bfs|Graph BFS]]: Graph BFS & DFS, Topological sort, Union-find. *Go deeper:* Dijkstra, Bellman-Ford.
9. **Backtracking** · [[backtracking|Backtracking]]: Subsets, Permutations, Combinations. *Go deeper:* Pruning, N-Queens & Sudoku.
10. **Dynamic programming** · [[dp-1d|1D Dynamic Programming]]: 1D DP, 2D DP, Knapsack. *Go deeper:* LIS, DP on strings.
11. **Bit manipulation** · [[bit-manipulation|Bit Manipulation]]: XOR tricks, Bit masks. *Go deeper:* Subsets via masks.
<!-- roadmap:end -->

Use this chapter as a checklist before starting the patterns. Each card answers the question an interviewer asks when you pick a structure: *why this one, and what does it cost?*

## Time and space complexity: how do you analyse an algorithm?
id: dsa-complexity
level: Easy
time: 8
tags: big o, complexity, amortized, space
related: dsa-arrays-strings, dsa-recursion

### Quick
Count how work grows with input size and keep the dominant term: loops multiply, sequential blocks add, recursion is *branches^depth* (or the recurrence's solution). State both time and extra space, and say "amortized" when a rare expensive step is averaged out (ArrayList growth, HashMap resize).

### Explanation
Big-O describes **how the work grows as the input grows**, ignoring constants. It answers: "If the input becomes 10× bigger, how much slower does this get?"

| Complexity | Name | 10× more input means… | Typical example |
|---|---|---|---|
| O(1) | constant | same time | HashMap get, array index |
| O(log n) | logarithmic | a few more steps | binary search, balanced tree lookup |
| O(n) | linear | 10× time | one pass over an array |
| O(n log n) | linearithmic | a bit over 10× | sorting, heap of n items |
| O(n²) | quadratic | 100× time | two nested loops over the same data |
| O(2ⁿ) | exponential | astronomically more | trying every subset |

**How to analyse code quickly**
- **Sequential steps add**, then keep the biggest: an O(n) loop followed by an O(n log n) sort is O(n log n).
- **Nested loops multiply**: a loop over n inside a loop over m is O(n·m).
- **Halving the problem each step** gives O(log n) (binary search, `i *= 2` loops).
- **Recursion**: count calls × work per call. Fibonacci without memoisation branches twice per call, so it's O(2ⁿ); with memoisation each value is computed once, so O(n).
- **Space** counts extra memory you allocate: new arrays, maps, sets, and the **recursion stack** (a recursive DFS on a skewed tree uses O(n) stack).
- **Amortised**: `ArrayList.add` is O(1) on average even though an occasional resize copies everything.

**Using constraints to pick an approach** (rough guide for ~1 second): n ≤ 20 → exponential is fine; n ≤ 10³ → O(n²) OK; n ≤ 10⁵–10⁶ → need O(n log n) or O(n); n ≥ 10⁹ → O(log n) or a formula.

**Example**: "Find if any two numbers sum to a target." Two nested loops check every pair, O(n²) time, O(1) space. A HashSet of seen numbers checks `target - x` in one pass, O(n) time, O(n) space. That is the classic **time–space trade-off**.

### Answer
- **Big O** is an upper bound on growth; drop constants and lower-order terms: `3n² + 10n` → `O(n²)`.
- **Common classes**, fastest first: `O(1)` < `O(log n)` < `O(n)` < `O(n log n)` < `O(n²)` < `O(2ⁿ)` < `O(n!)`.
- **Loops**: nested loops over the same input → multiply; two-pointer sweeps that each move at most n times → `O(n)` total, not `O(n²)`.
- **Recursion**: binary search `T(n)=T(n/2)+O(1)` → `O(log n)`; merge sort `T(n)=2T(n/2)+O(n)` → `O(n log n)`; naive Fibonacci → `O(2ⁿ)`; memoised → `O(n)`.
- **Space** counts extra memory: the recursion stack counts (DFS on a skewed tree is `O(n)` stack); the input and the required output usually don't.
- **Amortized**: `ArrayList.add` is `O(1)` amortized because capacity grows by 1.5×, so total copy work over n adds is `O(n)`.

| n up to | Target complexity |
|---|---|
| 10–12 | `O(n!)`, permutations |
| 20–25 | `O(2ⁿ)`, subsets / bitmask |
| 500 | `O(n³)` |
| 10⁴ | `O(n²)` |
| 10⁵–10⁶ | `O(n log n)` or `O(n)` |
| 10⁹+ | `O(log n)` or `O(1)`: math or binary search on the answer |

### How to say it in the interview
"I state complexity for both time and space and explain where it comes from: sequential parts add and I keep the largest, nested loops multiply, halving gives log n, and for recursion I count calls times work per call, including the stack in space. I also use the input constraints to decide which complexity is acceptable before I start coding."

### Key points
- Dominant term only; constants dropped
- Distinguish time from extra space, and include recursion stack depth
- Amortized analysis for dynamic arrays and hash table resizing
- Use constraints to infer the expected complexity

### Mistakes
- Calling a sliding window `O(n²)` because it has a nested `while`: each pointer moves at most n times.
- Forgetting that `String +=` in a loop is `O(n²)` (copies); use `StringBuilder`.
- Ignoring the cost of `substring`, `list.remove(0)` (`O(n)`) or `contains` on a `List`.

### Follow-ups
- What is the complexity of building a heap from n elements? (`O(n)`, not `O(n log n)`.)
- Why is HashMap lookup `O(1)` average but `O(log n)` worst case in Java 8+? (Treeified buckets.)

## Arrays and strings: what operations cost what?
id: dsa-arrays-strings
level: Easy
time: 6
tags: arrays, strings, stringbuilder, char array
related: dsa-complexity, two-pointers

### Quick
Arrays give `O(1)` index access and `O(n)` insert/delete in the middle. Java `String` is immutable, so build strings with `StringBuilder` and work on `char[]` or an `int[26]` count array for letter problems.

### Explanation
An array is a **contiguous block of memory**, so reading `a[i]` is O(1): the address is computed directly. Anything that shifts elements (insert or delete in the middle) is O(n). Java `String`s are **immutable** arrays of characters: every "modification" creates a new string, which is why building strings in a loop with `+` can become O(n²); use `StringBuilder` instead.

**The core techniques you'll use again and again**
- **Two pointers**: one at each end moving inward (palindrome check, pair sum in a sorted array, container with most water), or slow/fast pointers moving in the same direction (remove duplicates in place, move zeroes).
- **Sliding window**: maintain a range `[left, right]` and its state (sum, counts), expanding right and shrinking left to satisfy a condition, so each element enters and leaves once: O(n) (longest substring without repeating characters, minimum window substring).
- **Prefix sums**: `prefix[i]` = sum of the first i elements, so any range sum is `prefix[r+1] - prefix[l]` in O(1); combined with a HashMap it counts subarrays with sum k.
- **Frequency counting**: `int[26]` for lowercase letters or a HashMap for general characters (anagrams, character frequency problems).
- **Sorting first** often unlocks two pointers or makes duplicates adjacent.
- **In-place tricks**: reverse parts of an array (rotate array), write index for compaction.

**Example**: "Longest substring without repeating characters" in `"abcabcbb"`. Keep a window and a map of each character's last index. When a repeat appears inside the window, move `left` past its previous position. The window grows to `abc` (length 3), and every character is processed once: O(n) time, O(alphabet) space.

### Answer
- **Access** `O(1)`; **search** `O(n)` unsorted, `O(log n)` sorted; **insert/delete at index** `O(n)` (shift).
- **ArrayList**: amortized `O(1)` append, `O(n)` `remove(0)`; use `ArrayDeque` if you pop from the front.
- **Strings**: `charAt` `O(1)`, `substring` `O(k)` (copies since Java 7u6), concatenation in a loop `O(n²)`.
- **Tools**: `Arrays.sort` (dual-pivot quicksort for primitives, TimSort for objects, which is stable), `Arrays.fill`, `int[26]` frequency arrays, `s.toCharArray()`, `String.valueOf(chars)`.
- Patterns that live here: [[two-pointers]], [[sliding-window]], [[prefix-sum]], in-place reversal, matrix traversal.

### How to say it in the interview
"Arrays give O(1) index access but O(n) inserts and deletes in the middle, and Java strings are immutable, so I use StringBuilder when building them. Most array and string problems reduce to two pointers, sliding window, prefix sums or frequency counting, and I pick by the question: contiguous ranges suggest a window or prefix sums, sorted data suggests two pointers."

### Key points
- Immutability of String and the StringBuilder fix
- Fixed-size count arrays instead of maps for small alphabets
- Primitive sort is not stable; object sort (TimSort) is

### Mistakes
- Comparing strings with `==` instead of `equals`.
- Integer overflow on `mid = (lo + hi) / 2` or when summing large arrays: use `long` or `lo + (hi - lo) / 2`.

### Follow-ups
- Rotate an array by k in place. (Reverse all, reverse first k, reverse rest.)
- How would you check if two strings are anagrams in `O(n)`? (`int[26]` counts.)

## Linked lists: what should you know before coding one?
id: dsa-linked-list
level: Easy
time: 6
tags: linked list, dummy node, reversal
related: fast-slow-pointers, merge-two-sorted-lists

### Quick
`O(1)` insert/delete when you hold the node, `O(n)` to find anything. Use a **dummy head** to avoid special-casing the first node, and know iterative reversal by heart.

### Explanation
A linked list is a chain of nodes, each holding a value and a pointer to the next node. Unlike arrays there's **no index access** (reaching the k-th node is O(k)), but inserting or removing a node **when you already have a pointer to its neighbour** is O(1), because you just rewire pointers.

**Techniques that solve most linked list problems**
- **Dummy (sentinel) head**: create a fake node before the head so you never special-case "the head changes" (merging lists, removing elements, partitioning).
- **Fast and slow pointers**: slow moves one step, fast moves two.
  - When fast reaches the end, slow is at the **middle**.
  - If there's a **cycle**, fast eventually meets slow (Floyd's algorithm); resetting one pointer to the head and moving both one step finds the cycle start.
- **Reversal** with three pointers (`prev`, `curr`, `next`): the building block for reversing in groups, checking palindromes (reverse the second half) and reordering lists.
- **Gap of k nodes**: move one pointer k steps ahead, then move both; when the first hits the end, the second is k from the end (remove the n-th node from the end in one pass).

**How to avoid bugs**: draw the pointers for 3 nodes on paper; save `next` before changing `curr.next`; check empty list, single node and two nodes; return `dummy.next`, not the old head.

**Example**: reverse `1 → 2 → 3`. Start `prev = null`, `curr = 1`. Each step: save `next`, point `curr.next` to `prev`, move `prev` and `curr` forward. After three steps: `3 → 2 → 1`, and `prev` is the new head. O(n) time, O(1) space.

### Answer
- Singly vs doubly linked: doubly gives `O(1)` removal given the node (that's why LRU caches use it).
- **Dummy node**: `ListNode dummy = new ListNode(0, head);` then return `dummy.next`.
- **Reversal** (memorise):

```text
prev = null, cur = head
while cur != null: next = cur.next; cur.next = prev; prev = cur; cur = next
return prev
```

- **Runner technique**: [[fast-slow-pointers]] for middle, cycle, k-th from end.
- Java's `LinkedList` is rarely the right choice in production: poor cache locality; prefer `ArrayList`/`ArrayDeque`.

### How to say it in the interview
"Linked lists trade index access for O(1) insertion and removal once I hold the right node. I rely on a few tools: a dummy head to avoid special cases, fast and slow pointers for the middle and cycle detection, iterative reversal with prev, curr and next, and a k-node gap for nth-from-end. I dry-run pointer changes on a small example and check empty and single-node cases."

### Key points
- Dummy head simplifies edge cases
- Iterative reversal with three pointers
- Fast/slow pointers for middle and cycle detection

### Mistakes
- Losing the rest of the list by overwriting `next` before saving it.
- Not handling empty and single-node lists.

### Follow-ups
- Reverse nodes in groups of k.
- Why does LRU cache use a doubly linked list plus a hash map?

## Stack and queue: when do you use each?
id: dsa-stack-queue
level: Easy
time: 5
tags: stack, queue, deque, arraydeque
related: monotonic-stack, monotonic-queue, graph-bfs

### Quick
Stack = LIFO (matching brackets, undo, DFS, "previous greater"), queue = FIFO (BFS, scheduling). In Java use `ArrayDeque` for both: `push/pop/peek` for a stack, `offer/poll/peek` for a queue.

### Explanation
- A **stack** is **last in, first out (LIFO)**, like a pile of plates. Use it when the **most recent** unfinished item must be handled first: matching brackets, undo, evaluating expressions, simulating recursion iteratively, DFS.
- A **queue** is **first in, first out (FIFO)**, like a line at a counter. Use it when items must be processed **in arrival order**: BFS (level-by-level), task scheduling, buffering.
- A **deque** (double-ended queue) supports both ends, which enables the **monotonic deque** for sliding window maximum.

In Java, use `ArrayDeque` for both (`push`/`pop`/`peek` as a stack, `offer`/`poll`/`peek` as a queue); avoid the old synchronized `Stack` class.

**The monotonic stack pattern** is the one interviewers love. Keep the stack's values in increasing or decreasing order; when a new element breaks the order, pop elements, and for each popped element you've just found its **next greater (or smaller) element**. Each element is pushed and popped once, so it's O(n) instead of O(n²).
Problems: daily temperatures, next greater element, largest rectangle in histogram, stock span.

**Example**: valid parentheses `"({[]})"`. Push each opening bracket; for each closing bracket, the top of the stack must be its matching opener, otherwise it's invalid. At the end the stack must be empty. O(n) time, O(n) space.

**Example (monotonic)**: daily temperatures `[73, 74, 75, 71, 69, 72, 76]`. Keep indices of days still waiting for a warmer day. When 72 arrives, it pops 69 (answer 1 day) and 71 (answer 2 days). When 76 arrives it resolves 72 and 75.

### Answer
- `Stack` (legacy, synchronized, extends `Vector`) and `LinkedList` work but `ArrayDeque` is faster and is the recommended choice. It does **not** allow `null`.
- **Stack problems**: parentheses validation, expression evaluation, [[monotonic-stack]] (next greater element), iterative DFS, undo history.
- **Queue problems**: [[graph-bfs]] shortest path in unweighted graphs, level-order traversal, producer/consumer.
- **Deque**: both ends in `O(1)`; powers the [[monotonic-queue]] (sliding window maximum).
- **PriorityQueue** is not FIFO: it's a heap (see [[dsa-heap]]).

### How to say it in the interview
"I use a stack when the most recent unfinished item is resolved first, like bracket matching, expression evaluation or iterative DFS, and a queue when order of arrival matters, like BFS. In Java I use ArrayDeque for both. A key pattern is the monotonic stack, which finds next greater or smaller elements in O(n) because each element is pushed and popped once."

### Key points
- ArrayDeque over Stack/LinkedList
- Stack ↔ DFS/nesting, Queue ↔ BFS/levels
- Deque enables monotonic queue

### Mistakes
- Using `Stack` and iterating it expecting LIFO order (its iterator is bottom-to-top).
- Calling `pop()` on an empty deque (throws); check `isEmpty()` or use `pollFirst()`.

### Follow-ups
- Implement a queue with two stacks; what is the amortized cost? (`O(1)`.)
- Design a stack that returns the minimum in `O(1)`.

## HashMap and HashSet in problem solving
id: dsa-hashing-basics
level: Easy
time: 5
tags: hashmap, hashset, frequency, lookup
related: hashmap-internals, two-sum, group-anagrams

### Quick
Trade memory for `O(1)` average lookup: "have I seen X?", "how many times?", "where was X?" Keys need correct `equals`/`hashCode`; for composite keys use a `record` or an encoded string/long.

### Explanation
A HashMap stores key–value pairs and finds a key in **O(1) on average** by computing its hash and jumping straight to a bucket. A HashSet is the same idea with only keys. In interviews, hashing is the most common way to turn an O(n²) "compare everything with everything" solution into O(n).

**What hashing gives you**
- **"Have I seen this before?"**: duplicates, cycle detection by visited states, two sum (`seen.contains(target - x)`).
- **Counting**: frequencies of characters or numbers (`map.merge(x, 1, Integer::sum)`), top-k frequent, anagrams (sorted string or count signature as the key).
- **Grouping**: group anagrams, group by property.
- **Prefix sum + map**: count subarrays with sum k by storing how often each prefix sum occurred.
- **Index lookup**: value → index for O(1) position queries (LRU cache uses a map to find list nodes).

**Things to know**
- Worst case can degrade (many collisions); Java 8+ turns long bucket chains into balanced trees, so worst case is O(log n) per operation for comparable keys.
- Keys must have consistent `equals` and `hashCode`; don't mutate a key after inserting it.
- Iteration order of `HashMap` is not defined; use `LinkedHashMap` for insertion order or `TreeMap` for sorted order (O(log n)).
- For small fixed alphabets an `int[26]` array is faster and simpler than a map.

**Example**: two sum on `[2, 7, 11, 15]`, target 9. At 2, store `2 → 0`. At 7, check whether `9 - 7 = 2` is in the map: yes, at index 0. Answer `[0, 1]`. One pass, O(n) time, O(n) space.

### Answer
- Idioms: `map.merge(k, 1, Integer::sum)`, `map.getOrDefault(k, 0)`, `map.computeIfAbsent(k, x -> new ArrayList<>())`.
- **Complement lookup**: store what you've seen, check for `target - x` ([[two-sum]]).
- **Canonical key**: group items by a normalised form (sorted letters, count signature) ([[group-anagrams]]).
- **Prefix + map**: count subarrays with a property ([[subarray-sum-equals-k]]).
- `TreeMap` when you need order: `floorKey`, `ceilingKey`, range queries in `O(log n)`.
- Internals (buckets, treeify, resize) are covered in [[hashmap-internals]].

### How to say it in the interview
"Hashing gives average O(1) insert and lookup, so I use HashMap and HashSet whenever I need to remember what I've seen, count frequencies, group items or map values to positions, which often turns an O(n²) solution into O(n) at the cost of O(n) space. I keep equals and hashCode consistent, use arrays for small alphabets, and pick LinkedHashMap or TreeMap when order matters."

### Key points
- Average O(1), worst case O(log n) with treeified buckets
- Composite keys via record or encoding
- TreeMap for ordered queries

### Mistakes
- Using a mutable object (like a `List`) as a key and mutating it afterwards.
- Using `int[]` as a key: arrays use identity equality.

### Follow-ups
- When would you choose `TreeMap` over `HashMap` in a coding problem?
- How do you hash a pair of ints efficiently? (`((long) a << 32) | (b & 0xffffffffL)` or a record.)

## Trees and binary search trees
id: dsa-trees
level: Medium
time: 8
tags: binary tree, bst, traversal, height
related: tree-dfs, tree-bfs, validate-binary-search-tree

### Quick
Know the four traversals (pre/in/post-order DFS and level-order BFS), that BST in-order is sorted, and that operations are `O(h)`: `O(log n)` balanced, `O(n)` skewed. Most tree problems are "solve for children, combine at the node".

### Explanation
A **tree** is a hierarchy of nodes with no cycles; a **binary tree** has at most two children per node. A **binary search tree (BST)** adds an ordering rule: everything in the left subtree is smaller than the node, everything in the right subtree is larger. That rule makes search, insert and delete **O(height)**: O(log n) if balanced, O(n) if it degenerates into a chain.

**Traversals you must know**
- **DFS**: preorder (node, left, right), **inorder** (left, node, right; gives a BST's values in **sorted order**), postorder (left, right, node; useful when a node needs its children's results first, like height or deleting).
- **BFS / level order**: a queue processing one level at a time (level averages, right side view, minimum depth).

**The key way to think: recursion with a contract**
Most tree problems become: "What does this function return for a subtree, assuming it works for the children?"
- Height: `1 + max(height(left), height(right))`, base case `null → 0`.
- Diameter: at each node, the longest path through it is `height(left) + height(right)`; track the maximum while computing heights.
- Validate BST: pass down an allowed `(min, max)` range, rather than only comparing with direct children (a common bug).
- Lowest common ancestor in a BST: go left if both values are smaller, right if both larger, otherwise the current node is the answer.

**Complexity**: visiting every node is O(n) time; space is O(height) for recursion (O(log n) balanced, O(n) skewed) or O(width) for BFS.

**Example**: maximum depth of `[3, 9, 20, null, null, 15, 7]`. Depth(9) = 1, depth(20) = 1 + max(1, 1) = 2, so depth(3) = 1 + max(1, 2) = 3.

### Answer
- **DFS** recursively: pre-order (node, left, right) to copy/serialize; in-order (left, node, right) gives BST sorted order; post-order (children first) for height, diameter and anything that needs child results.
- **BFS** with a queue for level-by-level work and shortest depth.
- **BST invariant**: every node in the left subtree < node < every node in the right subtree (not just the immediate children).
- **Balanced trees** in Java: `TreeMap`/`TreeSet` are red-black trees: `O(log n)` insert, delete, floor and ceiling.
- **Recursion template**: return a value from children, combine, optionally update a global answer (e.g. max path sum).

### How to say it in the interview
"I think of tree problems recursively: define what the function returns for a subtree, handle null as the base case, and combine the children's results. I choose inorder for sorted BST order, postorder when a node needs its children's results, and BFS for level-based questions. Complexity is O(n) time and O(height) space, which depends on whether the tree is balanced."

### Key points
- Traversal orders and when each is used
- BST property is about whole subtrees
- O(h) cost and the skewed-tree worst case
- Post-order "combine children" template

### Mistakes
- Validating a BST by comparing only with direct children.
- Stack overflow on very deep (skewed) trees with recursion: mention the iterative alternative.

### Follow-ups
- Iterative in-order traversal with a stack.
- Find the k-th smallest element in a BST.

## Heaps and priority queues
id: dsa-heap
level: Medium
time: 6
tags: heap, priority queue, top k
related: top-k-elements, kth-largest-element-in-an-array, find-median-from-data-stream

### Quick
A binary heap gives `O(log n)` insert and remove-min and `O(1)` peek. Java's `PriorityQueue` is a min-heap by default; pass `Comparator.reverseOrder()` or `(a, b) -> b - a` (careful with overflow) for a max-heap.

### Explanation
A **heap** is a tree stored in an array where every parent is smaller (min-heap) or larger (max-heap) than its children. It always gives you the **minimum or maximum in O(1)**, and insert/remove in **O(log n)**. It's not fully sorted, which is what makes it cheap. Java's `PriorityQueue` is a min-heap by default; pass `Comparator.reverseOrder()` or a custom comparator for a max-heap.

**When to reach for a heap**
- **Top k / k-th largest or smallest**: keep a **min-heap of size k** for the k largest; when it exceeds k, remove the smallest. Result: O(n log k) time, O(k) space, much better than sorting everything when k is small.
- **Merging k sorted lists/streams**: heap of the current head of each list; repeatedly take the smallest and push its successor: O(N log k).
- **Scheduling and simulation**: process events or tasks in time/priority order (meeting rooms: min-heap of end times gives the number of rooms needed).
- **Running median**: a max-heap for the lower half and a min-heap for the upper half, kept balanced.
- **Dijkstra's shortest path**: heap of (distance, node).

**Things to know**: building a heap from an array is O(n); `PriorityQueue` iteration order is not sorted; removing an arbitrary element is O(n) (use lazy deletion if needed).

**Example**: 2nd largest in `[3, 2, 1, 5, 6, 4]`. Keep a min-heap of size 2: after all elements it holds `{5, 6}`; its top, 5, is the answer.

### Answer
- Stored as an array: children of `i` at `2i+1`, `2i+2`; heapify is `O(n)`.
- **Top-K**: keep a heap of size k: min-heap for the k largest; total `O(n log k)`.
- **Two heaps**: running median (max-heap low half, min-heap high half).
- **Merging k sorted streams**: heap of the current head of each stream.
- **Scheduling**: Dijkstra, task scheduling, meeting rooms (heap of end times).
- `PriorityQueue.remove(Object)` is `O(n)`; for "decrease key" push a new entry and skip stale ones on poll.

### How to say it in the interview
"A heap gives the minimum or maximum in O(1) and inserts and removals in O(log n) without fully sorting. I use it for top-k problems with a size-k heap for O(n log k), for merging k sorted lists, for scheduling problems like meeting rooms, for running medians with two heaps, and for Dijkstra. In Java that's PriorityQueue, a min-heap by default."

### Key points
- O(log n) push/pop, O(1) peek, O(n) heapify
- Size-k heap for top-K in O(n log k)
- Comparator direction and overflow-safe comparisons

### Mistakes
- `(a, b) -> b - a` overflows for large values; use `Integer.compare(b, a)`.
- Iterating a `PriorityQueue` expecting sorted order (only `poll` is ordered).

### Follow-ups
- Why is building a heap `O(n)`?
- When is QuickSelect better than a heap for k-th largest?

## Graphs: representations and traversals
id: dsa-graphs
level: Medium
time: 8
tags: graph, adjacency list, bfs, dfs, visited
related: graph-bfs, graph-dfs, topological-sort, union-find, shortest-path

### Quick
Represent with an adjacency list (`List<List<Integer>>`) unless the graph is dense. BFS finds shortest paths in unweighted graphs, DFS explores connectivity and cycles, Dijkstra handles non-negative weights, topological sort orders a DAG, union-find answers connectivity incrementally.

### Explanation
A graph is a set of **nodes (vertices)** connected by **edges**, which can be directed or undirected, weighted or unweighted. Many problems are graphs in disguise: a grid (each cell connects to its neighbours), course prerequisites, word transformations, network connections.

**Representations**: an **adjacency list** (`List<List<Integer>>` or `Map<Node, List<Node>>`) is the default (O(V + E) space); an adjacency matrix is O(V²), only for dense graphs or quick edge checks.

**Core algorithms and when to use them**
| Need | Algorithm | Complexity |
|---|---|---|
| Explore everything reachable, count components, detect cycles | **DFS** or **BFS** with a `visited` set | O(V + E) |
| Shortest path, **unweighted** edges | **BFS** (level by level) | O(V + E) |
| Shortest path, **non-negative weights** | **Dijkstra** with a min-heap | O((V + E) log V) |
| Order tasks with dependencies, detect cycles in a DAG | **Topological sort** (Kahn's BFS with in-degrees, or DFS) | O(V + E) |
| Connectivity as edges are added | **Union-Find (DSU)** with path compression and union by rank | ~O(1) per operation |
| Minimum spanning tree | Kruskal (sort + DSU) or Prim (heap) | O(E log E) |

**Common pitfalls**: forgetting `visited` (infinite loops), marking visited too late in BFS (nodes added to the queue multiple times; mark when enqueuing), modifying the grid without checking whether that's allowed, recursion depth on huge grids (use iterative BFS).

**Example**: number of islands in a grid of `'1'` (land) and `'0'` (water). Scan cells; each unvisited `'1'` starts a DFS/BFS that marks its whole island visited and increments the count. Every cell is processed a constant number of times: O(rows × cols).

### Answer
- **Adjacency list** `O(V+E)` space; adjacency matrix `O(V²)`, good only for dense graphs or `O(1)` edge checks.
- **Grids are graphs**: neighbours via `int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}}`.
- **Visited** set/array prevents infinite loops; for cycle detection in directed graphs use three colours (unvisited, visiting, done).
- Algorithm map: unweighted shortest path → [[graph-bfs]]; components/flood fill → [[graph-dfs]] or [[union-find]]; dependencies → [[topological-sort]]; weighted shortest path → [[shortest-path]].
- Complexity of BFS/DFS: `O(V + E)`.

### How to say it in the interview
"I first identify the nodes and edges, often a grid or dependency list in disguise, and use an adjacency list. Then I pick the algorithm by the question: DFS or BFS with a visited set for reachability and components, BFS for unweighted shortest paths, Dijkstra for non-negative weights, topological sort for dependencies and cycle detection, and Union-Find for dynamic connectivity, usually O(V plus E)."

### Key points
- Adjacency list default, matrix for dense
- BFS = shortest path when edges are unweighted
- Directed cycle detection needs the "visiting" state
- Pick the algorithm from the question's shape

### Mistakes
- Marking visited when popping instead of when pushing in BFS (duplicates explode the queue).
- Using DFS to find a shortest path in an unweighted graph.

### Follow-ups
- Detect a cycle in an undirected graph (parent tracking or union-find).
- Bipartite check with BFS colouring.

## Tries
id: dsa-trie-basics
level: Medium
time: 5
tags: trie, prefix tree, autocomplete
related: trie, implement-trie-prefix-tree

### Quick
A trie stores strings character by character so prefix queries cost `O(L)` regardless of how many words exist. Use `TrieNode[26]` children for lowercase letters or a `HashMap<Character, TrieNode>` for large alphabets.

### Explanation
A **trie (prefix tree)** stores strings character by character: each node represents a prefix, and children are the possible next characters. Words sharing a prefix share the same path, so "car", "card" and "care" share the nodes for `c → a → r`. A flag on a node marks "a word ends here".

**Why use it**: operations cost **O(length of the word)**, independent of how many words are stored, and it answers **prefix questions** naturally:
- `startsWith(prefix)`: walk the prefix; if the path exists, some word has it.
- **Autocomplete**: walk to the prefix node, then DFS to collect words beneath it.
- **Word search in a grid** (Word Search II): DFS on the grid while walking the trie, pruning as soon as the current path isn't a prefix of any word, far faster than searching each word separately.
- Longest common prefix, replacing words with their shortest root, XOR-maximisation with a bit trie.

**Implementation notes**: each node has `children` (an array of 26 for lowercase letters, or a HashMap for larger alphabets) and `isEnd`; insert creates missing nodes along the path, search walks and checks `isEnd` at the end.

**Trade-off**: memory heavy (many nodes, each with a children array) compared to a HashSet. If you only need exact lookups, a HashSet is simpler; choose a trie when **prefixes** matter.

**Example**: insert "app" and "apple". `search("app")` → path exists and `isEnd` is true → true. `search("ap")` → path exists but `isEnd` false → false. `startsWith("ap")` → true.

### Answer
- Insert/search/startsWith are `O(L)` for word length L; space is `O(total characters)`.
- Mark word ends with `boolean end` (or store the word itself to avoid rebuilding it during DFS).
- Uses: autocomplete, spell check, word search on a board (prune DFS by prefix), longest common prefix, IP routing (binary trie).
- Real systems store top-k suggestions per node to avoid scanning subtrees (see [[hld-search-autocomplete]]).

### How to say it in the interview
"A trie stores words as paths of characters so words with shared prefixes share nodes. Insert, search and startsWith all run in O(word length) regardless of how many words are stored, which makes it ideal for autocomplete, prefix counting and pruning searches like Word Search II. It uses more memory than a HashSet, so I choose it when prefix queries matter."

### Key points
- O(L) operations independent of dictionary size
- Array children vs map children trade-off
- Prefix pruning in board/word searches

### Mistakes
- Forgetting the end-of-word flag, so prefixes are reported as words.

### Follow-ups
- How do you delete a word from a trie?
- How would you rank autocomplete suggestions?

## Recursion and backtracking basics
id: dsa-recursion
level: Medium
time: 6
tags: recursion, backtracking, base case, call stack
related: backtracking, subsets-and-permutations

### Quick
Recursion = base case + smaller sub-problem + combine. Backtracking = recursion over choices where you **choose → explore → un-choose**, pruning branches that cannot lead to a valid answer.

### Explanation
Recursion solves a problem by solving **smaller versions of the same problem**. Every recursive function needs:
1. A **base case** that stops the recursion (empty input, null node, index past the end).
2. A **recursive step** that moves toward the base case.
3. Trust in the **contract**: assume the call on the smaller input returns the right answer, and use it.

**Backtracking** is recursion for exploring choices: make a choice, recurse, then **undo** the choice and try the next. It's how you generate subsets, permutations, combinations, and solve N-Queens or Sudoku.

The backtracking template in words:
- If the current state is a complete answer, record a **copy** of it.
- For each possible choice: if it's valid, add it to the state, recurse, then remove it (backtrack).
- **Prune** early: skip choices that can't lead to a valid answer (sum already exceeds the target, duplicate elements after sorting).

**Complexity intuition**: subsets have 2ⁿ results, permutations n!; the work is roughly (number of results × cost to copy each). Space is the recursion depth plus the current path.

**Pitfalls**: missing or wrong base case (stack overflow), forgetting to undo the choice, adding the same list object to results (all entries change later; add `new ArrayList<>(path)`), recomputing the same subproblems (that's where memoisation and DP come in).

**Example**: subsets of `[1, 2]`. At each element choose include or exclude: `[]`, `[2]`, `[1]`, `[1, 2]`, four subsets = 2².

### Answer
- Every recursive solution needs: a base case, progress toward it, and a clear meaning of the function's return value.
- Stack depth costs memory: default JVM thread stacks handle roughly 10⁴ frames for simple methods; very deep inputs need iteration.
- **Backtracking template**:

```text
void bt(state, choices):
  if state is complete: record copy of state; return
  for choice in choices:
    if not valid(choice): continue      // prune
    apply(choice); bt(state, next choices); undo(choice)
```

- Complexity is usually exponential: subsets `O(2ⁿ·n)`, permutations `O(n!·n)`.
- When sub-problems repeat, add memoisation and you have top-down DP ([[dsa-dp-basics]]).

### How to say it in the interview
"I define the function's contract, write the base case first, and make sure each call moves toward it. For backtracking I build a path by choosing, recursing and undoing the choice, record copies of complete answers and prune invalid branches early. If the same subproblem repeats, I add memoisation, which turns it into dynamic programming."

### Key points
- Base case, progress, combine
- Choose / explore / un-choose
- Pruning and copying the state when recording an answer

### Mistakes
- Adding the mutable `List` itself to results instead of `new ArrayList<>(path)`.
- Forgetting to undo the choice.

### Follow-ups
- Convert a recursive DFS to iterative with an explicit stack.

## Dynamic programming: how do you recognise and build a DP?
id: dsa-dp-basics
level: Medium
time: 10
tags: dynamic programming, memoization, tabulation, state
related: dp-1d, dp-2d, knapsack, longest-increasing-subsequence

### Quick
DP applies when a problem has **optimal substructure** and **overlapping sub-problems**: "count the ways", "min/max cost", "is it possible" over sequences or grids. Define the state, write the transition, set base cases, choose iteration order, then compress space if a row only depends on the previous one.

### Explanation
Dynamic programming (DP) applies when a problem has **overlapping subproblems** (the same smaller question is asked many times) and **optimal substructure** (the best answer is built from best answers to smaller pieces). Instead of recomputing, you **store each subproblem's answer once**.

**A repeatable 5-step method**
1. **Define the state**: what does `dp[i]` (or `dp[i][j]`) mean, in words? e.g. "`dp[i]` = the maximum money robbing houses 0..i".
2. **Recurrence**: how does a state follow from smaller ones? "`dp[i] = max(dp[i-1], dp[i-2] + nums[i])`": skip house i, or rob it.
3. **Base cases**: `dp[0] = nums[0]`, `dp[1] = max(nums[0], nums[1])`.
4. **Order of computation**: smaller states first (left to right here).
5. **Answer location and space optimisation**: answer is `dp[n-1]`; since only the last two values are used, two variables replace the array (O(1) space).

**Top-down vs bottom-up**: top-down is recursion + memo (easier to write from the recurrence); bottom-up fills a table iteratively (no recursion depth issues, easier to optimise space). Both have the same complexity: **number of states × work per state**.

**Common DP families**: 1D (climbing stairs, house robber, coin change, longest increasing subsequence), 2D grid (unique paths, minimum path sum), two strings (longest common subsequence, edit distance), knapsack (subset sum, partition equal subset), intervals (burst balloons), and DP on trees.

**Example**: climbing stairs with 1 or 2 steps. `ways(n) = ways(n-1) + ways(n-2)`, `ways(1) = 1`, `ways(2) = 2`. For n = 5: 1, 2, 3, 5, 8, so 8 ways. Plain recursion is O(2ⁿ); DP is O(n).

### Answer
Five steps to say out loud:
1. **State**: what does `dp[i]` (or `dp[i][j]`) mean, in words? ("max money robbing houses 0..i")
2. **Transition**: how is it built from smaller states? (`dp[i] = max(dp[i-1], dp[i-2] + nums[i])`)
3. **Base cases**.
4. **Order**: fill so dependencies are ready (left to right, or by increasing length for interval DP).
5. **Answer location** and **space optimisation** (rolling variables or one row).

Families: [[dp-1d]] (stairs, robber, coin change), [[dp-2d]] (grid paths, LCS, edit distance), [[knapsack]] (subset sums), [[longest-increasing-subsequence]], interval DP (burst balloons), state-machine DP (stock with cooldown).

Top-down (memoised recursion) is easier to derive; bottom-up avoids recursion depth and is usually faster.

### How to say it in the interview
"When I see repeated subproblems and an optimal answer built from smaller answers, I use DP: define the state in words, write the recurrence, set base cases, compute in the right order and read the answer, then optimise space if only recent states are needed. Complexity is the number of states times the work per state. I often start top-down with memoisation and convert to bottom-up."

### Key points
- State definition in plain words first
- Transition + base cases + order
- Top-down vs bottom-up trade-off
- Space optimisation when only previous row/values are needed

### Mistakes
- Jumping to code before defining the state precisely.
- Greedy where DP is needed (coin change with arbitrary denominations).

### Follow-ups
- Reconstruct the actual solution (path), not just its value.

## Greedy algorithms: when is greedy safe?
id: dsa-greedy
level: Medium
time: 6
tags: greedy, exchange argument, intervals, sorting
related: intervals, non-overlapping-intervals, task-scheduler

### Quick
Greedy makes the locally best choice and never revisits it. It's correct only when you can argue (exchange argument) that some optimal solution makes the same choice. Typical: interval scheduling by earliest end, jump game, gas station, Huffman coding.

### Explanation
A greedy algorithm builds the answer by making the **locally best choice at each step** and never reconsidering it. It's fast and simple, but it's only correct when the problem has the **greedy-choice property**: a locally optimal choice is always part of some globally optimal solution. The hard part is **knowing when greedy works**.

**Classic greedy problems and their choice**
- **Interval scheduling** (maximum non-overlapping intervals / minimum removals): sort by **end time**, always take the interval that finishes earliest; it leaves the most room for the rest.
- **Jump game**: track the farthest reachable index; if the current index is beyond it, you're stuck.
- **Gas station**: if the total gas ≥ total cost, a solution exists; start after the point where the running tank went negative.
- **Meeting rooms / merging intervals**: sort by start time and merge or count overlaps.
- **Huffman coding**, Kruskal's MST, Dijkstra (greedy with a heap).

**How to justify greedy**: the **exchange argument**: take any optimal solution; show you can swap its first choice for the greedy choice without making it worse. Or find a counterexample to reject greedy.

**When greedy fails**: coin change with denominations `[1, 3, 4]` and amount 6: greedy takes 4 + 1 + 1 (3 coins), but 3 + 3 (2 coins) is optimal. That problem needs DP.

**Example**: intervals `[[1,2],[2,3],[3,4],[1,3]]`, minimum removals to make them non-overlapping. Sorted by end: `[1,2], [2,3], [1,3], [3,4]`. Take `[1,2]`, take `[2,3]`, skip `[1,3]` (overlaps), take `[3,4]`. One removal.

### Answer
- **Recognise**: sorting by one key and sweeping usually reveals a greedy structure.
- **Prove** with an exchange argument: take any optimal solution, swap its first choice with the greedy one, show it's no worse.
- Classic correct greedies: activity selection (sort by end time), minimum arrows to burst balloons, jump game (track farthest reach), assign cookies, task scheduler counting.
- Classic traps: coin change with denominations `{1, 3, 4}` for 6 (greedy 4+1+1, optimal 3+3): needs DP.

### How to say it in the interview
"Greedy makes the best local choice and never revisits it, so it's usually an O(n log n) sort plus a linear pass. I only use it when I can justify it with an exchange argument, for example sorting intervals by end time, and I test small counterexamples; if greedy fails, like coin change with arbitrary denominations, I switch to dynamic programming."

### Key points
- Local choice + proof (exchange argument)
- Sort-then-sweep structure
- Know a counterexample where greedy fails

### Mistakes
- Assuming greedy works without justification; interviewers ask "why is this optimal?"

### Follow-ups
- Prove that sorting intervals by end time maximises the number of non-overlapping intervals.

## Sorting and searching
id: dsa-sorting-searching
level: Easy
time: 6
tags: sorting, merge sort, quicksort, binary search, stability
related: binary-search, binary-search-on-answer, kth-largest-element-in-an-array

### Quick
Know merge sort (`O(n log n)`, stable, `O(n)` extra), quicksort (`O(n log n)` average, `O(n²)` worst, in place), heap sort, and counting/bucket sort for small key ranges. Binary search works on any monotonic predicate, not just sorted arrays.

### Explanation
**Sorting** is often the first step that makes a problem easy: duplicates become adjacent, two pointers become possible, intervals can be merged, and binary search becomes available. Comparison sorts can't beat **O(n log n)** in general.

| Algorithm | Time | Space | Stable? | Notes |
|---|---|---|---|---|
| Merge sort | O(n log n) always | O(n) | yes | basis of `Collections.sort`/object sorting (TimSort) |
| Quick sort | O(n log n) average, O(n²) worst | O(log n) | no | fast in practice; Java uses dual-pivot quicksort for primitives |
| Heap sort | O(n log n) | O(1) | no | rarely used directly |
| Counting/bucket/radix | O(n + k) | O(k) | yes | when values are small integers or bounded |

**Binary search** finds a target in a **sorted** (or monotonic) space in O(log n) by halving the range. Beyond "find the number", it's a powerful pattern:
- **Lower/upper bound**: first index ≥ target, first index > target (insert position, counting occurrences).
- **Rotated sorted arrays**: one half is always sorted; decide which side the target is on.
- **Binary search on the answer**: when "can we do it with value X?" is monotonic (if X works, anything bigger works), binary search X: Koko eating bananas, ship packages within D days, split array largest sum.

**Avoiding off-by-one bugs**: choose one convention and stick to it (e.g. `lo = 0, hi = n` with `while (lo < hi)` for lower bound), compute `mid = lo + (hi - lo) / 2` to avoid overflow, and make sure the range always shrinks.

**Example**: Koko eating bananas, piles `[3, 6, 7, 11]`, 8 hours. Speeds range from 1 to 11. For a speed k, hours needed = sum of ceil(pile / k). Binary search finds the smallest k with hours ≤ 8, which is 4.

### Answer
| Algorithm | Time | Space | Stable |
|---|---|---|---|
| Merge sort | `O(n log n)` | `O(n)` | Yes |
| Quicksort | `O(n log n)` avg, `O(n²)` worst | `O(log n)` | No |
| Heap sort | `O(n log n)` | `O(1)` | No |
| Counting sort | `O(n + k)` | `O(k)` | Yes |
| TimSort (Java objects) | `O(n log n)`, `O(n)` on sorted runs | `O(n)` | Yes |

- **QuickSelect** finds the k-th element in `O(n)` average.
- **Binary search** template: find the first index where `predicate(i)` becomes true ([[binary-search]]); extends to searching the answer space ([[binary-search-on-answer]]).
- Comparators: `Comparator.comparingInt(a -> a[0]).thenComparingInt(a -> a[1])`.

### How to say it in the interview
"I sort when ordering unlocks the problem, like merging intervals or two pointers, and know merge sort is stable O(n log n) with O(n) space while quicksort is faster in practice but worst-case O(n²). I use binary search on sorted data and, more generally, on any monotonic condition, including searching the answer space, with one consistent boundary convention to avoid off-by-one errors."

### Key points
- Complexity, space and stability table
- QuickSelect for k-th element
- Binary search on monotonic predicates

### Mistakes
- Off-by-one errors in binary search loop bounds; pick one template and use it consistently.

### Follow-ups
- Why does Java use TimSort for objects but dual-pivot quicksort for primitives? (Stability matters for objects; primitives have no identity.)

## Bit manipulation essentials
id: dsa-bits-basics
level: Easy
time: 5
tags: bits, xor, masks
related: bit-manipulation, single-number

### Quick
Know the tricks: `x & (x - 1)` clears the lowest set bit, `x & -x` isolates it, XOR cancels pairs (`a ^ a = 0`), `1 << i` builds masks, and `>>>` is the unsigned shift in Java.

### Explanation
Bit manipulation works directly on the binary representation of integers. It shows up in a handful of classic problems and in low-level optimisations (flags, masks, compact sets).

**Operators**: `&` (and), `|` (or), `^` (xor), `~` (not), `<<` (shift left = multiply by 2), `>>` (arithmetic shift right, keeps the sign), `>>>` (logical shift right in Java, fills with zeros).

**Tricks worth memorising**
- Check bit i: `(x >> i) & 1`. Set: `x | (1 << i)`. Clear: `x & ~(1 << i)`. Toggle: `x ^ (1 << i)`.
- `x & (x - 1)` **removes the lowest set bit**: counting set bits (Brian Kernighan), checking a power of two (`x > 0 && (x & (x - 1)) == 0`).
- `x & -x` isolates the lowest set bit (used in Fenwick trees).
- **XOR properties**: `a ^ a = 0`, `a ^ 0 = a`, order doesn't matter. So XOR of all numbers cancels pairs: "single number" (every element appears twice except one) and "missing number" (XOR indices with values).
- **Bitmask as a set**: an int with n bits represents a subset of n items: enumerate all subsets with `for mask in 0..(1 << n) - 1`, used in bitmask DP (travelling salesman for small n).

**Java details**: `int` is 32-bit two's complement, `long` is 64-bit; use `1L << i` for shifts beyond 31; `Integer.bitCount`, `Integer.highestOneBit`, `Integer.numberOfTrailingZeros` exist and are fast.

**Example**: single number in `[4, 1, 2, 1, 2]`. XOR everything: `4 ^ 1 ^ 2 ^ 1 ^ 2 = 4 ^ (1 ^ 1) ^ (2 ^ 2) = 4`. O(n) time, O(1) space, no HashMap needed.

### Answer
- Check bit i: `(x >> i) & 1`; set: `x | (1 << i)`; clear: `x & ~(1 << i)`; toggle: `x ^ (1 << i)`.
- Power of two: `x > 0 && (x & (x - 1)) == 0`.
- Count bits: `Integer.bitCount(x)` or Kernighan's loop.
- **Subsets as masks**: iterate `mask` from `0` to `(1 << n) - 1` for n ≤ 20.
- Java ints are 32-bit two's complement; `>>` keeps the sign, `>>>` fills with zeros.

### How to say it in the interview
"I use bit operations for checking, setting and clearing bits, x and x minus one to drop the lowest set bit for counting bits or power-of-two checks, XOR's self-cancelling property for problems like single number or missing number, and integers as bitmasks to represent subsets for enumeration or bitmask DP, remembering Java's 32-bit int and using 1L for wider shifts."

### Key points
- Lowest set bit tricks
- XOR pair cancellation
- Bitmask enumeration of subsets

### Mistakes
- Using `>>` on negative numbers when an unsigned shift was needed.
- `1 << 31` is negative in Java; use `1L << i` for 64-bit masks.

### Follow-ups
- Find two numbers that appear once when all others appear twice.
