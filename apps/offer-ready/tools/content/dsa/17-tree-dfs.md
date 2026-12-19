title: Tree DFS
blurb: Recursive "solve the children, combine at the node", with bounds or a global best when paths cross the node.
group: Patterns

### Recognise it
- Height, diameter, path sums, validation, lowest common ancestor, building or comparing trees.

### Template
```java
int dfs(TreeNode node) {
    if (node == null) return BASE;
    int l = dfs(node.left), r = dfs(node.right);
    best = Math.max(best, combineThroughNode(l, r, node)); // optional global answer
    return valueReturnedToParent(l, r, node);
}
```

> [!KEY] Separate what you **return to the parent** (a path that can continue upward) from what you **record globally** (a path that bends at this node).

## Maximum Depth of Binary Tree
level: Easy
lc: 104
leetcode: maximum-depth-of-binary-tree
type: problem
time: 5
tags: tree, dfs, recursion
lists: top50, top75
related: invert-binary-tree, binary-tree-maximum-path-sum

### Quick
`depth(node) = 1 + max(depth(left), depth(right))`, with `depth(null) = 0`. `O(n)` time, `O(h)` stack.

### Problem
Return the number of nodes on the longest root-to-leaf path.

### Example
`[3,9,20,null,null,15,7]` → `3`

### Constraints
`0 ≤ n ≤ 10⁴`.

### Approach
Post-order recursion.

### Intuition
1. A tree's depth is one more than its deeper subtree.

### Complexity
Time `O(n)`, space `O(h)`.

### Code
```java
class Solution {
    public int maxDepth(TreeNode root) {
        if (root == null) return 0;
        return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
    }
}
```

### Edge cases
- Empty tree → 0; skewed tree (deep recursion).

### Mistakes
- Counting edges instead of nodes.

### Follow-ups
- Iterative BFS counting levels; minimum depth (careful: a node with one child is not a leaf).

## Invert Binary Tree
level: Easy
lc: 226
leetcode: invert-binary-tree
type: problem
time: 5
tags: tree, dfs
lists: top75
related: maximum-depth-of-binary-tree

### Quick
Swap left and right children at every node, recursively (or with a BFS queue). `O(n)`.

### Problem
Mirror a binary tree.

### Example
`[4,2,7,1,3,6,9]` → `[4,7,2,9,6,3,1]`

### Constraints
`0 ≤ n ≤ 100`.

### Approach
Pre-order swap.

### Intuition
1. Mirroring a tree = swap its subtrees and mirror each of them.

### Complexity
Time `O(n)`, space `O(h)`.

### Code
```java
class Solution {
    public TreeNode invertTree(TreeNode root) {
        if (root == null) return null;
        TreeNode left = invertTree(root.left);
        root.left = invertTree(root.right);
        root.right = left;
        return root;
    }
}
```

### Edge cases
- Null root; single node.

### Mistakes
- Overwriting `root.left` before saving it.

### Follow-ups
- Symmetric tree check (compare left with mirrored right).

## Validate Binary Search Tree
level: Medium
lc: 98
leetcode: validate-binary-search-tree
type: problem
time: 15
tags: tree, bst, dfs, bounds
lists: top50, top75
related: lowest-common-ancestor-of-a-binary-tree

### Quick
Pass down an open interval `(low, high)`: left children tighten `high` to the node's value, right children tighten `low`. Use `long` (or nullable bounds) to handle `Integer.MIN/MAX_VALUE`. `O(n)`.

### Problem
Determine whether a binary tree is a valid BST (strictly less on the left, strictly greater on the right, for whole subtrees).

### Example
`[5,1,4,null,null,3,6]` → `false` (3 is in 5's right subtree)

### Constraints
`1 ≤ n ≤ 10⁴`, values span the full int range.

### Approach
DFS with bounds (in-order traversal checking strictly increasing order also works).

### Intuition
1. Each node must lie within bounds set by all its ancestors, not just its parent.
2. Going left, the parent becomes an upper bound; going right, a lower bound.

### Complexity
Time `O(n)`, space `O(h)`.

### Code
```java
class Solution {
    public boolean isValidBST(TreeNode root) {
        return valid(root, Long.MIN_VALUE, Long.MAX_VALUE);
    }
    private boolean valid(TreeNode n, long low, long high) {
        if (n == null) return true;
        if (n.val <= low || n.val >= high) return false;
        return valid(n.left, low, n.val) && valid(n.right, n.val, high);
    }
}
```

### Edge cases
- Duplicate values (invalid here); nodes equal to `Integer.MIN_VALUE`.

### Mistakes
- Checking only `left.val < node.val < right.val`.

### Follow-ups
- Recover a BST where two nodes were swapped (in-order, find the two inversions).

## Lowest Common Ancestor of a Binary Tree
level: Medium
lc: 236
leetcode: lowest-common-ancestor-of-a-binary-tree
type: problem
time: 20
tags: tree, dfs, lca
lists: top50, top75
related: validate-binary-search-tree

### Quick
Recurse: if the node is null, p or q, return it. If both sides return non-null, this node is the LCA; otherwise bubble up the non-null side. `O(n)`.

### Problem
Return the lowest common ancestor of nodes `p` and `q` (both exist; a node can be its own ancestor).

### Example
LCA of 5 and 1 in `[3,5,1,6,2,0,8,null,null,7,4]` → `3`; LCA of 5 and 4 → `5`

### Constraints
`2 ≤ n ≤ 10⁵`, unique values.

### Approach
Post-order search that reports which targets were found.

### Intuition
1. A subtree returns non-null if it contains p or q.
2. The first node where both sides report a find is where the paths split.
3. If one target is an ancestor of the other, the search returns it before seeing the other, which is still correct.

### Complexity
Time `O(n)`, space `O(h)`.

### Code
```java
class Solution {
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        if (root == null || root == p || root == q) return root;
        TreeNode l = lowestCommonAncestor(root.left, p, q);
        TreeNode r = lowestCommonAncestor(root.right, p, q);
        if (l != null && r != null) return root;
        return l != null ? l : r;
    }
}
```

### Edge cases
- p is an ancestor of q; p == root.

### Mistakes
- Assuming BST ordering (that's LC 235, which walks down by comparing values).

### Follow-ups
- Nodes may not exist (track two found flags); parent pointers available (two-pointer walk like list intersection).

## Binary Tree Maximum Path Sum
level: Hard
lc: 124
leetcode: binary-tree-maximum-path-sum
type: problem
time: 25
tags: tree, dfs, global max
lists: top75
related: maximum-depth-of-binary-tree

### Quick
DFS returns the best downward path starting at the node (`val + max(0, left, right)`); at each node update a global best with `val + max(0,left) + max(0,right)`, the path that bends there. `O(n)`.

### Problem
A path is any sequence of connected nodes (no node twice), not necessarily through the root. Return the maximum path sum.

### Example
`[-10,9,20,null,null,15,7]` → `42` (15 → 20 → 7)

### Constraints
`1 ≤ n ≤ 3·10⁴`, `-1000 ≤ val ≤ 1000`.

### Approach
Return-vs-record split.

### Intuition
1. A path bending at a node uses both children's best downward chains.
2. A path continuing upward can only use one of them.
3. Negative chains are dropped (`max(0, …)`).

### Complexity
Time `O(n)`, space `O(h)`.

### Code
```java
class Solution {
    private int best = Integer.MIN_VALUE;
    public int maxPathSum(TreeNode root) {
        gain(root);
        return best;
    }
    private int gain(TreeNode n) {
        if (n == null) return 0;
        int l = Math.max(0, gain(n.left)), r = Math.max(0, gain(n.right));
        best = Math.max(best, n.val + l + r);
        return n.val + Math.max(l, r);
    }
}
```

### Edge cases
- All negative values → the single largest node; initialise `best` to `MIN_VALUE`, not 0.

### Mistakes
- Returning `val + l + r` to the parent (that path can't extend upward).

### Follow-ups
- Diameter of a binary tree (same pattern counting edges).
