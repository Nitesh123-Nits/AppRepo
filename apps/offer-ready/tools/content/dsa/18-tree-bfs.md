title: Tree BFS
blurb: Level-order traversal with a queue, processing one level at a time.
group: Patterns

![Same tree, two visiting orders](illus:tree-traversal)

### Template
```java
Deque<TreeNode> q = new ArrayDeque<>();
if (root != null) q.offer(root);
while (!q.isEmpty()) {
    int size = q.size();                 // nodes in this level
    for (int i = 0; i < size; i++) {
        TreeNode n = q.poll();
        // process n
        if (n.left != null) q.offer(n.left);
        if (n.right != null) q.offer(n.right);
    }
}
```

> [!TIP] Capturing `size` before the inner loop is what separates levels.

## Binary Tree Level Order Traversal
level: Medium
lc: 102
leetcode: binary-tree-level-order-traversal
type: problem
time: 10
tags: tree, bfs, queue
lists: top50, top75
related: binary-tree-right-side-view

### Quick
Queue-based BFS; at each level record `q.size()`, poll exactly that many nodes into a list, enqueueing their children. `O(n)`.

### Problem
Return node values level by level, left to right.

### Example
`[3,9,20,null,null,15,7]` → `[[3],[9,20],[15,7]]`

### Constraints
`0 ≤ n ≤ 2000`.

### Approach
BFS with level size.

### Intuition
1. The queue holds exactly one level at the start of each outer iteration.

### Complexity
Time `O(n)`, space `O(w)` (max width).

### Code
```java
class Solution {
    public List<List<Integer>> levelOrder(TreeNode root) {
        List<List<Integer>> res = new ArrayList<>();
        Deque<TreeNode> q = new ArrayDeque<>();
        if (root != null) q.offer(root);
        while (!q.isEmpty()) {
            int size = q.size();
            List<Integer> level = new ArrayList<>(size);
            for (int i = 0; i < size; i++) {
                TreeNode n = q.poll();
                level.add(n.val);
                if (n.left != null) q.offer(n.left);
                if (n.right != null) q.offer(n.right);
            }
            res.add(level);
        }
        return res;
    }
}
```

### Edge cases
- Empty tree → `[]`.

### Mistakes
- Using `ArrayDeque` with null children (it rejects null): check before offering.

### Follow-ups
- Zigzag order (reverse every other level or add to front); averages per level.

## Binary Tree Right Side View
level: Medium
lc: 199
leetcode: binary-tree-right-side-view
type: problem
time: 10
tags: tree, bfs, dfs
lists: top75
related: binary-tree-level-order-traversal

### Quick
BFS by level and take the last node of each level (or DFS visiting right first, recording the first node seen at each new depth). `O(n)`.

### Problem
Return the values visible when looking at the tree from the right side, top to bottom.

### Example
`[1,2,3,null,5,null,4]` → `[1,3,4]`

### Constraints
`0 ≤ n ≤ 100`.

### Approach
Level-order, keep the last value per level.

### Intuition
1. The visible node at each depth is the rightmost one at that depth, which may sit in the left subtree.

### Complexity
Time `O(n)`, space `O(w)`.

### Code
```java
class Solution {
    public List<Integer> rightSideView(TreeNode root) {
        List<Integer> res = new ArrayList<>();
        Deque<TreeNode> q = new ArrayDeque<>();
        if (root != null) q.offer(root);
        while (!q.isEmpty()) {
            int size = q.size();
            for (int i = 0; i < size; i++) {
                TreeNode n = q.poll();
                if (i == size - 1) res.add(n.val);
                if (n.left != null) q.offer(n.left);
                if (n.right != null) q.offer(n.right);
            }
        }
        return res;
    }
}
```

### Edge cases
- Left subtree deeper than the right.

### Mistakes
- Only walking the right spine.

### Follow-ups
- Left view, top view, bottom view (BFS with horizontal distance).

## Serialize and Deserialize Binary Tree
level: Hard
lc: 297
leetcode: serialize-and-deserialize-binary-tree
type: problem
time: 25
tags: tree, bfs, dfs, design, serialization
lists: top50, top75
related: binary-tree-level-order-traversal

### Quick
Pre-order DFS writing `#` for nulls, comma-separated; deserialize by reading tokens in the same pre-order with a shared iterator. `O(n)` both ways.

### Problem
Design an algorithm to serialize a binary tree to a string and back.

### Example
`[1,2,3,null,null,4,5]` ↔ `"1,2,#,#,3,4,#,#,5,#,#"`

### Constraints
`0 ≤ n ≤ 10⁴`, values in `[-1000, 1000]`.

### Approach
Pre-order with null markers makes the structure unambiguous.

### Intuition
1. Pre-order + explicit nulls uniquely defines the tree.
2. Reading tokens recursively mirrors the writing order.

### Complexity
Time `O(n)`, space `O(n)`.

### Code
```java
class Codec {
    public String serialize(TreeNode root) {
        StringBuilder sb = new StringBuilder();
        write(root, sb);
        return sb.toString();
    }
    private void write(TreeNode n, StringBuilder sb) {
        if (n == null) { sb.append("#,"); return; }
        sb.append(n.val).append(',');
        write(n.left, sb);
        write(n.right, sb);
    }
    public TreeNode deserialize(String data) {
        Iterator<String> it = Arrays.asList(data.split(",")).iterator();
        return read(it);
    }
    private TreeNode read(Iterator<String> it) {
        String t = it.next();
        if (t.equals("#")) return null;
        TreeNode n = new TreeNode(Integer.parseInt(t));
        n.left = read(it);
        n.right = read(it);
        return n;
    }
}
```

### Edge cases
- Empty tree (`"#,"`); negative values; deep trees (recursion depth).

### Mistakes
- In-order alone is ambiguous; without null markers you need two traversals.

### Follow-ups
- Make it compact (binary encoding, BFS without trailing nulls); BST version needs no null markers (bounds reconstruct it).
