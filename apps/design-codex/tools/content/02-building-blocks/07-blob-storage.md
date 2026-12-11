---
id: blob-storage
title: Object (Blob) Storage and Media Pipelines
summary: Storing files at scale with S3-style object stores, presigned uploads, multipart, lifecycle tiers and processing pipelines.
---
Large binary objects (images, videos, documents, backups, logs) don't belong in your database. Put them in an **object store** — Amazon S3, Google Cloud Storage, Azure Blob, MinIO, Ceph — and keep only **metadata + the object key** in the DB.

## Why object storage

- Practically unlimited capacity, pay per GB.
- Very high durability (S3 is designed for 11 nines) through replication/erasure coding across devices and zones.
- Flat namespace: `bucket/key` → bytes + metadata; access over HTTP.
- Integrates with CDNs, lifecycle rules, event notifications.
- Trade-offs: higher latency than local disk (tens of ms), no in-place partial updates (rewrite the object), not a filesystem.

## Upload pattern: presigned URLs

Don't stream large uploads through your app servers. Let clients upload **directly** to the object store with a short-lived signed URL.

```mermaid
sequenceDiagram
  participant C as Client
  participant API as Upload service
  participant S3 as Object store
  participant Q as Event queue
  participant W as Processing workers
  C->>API: POST /uploads {fileName, size, type}
  API->>API: auth, quota, validate type/size
  API-->>C: presigned PUT URL + uploadId
  C->>S3: PUT bytes (multipart for big files)
  S3-->>Q: ObjectCreated event
  Q->>W: process (virus scan, thumbnails, transcode)
  W->>API: mark upload READY + metadata
```

```java
// AWS SDK v2: presigned PUT valid for 10 minutes
PutObjectRequest put = PutObjectRequest.builder()
    .bucket("media-uploads").key("u/" + userId + "/" + UUID.randomUUID())
    .contentType(contentType).build();
PresignedPutObjectRequest req = presigner.presignPutObject(b -> b
    .signatureDuration(Duration.ofMinutes(10)).putObjectRequest(put));
return req.url().toString();
```

## Multipart and resumable uploads

Split large files into parts (e.g. 5–100 MB), upload in parallel, retry only failed parts, then "complete" the upload. Clients can resume after a network drop by asking which parts are done. Essential for video and Google-Drive-style apps.

## Download pattern

- Public content: serve through a **CDN** with long cache TTLs.
- Private content: **presigned GET URLs** or CDN **signed cookies/URLs** with short expiry; authorisation is checked when you mint the URL.

## Storage tiers and lifecycle

| Tier | Example | Use |
|---|---|---|
| Hot / standard | S3 Standard | Frequently accessed media |
| Infrequent access | S3 Standard-IA | Older media, still occasionally viewed |
| Archive | Glacier / Deep Archive | Compliance, backups; retrieval in minutes–hours |

Lifecycle rules move objects between tiers by age and delete expired ones.

## Data model in the DB

```sql
CREATE TABLE media (
  id            BIGINT PRIMARY KEY,         -- snowflake id
  owner_id      BIGINT NOT NULL,
  object_key    TEXT   NOT NULL,            -- s3 key of the original
  status        TEXT   NOT NULL,            -- UPLOADING | PROCESSING | READY | FAILED
  content_type  TEXT, size_bytes BIGINT, checksum_sha256 TEXT,
  variants      JSONB,                      -- {"thumb":"…","720p":"…"}
  created_at    TIMESTAMPTZ NOT NULL
);
```

## Deduplication

Hash content (SHA-256) on upload; if the hash exists, point the new record at the existing object (reference counting before deletes). Dropbox-style systems dedupe at the **chunk** level.

> [!TIP] Name keys so they spread across the store's internal partitions (prefix with a hash or user id rather than a date), and never put user-controlled names straight into keys.
