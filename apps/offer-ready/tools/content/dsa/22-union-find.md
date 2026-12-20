title: Union Find / Disjoint Set
blurb: Near-constant-time "are these connected?" and "merge these groups" with path compression and union by rank.
group: Patterns

### Recognise it
- Dynamic connectivity, counting components as edges arrive, detecting a cycle in an undirected graph, grouping equivalent items (accounts, synonyms), Kruskal's MST.

![Disjoint sets as a forest](illus:union-find)

### Template
```java
class DSU {
    int[] parent, rank; int components;
    DSU(int n) { parent = new int[n]; rank = new int[n]; components = n; for (int i = 0; i < n; i++) parent[i] = i; }
    int find(int x) { return parent[x] == x ? x : (parent[x] = find(parent[x])); }   // path compression
    boolean union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return false;                       // already connected → edge closes a cycle
        if (rank[ra] < rank[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        if (rank[ra] == rank[rb]) rank[ra]++;
        components--;
        return true;
    }
}
```

> [!KEY] With both optimisations each operation is `O(α(n))`, effectively constant.

## Number of Connected Components in an Undirected Graph
level: Medium
lc: 323
leetcode: number-of-connected-components-in-an-undirected-graph
premium: yes
type: problem
time: 15
tags: union find, graph, components
lists: top75
related: number-of-islands, redundant-connection

### Quick
Start with n components; every successful union of two different roots reduces the count by one. `O(E·α(n))`.

### Problem
Given n nodes and undirected edges, return the number of connected components.

### Example
`n = 5, [[0,1],[1,2],[3,4]]` → `2`

### Constraints
`1 ≤ n ≤ 2000`, `E ≤ 5000`.

### Approach
Disjoint set union (DFS/BFS works equally well).

### Intuition
1. Each union that merges two groups removes one component.

### Complexity
Time `O(n + E·α(n))`, space `O(n)`.

### Code
```java
class Solution {
    private int[] parent;
    public int countComponents(int n, int[][] edges) {
        parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        int components = n;
        for (int[] e : edges) {
            int a = find(e[0]), b = find(e[1]);
            if (a != b) { parent[a] = b; components--; }
        }
        return components;
    }
    private int find(int x) { return parent[x] == x ? x : (parent[x] = find(parent[x])); }
}
```

### Edge cases
- No edges → n; duplicate edges.

### Mistakes
- Forgetting path compression on very long chains (still correct, slower).

### Follow-ups
- Edges arrive online and you must answer after each one: union-find is the natural fit, DFS is not.

## Redundant Connection
level: Medium
lc: 684
leetcode: redundant-connection
type: problem
time: 15
tags: union find, graph, cycle
lists: top75
related: number-of-connected-components-in-an-undirected-graph

### Quick
Process edges in order; the first edge whose endpoints already share a root closes a cycle: return it. `O(n·α(n))`.

### Problem
A tree with n nodes had one extra edge added. Return the edge that can be removed to restore a tree (the last such edge in input order).

### Example
`[[1,2],[1,3],[2,3]]` → `[2,3]`

### Constraints
`3 ≤ n ≤ 1000`, nodes labelled `1..n`.

### Approach
Union-find cycle detection.

### Intuition
1. Before the redundant edge, every union merges two separate trees.
2. The redundant edge connects two nodes that are already connected.

### Complexity
Time `O(n·α(n))`, space `O(n)`.

### Code
```java
class Solution {
    private int[] parent;
    public int[] findRedundantConnection(int[][] edges) {
        parent = new int[edges.length + 1];
        for (int i = 0; i < parent.length; i++) parent[i] = i;
        for (int[] e : edges) {
            int a = find(e[0]), b = find(e[1]);
            if (a == b) return e;
            parent[a] = b;
        }
        return new int[0];
    }
    private int find(int x) { return parent[x] == x ? x : (parent[x] = find(parent[x])); }
}
```

### Edge cases
- The redundant edge is the last one; labels start at 1.

### Mistakes
- 0-indexed parent array of size n with 1-based labels (off-by-one).

### Follow-ups
- Directed version (LC 685): handle a node with two parents plus cycles.

## Accounts Merge
level: Medium
lc: 721
leetcode: accounts-merge
type: problem
time: 25
tags: union find, hashing, strings
related: redundant-connection, group-anagrams

### Quick
Union emails that appear in the same account (map each email to the first account index that owned it), then group emails by root account, sort each group and prepend the name. `O(N log N)` for sorting.

### Problem
Each account is `[name, email1, email2, …]`. Two accounts belong to the same person if they share an email. Merge them and return each person's name followed by their sorted emails.

### Example
`[["John","a@x","b@x"],["John","c@x","a@x"],["Mary","m@x"]]` → `[["John","a@x","b@x","c@x"],["Mary","m@x"]]`

### Constraints
`1 ≤ accounts ≤ 1000`, `≤ 10` emails each.

### Approach
Union-find over account indices keyed by email ownership.

### Intuition
1. Shared emails make accounts equivalent; equivalence is transitive, so DSU fits.
2. The first owner of each email is the representative we union with.

### Complexity
Time `O(N·α + N log N)` for N emails, space `O(N)`.

### Code
```java
class Solution {
    private int[] parent;
    public List<List<String>> accountsMerge(List<List<String>> accounts) {
        int n = accounts.size();
        parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        Map<String, Integer> owner = new HashMap<>();
        for (int i = 0; i < n; i++)
            for (int j = 1; j < accounts.get(i).size(); j++) {
                Integer prev = owner.putIfAbsent(accounts.get(i).get(j), i);
                if (prev != null) parent[find(i)] = find(prev);
            }
        Map<Integer, TreeSet<String>> groups = new HashMap<>();
        for (var e : owner.entrySet()) groups.computeIfAbsent(find(e.getValue()), k -> new TreeSet<>()).add(e.getKey());
        List<List<String>> res = new ArrayList<>();
        for (var e : groups.entrySet()) {
            List<String> row = new ArrayList<>();
            row.add(accounts.get(e.getKey()).get(0));
            row.addAll(e.getValue());
            res.add(row);
        }
        return res;
    }
    private int find(int x) { return parent[x] == x ? x : (parent[x] = find(parent[x])); }
}
```

### Edge cases
- Same name, different people (no shared email): must stay separate.

### Mistakes
- Merging by name.

### Follow-ups
- Identity resolution at scale (entity resolution jobs in Spark use connected components the same way).
