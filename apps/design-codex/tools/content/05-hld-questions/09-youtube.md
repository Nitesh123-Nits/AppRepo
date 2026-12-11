---
id: youtube
title: Design a Video Streaming Platform (YouTube / Netflix)
level: Hard
companies: Google, Netflix, Amazon, Meta, Microsoft, Hotstar, JioCinema
summary: Upload, transcode and stream video globally with adaptive bitrate, CDNs, metadata, views and recommendations.
---
## 1. Requirements

**Functional**
- Creators upload videos; viewers stream them on any device with adaptive quality.
- Video metadata: title, description, thumbnails; search; view counts, likes; comments (light).
- Out of scope: live streaming (mention differences), ads, monetisation.

**Non-functional**
- Smooth playback: fast start (< 2 s), minimal rebuffering, adapts to bandwidth.
- Massive read volume (views ≫ uploads), global audience.
- Uploads must be durable; processing can take minutes.
- Cost efficiency: storage and egress dominate.

## 2. Estimates

- 5M uploads/day, average 5 minutes → raw ~500 MB each → **2.5 PB/day raw**; encoded renditions (several resolutions) roughly comparable.
- 1B daily views × ~5 min × ~3 Mbps ≈ enormous egress → **CDN mandatory**; the origin serves a tiny fraction.

## 3. High-level design

```mermaid
flowchart TB
  CR[Creator] -->|presigned multipart upload| RAW[(Raw video bucket)]
  CR --> UPS[Upload service: metadata, status]
  RAW --> EV[[Upload event]]
  EV --> TO[Transcoding orchestrator: DAG]
  TO --> TW[Transcode workers: split → encode → merge]
  TW --> ENC[(Encoded segments + manifests)]
  TO --> TH[Thumbnails, captions, moderation]
  TO --> META[(Video metadata DB)]
  ENC --> CDN[CDN edges + ISP caches]
  V[Viewer] --> API[Playback API: manifest URL, auth, DRM]
  V --> CDN
  API --> META
  V -.view events.-> K[[Kafka]] --> AN[Views, analytics, recommendations]
```

## 4. Upload path

1. Creator requests an upload → API creates a `video` record (`UPLOADING`) and returns presigned **multipart, resumable** upload URLs.
2. Client uploads chunks directly to object storage.
3. Completion triggers processing; status moves `PROCESSING → READY`.

## 5. Deep dive — transcoding pipeline

- **Why:** one source file must become many **renditions** (240p…4K, multiple bitrates, codecs H.264/H.265/VP9/AV1) packaged as short **segments** (2–6 s) with manifests (**HLS** `.m3u8` / **MPEG-DASH** `.mpd`).
- **Parallelise:** split the video into chunks (by GOP/scene), encode chunks in parallel on a worker fleet, then merge — minutes instead of hours.
- **DAG orchestration:** inspect → split → encode (per rendition) → package → thumbnails → captions (ASR) → content moderation → publish. Each task idempotent and retryable; a queue per task type; autoscale on queue depth (spot instances for cost).
- Popular content can be re-encoded later with expensive codecs (AV1) for egress savings; long-tail stays on cheaper H.264.

## 6. Deep dive — playback and adaptive bitrate (ABR)

```mermaid
sequenceDiagram
  participant P as Player
  participant API as Playback API
  participant CDN as CDN edge
  P->>API: GET /videos/{id}/play
  API-->>P: signed manifest URL (+ DRM license URL)
  P->>CDN: GET master.m3u8
  CDN-->>P: list of renditions
  loop every segment
    P->>P: measure throughput & buffer
    P->>CDN: GET 720p/seg_0042.ts (or switch to 480p/1080p)
    CDN-->>P: segment (cache hit at edge)
  end
```

The **client** decides quality per segment based on measured bandwidth and buffer level — the server stays stateless and CDN-friendly.

## 7. CDN strategy

- Multi-tier caching: edge PoPs → regional mid-tier → origin shield → object storage.
- **Pre-position** popular/new releases at edges (Netflix Open Connect appliances inside ISPs, filled during off-peak hours).
- Long-tail videos served from regional tiers or origin.
- Signed URLs/tokens for access control; DRM (Widevine/FairPlay/PlayReady) for premium content.

## 8. Metadata, views, search

- **Metadata DB:** sharded SQL / Vitess (YouTube famously used MySQL + Vitess) keyed by `video_id`; cached heavily.
- **View counts:** client heartbeats/events → Kafka → stream aggregation (dedupe bots, count valid views) → counters store; displayed counts are approximate and delayed.
- **Search:** metadata indexed into Elasticsearch via CDC.
- **Recommendations:** offline training on watch history + online candidate retrieval and ranking; served from precomputed per-user candidate lists.

## 9. Bottlenecks and trade-offs

- Storage cost: lifecycle tiers for old renditions; delete renditions nobody watches, regenerate on demand.
- Transcoding cost vs quality vs time: per-title encoding (bitrate ladder tuned per video).
- Hot videos: CDN absorbs; origin shield prevents stampedes on origin.
- **Live streaming differences:** low-latency ingest (RTMP/SRT/WebRTC), real-time transcoding, smaller segments (LL-HLS), no pre-positioning.

> [!INTERVIEW] Make these points: **direct-to-storage resumable uploads, parallel chunked transcoding as a DAG, HLS/DASH segments with client-side ABR, multi-tier CDN with pre-positioning, async view counting.**
