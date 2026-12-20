title: Graph BFS
blurb: Shortest paths in unweighted graphs and grids, including multi-source BFS.
group: Patterns

### Recognise it
- "Minimum number of steps / moves / transformations", unweighted edges.
- Spreading from many sources at once (rotting oranges, walls and gates): **multi-source BFS**: enqueue all sources first.

![BFS explores in rings of equal distance](illus:graph-bfs)

### Template (grid)
```java
int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}};
Deque<int[]> q = new ArrayDeque<>();
q.offer(new int[]{sr, sc}); seen[sr][sc] = true;
for (int steps = 0; !q.isEmpty(); steps++) {
    for (int size = q.size(); size > 0; size--) {
        int[] cur = q.poll();
        if (isTarget(cur)) return steps;
        for (int[] d : dirs) {
            int r = cur[0] + d[0], c = cur[1] + d[1];
            if (r < 0 || c < 0 || r >= R || c >= C || seen[r][c] || blocked(r, c)) continue;
            seen[r][c] = true;                 // mark when enqueuing
            q.offer(new int[]{r, c});
        }
    }
}
```

## Rotting Oranges
level: Medium
lc: 994
leetcode: rotting-oranges
type: problem
time: 20
tags: graph, bfs, grid, multi-source
lists: top50, top75
related: number-of-islands

### Quick
Multi-source BFS from all rotten oranges at once; each BFS level is one minute. Count fresh oranges and decrement as they rot; if any remain, return -1. `O(R·C)`.

### Problem
Each minute, fresh oranges (1) adjacent to rotten ones (2) rot. Return minutes until none are fresh, or -1 if impossible.

### Example
`[[2,1,1],[1,1,0],[0,1,1]]` → `4`

### Constraints
`1 ≤ R, C ≤ 10`.

### Approach
Level-by-level multi-source BFS.

### Intuition
1. All rotten oranges spread simultaneously, which is exactly BFS levels starting from all of them.
2. The number of levels processed while fresh oranges remain is the answer.

### Complexity
Time `O(R·C)`, space `O(R·C)`.

### Code
```java
class Solution {
    public int orangesRotting(int[][] g) {
        int R = g.length, C = g[0].length, fresh = 0;
        Deque<int[]> q = new ArrayDeque<>();
        for (int r = 0; r < R; r++)
            for (int c = 0; c < C; c++) {
                if (g[r][c] == 2) q.offer(new int[]{r, c});
                else if (g[r][c] == 1) fresh++;
            }
        int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}};
        int minutes = 0;
        while (!q.isEmpty() && fresh > 0) {
            for (int size = q.size(); size > 0; size--) {
                int[] cur = q.poll();
                for (int[] d : dirs) {
                    int r = cur[0] + d[0], c = cur[1] + d[1];
                    if (r < 0 || c < 0 || r >= R || c >= C || g[r][c] != 1) continue;
                    g[r][c] = 2;
                    fresh--;
                    q.offer(new int[]{r, c});
                }
            }
            minutes++;
        }
        return fresh == 0 ? minutes : -1;
    }
}
```

### Edge cases
- No fresh oranges → 0; unreachable fresh orange → -1.

### Mistakes
- Running a separate BFS from each rotten orange (wrong timing and slower).
- Counting a final empty level as a minute (the `fresh > 0` guard prevents it).

### Follow-ups
- Walls and gates / 01-matrix (distance to nearest 0): same multi-source BFS.

## Word Ladder
level: Hard
lc: 127
leetcode: word-ladder
type: problem
time: 30
tags: graph, bfs, strings, shortest path
lists: top75
related: rotting-oranges

### Quick
BFS over words: neighbours differ by one letter. Generate neighbours by changing each position to `a..z` and checking a `HashSet` of the dictionary (remove words once visited). `O(N·L·26)`.

### Problem
Return the number of words in the shortest transformation sequence from `beginWord` to `endWord`, changing one letter at a time, every intermediate word in `wordList`. Return 0 if impossible.

### Example
`hit → hot → dot → dog → cog` → `5`

### Constraints
`1 ≤ L ≤ 10`, `1 ≤ N ≤ 5000`.

### Approach
Unweighted shortest path = BFS; implicit graph.

### Intuition
1. Each word is a node; one-letter differences are edges.
2. Generating 26·L candidates per word is cheaper than comparing against all N words.
3. Removing a word from the set when enqueued marks it visited.

### Complexity
Time `O(N·L²·26)` counting string building, space `O(N·L)`.

### Code
```java
class Solution {
    public int ladderLength(String begin, String end, List<String> wordList) {
        Set<String> dict = new HashSet<>(wordList);
        if (!dict.contains(end)) return 0;
        Deque<String> q = new ArrayDeque<>();
        q.offer(begin);
        dict.remove(begin);
        for (int steps = 1; !q.isEmpty(); steps++) {
            for (int size = q.size(); size > 0; size--) {
                char[] w = q.poll().toCharArray();
                for (int i = 0; i < w.length; i++) {
                    char orig = w[i];
                    for (char c = 'a'; c <= 'z'; c++) {
                        if (c == orig) continue;
                        w[i] = c;
                        String next = new String(w);
                        if (next.equals(end)) return steps + 1;
                        if (dict.remove(next)) q.offer(next);
                    }
                    w[i] = orig;
                }
            }
        }
        return 0;
    }
}
```

### Edge cases
- `endWord` not in the list → 0; `beginWord` not in the list (allowed).

### Mistakes
- Comparing every pair of words to build an explicit graph: `O(N²·L)`.

### Follow-ups
- Bidirectional BFS (expand the smaller frontier) cuts the search dramatically; Word Ladder II (all shortest paths: BFS layers + backtracking).
