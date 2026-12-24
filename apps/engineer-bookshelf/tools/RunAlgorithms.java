import javax.tools.*;
import java.net.*;
import java.nio.file.*;
import java.util.*;

/** Compiles the self-contained samples into classes and asserts on their results. */
public class RunAlgorithms {
    static final String IMPORTS = "import java.util.*; import java.util.function.*; import java.util.stream.*; import java.util.random.*; import java.util.concurrent.*; import java.util.concurrent.atomic.*; import java.math.*; import java.time.*; import java.sql.*; import java.nio.*; import java.nio.charset.*; import java.util.zip.*; import java.nio.file.*; import java.io.*;\n";

    static final String[][] TESTS = {
        {"clrs_2_0", "int[] a = rnd(500); int[] b = a.clone(); Arrays.sort(b); sort(a); check(Arrays.equals(a, b));"},
        {"clrs_4_0", "check(maxSubarray(new int[]{-2,1,-3,4,-1,2,1,-5,4}, 0, 9) == 6); check(maxSubarray(new int[]{-3}, 0, 1) == -3);"},
        {"clrs_5_0", "int[] a = {1,2,3,4,5}; shuffle(a, new Random(1)); Arrays.sort(a); check(Arrays.equals(a, new int[]{1,2,3,4,5}));"},
        {"clrs_6_0", "int[] a = rnd(777); int[] b = a.clone(); Arrays.sort(b); heapSort(a); check(Arrays.equals(a, b)); heapSort(new int[0]);"},
        {"clrs_7_0", "for (int t = 0; t < 50; t++) { int[] a = rnd(t * 7); for (int i = 0; i < a.length; i += 2) a[i] = 5; int[] b = a.clone(); Arrays.sort(b); quickSort(a, 0, a.length - 1); check(Arrays.equals(a, b)); }"},
        {"clrs_8_0", "check(countingSort(List.of(\"ccc\",\"a\",\"bb\",\"d\"), String::length, 3).equals(List.of(\"a\",\"d\",\"bb\",\"ccc\")));"},
        {"clrs_9_0", "for (int t = 1; t < 60; t++) { int[] a = rnd(t); int[] b = a.clone(); Arrays.sort(b); check(select(a, t / 2) == b[t / 2]); }"},
        {"clrs_10_0", "var q = new RingBuffer<Integer>(2); check(q.offer(1) && q.offer(2) && !q.offer(3)); check(q.poll() == 1); check(q.offer(3)); check(q.poll() == 2 && q.poll() == 3 && q.poll() == null);"},
        {"clrs_11_0", "var s = new IntSet(); var h = new HashSet<Integer>(); var r = new Random(3); for (int i = 0; i < 200000; i++) { int k = r.nextInt(300) * 16; if (r.nextBoolean()) check(s.add(k) == h.add(k)); else check(s.remove(k) == h.remove(k)); int m = r.nextInt(300) * 16; check(s.contains(m) == h.contains(m)); }"},
        {"clrs_12_0", "Node t = new Node(5, new Node(2, null, new Node(4, null, null)), new Node(8, null, null)); check(isBst(t, Long.MIN_VALUE, Long.MAX_VALUE)); check(!isBst(new Node(5, new Node(2, null, new Node(6, null, null)), null), Long.MIN_VALUE, Long.MAX_VALUE)); check(successor(t, 4) == 5 && successor(t, 8) == null);"},
        {"clrs_13_0", "var s = new RbSet(); for (int i = 0; i < 100000; i++) s.add(i * 2); check(s.contains(19998) && !s.contains(19999)); check(depth(s) <= 40);", "int depth(RbSet s) { return depth(s.root); } int depth(RbSet.Node n) { return n == null ? 0 : 1 + Math.max(depth(n.left), depth(n.right)); }"},
        {"clrs_14_0", "check(editDistance(\"kitten\", \"sitting\") == 3 && editDistance(\"\", \"abc\") == 3 && editDistance(\"abc\", \"abc\") == 0);"},
        {"clrs_15_0", "check(select(List.of(new Meeting(1,4), new Meeting(3,5), new Meeting(0,6), new Meeting(5,7), new Meeting(8,11))).size() == 3);"},
        {"clrs_16_0", "var v = new IntVector(); for (int i = 0; i < 1000; i++) v.push(i); for (int i = 999; i >= 0; i--) check(v.pop() == i); v.push(7); check(v.pop() == 7);"},
        {"clrs_17_0", "var f = new Fenwick(100); f.add(3, 1); f.add(50, 2); f.add(100, 1); f.add(0, 1); check(f.countAtMost(0) == 1 && f.countAtMost(49) == 2 && f.countAtMost(100) == 5);"},
        {"clrs_18_0", "BNode[] none = {}; var t = new BNode(new int[]{10, 20}, new BNode[]{new BNode(new int[]{1, 5}, none), new BNode(new int[]{12}, none), new BNode(new int[]{30}, none)}); check(contains(t, 5) && contains(t, 12) && contains(t, 20) && contains(t, 30) && !contains(t, 11));"},
        {"clrs_19_0", "var d = new DisjointSets(6); check(d.union(1,2) && d.union(3,4) && d.union(2,3) && !d.union(1,4)); check(d.find(1) == d.find(4) && d.find(5) != d.find(1) && d.count() == 3);"},
        {"clrs_20_0", "check(topologicalOrder(List.of(List.of(1,2), List.of(3), List.of(3), List.<Integer>of())).equals(List.of(0,1,2,3))); try { topologicalOrder(List.of(List.of(1), List.of(0))); check(false); } catch (IllegalArgumentException e) { }"},
        {"clrs_21_0", "check(minimumSpanningTree(4, List.of(new Edge(0,1,1), new Edge(1,2,2), new Edge(0,2,3), new Edge(2,3,4))).stream().mapToInt(Edge::weight).sum() == 7);"},
        {"clrs_22_0", "var g = List.of(List.of(new Arc(1,5), new Arc(2,2)), List.<Arc>of(), List.of(new Arc(1,1)), List.<Arc>of()); check(Arrays.equals(shortestPaths(g, 0), new long[]{0,3,2,Long.MAX_VALUE}));"},
        {"clrs_23_0", "long[][] d = {{0,3,INF},{INF,0,-1},{INF,INF,0}}; allPairs(d); check(d[0][2] == 2 && d[2][0] == INF);"},
        {"clrs_24_0", "check(maxFlow(new int[][]{{0,16,13,0,0,0},{0,0,0,12,0,0},{0,4,0,0,14,0},{0,0,9,0,0,20},{0,0,0,7,0,4},{0,0,0,0,0,0}}, 0, 5) == 23);"},
        {"clrs_25_0", "check(Arrays.equals(stableMatch(new int[][]{{0,1},{0,1}}, new int[][]{{1,0},{1,0}}), new int[]{1,0}));"},
        {"clrs_26_0", "int[] a = new int[100000]; Arrays.fill(a, 2); check(new ForkJoinPool().invoke(new Sum(a, 0, a.length)) == 200000);"},
        {"clrs_27_0", "for (int d = 1; d < 50; d++) check(onlineCost(d, 10) < 2 * Math.min(d, 10)); check(onlineCost(30, 10) == 19);"},
        {"clrs_28_0", "double[] x = solve(new double[][]{{0,1},{2,1}}, new double[]{3,7}); check(Math.abs(x[0]-2) < 1e-9 && Math.abs(x[1]-3) < 1e-9);"},
        {"clrs_30_0", "double[] ar = {1,2,0,0}, ai = new double[4], br = {3,1,0,0}, bi = new double[4]; fft(ar, ai, false); fft(br, bi, false); double[] cr = new double[4], ci = new double[4]; for (int i = 0; i < 4; i++) { cr[i] = ar[i]*br[i]-ai[i]*bi[i]; ci[i] = ar[i]*bi[i]+ai[i]*br[i]; } fft(cr, ci, true); check(Math.round(cr[0]/4) == 3 && Math.round(cr[1]/4) == 7 && Math.round(cr[2]/4) == 2 && Math.abs(cr[3]) < 1e-9);"},
        {"clrs_31_0", "check(modPow(3, 200, 1_000_000_007L) == BigInteger.valueOf(3).modPow(BigInteger.valueOf(200), BigInteger.valueOf(1_000_000_007L)).longValue()); check(modInverse(3, 11) == 4);"},
        {"clrs_32_0", "check(occurrences(\"abababa\", \"aba\").equals(List.of(0,2,4)) && occurrences(\"abc\", \"d\").isEmpty());"},
        {"clrs_33_0", "check(Arrays.equals(kMeans(new double[]{1,2,10,11}, new double[]{1,2}, 20), new double[]{1.5,10.5}));"},
        {"clrs_34_0", "check(isVertexCover(List.of(new Link(0,1), new Link(1,2)), Set.of(1), 1) && !isVertexCover(List.of(new Link(0,1)), Set.of(2), 1));"},
        {"clrs_35_0", "check(setCover(Map.of(\"a\", Set.of(1,2,3), \"b\", Set.of(3), \"c\", Set.of(4)), Set.of(1,2,3,4)).size() == 2);"},
        {"taocp-1_1.1_0", "check(gcd(119, 544) == 17);"},
        {"taocp-1_1.2_0", "check(Math.abs(averageUpdates(1000, 20000, new Random(1)) - 6.485) < 0.1);"},
        {"taocp-1_1.3_0", "for (int t = 0; t < 200; t++) { var l = new ArrayList<>(IntStream.range(0, 12).boxed().toList()); Collections.shuffle(l, new Random(t)); int[] p = l.stream().mapToInt(i -> i).toArray(), q = p.clone(); invert(p); for (int i = 0; i < 12; i++) check(p[q[i]] == i); }"},
        {"taocp-1_1.4_0", "check(sumThroughBuffer(1000) == 500500);"},
        {"taocp-1_2.2_0", "var s = new Simulation(); var log = new ArrayList<Long>(); s.after(5, () -> { log.add(s.now()); s.after(2, () -> log.add(s.now())); }); s.after(1, () -> log.add(s.now())); s.run(); check(log.equals(List.of(1L, 5L, 7L)));"},
        {"taocp-1_2.3_0", "var out = new ArrayList<Integer>(); var t = new TreeNode(4, new TreeNode(2, new TreeNode(1,null,null), new TreeNode(3,null,null)), new TreeNode(5,null,null)); inorder(t, out::add); check(out.equals(List.of(1,2,3,4,5)) && t.left.right.right == null);"},
        {"taocp-1_2.4_0", "var ix = new OrderIndex(); ix.add(new OrderIndex.Order(1, 9, Instant.EPOCH)); check(ix.remove(1).isPresent() && ix.remove(1).isEmpty());"},
        {"taocp-1_2.5_0", "check(buddyOf(256, 256) == 0 && buddyOf(512, 512) == 0 && buddyOf(0, 256) == 256); check(blockSizeFor(1) == 1 && blockSizeFor(5) == 8 && blockSizeFor(8) == 8 && blockSizeFor(9) == 16);"},
        {"sicp_1_1", "check(Math.abs(sqrt(2) - Math.sqrt(2)) < 1e-9);"},
        {"sicp_2_1", "var o = new Operations(); o.install(\"area\", Integer.class, x -> x * x); check(o.apply(\"area\", 4).equals(16));"},
        {"sicp_3_1", "check(balance(List.of(new Deposited(100), new Withdrawn(30))) == 70);"},
        {"sicp_4_1", "check(eval(new All(List.of(new AtLeast(\"age\", 21), new Any(List.of(new AtLeast(\"x\", 1), new AtLeast(\"income\", 5))))), Map.of(\"age\", 30L, \"income\", 9L)));"},
        {"sicp_5_1", "int[][] to = collect(new int[][]{{-1,-1},{3,-7},{-5,-5},{-9,1}}, 1); check(to.length == 2 && to[0][1] == -7 && to[0][0] == 1 && to[1][1] == 0);"},
        {"why-programs-fail_5_0", "check(ddmin(List.of(1,2,3,4,5,6,7,8), l -> l.contains(3) && l.contains(7)).equals(List.of(3,7)));"},
        {"why-programs-fail_11_0", "check(Math.abs(suspiciousness(4,4,2,60) - 0.968) < 0.01);"},
        {"database-internals_2_0", "check(height(100_000_000L, 500) == 3);"},
        {"database-internals_5_0", "check(hasDeadlock(Map.of(1,2,2,1), 1) && !hasDeadlock(Map.of(1,2), 1));"},
        {"database-internals_7_0", "SortedMap<String,String> n = new TreeMap<>(Map.of(\"a\",\"2\",\"c\",\"9\")), o = new TreeMap<>(Map.of(\"a\",\"1\",\"b\",\"5\")); check(merge(List.of(n, o)).toString().equals(\"{a=2, b=5, c=9}\"));"},
        {"database-internals_9_0", "check(phi(1000, 1000, 100) > 0.2 && phi(1000, 1000, 100) < 0.4 && phi(1500, 1000, 100) > 5);"},
        {"database-internals_11_0", "var z = new GCounter(Map.of()); var a = z.increment(\"a\").increment(\"a\"); var b = z.increment(\"b\"); check(a.merge(b).value() == 3 && a.merge(b).merge(b).value() == 3);"},
        {"database-internals_12_0", "var d = new ArrayList<Integer>(); diff(new long[]{0,9,8,7,1,2,3,4}, new long[]{0,5,8,6,1,2,3,0}, 1, 4, d); check(d.equals(List.of(3)));"},
        {"database-internals_13_0", "var r = new HashRing(); for (String n : List.of(\"a\",\"b\",\"c\")) r.add(n, 100); var c = new HashMap<String,Integer>(); for (int i = 0; i < 9000; i++) c.merge(r.nodeFor(\"k\" + i), 1, Integer::sum); check(c.size() == 3);"},
        {"database-internals_14_0", "check(mayVoteFor(3, 1, 2, 9) && !mayVoteFor(2, 5, 2, 9) && mayVoteFor(2, 9, 2, 9));"},
        {"ddia_1_0", "check(percentile(LongStream.rangeClosed(1, 100).toArray(), 99) == 99 && percentile(new long[]{5}, 50) == 5);"},
        {"ddia_3_0", "var m = new MiniLsm(2); m.put(\"a\",\"1\"); m.put(\"b\",\"1\"); m.put(\"a\",\"2\"); check(m.get(\"a\").get().equals(\"2\") && m.get(\"b\").isPresent() && m.get(\"z\").isEmpty());"},
        {"ddia_8_0", "var f = new FencedStore(); check(f.write(33, \"a\") && f.write(34, \"b\") && !f.write(33, \"c\"));"},
        {"philosophy-software-design_8_0", "var t = new AdaptiveTimeout(); check(t.timeoutMs() == 1000); for (int i = 0; i < 100; i++) t.observe(50); check(t.timeoutMs() < 60);"},
        {"philosophy-software-design_10_0", "check(clippedSubstring(\"hello\", 3, 99).equals(\"lo\") && clippedSubstring(\"hello\", 9, 12).isEmpty() && clippedSubstring(\"hello\", 4, 2).isEmpty());"},
        {"philosophy-software-design_15_0", "check(instalments(100, 3).equals(List.of(34L, 33L, 33L)));"},
        {"code-complete_18_0", "check(feeFor(new BigDecimal(\"999\")).toString().equals(\"2.50\") && feeFor(new BigDecimal(\"1000\")).toString().equals(\"5.00\"));"},
        {"building-microservices_6_0", "var log = new ArrayList<String>(); try { new Saga().run(s -> { s.step(() -> log.add(\"a\"), () -> log.add(\"-a\")); s.step(() -> log.add(\"b\"), () -> log.add(\"-b\")); s.step(() -> { throw new IllegalStateException(); }, () -> log.add(\"-c\")); }); check(false); } catch (IllegalStateException e) { } check(log.equals(List.of(\"a\",\"b\",\"-b\",\"-a\")));"},
        {"design-patterns_1_0", "check(new Report(r -> String.join(\"-\", r)).render(List.of(\"a\",\"b\")).equals(\"a-b\"));"},
        {"design-patterns_2_0", "var h = new History(); int[] x = {0}; class Inc implements Command { public void execute() { x[0]++; } public void undo() { x[0]--; } } h.run(new Inc()); h.run(new Inc()); h.undo(); check(x[0] == 1); h.redo(); check(x[0] == 2);"},
        {"design-patterns_3_0", "check(true);"}, {"design-patterns_3_1", "check(RetryPolicy.builder().maxAttempts(5).build().maxAttempts() == 5);"},
        {"design-patterns_3_2", "check(new CsvImporter().run(\"a\\nb\") == 2 && Ids.INSTANCE.next() == 1);"},
        {"design-patterns_4_0", "int[] calls = {0}; RateSource s = new CachedRates(new RetryingRates(c -> { if (calls[0]++ == 0) throw new RuntimeException(); return BigDecimal.TEN; }, 3), new ConcurrentHashMap<>()); s.rate(\"USD\"); s.rate(\"USD\"); check(calls[0] == 2);"},
        {"design-patterns_4_1", "check(new Folder(\"r\", List.of(new FileEntry(\"a\", 3), new Folder(\"s\", List.of(new FileEntry(\"b\", 4))))).size() == 7);"},
        {"design-patterns_4_2", "check(Currencies.of(\"INR\") == Currencies.of(\"INR\"));"},
        {"design-patterns_5_0", "check(Fees.feeFor(Method.CARD, 10000) == 200); check(firstRejection(List.of((p, c) -> Optional.empty(), (p, c) -> Optional.of(\"limit\")), 1, \"x\").get().equals(\"limit\"));"},
        {"design-patterns_5_1", "check(new Draft().submit().approve() instanceof Approved); try { new Draft().approve(); check(false); } catch (IllegalStateException e) { }"},
        {"design-patterns_5_2", "check(evaluate(new Mul(new Num(3), new Add(new Num(1), new Num(1)))) == 6); var e = new Editor(); e.type(\"a\"); var s = e.save(); e.type(\"b\"); e.restore(s); check(e.save().state().equals(\"a\"));"},
    };

    public static void main(String[] args) throws Exception {
        Path out = Files.createTempDirectory("algos");
        var jc = ToolProvider.getSystemJavaCompiler();
        int bad = 0;
        for (int i = 0; i < TESTS.length; i++) {
            String id = TESTS[i][0], src = IMPORTS + "public class A" + i + " {\n" + Files.readString(Path.of(args[0], id + ".txt")).replaceAll("(?m)^(public )?(final |abstract )?class ", "$1static $2class ")
                    + "\nstatic void check(boolean b) { if (!b) throw new AssertionError(); }"
                    + "\nstatic int[] rnd(int n) { return new java.util.Random(n).ints(n, -50, 50).toArray(); }\n"
                    + (TESTS[i].length > 2 ? TESTS[i][2] : "")
                    + "\npublic void test() throws Exception {" + TESTS[i][1] + "}\n}";
            Path file = out.resolve("A" + i + ".java");
            Files.writeString(file, src);
            var err = new java.io.ByteArrayOutputStream();
            if (jc.run(null, null, err, "-Xlint:none", "-nowarn", "-d", out.toString(), file.toString()) != 0) {
                bad++; System.err.println("COMPILE " + id + "\n" + err.toString().lines().filter(l -> !l.startsWith("Note")).limit(4).reduce("", (x, y) -> x + y + "\n")); continue;
            }
            try (var cl = new URLClassLoader(new URL[]{out.toUri().toURL()})) {
                Class<?> c = cl.loadClass("A" + i);
                c.getMethod("test").invoke(c.getConstructor().newInstance());
            } catch (java.lang.reflect.InvocationTargetException e) { bad++; System.err.println("WRONG " + id + " " + e.getCause()); }
        }
        System.err.println(TESTS.length + " run, " + bad + " bad");
        System.exit(bad == 0 ? 0 : 1);
    }
}
