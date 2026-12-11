---
id: prototype
title: Prototype
summary: Create new objects by copying a configured prototype — deep vs shallow copies, copy constructors and prototype registries.
---
**Category:** Creational · **Intent:** specify the kinds of objects to create using a prototypical instance, and create new objects by **copying** this prototype.

## Problem

Some objects are expensive or complicated to configure from scratch (a game unit with loaded assets and stats, a document template with styles, a pre-validated pricing configuration). Creating variants by copying a ready instance and tweaking a few fields is cheaper and decouples clients from concrete classes.

```mermaid
classDiagram
  class Prototype~T~ {
    <<interface>>
    +copy() T
  }
  Prototype <|.. DocumentTemplate
  class TemplateRegistry {
    -Map~String, DocumentTemplate~ prototypes
    +create(String key) DocumentTemplate
  }
  TemplateRegistry --> DocumentTemplate
```

## Code — copy constructor + registry (prefer over `clone()`)

```java
public interface Prototype<T> { T copy(); }

public final class DocumentTemplate implements Prototype<DocumentTemplate> {
    private String title;
    private final List<Section> sections;            // mutable children → deep copy
    private final Style style;                        // immutable → share safely

    public DocumentTemplate(String title, List<Section> sections, Style style) {
        this.title = title; this.sections = new ArrayList<>(sections); this.style = style;
    }
    private DocumentTemplate(DocumentTemplate other) {                  // copy constructor
        this.title = other.title;
        this.sections = other.sections.stream().map(Section::copy).collect(Collectors.toCollection(ArrayList::new));
        this.style = other.style;
    }
    @Override public DocumentTemplate copy() { return new DocumentTemplate(this); }
    public DocumentTemplate withTitle(String t) { this.title = t; return this; }
}

public final class TemplateRegistry {
    private final Map<String, DocumentTemplate> prototypes = new ConcurrentHashMap<>();
    public void register(String key, DocumentTemplate t) { prototypes.put(key, t); }
    public DocumentTemplate create(String key) {
        DocumentTemplate p = prototypes.get(key);
        if (p == null) throw new IllegalArgumentException("No template " + key);
        return p.copy();                               // callers never mutate the prototype itself
    }
}

DocumentTemplate invoice = registry.create("invoice").withTitle("Invoice #1042");
```

## Shallow vs deep copy

- **Shallow:** copies field references — the copy and original share mutable children (changing a section in one changes both). `Object.clone()` default.
- **Deep:** recursively copies mutable children. Immutable children (records, `String`, `Style`) can be shared safely.

## Why avoid `Cloneable`/`clone()`

The `Cloneable` contract is awkward (marker interface without the method, `protected clone`, checked `CloneNotSupportedException`, shallow by default, bypasses constructors and final fields). Prefer **copy constructors** or **static copy factories** (`Order.copyOf(o)`), as recommended in *Effective Java*.

## When to use

- Object creation is costly (parsing, I/O, heavy computation) and variants differ slightly.
- A system must create objects whose classes are chosen at runtime from preconfigured examples (game spawners, editors with templates).

## Real-world

`ArrayList(Collection)` copy constructor, `Object.clone()` on arrays, `HashMap(Map)`, game engines' prefab instancing. (Spring's "prototype scope" means "new instance per lookup", not cloning — a common interview gotcha.)
