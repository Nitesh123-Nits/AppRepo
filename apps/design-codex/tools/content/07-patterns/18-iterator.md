---
id: iterator
title: Iterator
summary: Traverse a collection without exposing its internal structure — custom iterators, fail-fast behaviour, lazy and paginated iteration.
---
**Category:** Behavioral · **Intent:** provide a way to access the elements of an aggregate object sequentially without exposing its underlying representation.

## Problem

Clients need to loop over a playlist, a tree, or results from a paginated API without knowing whether it's an array, a linked list, a tree or pages fetched over HTTP. Exposing internals couples clients to the structure.

```mermaid
classDiagram
  class Iterable~T~ {
    <<interface>>
    +iterator() Iterator~T~
  }
  class Iterator~T~ {
    <<interface>>
    +hasNext() boolean
    +next() T
  }
  Iterable <|.. PagedResults
  Iterator <|.. PageIterator
  PagedResults ..> PageIterator : creates
```

## Code — lazy iteration over a paginated API

```java
public final class PagedResults<T> implements Iterable<T> {
    private final Function<String, Page<T>> fetchPage;   // cursor → page
    public PagedResults(Function<String, Page<T>> fetchPage) { this.fetchPage = fetchPage; }

    @Override public Iterator<T> iterator() {
        return new Iterator<>() {
            private Iterator<T> current = Collections.emptyIterator();
            private String cursor = null;
            private boolean lastPage = false;

            @Override public boolean hasNext() {
                while (!current.hasNext() && !lastPage) {          // fetch lazily, only when needed
                    Page<T> p = fetchPage.apply(cursor);
                    current = p.items().iterator();
                    cursor = p.nextCursor();
                    lastPage = (cursor == null);
                }
                return current.hasNext();
            }
            @Override public T next() {
                if (!hasNext()) throw new NoSuchElementException();
                return current.next();
            }
        };
    }
}

for (Order o : new PagedResults<>(c -> orderApi.list(c, 100))) process(o);   // client sees a simple loop
```

## Tree iterator (in-order with an explicit stack)

```java
public final class InOrderIterator implements Iterator<Integer> {
    private final Deque<Node> stack = new ArrayDeque<>();
    public InOrderIterator(Node root) { pushLeft(root); }
    private void pushLeft(Node n) { while (n != null) { stack.push(n); n = n.left; } }
    public boolean hasNext() { return !stack.isEmpty(); }
    public Integer next() {
        if (stack.isEmpty()) throw new NoSuchElementException();
        Node n = stack.pop(); pushLeft(n.right); return n.val;
    }
}
```

O(h) memory, amortised O(1) per `next()` — a classic DSA/LLD crossover question (BST iterator).

## Things interviewers ask

- **Fail-fast iterators:** `ArrayList`'s iterator throws `ConcurrentModificationException` if the list is structurally modified during iteration (tracked via `modCount`). Remove safely with `iterator.remove()` or `removeIf`.
- **Fail-safe / weakly consistent:** `ConcurrentHashMap` and `CopyOnWriteArrayList` iterators don't throw; they reflect some state at or since creation.
- **Internal vs external iteration:** `forEach`/streams (internal — the collection drives) vs `Iterator` (external — the client drives).
- `Spliterator` enables parallel traversal for streams.

## When to use

- Hide the structure of a collection; support multiple traversals (in-order, BFS) or lazy/infinite sequences; uniform loops over different collections.

## Real-world

`java.util.Iterator`/`Iterable` (enables for-each), `ListIterator`, `Scanner`, `ResultSet` (cursor), `DirectoryStream`, Spring Data `Slice`/`Page` and `Stream<T>` repository methods, Kafka consumer poll loops.
