// Scenes for DSA pattern chapter intros.
import { svg, card, zone, arrow, text, pill, icon, badge, g, rect, circle, lines, path } from "./kit.mjs";

// Array of cells. hl: { index: tone }. Returns body; cell i centre x = x0 + i*cw + cw/2.
function cells(x0, y, vals, { cw = 48, h = 44, hl = {}, idx = true, s = 15 } = {}) {
  return vals.map((v, i) => g(hl[i] || "mu", rect(x0 + i * cw, y, cw - 6, h, { rx: 8, cls: hl[i] ? "b" : "w" }) + text(x0 + i * cw + (cw - 6) / 2, y + h / 2 + 5, v, { s, w: 600 })) +
    (idx ? text(x0 + i * cw + (cw - 6) / 2, y + h + 16, String(i), { s: 10.5, w: 500, k: "t2" }) : "")).join("");
}
const cxi = (x0, i, cw = 48) => x0 + i * cw + (cw - 6) / 2;
const P = (x, y, label, tone, up = true) => g(tone, (up ? `<path d="M${x},${y + 30} L${x},${y + 6}" class="ln"/><path d="M${x},${y} L${x - 5},${y + 9} L${x + 5},${y + 9} Z" class="o"/>` : `<path d="M${x},${y - 30} L${x},${y - 6}" class="ln"/><path d="M${x},${y} L${x - 5},${y - 9} L${x + 5},${y - 9} Z" class="o"/>`) + text(x, up ? y + 46 : y - 36, label, { s: 12.5, w: 650, k: "c" }));

export const SCENES = {
  "two-pointers": () => svg(600, 190, [
    text(300, 20, "sorted array, target = 13: move the pointer that fixes the sum", { s: 12, w: 500, k: "t2" }),
    cells(66, 40, [1, 3, 4, 6, 8, 9, 11, 14, 15], { hl: { 1: "ac", 7: "warn" } }),
    P(cxi(66, 1), 104, "left", "ac"), P(cxi(66, 7), 104, "right", "warn"),
    arrow([[cxi(66, 1) + 28, 120], [cxi(66, 3), 120]], { tone: "ac", flow: true }), arrow([[cxi(66, 7) - 28, 120], [cxi(66, 5), 120]], { tone: "warn", flow: true }),
    text(300, 178, "3 + 14 = 17 > 13 → right--     ·     sum < target → left++", { s: 12.5, w: 600 }),
  ].join(""), "Two pointers moving inward on a sorted array"),

  "sliding-window": () => svg(600, 180, [
    text(300, 20, "longest substring without repeating characters", { s: 12, w: 500, k: "t2" }),
    cells(66, 40, ["a", "b", "c", "a", "b", "c", "b", "b", "d"], { hl: { 1: "ok", 2: "ok", 3: "ok" } }),
    g("ok", `<rect x="${66 + 48 - 6}" y="32" width="${48 * 3 + 6}" height="60" rx="12" class="z" stroke-width="2.4"/>`),
    P(cxi(66, 1), 112, "left", "ok"), P(cxi(66, 3), 112, "right", "ac"),
    arrow([[cxi(66, 3) + 30, 128], [cxi(66, 5), 128]], { tone: "ac", flow: true, label: "expand", lx: cxi(66, 4) + 14, ly: 160 }),
    text(470, 160, "shrink from left when a duplicate enters", { s: 11.5, w: 500, k: "t2" }),
  ].join(""), "Sliding window expanding on the right and shrinking on the left"),

  "fast-slow": () => {
    const N = [[50, 90], [130, 90], [210, 90], [290, 90], [370, 60], [450, 90], [410, 160], [330, 160]];
    return svg(600, 220, [
      ...N.slice(0, -1).map((p, i) => arrow([[p[0] + 20, p[1]], [N[i + 1][0] - 20, N[i + 1][1]]], { tone: "mu" })),
      arrow([[N[7][0] - 18, N[7][1] - 10], [N[3][0] + 10, N[3][1] + 18]], { tone: "bad", label: "cycle", lx: 290, ly: 150 }),
      ...N.map(([x, y], i) => g(i === 2 ? "ac" : i === 5 ? "warn" : "mu", circle(x, y, 18, i === 2 || i === 5 ? "b" : "w") + text(x, y + 5, String(i + 1), { s: 13, w: 650 }))),
      P(210, 116, "slow +1", "ac"), P(450, 64, "fast +2", "warn", false),
      zone(486, 30, 104, 160, { title: "", tone: "mu" }), lines(538, 110, ["if they", "meet, the", "list has", "a cycle"], { s: 12, w: 500, k: "t2" }),
    ].join(""), "Fast and slow pointers on a linked list with a cycle");
  },

  "binary-search": () => svg(600, 200, [
    text(300, 20, "find 23: compare with mid, throw half away each step (O(log n))", { s: 12, w: 500, k: "t2" }),
    cells(36, 40, [2, 5, 8, 12, 16, 23, 38, 56, 72, 91], { cw: 53, hl: { 0: "ac", 4: "warn", 9: "ok" } }),
    g("mu", `<rect x="${36 - 4}" y="34" width="${53 * 4 + 2}" height="56" rx="10" class="z"/>`),
    P(cxi(36, 0, 53), 104, "lo", "ac"), P(cxi(36, 4, 53), 104, "mid", "warn"), P(cxi(36, 9, 53), 104, "hi", "ok"),
    text(300, 190, "16 < 23 → discard left half, lo = mid + 1", { s: 12.5, w: 600 }),
  ].join(""), "Binary search with lo, mid and hi pointers"),

  "prefix-sum": () => svg(600, 210, [
    text(14, 40, "nums", { s: 12.5, w: 600, a: "start", k: "t2" }), cells(86, 16, [3, 1, 4, 1, 5, 9, 2], { cw: 64, idx: false }),
    text(14, 124, "prefix", { s: 12.5, w: 600, a: "start", k: "t2" }), cells(86, 100, [0, 3, 4, 8, 9, 14, 23, 25], { cw: 64, idx: false, hl: { 2: "ac", 6: "ok" } }),
    text(300, 180, "sum(nums[2..5]) = prefix[6] − prefix[2] = 23 − 4 = 19 in O(1)", { s: 13, w: 600 }),
  ].join(""), "Prefix sums turn any range sum into one subtraction"),

  "mono-stack": () => {
    const H = [2, 1, 5, 6, 2, 3];
    return svg(600, 230, [
      text(170, 18, "next greater element: keep a decreasing stack", { s: 12, w: 500, k: "t2" }),
      ...H.map((h, i) => g(i === 4 ? "warn" : i === 2 || i === 3 ? "ac" : "mu", rect(30 + i * 52, 210 - h * 24, 40, h * 24, { rx: 5, cls: "b" }) + text(50 + i * 52, 204 - h * 24 - 4, String(h), { s: 12, w: 600 }))),
      zone(380, 30, 210, 190, { title: "Stack (indices)", tone: "ac" }),
      ...[["3 → 6", "ac"], ["2 → 5", "ac"], ["1 → 1", "mu"]].map(([t, tone], i) => card(430, 66 + i * 46, 110, 38, { title: t, ts: 13, tone })),
      text(485, 210, "pop while top ≤ incoming", { s: 11.5, w: 500, k: "t2" }),
    ].join(""), "Monotonic stack keeping candidates in decreasing order");
  },

  "intervals": () => {
    const I = [[1, 3, "ac"], [2, 6, "ac"], [8, 10, "ok"], [9, 12, "ok"], [15, 18, "warn"]];
    const X = v => 30 + v * 30;
    return svg(600, 220, [
      g("mu", path(`M${X(0)},150 H${X(18.5)}`, "s")), ...[0, 3, 6, 9, 12, 15, 18].map(v => text(X(v), 168, String(v), { s: 11, w: 500, k: "t2" })),
      ...I.map(([a, b, tone], i) => g(tone, rect(X(a), 20 + i * 22, X(b) - X(a), 16, { rx: 5, cls: "b" }))),
      ...[[1, 6, "ac"], [8, 12, "ok"], [15, 18, "warn"]].map(([a, b, tone]) => g(tone, rect(X(a), 180, X(b) - X(a), 24, { rx: 6, cls: "o" }) + text((X(a) + X(b)) / 2, 197, `[${a},${b}]`, { s: 12, w: 700, k: "on" }))),
      text(470, 60, "sort by start, then merge", { s: 12, w: 500, k: "t2" }), text(470, 78, "while next.start ≤ end", { s: 12, w: 500, k: "t2" }),
    ].join(""), "Merging overlapping intervals after sorting by start");
  },

  "heap": () => {
    const T = [[300, 30, 2], [190, 90, 5], [410, 90, 3], [130, 150, 9], [250, 150, 7], [350, 150, 8], [470, 150, 4]];
    return svg(600, 250, [
      ...[[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]].map(([a, b]) => arrow([T[a].slice(0, 2), T[b].slice(0, 2)], { tone: "mu", head: false })),
      ...T.map(([x, y, v], i) => g(i ? "info" : "ok", circle(x, y, 19, i ? "w" : "b") + text(x, y + 5, String(v), { s: 14, w: 650 }))),
      text(300, 196, "min-heap as an array: children of i are 2i+1 and 2i+2", { s: 12, w: 500, k: "t2" }),
      cells(132, 206, [2, 5, 3, 9, 7, 8, 4], { cw: 48, h: 30, s: 13, idx: false, hl: { 0: "ok" } }),
    ].join(""), "Binary min-heap as a tree and as an array");
  },

  "tree-traversal": () => {
    const T = [[300, 30, "1", "1"], [180, 100, "2", "2"], [420, 100, "3", "5"], [120, 170, "4", "3"], [240, 170, "5", "4"], [480, 170, "6", "6"]];
    return svg(600, 250, [
      ...[[0, 1], [0, 2], [1, 3], [1, 4], [2, 5]].map(([a, b]) => arrow([T[a].slice(0, 2), T[b].slice(0, 2)], { tone: "mu", head: false })),
      ...T.map(([x, y, n, d]) => g("ac", circle(x, y, 19, "b") + text(x, y + 5, n, { s: 14, w: 650 })) + g("warn", circle(x + 20, y - 16, 9, "o") + text(x + 20, y - 12, d, { s: 10.5, w: 700, k: "on" }))),
      pill(160, 228, "BFS (queue): 1 2 3 4 5 6", "ac"), pill(440, 228, "DFS preorder (stack): 1 2 4 5 3 6", "warn"),
    ].join(""), "Tree traversal orders for BFS and DFS");
  },

  "graph-bfs": () => {
    const N = { S: [70, 120], A: [200, 50], B: [200, 190], C: [340, 50], D: [340, 190], E: [470, 120] };
    const E = [["S", "A"], ["S", "B"], ["A", "C"], ["B", "D"], ["C", "E"], ["D", "E"], ["A", "B"]];
    const lvl = { S: 0, A: 1, B: 1, C: 2, D: 2, E: 3 }, tones = ["bad", "warn", "info", "ok"];
    return svg(600, 250, [
      ...E.map(([a, b]) => arrow([N[a], N[b]], { tone: "mu", head: false })),
      ...Object.entries(N).map(([k, [x, y]]) => g(tones[lvl[k]], circle(x, y, 20, "b") + text(x, y + 5, k, { s: 14, w: 700 }))),
      ...[0, 1, 2, 3].map(l => pill(70 + l * 133, 236, `level ${l}`, tones[l])),
      text(540, 40, "BFS finds the", { s: 11.5, w: 500, k: "t2" }), text(540, 56, "fewest hops", { s: 11.5, w: 500, k: "t2" }),
    ].join(""), "Graph BFS visiting nodes level by level");
  },

  "topo": () => {
    const N = { core: [70, 60], db: [70, 170], api: [240, 110], web: [410, 60], app: [410, 170], e2e: [540, 115] };
    const E = [["core", "api"], ["db", "api"], ["api", "web"], ["api", "app"], ["web", "e2e"], ["app", "e2e"]];
    return svg(600, 250, [
      ...E.map(([a, b]) => arrow([[N[a][0] + 36, N[a][1]], [N[b][0] - 36, N[b][1]]], { tone: "ac" })),
      ...Object.entries(N).map(([k, [x, y]]) => card(x - 36, y - 20, 72, 40, { title: k, ts: 13, tone: "info" })),
      pill(300, 230, "order: core, db, api, web, app, e2e (in-degree 0 first)", "ok"),
    ].join(""), "Topological order of a dependency DAG");
  },

  "union-find": () => svg(600, 230, [
    ...[[[90, 30], [50, 100], [130, 100], [130, 166]], [[330, 30], [290, 100], [370, 100]], [[520, 70]]].map((tree, t) => {
      const tone = ["ac", "ok", "warn"][t];
      const sh = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); return [[a[0] + dx / L * 20, a[1] + dy / L * 20], [b[0] - dx / L * 20, b[1] - dy / L * 20]]; };
      return tree.slice(1).map((p, i) => arrow(sh(p, i === 2 ? tree[2] : tree[0]), { tone })).join("") + tree.map(([x, y], i) => g(tone, circle(x, y, 18, i ? "w" : "b") + text(x, y + 5, String.fromCharCode(65 + t * 4 + i), { s: 13, w: 650 }))).join("");
    }),
    text(300, 216, "find(x) follows parents to the root · union links two roots (by rank, with path compression)", { s: 11.5, w: 500, k: "t2" }),
  ].join(""), "Union-find forest: each set is a tree with a root"),

  "trie": () => {
    const N = [[300, 26, "·"], [200, 86, "c"], [400, 86, "d"], [200, 146, "a"], [400, 146, "o"], [140, 206, "t"], [260, 206, "r"], [400, 206, "g"]];
    const E = [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [3, 6], [4, 7]];
    return svg(600, 240, [
      ...E.map(([a, b]) => arrow([N[a].slice(0, 2), N[b].slice(0, 2)], { tone: "mu", head: false })),
      ...N.map(([x, y, c], i) => g(i >= 5 ? "ok" : "info", circle(x, y, 17, i >= 5 ? "b" : "w") + text(x, y + 5, c, { s: 14, w: 650 }))),
      zone(470, 40, 120, 150, { title: "", tone: "mu" }), lines(530, 115, ["words:", "cat, car, dog", "", "green = end", "of a word"], { s: 12, w: 500, k: "t2" }),
    ].join(""), "Trie storing cat, car and dog with shared prefixes");
  },

  "dp-grid": () => {
    const V = [[1, 1, 1, 1], [1, 2, 3, 4], [1, 3, 6, 10]];
    return svg(600, 220, [
      ...V.map((r, i) => r.map((v, j) => g(i === 2 && j === 3 ? "ok" : (i === 1 && j === 3) || (i === 2 && j === 2) ? "ac" : "mu", rect(40 + j * 70, 20 + i * 62, 60, 52, { rx: 8, cls: (i === 2 && j === 3) || (i === 2 && j === 2) || (i === 1 && j === 3) ? "b" : "w" }) + text(70 + j * 70, 52 + i * 62, String(v), { s: 16, w: 650 }))).join("")),
      zone(350, 20, 240, 176, { title: "Unique paths", tone: "ac" }),
      lines(470, 112, ["dp[i][j] =", "dp[i−1][j] + dp[i][j−1]", "", "10 = 4 (above) + 6 (left)", "reuses solved cells"], { s: 12.5, w: 550, k: "t2" }),
    ].join(""), "2D DP table where each cell is built from its neighbours");
  },

  "backtracking": () => {
    const T = [[300, 24, "[ ]"], [140, 84, "[1]"], [300, 84, "[2]"], [460, 84, "[3]"], [80, 144, "[1,2]"], [200, 144, "[1,3]"], [300, 144, "[2,3]"], [80, 204, "[1,2,3]"]];
    const E = [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 6], [4, 7]];
    return svg(600, 236, [
      ...E.map(([a, b]) => arrow([[T[a][0], T[a][1] + 14], [T[b][0], T[b][1] - 14]], { tone: "ac" })),
      ...T.map(([x, y, t], i) => card(x - 36, y - 14, 72, 28, { title: t, ts: 12, tone: i === 7 ? "ok" : "info", rx: 8 })),
      zone(400, 120, 190, 104, { title: "", tone: "mu" }), lines(495, 172, ["choose → explore →", "un-choose", "", "every node is a subset"], { s: 12, w: 500, k: "t2" }),
    ].join(""), "Backtracking decision tree generating subsets");
  },
};
