title: Trie-based Problems
blurb: Prefix trees for prefix queries, autocomplete and pruning multi-word searches.
group: Patterns

### Recognise it
- Many words + prefix questions; searching many words at once in a board or text; wildcard dictionary search.

See [[dsa-trie-basics]] for the costs and trade-offs.

![Words that share a prefix share a path](illus:trie)

## Implement Trie (Prefix Tree)
level: Medium
lc: 208
leetcode: implement-trie-prefix-tree
type: problem
time: 15
tags: trie, design, strings
lists: top50, top75
related: word-search-ii, word-break

### Quick
Each node has `children[26]` and an `end` flag. Insert walks/creates nodes; search walks and checks `end`; startsWith just walks. All `O(L)`.

### Problem
Implement `insert`, `search` (exact word) and `startsWith` (prefix).

### Example
`insert("apple"); search("apple") → true; search("app") → false; startsWith("app") → true`

### Constraints
`1 ≤ L ≤ 2000`, lowercase letters, `≤ 3·10⁴` calls.

### Approach
Array-backed trie.

### Intuition
1. Shared prefixes share nodes.
2. The end flag distinguishes stored words from mere prefixes.

### Complexity
`O(L)` per operation, space `O(total characters × 26)` references.

### Code
```java
class Trie {
    private static final class Node { Node[] next = new Node[26]; boolean end; }
    private final Node root = new Node();

    public void insert(String word) {
        Node n = root;
        for (char c : word.toCharArray()) {
            if (n.next[c - 'a'] == null) n.next[c - 'a'] = new Node();
            n = n.next[c - 'a'];
        }
        n.end = true;
    }
    public boolean search(String word) { Node n = walk(word); return n != null && n.end; }
    public boolean startsWith(String prefix) { return walk(prefix) != null; }
    private Node walk(String s) {
        Node n = root;
        for (char c : s.toCharArray()) { n = n.next[c - 'a']; if (n == null) return null; }
        return n;
    }
}
```

### Edge cases
- Searching a prefix of an inserted word; inserting the same word twice.

### Mistakes
- Forgetting `end`, so `search("app")` returns true.

### Follow-ups
- Add-and-search with `.` wildcards (DFS over all children at a dot); memory: map children for sparse alphabets.

## Word Search II
level: Hard
lc: 212
leetcode: word-search-ii
type: problem
time: 30
tags: trie, backtracking, grid
lists: top75
related: word-search, implement-trie-prefix-tree

### Quick
Insert all words into a trie (store the word at its end node). DFS the board once from each cell, walking the trie in parallel; stop as soon as the prefix isn't in the trie. Null out found words to avoid duplicates.

### Problem
Return all words from the list that can be formed on the board by adjacent cells (each cell once per word).

### Example
Board `oaan/etae/ihkr/iflv`, words `["oath","pea","eat","rain"]` → `["eat","oath"]`

### Constraints
`1 ≤ R, C ≤ 12`, `≤ 3·10⁴` words of length ≤ 10.

### Approach
Trie-guided backtracking: one board search for all words.

### Intuition
1. Running Word Search per word repeats the same prefix exploration thousands of times.
2. The trie lets one DFS check all words sharing a prefix at once and prune immediately.

### Complexity
Time `O(R·C·4·3^(L−1))` worst case, typically far less due to pruning; space `O(total word characters)`.

### Code
```java
class Solution {
    private static final class Node { Node[] next = new Node[26]; String word; }
    public List<String> findWords(char[][] board, String[] words) {
        Node root = new Node();
        for (String w : words) {
            Node n = root;
            for (char c : w.toCharArray()) {
                if (n.next[c - 'a'] == null) n.next[c - 'a'] = new Node();
                n = n.next[c - 'a'];
            }
            n.word = w;
        }
        List<String> res = new ArrayList<>();
        for (int r = 0; r < board.length; r++)
            for (int c = 0; c < board[0].length; c++) dfs(board, r, c, root, res);
        return res;
    }
    private void dfs(char[][] b, int r, int c, Node parent, List<String> res) {
        if (r < 0 || c < 0 || r >= b.length || c >= b[0].length || b[r][c] == '#') return;
        char ch = b[r][c];
        Node n = parent.next[ch - 'a'];
        if (n == null) return;
        if (n.word != null) { res.add(n.word); n.word = null; }
        b[r][c] = '#';
        dfs(b, r + 1, c, n, res); dfs(b, r - 1, c, n, res); dfs(b, r, c + 1, n, res); dfs(b, r, c - 1, n, res);
        b[r][c] = ch;
    }
}
```

### Edge cases
- Duplicate words in the input; words sharing prefixes; a word found via two paths.

### Mistakes
- Not de-duplicating results; rebuilding strings at every step instead of storing the word at the node.

### Follow-ups
- Prune leaf trie nodes after a word is found (big speedup on dense boards).
