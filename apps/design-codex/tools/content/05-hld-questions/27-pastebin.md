---
id: pastebin
title: Design Pastebin / GitHub Gist
level: Easy
companies: Amazon, Microsoft, Google, Adobe, Oracle
summary: Store text snippets with unique links, expiry and access control — metadata in a DB, content in object storage.
---
Very close to [[url-shortener]] — the difference is that the payload is large text that should live in object storage, and expiry/visibility matter more.

## 1. Requirements

**Functional**
- Create a paste (text up to ~10 MB, optional syntax language, title) → unique URL.
- Read a paste by URL; raw view; expiry (10 min, 1 day, never); visibility (public, unlisted, private); optional password.

**Non-functional**
- Read-heavy (~10:1); low latency reads; durable storage; links unguessable for unlisted/private pastes.

## 2. Estimates

- 1M pastes/day ≈ 12 writes/s; ~120 reads/s average, spikes when a paste goes viral.
- Average 10 KB → 10 GB/day → ~3.6 TB/year (most pastes are small; a few are large).

## 3. Design

```mermaid
flowchart TB
  C[Client] --> LB[Load balancer]
  LB --> API[Paste service]
  API --> MDB[(Metadata DB: id, owner, s3_key, language, visibility, expires_at)]
  API --> S3[(Object storage: paste content)]
  API --> CACHE[(Redis: hot metadata + small contents)]
  C --> CDN[CDN for public/raw views]
  CDN --> API
  CLEAN[Expiry cleaner] --> MDB
  CLEAN --> S3
```

- **Create:** generate an id (random 8–10 base62 chars for unguessability, or counter + permutation as in the URL shortener) → upload content to object storage under `pastes/{id}` → write metadata row.
- **Read:** metadata from cache/DB (check expiry, visibility, password) → content from cache (small pastes) or object storage/CDN.
- Small pastes (< 16 KB) can be stored inline in the DB to save a hop; large ones in object storage — a sensible hybrid.

## 4. Expiry and cleanup

- Read path enforces `expires_at` (returns 404/410) so correctness doesn't depend on cleanup timing.
- A periodic job (or DB TTL + object-store lifecycle rules) deletes expired metadata and content.

## 5. Security and abuse

- Private pastes: owner-only; unlisted: unguessable id; password-protected: store a hash, check before serving content.
- Rate limits per IP/user; scan for secrets/malware; size caps; abuse reporting and takedown.

## 6. Analytics (optional)

View counts via async events → counters; popular public pastes cached at the CDN.

> [!INTERVIEW] Point out the two differences from a URL shortener: **content in object storage (with inline storage for small pastes)** and **expiry/visibility enforced on read plus lifecycle cleanup**.
