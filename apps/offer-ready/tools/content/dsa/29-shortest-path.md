title: Shortest Path Algorithms
blurb: BFS for unweighted, Dijkstra for non-negative weights, Bellman-Ford for negative edges or a hop limit.
group: Patterns

| Graph | Algorithm | Cost |
|---|---|---|
| Unweighted | BFS | `O(V + E)` |
| 0/1 weights | 0-1 BFS with a deque | `O(V + E)` |
| Non-negative weights | Dijkstra with a heap | `O((V + E) log V)` |
| Negative edges, or at most k edges | Bellman-Ford (k rounds) | `O(k·E)` |
| All pairs, small V | Floyd-Warshall | `O(V³)` |

### Dijkstra template
```java
int[] dist = new int[n]; Arrays.fill(dist, Integer.MAX_VALUE); dist[src] = 0;
PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[1]));
pq.offer(new int[]{src, 0});
while (!pq.isEmpty()) {
    int[] cur = pq.poll();
    if (cur[1] > dist[cur[0]]) continue;           // stale entry
    for (int[] e : adj.get(cur[0])) {
        int nd = cur[1] + e[1];
        if (nd < dist[e[0]]) { dist[e[0]] = nd; pq.offer(new int[]{e[0], nd}); }
    }
}
```

## Network Delay Time
level: Medium
lc: 743
leetcode: network-delay-time
type: problem
time: 20
tags: graph, dijkstra, heap
lists: top50, top75
related: cheapest-flights-within-k-stops

### Quick
Dijkstra from the source; the answer is the largest shortest distance, or -1 if some node is unreachable. `O(E log V)`.

### Problem
Given directed weighted edges `times[i] = [u, v, w]`, a signal starts at node k. Return the time for all n nodes to receive it, or -1.

### Example
`times = [[2,1,1],[2,3,1],[3,4,1]], n = 4, k = 2` → `2`

### Constraints
`1 ≤ n ≤ 100`, `1 ≤ E ≤ 6000`, `0 ≤ w ≤ 100`.

### Approach
Single-source shortest paths with non-negative weights.

### Intuition
1. The heap always expands the closest unsettled node; with non-negative weights its distance is final.
2. Skip stale heap entries instead of implementing decrease-key.

### Complexity
Time `O(E log E)`, space `O(V + E)`.

### Code
```java
class Solution {
    public int networkDelayTime(int[][] times, int n, int k) {
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i <= n; i++) adj.add(new ArrayList<>());
        for (int[] t : times) adj.get(t[0]).add(new int[]{t[1], t[2]});
        int[] dist = new int[n + 1];
        Arrays.fill(dist, Integer.MAX_VALUE);
        dist[k] = 0;
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[1]));
        pq.offer(new int[]{k, 0});
        while (!pq.isEmpty()) {
            int[] cur = pq.poll();
            if (cur[1] > dist[cur[0]]) continue;
            for (int[] e : adj.get(cur[0])) {
                int nd = cur[1] + e[1];
                if (nd < dist[e[0]]) { dist[e[0]] = nd; pq.offer(new int[]{e[0], nd}); }
            }
        }
        int max = 0;
        for (int i = 1; i <= n; i++) max = Math.max(max, dist[i]);
        return max == Integer.MAX_VALUE ? -1 : max;
    }
}
```

### Edge cases
- Unreachable node; 1-based labels; zero-weight edges.

### Mistakes
- Using a visited set that's marked on push (breaks correctness with weights).

### Follow-ups
- Why does Dijkstra fail with negative edges? Path reconstruction with a `prev[]` array.

## Cheapest Flights Within K Stops
level: Medium
lc: 787
leetcode: cheapest-flights-within-k-stops
type: problem
time: 25
tags: graph, bellman-ford, bfs, dp
lists: top75
related: network-delay-time

### Quick
Bellman-Ford limited to `k + 1` rounds: each round relaxes every edge using a **copy** of the previous distances, so a round adds at most one edge. `O(k·E)`.

### Problem
Find the cheapest price from `src` to `dst` using at most `k` stops (k + 1 flights), or -1.

### Example
`n = 4, flights = [[0,1,100],[1,2,100],[2,0,100],[1,3,600],[2,3,200]], src = 0, dst = 3, k = 1` → `700`

### Constraints
`1 ≤ n ≤ 100`, `0 ≤ k < n`.

### Approach
Hop-limited Bellman-Ford.

### Intuition
1. After round r, `dist` holds the cheapest cost using at most r flights.
2. Relaxing from the previous round's copy prevents chaining two flights in one round.
3. Plain Dijkstra on cost alone can discard a pricier path with fewer stops that is needed later.

### Complexity
Time `O(k·E)`, space `O(n)`.

### Code
```java
class Solution {
    public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {
        int[] dist = new int[n];
        Arrays.fill(dist, Integer.MAX_VALUE);
        dist[src] = 0;
        for (int round = 0; round <= k; round++) {
            int[] next = dist.clone();
            for (int[] f : flights) {
                if (dist[f[0]] == Integer.MAX_VALUE) continue;
                next[f[1]] = Math.min(next[f[1]], dist[f[0]] + f[2]);
            }
            dist = next;
        }
        return dist[dst] == Integer.MAX_VALUE ? -1 : dist[dst];
    }
}
```

### Edge cases
- `src == dst` → 0; no route within k stops.

### Mistakes
- Updating `dist` in place within a round.

### Follow-ups
- Dijkstra over state `(node, stopsUsed)` also works; compare trade-offs.
