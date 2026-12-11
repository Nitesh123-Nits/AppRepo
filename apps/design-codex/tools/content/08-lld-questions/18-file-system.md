---
id: file-system
title: Design an In-Memory File System
level: Medium
companies: Microsoft, Amazon, Google, Dropbox, Rubrik, Nutanix, Uber
summary: Directories and files as a Composite tree, path resolution, mkdir -p, ls, read/write/append, move, delete, size and find — the LeetCode 588 problem done properly.
---
## 1. Requirements

- `mkdir(path)` creating intermediate directories (`mkdir -p`).
- `ls(path)` → sorted names (if path is a file, just its name).
- `writeFile(path, content)` (create/overwrite), `appendFile`, `readFile`.
- `move(src, dst)`, `delete(path)` (recursive for directories), `size(path)` (recursive), `find(path, predicate)`.
- Unix-style absolute paths; errors for invalid operations (file as directory, missing path).
- Thread-safe.

## 2. Model (Composite)

```mermaid
classDiagram
  class Node {
    <<abstract>>
    -String name
    -Directory parent
    +size()* long
    +isDirectory()* boolean
  }
  class File { -StringBuilder content +read() +write(s) +append(s) }
  class Directory { -TreeMap~String,Node~ children +child(name) +add(node) +remove(name) }
  Node <|-- File
  Node <|-- Directory
  Directory o-- "0..*" Node : children
  class FileSystem { -Directory root +mkdir() +ls() +writeFile() +readFile() +move() +delete() +size() +find() }
  FileSystem --> Directory
```

A `TreeMap` gives `ls` its sorted order for free.

## 3. Code

```java
public abstract class Node {
    protected String name; protected Directory parent;
    protected Node(String name) { this.name = name; }
    public abstract long size();
    public abstract boolean isDirectory();
    public String name() { return name; }
    public String path() { return parent == null ? "/" : (parent.parent == null ? "" : parent.path()) + "/" + name; }
}

public final class File extends Node {
    private final StringBuilder content = new StringBuilder();
    public File(String name) { super(name); }
    public String read() { return content.toString(); }
    public void write(String s) { content.setLength(0); content.append(s); }
    public void append(String s) { content.append(s); }
    public long size() { return content.length(); }
    public boolean isDirectory() { return false; }
}

public final class Directory extends Node {
    private final TreeMap<String, Node> children = new TreeMap<>();
    public Directory(String name) { super(name); }
    public Node child(String n) { return children.get(n); }
    public void add(Node n) {
        if (children.containsKey(n.name)) throw new IllegalStateException(n.name + " already exists in " + path());
        n.parent = this; children.put(n.name, n);
    }
    public Node remove(String n) { Node x = children.remove(n); if (x != null) x.parent = null; return x; }
    public Collection<Node> children() { return children.values(); }
    public long size() { return children.values().stream().mapToLong(Node::size).sum(); }
    public boolean isDirectory() { return true; }
}

public final class FileSystem {
    private final Directory root = new Directory("");
    private final ReadWriteLock rw = new ReentrantReadWriteLock();       // many readers, one writer

    private static List<String> parts(String path) {
        if (path == null || !path.startsWith("/")) throw new IllegalArgumentException("Absolute path required: " + path);
        return Arrays.stream(path.split("/")).filter(s -> !s.isEmpty()).toList();
    }
    private Node resolve(String path) {
        Node cur = root;
        for (String p : parts(path)) {
            if (!(cur instanceof Directory d)) throw new IllegalArgumentException(cur.path() + " is not a directory");
            cur = d.child(p);
            if (cur == null) throw new NoSuchElementException("No such file or directory: " + path);
        }
        return cur;
    }
    private Directory mkdirs(List<String> ps) {
        Directory cur = root;
        for (String p : ps) {
            Node n = cur.child(p);
            if (n == null) { Directory d = new Directory(p); cur.add(d); cur = d; }
            else if (n instanceof Directory d) cur = d;
            else throw new IllegalArgumentException(n.path() + " is a file");
        }
        return cur;
    }

    public void mkdir(String path) { write(() -> mkdirs(parts(path))); }

    public List<String> ls(String path) {
        return read(() -> {
            Node n = resolve(path);
            return n instanceof Directory d ? d.children().stream().map(Node::name).toList() : List.of(n.name());
        });
    }

    public void writeFile(String path, String content) { write(() -> fileFor(path, true).write(content)); }
    public void appendFile(String path, String content) { write(() -> fileFor(path, true).append(content)); }
    public String readFile(String path) { return read(() -> fileFor(path, false).read()); }

    private File fileFor(String path, boolean create) {
        List<String> ps = parts(path);
        if (ps.isEmpty()) throw new IllegalArgumentException("Root is a directory");
        Directory dir = create ? mkdirs(ps.subList(0, ps.size() - 1)) : (Directory) resolve("/" + String.join("/", ps.subList(0, ps.size() - 1)));
        Node n = dir.child(ps.get(ps.size() - 1));
        if (n == null) {
            if (!create) throw new NoSuchElementException("No such file: " + path);
            File f = new File(ps.get(ps.size() - 1)); dir.add(f); return f;
        }
        if (n instanceof File f) return f;
        throw new IllegalArgumentException(path + " is a directory");
    }

    public void move(String src, String dstDir) {
        write(() -> {
            Node n = resolve(src);
            if (n == root) throw new IllegalArgumentException("Cannot move root");
            Directory target = mkdirs(parts(dstDir));
            for (Node p = target; p != null; p = p.parent) if (p == n) throw new IllegalArgumentException("Cannot move a directory into itself");
            n.parent.remove(n.name);
            target.add(n);
        });
    }
    public void delete(String path) {
        write(() -> { Node n = resolve(path); if (n == root) throw new IllegalArgumentException("Cannot delete root"); n.parent.remove(n.name); });
    }
    public long size(String path) { return read(() -> resolve(path).size()); }

    public List<String> find(String path, Predicate<Node> filter) {
        return read(() -> {
            List<String> out = new ArrayList<>();
            Deque<Node> stack = new ArrayDeque<>(List.of(resolve(path)));
            while (!stack.isEmpty()) {
                Node n = stack.pop();
                if (filter.test(n)) out.add(n.path());
                if (n instanceof Directory d) d.children().forEach(stack::push);
            }
            Collections.sort(out);
            return out;
        });
    }

    private <T> T read(Supplier<T> s) { rw.readLock().lock(); try { return s.get(); } finally { rw.readLock().unlock(); } }
    private void write(Runnable r) { rw.writeLock().lock(); try { r.run(); } finally { rw.writeLock().unlock(); } }
}

public class Main {
    public static void main(String[] args) {
        FileSystem fs = new FileSystem();
        fs.mkdir("/a/b/c");
        fs.writeFile("/a/b/c/notes.md", "hello");
        fs.appendFile("/a/b/c/notes.md", " world");
        fs.writeFile("/a/readme.txt", "root readme");
        System.out.println(fs.ls("/a") + " " + fs.readFile("/a/b/c/notes.md"));
        fs.move("/a/b/c", "/archive");
        System.out.println(fs.ls("/archive/c") + ", size(/)=" + fs.size("/"));
        System.out.println(fs.find("/", n -> n.name().endsWith(".md")));
        fs.delete("/a");
        System.out.println(fs.ls("/"));
    }
}
```

## 4. Discussion

- **Composite** makes `size`, `delete`, `find` uniform over files and directories.
- **Path resolution** is the heart: validate absolute paths, walk components, give precise errors.
- **Concurrency:** a `ReadWriteLock` lets many `ls/read` run in parallel while writes are exclusive. Finer-grained: per-directory locks acquired top-down (hand-over-hand) to allow parallel writes in different subtrees.
- **Extensions:** permissions (owner/mode on Node, checked in resolve), symbolic links (resolve with loop detection), file metadata (timestamps), large files as chunk lists, `find` with Visitor objects, persistence/journaling.
