title: Graph DFS
blurb: Flood fill, connected components, cloning and reachability from boundaries.
group: Patterns

### Recognise it
- Count/label connected regions; "can you reach"; copy a graph; reverse thinking from the borders.

### Template (grid flood fill)
```java
void dfs(char[][] g, int r, int c) {
    if (r < 0 || c < 0 || r >= g.length || c >= g[0].length || g[r][c] != '1') return;
    g[r][c] = '0';                        // mark visited
    dfs(g, r + 1, c); dfs(g, r - 1, c); dfs(g, r, c + 1); dfs(g, r, c - 1);
}
```

> [!WARN] Recursion depth equals the region size; a 1000×1000 all-land grid overflows the default stack. Mention an explicit stack or BFS for production code.

## Number of Islands
level: Medium
lc: 200
leetcode: number-of-islands
type: problem
time: 15
tags: graph, dfs, grid, components
lists: top50, top75
related: rotting-oranges, number-of-connected-components-in-an-undirected-graph

### Quick
Scan the grid; each time you find unvisited land, count an island and flood-fill it (DFS/BFS) to mark the whole island visited. `O(R·C)`.

### Problem
Count islands (groups of `'1'` connected horizontally/vertically) in a grid of `'1'` and `'0'`.

### Example
`[["1","1","0"],["1","0","0"],["0","0","1"]]` → `2`

### Constraints
`1 ≤ R, C ≤ 300`.

### Approach
Connected components via flood fill.

### Intuition
1. Every flood fill consumes exactly one island.
2. Mutating the grid (or a visited array) prevents recounting.

### Complexity
Time `O(R·C)`, space `O(R·C)` worst-case recursion.

### Code
```java
class Solution {
    public int numIslands(char[][] grid) {
        int count = 0;
        for (int r = 0; r < grid.length; r++)
            for (int c = 0; c < grid[0].length; c++)
                if (grid[r][c] == '1') { count++; sink(grid, r, c); }
        return count;
    }
    private void sink(char[][] g, int r, int c) {
        if (r < 0 || c < 0 || r >= g.length || c >= g[0].length || g[r][c] != '1') return;
        g[r][c] = '0';
        sink(g, r + 1, c); sink(g, r - 1, c); sink(g, r, c + 1); sink(g, r, c - 1);
    }
}
```

### Edge cases
- All water; all land; single row/column.

### Mistakes
- Mutating input when the interviewer wants it preserved (use a visited array).

### Follow-ups
- Islands added one at a time (Number of Islands II): [[union-find]].
- Max area of island; number of distinct island shapes (normalise the path signature).

## Clone Graph
level: Medium
lc: 133
leetcode: clone-graph
type: problem
time: 15
tags: graph, dfs, hashing, deep copy
lists: top75
related: number-of-islands

### Quick
DFS with a map from original node to its clone; create the clone on first visit, then recursively clone neighbours, reusing clones from the map to handle cycles. `O(V + E)`.

### Problem
Return a deep copy of a connected undirected graph given a reference to one node.

### Example
`[[2,4],[1,3],[2,4],[1,3]]` → an identical, separate graph

### Constraints
`0 ≤ V ≤ 100`, unique values.

### Approach
Memoised DFS (the map is both the visited set and the result).

### Intuition
1. Cycles mean you'll revisit nodes; the map returns the existing clone instead of recursing forever.
2. Put the clone in the map **before** cloning neighbours.

### Complexity
Time `O(V + E)`, space `O(V)`.

### Code
```java
class Solution {
    private final Map<Node, Node> clones = new HashMap<>();
    public Node cloneGraph(Node node) {
        if (node == null) return null;
        Node copy = clones.get(node);
        if (copy != null) return copy;
        copy = new Node(node.val);
        clones.put(node, copy);
        for (Node nb : node.neighbors) copy.neighbors.add(cloneGraph(nb));
        return copy;
    }
}
```

### Edge cases
- Null input; single node without neighbours; self-loop.

### Mistakes
- Registering the clone after recursing into neighbours → infinite recursion on cycles.

### Follow-ups
- Copy list with random pointer (same map idea, or interleaving nodes for `O(1)` space).

## Pacific Atlantic Water Flow
level: Medium
lc: 417
leetcode: pacific-atlantic-water-flow
type: problem
time: 25
tags: graph, dfs, grid, reverse search
lists: top75
related: number-of-islands, rotting-oranges

### Quick
Reverse the flow: DFS uphill from all Pacific border cells and from all Atlantic border cells separately; cells reached by both searches are the answer. `O(R·C)`.

### Problem
Water flows to neighbours with height ≤ current. Return cells from which water can reach both the Pacific (top/left edges) and the Atlantic (bottom/right edges).

### Example
The classic 5×5 example returns 7 cells, e.g. `[0,4],[1,3],[1,4],[2,2],[3,0],[3,1],[4,0]`.

### Constraints
`1 ≤ R, C ≤ 200`.

### Approach
Two multi-source searches from the oceans, moving to neighbours that are **≥** the current height.

### Intuition
1. Searching from every cell would be `O((R·C)²)`.
2. "Can reach the ocean" from a cell ⇔ "the ocean can climb to the cell".
3. Intersect the two reachable sets.

### Complexity
Time `O(R·C)`, space `O(R·C)`.

### Code
```java
class Solution {
    private int R, C;
    public List<List<Integer>> pacificAtlantic(int[][] h) {
        R = h.length; C = h[0].length;
        boolean[][] pac = new boolean[R][C], atl = new boolean[R][C];
        for (int r = 0; r < R; r++) { dfs(h, pac, r, 0, 0); dfs(h, atl, r, C - 1, 0); }
        for (int c = 0; c < C; c++) { dfs(h, pac, 0, c, 0); dfs(h, atl, R - 1, c, 0); }
        List<List<Integer>> res = new ArrayList<>();
        for (int r = 0; r < R; r++)
            for (int c = 0; c < C; c++)
                if (pac[r][c] && atl[r][c]) res.add(List.of(r, c));
        return res;
    }
    private void dfs(int[][] h, boolean[][] seen, int r, int c, int prev) {
        if (r < 0 || c < 0 || r >= R || c >= C || seen[r][c] || h[r][c] < prev) return;
        seen[r][c] = true;
        dfs(h, seen, r + 1, c, h[r][c]); dfs(h, seen, r - 1, c, h[r][c]);
        dfs(h, seen, r, c + 1, h[r][c]); dfs(h, seen, r, c - 1, h[r][c]);
    }
}
```

### Edge cases
- Single cell (touches both oceans); flat grid (all cells).

### Mistakes
- Using `>` instead of `≥` when climbing (equal heights allow flow).

### Follow-ups
- Surrounded regions (mark border-connected 'O's first, flip the rest).
