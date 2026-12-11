---
id: dns-cdn
title: DNS and CDN
summary: How a request finds your system, and how content gets served from the edge closest to the user.
---
## DNS — the internet's phone book

DNS resolves a hostname (`api.example.com`) into an IP address. It is the very first hop of almost every request, so it is also a powerful **traffic-steering** tool.

```mermaid
sequenceDiagram
  participant B as Browser / OS cache
  participant R as Recursive resolver (ISP / 8.8.8.8)
  participant Root as Root server
  participant TLD as .com TLD server
  participant A as Authoritative DNS (Route 53)
  B->>R: api.example.com?
  R->>Root: where is .com?
  Root-->>R: TLD servers
  R->>TLD: where is example.com?
  TLD-->>R: authoritative servers
  R->>A: api.example.com?
  A-->>R: 203.0.113.10 (TTL 60s)
  R-->>B: 203.0.113.10
```

### Record types you should know

| Record | Purpose |
|---|---|
| A / AAAA | Hostname → IPv4 / IPv6 address |
| CNAME | Alias to another hostname (e.g. `www` → `example.cdn.net`) |
| NS | Which servers are authoritative for the zone |
| MX | Mail servers |
| TXT | Verification, SPF/DKIM |
| SRV | Service host + port (used in some service discovery) |

### DNS as a load balancer

- **Round-robin DNS:** multiple A records; clients pick one. Cheap, but no health awareness and clients cache answers.
- **GeoDNS / latency-based routing:** answer with the region closest to the user (Route 53 latency routing, Cloudflare).
- **Failover routing:** health checks remove a dead region's record.
- **Weighted routing:** send 5% of traffic to a new region/version.

> [!WARN] DNS changes propagate only as fast as **TTLs** expire, and some resolvers ignore TTLs. Use low TTLs (30–60 s) on records you might fail over, and never rely on DNS alone for sub-minute failover — put a load balancer or anycast in front.

## CDN — Content Delivery Network

A CDN is a globally distributed set of **edge servers (PoPs)** that cache content close to users. It cuts latency (fewer long-haul round trips), offloads origin servers, and absorbs traffic spikes and DDoS.

```mermaid
flowchart TB
  U1[User in Mumbai] --> E1[Edge PoP Mumbai]
  U2[User in Frankfurt] --> E2[Edge PoP Frankfurt]
  E1 -- cache miss --> S[Origin shield / mid-tier cache]
  E2 -- cache miss --> S
  S -- miss --> O[Origin: S3 bucket or app servers]
```

### Push vs pull CDN

| | Pull (origin-pull) | Push |
|---|---|---|
| How | Edge fetches from origin on first miss, caches per TTL | You upload content to the CDN ahead of time |
| Good for | Most websites, APIs, user-generated media | Large, rarely changing files (video libraries, game patches) |
| Downside | First request per PoP is slow; stale until TTL | You manage uploads and invalidation |

### What to cache at the edge

- **Static assets:** JS/CSS/fonts/images with content-hashed filenames and `Cache-Control: public, max-age=31536000, immutable`.
- **Media:** images, video segments (HLS/DASH chunks), downloads.
- **Cacheable API responses:** public, non-personalised GETs with short TTLs (`s-maxage=30`), or `stale-while-revalidate`.
- **Not cached:** personalised or authenticated responses (unless keyed carefully), POSTs.

### Invalidation strategies

1. **Versioned URLs** (`app.3f9a1c.js`, `/img/123?v=7`) — best: no invalidation needed.
2. **TTL expiry** — simple, accepts staleness.
3. **Purge API** — explicit invalidation; slow-ish and rate-limited, use sparingly.

### Other edge capabilities

- **TLS termination** close to the user (saves round trips on handshake).
- **Signed URLs / signed cookies** for private content (paid videos).
- **Edge compute** (Cloudflare Workers, Lambda@Edge): auth checks, A/B routing, image resizing.
- **Anycast**: the same IP is announced from many PoPs; BGP routes users to the nearest one.
- **WAF + DDoS protection.**

> [!INTERVIEW] In almost every design with media (Instagram, YouTube, Netflix) say: *"Media goes to object storage; clients fetch it via CDN using signed URLs; the API only returns metadata and URLs."* It removes the largest bandwidth cost from your servers.
