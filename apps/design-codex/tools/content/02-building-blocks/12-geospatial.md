---
id: geospatial-indexing
title: Geospatial Indexing — Geohash, Quadtree, S2 and H3
summary: How "find nearby drivers/restaurants" works at scale, and how to choose between the main spatial indexes.
---
Proximity queries ("drivers within 2 km", "restaurants near me") can't use a normal index on latitude and longitude separately — a 2-D range query on two B-tree columns scans a huge strip. Spatial indexes map 2-D space to **cells** so nearby points share keys.

## Geohash

Recursively split the world into a grid, interleaving longitude and latitude bits, then encode as base32. **Longer prefix = smaller cell**; points sharing a prefix are close.

| Length | Cell size (approx.) |
|---|---|
| 4 | 39 km × 19.5 km |
| 5 | 4.9 km × 4.9 km |
| 6 | 1.2 km × 0.6 km |
| 7 | 153 m × 153 m |
| 8 | 38 m × 19 m |

**Query:** compute the user's geohash at a precision ≈ the radius, fetch points in that cell **and its 8 neighbours** (edge effect: two close points can have different prefixes across a cell boundary), then filter by exact distance (Haversine).

Store as an indexed string column, a Redis GEO set (sorted set of 52-bit geohash scores: `GEOADD`, `GEOSEARCH`), or as the partition key in a KV store.

## Quadtree

A tree where each node covers a rectangle and splits into 4 children when it holds more than *k* points. Dense cities get deep, small cells; oceans stay shallow. Great **in-memory** index for relatively static data (restaurants, businesses). Updating many moving points (drivers) is costlier.

## Google S2 and Uber H3

- **S2:** projects the sphere onto a cube, uses a Hilbert curve → 64-bit cell ids with good locality; covers arbitrary regions with a set of cells. Used by Google Maps, Foursquare, MongoDB.
- **H3:** hexagonal hierarchical grid (Uber). Hexagons have uniform neighbour distances — ideal for surge pricing, supply/demand heatmaps and k-ring "nearby" queries.

## Comparison

| | Geohash | Quadtree | S2 | H3 |
|---|---|---|---|---|
| Shape | Rectangles | Adaptive rectangles | Quadrilaterals on sphere | Hexagons |
| Storage | String/int key in any DB | In-memory tree | 64-bit ids | 64-bit ids |
| Adapts to density | No (fixed precision) | Yes | Via multiple levels | Via resolutions |
| Moving objects | Easy (rewrite key) | Harder | Easy | Easy |
| Typical use | Yelp-like search, Redis GEO | In-memory POI index | Maps, region coverage | Ride-hailing, analytics |

## Moving objects (drivers)

Drivers send location every ~4 s. Don't write each update to a disk-based DB index:

```mermaid
flowchart TB
  D[Driver app] -->|location every 4s| LS[Location service]
  LS --> R[(Redis: cell → set of driverIds, driver → lat/lng, TTL)]
  LS --> K[[Kafka: location stream for analytics/ETA]]
  M[Matching service] -->|nearby cells| R
```

Keep the current position in memory (Redis keyed by H3/geohash cell), expire stale drivers with TTLs, and stream history to Kafka for analytics. See [[uber]] and [[proximity-service]].
