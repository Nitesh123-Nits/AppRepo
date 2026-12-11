---
id: google-drive
title: Design a File Storage & Sync Service (Google Drive / Dropbox)
level: Hard
companies: Google, Dropbox, Microsoft, Amazon, Box, Atlassian
summary: Upload, store, sync and share files across devices — chunking, dedupe, metadata, sync protocol and conflict handling.
---
## 1. Requirements

**Functional**
- Upload/download files and folders from web, desktop and mobile.
- **Automatic sync** across a user's devices; offline edits sync later.
- Share files/folders with permissions (view/edit); file version history; notifications of changes.

**Non-functional**
- Durable: never lose a file (11 nines-class storage).
- Large files (GBs) with resumable uploads; efficient bandwidth (upload only changed parts).
- Sync latency of seconds for small changes; strong consistency of metadata (users must not see half-updated folders).
- Scale: 100M+ users, petabytes.

## 2. Key idea — split files into chunks

Split each file into blocks (e.g. **4 MB**), identify each by its **content hash (SHA-256)**. A file version = ordered list of block hashes.

- **Delta sync:** editing a 1 GB file changes a few blocks → upload only those.
- **Deduplication:** identical blocks (same file uploaded by many users, unchanged parts across versions) are stored once.
- **Resumable/parallel transfer** per block.

(Content-defined chunking with rolling hashes, as in rsync, keeps boundaries stable when bytes are inserted mid-file.)

## 3. High-level design

```mermaid
flowchart TB
  D[Desktop/mobile client: watcher, chunker, local DB] --> API[API gateway]
  API --> MS[Metadata service]
  API --> BS[Block service]
  BS --> OBJ[(Block store: S3, key = SHA-256)]
  MS --> MDB[(Metadata DB: sharded SQL by namespace)]
  MS --> NQ[[Change log / notification queue]]
  NQ --> NS[Notification service: long poll / WebSocket]
  NS --> D2[User's other devices]
  D2 --> MS
  D2 --> BS
```

## 4. Upload / sync flow

```mermaid
sequenceDiagram
  participant C as Client A
  participant M as Metadata service
  participant B as Block store
  participant N as Notifier
  participant C2 as Client B (same user)
  C->>C: detect change, chunk file, hash blocks
  C->>M: commit intent: file F, blocks [h1,h2,h3], base version 7
  M-->>C: need [h3] (h1,h2 already stored)
  C->>B: PUT h3 (presigned)
  C->>M: commit version 8
  M->>M: transactionally write new version, journal entry
  M->>N: namespace changed (cursor 1042)
  N-->>C2: changes available
  C2->>M: list changes since cursor 1041
  C2->>B: GET missing blocks
  C2->>C2: reassemble file locally
```

## 5. Data model (metadata)

```sql
namespaces(id, owner_id)                         -- a user's root or a shared folder
files(id, namespace_id, parent_id, name, is_dir, latest_version, deleted, updated_at)
file_versions(file_id, version, size, block_hashes TEXT[], created_by_device, created_at)
blocks(hash PK, size, ref_count, storage_key)
journal(namespace_id, seq, file_id, op, version)  -- ordered change log per namespace
acl(namespace_id | file_id, principal_id, role)
```

- Metadata needs **strong consistency and transactions** (rename/move a folder atomically) → relational, **sharded by namespace** (all files of a user/shared folder on one shard).
- The **journal** with a per-namespace sequence is the sync protocol: clients store a cursor and ask "changes since cursor".

## 6. Deep dives

### Sync and notifications
Clients hold a long-poll/WebSocket connection to the notifier; on a change in a namespace they're subscribed to, they're told to fetch the journal delta. Polling the journal as a fallback.

### Conflict handling
Two devices edit the same file offline from base version 7. The first commit wins (version 8). The second commit's base version (7) ≠ latest (8) → server rejects → client saves its edit as a **conflicted copy** ("report (Alice's conflicted copy).docx"). Optimistic concurrency on `latest_version`. Real-time co-editing is a different problem — see [[google-docs]].

### Block store durability and cost
- Object storage with cross-AZ replication/erasure coding; checksums verified on read.
- Reference counting on blocks; garbage-collect unreferenced blocks after a grace period (versions expire per retention policy).
- Cold tier for old versions.

### Sharing and permissions
ACLs at namespace/folder level, inherited; shared folders are separate namespaces mounted into each member's tree. Permission checks on every metadata and block access (block URLs are presigned only after the check).

### Bandwidth and client efficiency
Compression per block, upload only missing blocks, batch small files, throttle on metered connections, LAN sync between devices (Dropbox's LAN sync).

## 7. Failure modes

- Upload interrupted → resume missing blocks; uncommitted blocks are GC'd later.
- Metadata shard down → that namespace is read-only/unavailable; replicas + failover.
- Corrupted block → detected via hash mismatch; re-fetch from replica.

> [!INTERVIEW] Core points: **content-hashed chunks (delta sync + dedupe)**, **separate metadata (strongly consistent, sharded by namespace) from blocks (object store)**, **journal + cursor sync protocol**, **optimistic concurrency → conflicted copies**.
