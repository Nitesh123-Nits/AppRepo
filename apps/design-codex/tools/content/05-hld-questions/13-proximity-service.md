---
id: proximity-service
title: Design a Proximity Service (Yelp / Google Places "near me")
level: Medium
companies: Google, Yelp, Uber, Amazon, Zomato, Swiggy, Microsoft
summary: Find businesses within a radius quickly — geospatial indexing for mostly static points, read-heavy scaling.
---
## 1. Requirements

**Functional**
- Given a location and radius (500 m–20 km), return nearby businesses, filterable by category, sorted by distance/rating.
- Business owners add/update businesses (changes may take effect within hours).
- View business details and reviews.

**Non-functional**
- Low latency search (p99 < 200 ms); very read-heavy.
- 200M businesses, 100M DAU, ~5 searches/user/day → ~5k QPS avg, ~15k peak.
- Business data changes rarely relative to reads.

## 2. API

```http
GET /v1/search/nearby?lat=19.07&lng=72.87&radius=2000&category=cafe&limit=20&cursor=…
GET /v1/businesses/{id}
POST/PUT/DELETE /v1/businesses   (owner, admin)
```

## 3. High-level design

```mermaid
flowchart TB
  C[Client] --> LB[Load balancer]
  LB --> LBS[Location-based search service: stateless, read-only]
  LB --> BIZ[Business service: CRUD]
  LBS --> GI[(Geo index: geohash table / in-memory quadtree, replicated)]
  LBS --> BC[(Business cache: Redis)]
  BIZ --> DB[(Business DB: primary + read replicas)]
  DB -- nightly/CDC --> GI
  BC -.miss.-> DB
```

Read path and write path are separate services: search is read-only and scales with replicas; business CRUD goes to the primary.

## 4. Deep dive — geospatial index options

| Option | Notes |
|---|---|
| 2-D range on lat/lng columns | Two independent indexes → huge intermediate sets. ✘ |
| **Geohash** | Store `geohash` (e.g. 6 chars ≈ 1.2 km × 0.6 km) per business with an index; search the cell + 8 neighbours; precision chosen from radius |
| **Quadtree** | In-memory tree, split cells with > 100 businesses; ~200M points fit in a few GB; rebuild on startup or nightly |
| S2 / H3 | Region coverings, uniform neighbours; used in production maps |
| PostGIS / Elasticsearch geo | Off-the-shelf R-tree/BKD-tree spatial indexes |

**Geohash table approach**

```sql
CREATE TABLE geo_index (geohash6 CHAR(6), business_id BIGINT, PRIMARY KEY (geohash6, business_id));
-- search: cells = neighbours(geohash6(lat,lng)) incl. itself (9 cells)
SELECT business_id FROM geo_index WHERE geohash6 IN (:cells);
```

Then load business lat/lng (cache), compute Haversine distance, filter by radius and category, sort, paginate. If too few results, widen precision (5 chars ≈ 5 km) and retry.

**Quadtree approach:** each search node keeps the whole quadtree in memory; to find k nearest, descend to the leaf containing the point, then expand to neighbouring nodes until enough results. Quadtree updates are batched (new businesses visible next day — acceptable per requirements).

## 5. Scaling

- 200M businesses × (id + geohash) ≈ few GB → the geo index **fits in memory on every search node**; scale reads by **replication**, not sharding.
- Business details cached in Redis; DB read replicas for misses.
- Shard the business DB by `business_id` if it grows; the geo index stays replicated.
- Region-based deployment (search near users).

## 6. Edge cases

- Boundary effect: always include neighbouring cells.
- Dense areas (Manhattan) vs sparse (rural): adaptive structures (quadtree) or dynamic precision.
- Sorting by rating as well as distance: fetch candidates within radius then rank by a blended score.
- Opening hours / "open now": filter at query time from cached business data.

> [!INTERVIEW] The key insight: **the dataset is read-heavy and changes slowly, so precompute a spatial index that fits in memory and replicate it** — no need for complex sharding of the index. Contrast this with Uber, where points move every few seconds.
