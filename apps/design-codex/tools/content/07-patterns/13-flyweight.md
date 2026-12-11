---
id: flyweight
title: Flyweight
summary: Share immutable intrinsic state across many fine-grained objects to cut memory — map markers, game particles, text glyphs.
---
**Category:** Structural · **Intent:** use sharing to support large numbers of fine-grained objects efficiently.

## Problem

A map app renders 1 million markers (restaurants). Each marker object stores coordinates **and** an icon bitmap, colour scheme and category metadata. The icon data is identical for all markers of a category, but duplicated a million times → gigabytes of memory.

Split state:
- **Intrinsic** (shared, immutable): icon image, category style — lives in the flyweight.
- **Extrinsic** (per instance, supplied by the client): coordinates, name, rating.

```mermaid
classDiagram
  class MarkerStyle {
    -String category
    -byte[] icon
    -String color
    +draw(Canvas c, double lat, double lng, String label)
  }
  class MarkerStyleFactory {
    -Map~String, MarkerStyle~ cache
    +get(String category) MarkerStyle
  }
  class Marker {
    -double lat
    -double lng
    -String label
    -MarkerStyle style
  }
  MarkerStyleFactory --> MarkerStyle : shares
  Marker --> MarkerStyle
```

## Code

```java
// Flyweight: immutable, shared
public record MarkerStyle(String category, byte[] icon, String color) {
    public void draw(Canvas c, double lat, double lng, String label) { c.drawIcon(icon, color, lat, lng); c.drawText(label, lat, lng); }
}

// Factory guarantees sharing
public final class MarkerStyleFactory {
    private final Map<String, MarkerStyle> cache = new ConcurrentHashMap<>();
    public MarkerStyle get(String category) {
        return cache.computeIfAbsent(category, c -> new MarkerStyle(c, IconLoader.load(c), Palette.colorFor(c)));
    }
    public int distinctStyles() { return cache.size(); }
}

// Context objects hold only extrinsic state + a reference to the shared flyweight
public record Marker(double lat, double lng, String label, MarkerStyle style) {
    public void draw(Canvas c) { style.draw(c, lat, lng, label); }
}

MarkerStyleFactory styles = new MarkerStyleFactory();
List<Marker> markers = places.stream()
    .map(p -> new Marker(p.lat(), p.lng(), p.name(), styles.get(p.category())))
    .toList();          // 1M markers, ~20 shared styles
```

Memory: 1M × (icon 4 KB) ≈ 4 GB before → 20 × 4 KB + 1M × ~40 B ≈ 40 MB after.

## When to use

- A very large number of similar objects; most state can be made extrinsic; identity of individual objects doesn't matter for the shared part.
- Typical: text editors (glyph per character code), games (particle/tree types), maps, caching of immutable value objects.

**Costs:** extrinsic state must be passed around; added complexity; flyweights must be immutable (and thread-safe) because they're shared.

## Real-world

`Integer.valueOf(int)` caches −128..127 (that's why `==` "works" for small Integers and fails for large ones — a classic interview trap), `Boolean.valueOf`, `String` literal interning / string pool, `Enum` constants, `java.awt.Font` caches.
