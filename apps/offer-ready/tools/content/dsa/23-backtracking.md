title: Backtracking
blurb: Explore a tree of choices depth-first, undoing each choice and pruning dead branches early.
group: Patterns

### Recognise it
- "Return all combinations / placements / paths", constraint satisfaction (N-Queens, Sudoku), word search on a board.
- Small n (≤ 15–20) where exponential search is acceptable.

![Backtracking walks a tree of choices](illus:backtracking)

### Template
```java
void backtrack(int start, List<Integer> path) {
    if (isComplete(path)) { res.add(new ArrayList<>(path)); return; }
    for (int i = start; i < n; i++) {
        if (!valid(i)) continue;          // prune
        path.add(choice(i));
        backtrack(i + 1, path);           // or i, if a choice can be reused
        path.remove(path.size() - 1);     // undo
    }
}
```

## Combination Sum
level: Medium
lc: 39
leetcode: combination-sum
type: problem
time: 20
tags: backtracking, combinations
lists: top50, top75
related: subsets, coin-change

### Quick
Backtrack over sorted candidates starting from index `i` (reuse allowed, so recurse with `i`, not `i + 1`); stop a branch once the remaining target goes negative, and break early because candidates are sorted.

### Problem
Return all unique combinations of `candidates` (distinct positive integers) that sum to `target`; each candidate may be used unlimited times.

### Example
`candidates = [2,3,6,7], target = 7` → `[[2,2,3],[7]]`

### Constraints
`1 ≤ n ≤ 30`, `1 ≤ target ≤ 40`.

### Approach
Backtracking with a start index to avoid permutations of the same combination.

### Intuition
1. Choosing candidates in non-decreasing index order generates each multiset once.
2. Sorting lets us break as soon as a candidate exceeds the remainder.

### Complexity
Time `O(n^(T/m))` in the worst case (T target, m smallest candidate), space `O(T/m)` recursion.

### Code
```java
class Solution {
    public List<List<Integer>> combinationSum(int[] candidates, int target) {
        Arrays.sort(candidates);
        List<List<Integer>> res = new ArrayList<>();
        bt(candidates, 0, target, new ArrayList<>(), res);
        return res;
    }
    private void bt(int[] c, int start, int remain, List<Integer> path, List<List<Integer>> res) {
        if (remain == 0) { res.add(new ArrayList<>(path)); return; }
        for (int i = start; i < c.length && c[i] <= remain; i++) {
            path.add(c[i]);
            bt(c, i, remain - c[i], path, res);
            path.remove(path.size() - 1);
        }
    }
}
```

### Edge cases
- No combination; target equal to a single candidate.

### Mistakes
- Recursing with `start = 0` (duplicates like `[2,3,2]`).

### Follow-ups
- Combination Sum II (each used once, input has duplicates: skip `c[i] == c[i-1]` when `i > start`).
- Only count combinations → DP (coin change ways).

## Word Search
level: Medium
lc: 79
leetcode: word-search
type: problem
time: 20
tags: backtracking, grid, dfs
lists: top50, top75
related: word-search-ii, number-of-islands

### Quick
DFS from every cell that matches the first letter; mark the cell visited while exploring (temporarily overwrite it), recurse to four neighbours for the next letter, restore on the way back.

### Problem
Return whether `word` exists in the grid as a path of horizontally/vertically adjacent cells, using each cell at most once.

### Example
Board `ABCE/SFCS/ADEE`, word `"ABCCED"` → `true`

### Constraints
`1 ≤ R, C ≤ 6`, `1 ≤ |word| ≤ 15`.

### Approach
Backtracking DFS with in-place visited marking.

### Intuition
1. Each step must match the next character; mismatches prune immediately.
2. A cell can't be reused in the same path, but can be reused in a different path, so restore it.

### Complexity
Time `O(R·C·3^L)`, space `O(L)` recursion.

### Code
```java
class Solution {
    public boolean exist(char[][] board, String word) {
        for (int r = 0; r < board.length; r++)
            for (int c = 0; c < board[0].length; c++)
                if (dfs(board, word, 0, r, c)) return true;
        return false;
    }
    private boolean dfs(char[][] b, String w, int i, int r, int c) {
        if (i == w.length()) return true;
        if (r < 0 || c < 0 || r >= b.length || c >= b[0].length || b[r][c] != w.charAt(i)) return false;
        char saved = b[r][c];
        b[r][c] = '#';
        boolean found = dfs(b, w, i + 1, r + 1, c) || dfs(b, w, i + 1, r - 1, c)
                     || dfs(b, w, i + 1, r, c + 1) || dfs(b, w, i + 1, r, c - 1);
        b[r][c] = saved;
        return found;
    }
}
```

### Edge cases
- Word longer than the number of cells; single-cell board.

### Mistakes
- Not restoring the cell (breaks other starting points).

### Follow-ups
- Prune by letter counts first (if the board lacks enough of a letter, return false); search many words → [[word-search-ii]].

## N-Queens
level: Hard
lc: 51
leetcode: n-queens
type: problem
time: 30
tags: backtracking, constraint satisfaction
related: word-search, permutations

### Quick
Place one queen per row; track used columns and both diagonals (`r − c` and `r + c`) in boolean arrays so each validity check is `O(1)`; backtrack row by row.

### Problem
Return all distinct placements of n queens on an n×n board so that no two attack each other.

### Example
`n = 4` → 2 solutions: `[".Q..","...Q","Q...","..Q."]` and its mirror

### Constraints
`1 ≤ n ≤ 9`.

### Approach
Row-by-row backtracking with constraint sets.

### Intuition
1. One queen per row is forced, so the search is over column choices.
2. Cells on the same "\" diagonal share `r − c`; on the same "/" diagonal share `r + c`.

### Complexity
Time `O(n!)` roughly, space `O(n)`.

### Code
```java
class Solution {
    public List<List<String>> solveNQueens(int n) {
        List<List<String>> res = new ArrayList<>();
        int[] colOf = new int[n];
        bt(0, n, colOf, new boolean[n], new boolean[2 * n], new boolean[2 * n], res);
        return res;
    }
    private void bt(int r, int n, int[] colOf, boolean[] cols, boolean[] d1, boolean[] d2, List<List<String>> res) {
        if (r == n) {
            List<String> board = new ArrayList<>();
            for (int c : colOf) { char[] row = new char[n]; Arrays.fill(row, '.'); row[c] = 'Q'; board.add(new String(row)); }
            res.add(board);
            return;
        }
        for (int c = 0; c < n; c++) {
            if (cols[c] || d1[r - c + n] || d2[r + c]) continue;
            cols[c] = d1[r - c + n] = d2[r + c] = true;
            colOf[r] = c;
            bt(r + 1, n, colOf, cols, d1, d2, res);
            cols[c] = d1[r - c + n] = d2[r + c] = false;
        }
    }
}
```

### Edge cases
- `n = 2, 3` → no solutions; `n = 1` → one.

### Mistakes
- Negative indices for `r − c` (offset by n).

### Follow-ups
- Count only (N-Queens II): use bitmasks for speed; Sudoku solver uses the same pattern.
