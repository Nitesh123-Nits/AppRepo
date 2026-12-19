title: DSA Fundamentals
blurb: The data-structure facts every coding round assumes: costs, trade-offs and the Java classes to reach for.
group: Fundamentals

Use this chapter as a checklist before starting the patterns. Each card answers the question an interviewer asks when you pick a structure: *why this one, and what does it cost?*

## Time and space complexity: how do you analyse an algorithm?
id: dsa-complexity
level: Easy
time: 8
tags: big o, complexity, amortized, space
related: dsa-arrays-strings, dsa-recursion

### Quick
Count how work grows with input size and keep the dominant term: loops multiply, sequential blocks add, recursion is *branches^depth* (or the recurrence's solution). State both time and extra space, and say "amortized" when a rare expensive step is averaged out (ArrayList growth, HashMap resize).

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

### Answer
- **Access** `O(1)`; **search** `O(n)` unsorted, `O(log n)` sorted; **insert/delete at index** `O(n)` (shift).
- **ArrayList**: amortized `O(1)` append, `O(n)` `remove(0)`; use `ArrayDeque` if you pop from the front.
- **Strings**: `charAt` `O(1)`, `substring` `O(k)` (copies since Java 7u6), concatenation in a loop `O(n²)`.
- **Tools**: `Arrays.sort` (dual-pivot quicksort for primitives, TimSort for objects, which is stable), `Arrays.fill`, `int[26]` frequency arrays, `s.toCharArray()`, `String.valueOf(chars)`.
- Patterns that live here: [[two-pointers]], [[sliding-window]], [[prefix-sum]], in-place reversal, matrix traversal.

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

### Answer
- `Stack` (legacy, synchronized, extends `Vector`) and `LinkedList` work but `ArrayDeque` is faster and is the recommended choice. It does **not** allow `null`.
- **Stack problems**: parentheses validation, expression evaluation, [[monotonic-stack]] (next greater element), iterative DFS, undo history.
- **Queue problems**: [[graph-bfs]] shortest path in unweighted graphs, level-order traversal, producer/consumer.
- **Deque**: both ends in `O(1)`; powers the [[monotonic-queue]] (sliding window maximum).
- **PriorityQueue** is not FIFO: it's a heap (see [[dsa-heap]]).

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

### Answer
- Idioms: `map.merge(k, 1, Integer::sum)`, `map.getOrDefault(k, 0)`, `map.computeIfAbsent(k, x -> new ArrayList<>())`.
- **Complement lookup**: store what you've seen, check for `target - x` ([[two-sum]]).
- **Canonical key**: group items by a normalised form (sorted letters, count signature) ([[group-anagrams]]).
- **Prefix + map**: count subarrays with a property ([[subarray-sum-equals-k]]).
- `TreeMap` when you need order: `floorKey`, `ceilingKey`, range queries in `O(log n)`.
- Internals (buckets, treeify, resize) are covered in [[hashmap-internals]].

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

### Answer
- **DFS** recursively: pre-order (node, left, right) to copy/serialize; in-order (left, node, right) gives BST sorted order; post-order (children first) for height, diameter and anything that needs child results.
- **BFS** with a queue for level-by-level work and shortest depth.
- **BST invariant**: every node in the left subtree < node < every node in the right subtree (not just the immediate children).
- **Balanced trees** in Java: `TreeMap`/`TreeSet` are red-black trees: `O(log n)` insert, delete, floor and ceiling.
- **Recursion template**: return a value from children, combine, optionally update a global answer (e.g. max path sum).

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

### Answer
- Stored as an array: children of `i` at `2i+1`, `2i+2`; heapify is `O(n)`.
- **Top-K**: keep a heap of size k: min-heap for the k largest; total `O(n log k)`.
- **Two heaps**: running median (max-heap low half, min-heap high half).
- **Merging k sorted streams**: heap of the current head of each stream.
- **Scheduling**: Dijkstra, task scheduling, meeting rooms (heap of end times).
- `PriorityQueue.remove(Object)` is `O(n)`; for "decrease key" push a new entry and skip stale ones on poll.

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

### Answer
- **Adjacency list** `O(V+E)` space; adjacency matrix `O(V²)`, good only for dense graphs or `O(1)` edge checks.
- **Grids are graphs**: neighbours via `int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}}`.
- **Visited** set/array prevents infinite loops; for cycle detection in directed graphs use three colours (unvisited, visiting, done).
- Algorithm map: unweighted shortest path → [[graph-bfs]]; components/flood fill → [[graph-dfs]] or [[union-find]]; dependencies → [[topological-sort]]; weighted shortest path → [[shortest-path]].
- Complexity of BFS/DFS: `O(V + E)`.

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

### Answer
- Insert/search/startsWith are `O(L)` for word length L; space is `O(total characters)`.
- Mark word ends with `boolean end` (or store the word itself to avoid rebuilding it during DFS).
- Uses: autocomplete, spell check, word search on a board (prune DFS by prefix), longest common prefix, IP routing (binary trie).
- Real systems store top-k suggestions per node to avoid scanning subtrees (see [[hld-search-autocomplete]]).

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

### Answer
Five steps to say out loud:
1. **State**: what does `dp[i]` (or `dp[i][j]`) mean, in words? ("max money robbing houses 0..i")
2. **Transition**: how is it built from smaller states? (`dp[i] = max(dp[i-1], dp[i-2] + nums[i])`)
3. **Base cases**.
4. **Order**: fill so dependencies are ready (left to right, or by increasing length for interval DP).
5. **Answer location** and **space optimisation** (rolling variables or one row).

Families: [[dp-1d]] (stairs, robber, coin change), [[dp-2d]] (grid paths, LCS, edit distance), [[knapsack]] (subset sums), [[longest-increasing-subsequence]], interval DP (burst balloons), state-machine DP (stock with cooldown).

Top-down (memoised recursion) is easier to derive; bottom-up avoids recursion depth and is usually faster.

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

### Answer
- **Recognise**: sorting by one key and sweeping usually reveals a greedy structure.
- **Prove** with an exchange argument: take any optimal solution, swap its first choice with the greedy one, show it's no worse.
- Classic correct greedies: activity selection (sort by end time), minimum arrows to burst balloons, jump game (track farthest reach), assign cookies, task scheduler counting.
- Classic traps: coin change with denominations `{1, 3, 4}` for 6 (greedy 4+1+1, optimal 3+3): needs DP.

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

### Answer
- Check bit i: `(x >> i) & 1`; set: `x | (1 << i)`; clear: `x & ~(1 << i)`; toggle: `x ^ (1 << i)`.
- Power of two: `x > 0 && (x & (x - 1)) == 0`.
- Count bits: `Integer.bitCount(x)` or Kernighan's loop.
- **Subsets as masks**: iterate `mask` from `0` to `(1 << n) - 1` for n ≤ 20.
- Java ints are 32-bit two's complement; `>>` keeps the sign, `>>>` fills with zeros.

### Key points
- Lowest set bit tricks
- XOR pair cancellation
- Bitmask enumeration of subsets

### Mistakes
- Using `>>` on negative numbers when an unsigned shift was needed.
- `1 << 31` is negative in Java; use `1L << i` for 64-bit masks.

### Follow-ups
- Find two numbers that appear once when all others appear twice.
