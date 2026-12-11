---
id: composite
title: Composite
summary: Compose objects into tree structures and treat single objects and groups uniformly — file systems, menus, org charts, product bundles.
---
**Category:** Structural · **Intent:** compose objects into tree structures to represent part–whole hierarchies, and let clients treat individual objects and compositions uniformly.

## Problem

A file system has files and folders; folders contain files and other folders. "Size of X" should work the same whether X is a file or a folder — without `instanceof` checks everywhere. Same for menus/sub-menus, org charts, UI containers, product bundles (a combo containing items and other combos), permission groups.

```mermaid
classDiagram
  class FsNode {
    <<interface>>
    +name() String
    +size() long
    +print(String indent)
  }
  FsNode <|.. File
  FsNode <|.. Directory
  Directory o-- "0..*" FsNode : children
  class Directory {
    -List~FsNode~ children
    +add(FsNode n)
    +remove(FsNode n)
  }
```

## Code

```java
public interface FsNode {
    String name();
    long size();
    void print(String indent);
}

public record File(String name, long size) implements FsNode {
    public void print(String indent) { System.out.println(indent + "📄 " + name + " (" + size + " B)"); }
}

public final class Directory implements FsNode {
    private final String name;
    private final List<FsNode> children = new ArrayList<>();
    public Directory(String name) { this.name = name; }

    public Directory add(FsNode n) { children.add(n); return this; }
    public void remove(FsNode n) { children.remove(n); }
    public String name() { return name; }
    public long size() { return children.stream().mapToLong(FsNode::size).sum(); }   // recursion through the same interface
    public void print(String indent) {
        System.out.println(indent + "📁 " + name + " (" + size() + " B)");
        children.forEach(c -> c.print(indent + "  "));
    }
}

Directory root = new Directory("root")
    .add(new File("readme.md", 1_200))
    .add(new Directory("src").add(new File("Main.java", 4_000)).add(new File("App.java", 2_500)));
root.print("");            // client treats the whole tree as one node
long total = root.size();  // 7,700
```

## Design choices

- **Transparency vs safety:** put `add/remove` on the common interface (uniform, but leaves can't meaningfully support them) or only on the composite (safer — the version above).
- Cache aggregate values (size) if trees are large and read often; invalidate on change.
- Parent references help navigation (path, move) but complicate updates.

## When to use

- Data is naturally hierarchical and clients should handle leaves and groups the same way.
- Operations recurse over the structure (size, price of a bundle, render, permission evaluation).

## Real-world

AWT/Swing `Container`/`Component`, `java.nio.file` trees with `Files.walk`, JSF/HTML DOM, Spring Security's composite `AuthorizationManager`s, Jackson's `JsonNode` tree, menu systems, LLD problems like [[file-system]] and pricing of combo meals.
