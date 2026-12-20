title: Topological Sorting
blurb: Order a DAG so every edge points forward: Kahn's BFS on in-degrees or DFS post-order.
group: Patterns

### Recognise it
- Prerequisites, build order, dependency resolution, "is there a cycle in a directed graph?", ordering from pairwise comparisons.

![Kahn's algorithm: repeatedly take a node with no remaining dependencies](illus:topo)

### Template (Kahn)
```java
int[] indeg = new int[n];
for (int[] e : edges) { adj.get(e[0]).add(e[1]); indeg[e[1]]++; }
Deque<Integer> q = new ArrayDeque<>();
for (int i = 0; i < n; i++) if (indeg[i] == 0) q.offer(i);
List<Integer> order = new ArrayList<>();
while (!q.isEmpty()) {
    int u = q.poll(); order.add(u);
    for (int v : adj.get(u)) if (--indeg[v] == 0) q.offer(v);
}
// order.size() < n  ⇒  there is a cycle
```

> [!NOTE] Real systems: Maven/Gradle module order, Spring bean initialisation order, workflow schedulers (Airflow DAGs), database migration dependencies.

## Course Schedule
level: Medium
lc: 207
leetcode: course-schedule
type: problem
time: 20
tags: graph, topological sort, cycle detection
lists: top50, top75
related: course-schedule-ii, alien-dictionary

### Quick
Courses are nodes, prerequisites are edges; all courses can be finished iff the graph has no cycle. Run Kahn's algorithm and check that every node was processed. `O(V + E)`.

### Problem
Given `numCourses` and pairs `[a, b]` meaning "take b before a", return whether all courses can be finished.

### Example
`2, [[1,0]]` → `true`; `2, [[1,0],[0,1]]` → `false`

### Constraints
`1 ≤ V ≤ 2000`, `E ≤ 5000`.

### Approach
Kahn's BFS (or DFS with three colours).

### Intuition
1. A course with no remaining prerequisites can be taken now.
2. Taking it may free others.
3. Nodes on a cycle never reach in-degree 0.

### Complexity
Time `O(V + E)`, space `O(V + E)`.

### Code
```java
class Solution {
    public boolean canFinish(int n, int[][] prereq) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        int[] indeg = new int[n];
        for (int[] p : prereq) { adj.get(p[1]).add(p[0]); indeg[p[0]]++; }
        Deque<Integer> q = new ArrayDeque<>();
        for (int i = 0; i < n; i++) if (indeg[i] == 0) q.offer(i);
        int done = 0;
        while (!q.isEmpty()) {
            int u = q.poll();
            done++;
            for (int v : adj.get(u)) if (--indeg[v] == 0) q.offer(v);
        }
        return done == n;
    }
}
```

### Edge cases
- No prerequisites; self-dependency `[0,0]`; disconnected components.

### Mistakes
- Reversing edge direction (it doesn't change cycle detection, but it does change the order in Course Schedule II).

### Follow-ups
- Return a valid order ([[course-schedule-ii]]); minimum semesters (count BFS levels).

## Course Schedule II
level: Medium
lc: 210
leetcode: course-schedule-ii
type: problem
time: 20
tags: graph, topological sort
lists: top75
related: course-schedule, alien-dictionary

### Quick
Same Kahn's algorithm, but record nodes in the order they're dequeued; return an empty array if fewer than n were processed. `O(V + E)`.

### Problem
Return an ordering of courses that satisfies all prerequisites, or an empty array if impossible.

### Example
`4, [[1,0],[2,0],[3,1],[3,2]]` → `[0,1,2,3]` or `[0,2,1,3]`

### Constraints
`1 ≤ V ≤ 2000`.

### Approach
Kahn's algorithm with output order.

### Intuition
1. Dequeue order respects every edge: a node is enqueued only after all its prerequisites were output.

### Complexity
Time `O(V + E)`, space `O(V + E)`.

### Code
```java
class Solution {
    public int[] findOrder(int n, int[][] prereq) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        int[] indeg = new int[n];
        for (int[] p : prereq) { adj.get(p[1]).add(p[0]); indeg[p[0]]++; }
        Deque<Integer> q = new ArrayDeque<>();
        for (int i = 0; i < n; i++) if (indeg[i] == 0) q.offer(i);
        int[] order = new int[n];
        int k = 0;
        while (!q.isEmpty()) {
            int u = q.poll();
            order[k++] = u;
            for (int v : adj.get(u)) if (--indeg[v] == 0) q.offer(v);
        }
        return k == n ? order : new int[0];
    }
}
```

### Edge cases
- Multiple valid orders (any is accepted); cycle → empty.

### Mistakes
- Returning a partial order when a cycle exists.

### Follow-ups
- Lexicographically smallest order (use a `PriorityQueue` instead of a queue).

## Alien Dictionary
level: Hard
lc: 269
leetcode: alien-dictionary
premium: yes
type: problem
time: 30
tags: graph, topological sort, strings
lists: top75
related: course-schedule-ii

### Quick
Compare each adjacent pair of words; the first differing characters give an edge `a → b`. Topologically sort the letters. Invalid if a word is followed by its own proper prefix, or if there is a cycle. `O(total characters)`.

### Problem
Given words sorted in an unknown alphabet, return a valid order of the letters, or `""` if none exists.

### Example
`["wrt","wrf","er","ett","rftt"]` → `"wertf"`

### Constraints
`1 ≤ words ≤ 100`, `1 ≤ length ≤ 100`, lowercase letters.

### Approach
Build the precedence graph from adjacent pairs, then Kahn's algorithm.

### Intuition
1. Only the first difference between two adjacent words carries information.
2. All letters that appear must be in the output, even those without edges.
3. `"abc"` before `"ab"` contradicts any order.

### Complexity
Time `O(C)` for C total characters, space `O(1)` (at most 26 letters, 26² edges).

### Code
```java
class Solution {
    public String alienOrder(String[] words) {
        Map<Character, Set<Character>> adj = new HashMap<>();
        Map<Character, Integer> indeg = new HashMap<>();
        for (String w : words) for (char c : w.toCharArray()) { adj.putIfAbsent(c, new HashSet<>()); indeg.putIfAbsent(c, 0); }
        for (int i = 0; i + 1 < words.length; i++) {
            String a = words[i], b = words[i + 1];
            if (a.length() > b.length() && a.startsWith(b)) return "";
            for (int j = 0; j < Math.min(a.length(), b.length()); j++) {
                char x = a.charAt(j), y = b.charAt(j);
                if (x != y) {
                    if (adj.get(x).add(y)) indeg.merge(y, 1, Integer::sum);
                    break;
                }
            }
        }
        Deque<Character> q = new ArrayDeque<>();
        for (var e : indeg.entrySet()) if (e.getValue() == 0) q.offer(e.getKey());
        StringBuilder sb = new StringBuilder();
        while (!q.isEmpty()) {
            char c = q.poll();
            sb.append(c);
            for (char nb : adj.get(c)) if (indeg.merge(nb, -1, Integer::sum) == 0) q.offer(nb);
        }
        return sb.length() == indeg.size() ? sb.toString() : "";
    }
}
```

### Edge cases
- Single word (any order of its letters); prefix violation; duplicate edges (the `Set` prevents double-counting in-degree).

### Mistakes
- Comparing all pairs of words instead of adjacent ones; adding edges past the first difference.

### Follow-ups
- Return all valid orders (backtracking over zero in-degree choices).
