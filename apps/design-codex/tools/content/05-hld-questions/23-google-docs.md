---
id: google-docs
title: Design a Collaborative Editor (Google Docs / Notion / Figma)
level: Hard
companies: Google, Microsoft, Atlassian, Notion, Figma, Zoho, Dropbox
summary: Real-time co-editing with OT or CRDTs, presence and cursors, versioning, offline edits and scaling document sessions.
---
## 1. Requirements

**Functional**
- Multiple users edit the same document simultaneously and see each other's changes in real time.
- Cursors/presence, comments, version history, offline editing that syncs later; sharing permissions.

**Non-functional**
- Latency: local edits apply instantly; remote edits visible within ~100–200 ms.
- **Convergence:** all replicas end with the same document regardless of concurrent edits.
- Durable — never lose typed text; scale to millions of documents (most with 1–5 concurrent editors, a few with hundreds of viewers).

## 2. The core problem

Alice inserts "X" at position 5 while Bob deletes the character at position 3. Applying operations naively in different orders gives different documents. Two families of solutions:

| | Operational Transformation (OT) | CRDTs |
|---|---|---|
| Idea | Transform incoming ops against concurrent ops (e.g. shift Alice's insert to position 4 after Bob's delete) | Give every character a unique, ordered id so concurrent ops commute without transformation |
| Coordination | Usually a central server orders ops per document | Peer-to-peer capable; server optional |
| Metadata | Small | Larger (ids/tombstones), mitigated by compaction |
| Used by | Google Docs (classic), many editors | Figma (CRDT-inspired), Notion-like tools, Yjs/Automerge-based apps, offline-first apps |

Both are valid; pick one and explain. A **central server with OT** is the classic Google Docs answer; **CRDT (Yjs/Automerge)** is the modern offline-first answer.

## 3. High-level design (server-ordered OT)

```mermaid
flowchart TB
  A[Editor client A: local doc, pending ops] <-->|WebSocket| CS[Collaboration server: one owner per doc]
  B[Editor client B] <-->|WebSocket| CS
  CS --> OPLOG[(Operation log per doc: append-only)]
  CS --> SNAP[(Snapshots every N ops)]
  CS --> PRES[(Presence: Redis, TTL)]
  ROUTER[Doc router: consistent hash docId → server] --> CS
  API[Doc service: metadata, ACL, comments] --> MDB[(Docs DB)]
```

- **One collaboration server owns each active document** (routed by consistent hashing on `docId`, with a lease). It is the single serialisation point: assigns a revision number to every op.
- Clients send ops tagged with the revision they were based on; the server transforms them against ops committed since then, appends to the op log, and broadcasts.
- Client keeps unacknowledged local ops and transforms incoming remote ops against them (the Jupiter/Google Wave protocol).

```mermaid
sequenceDiagram
  participant A as Client A (rev 10)
  participant S as Server
  participant B as Client B (rev 10)
  A->>S: insert("X", 5) based on rev 10
  B->>S: delete(3) based on rev 10
  S->>S: commit A's op as rev 11
  S->>S: transform B's delete(3) against rev 11 → delete(3), commit rev 12
  S-->>A: ack rev 11, then op rev 12 delete(3)
  S-->>B: op rev 11 insert("X",5) → B transforms vs its pending → insert at 4
  S-->>B: ack rev 12
```

## 4. Storage and versioning

- **Op log** (append-only, per doc) is the source of truth; **snapshots** every N ops or minutes for fast loading (load snapshot + replay tail).
- Version history = named/periodic snapshots; diffs computed between snapshots.
- Store op logs in a wide-column store keyed by `(docId, revision)`; snapshots in object storage or a document DB.

## 5. Presence and cursors

Ephemeral, high-frequency, loss-tolerant: send cursor positions via the same WebSocket, throttled (e.g. every 50–100 ms), keep in memory/Redis with TTL; never persist to the op log.

## 6. Offline editing

- OT: client queues ops offline, rebases (transforms) on reconnect against the server history since its last known revision — works but long offline divergence gets costly.
- CRDT: merge is natural — exchange missing updates (state vectors) and apply; the reason CRDTs dominate offline-first designs.

## 7. Scaling

- Most documents are idle → only active docs have an in-memory session on a collaboration server.
- Doc ownership moves on server failure: new owner loads snapshot + op log tail; clients reconnect and resend unacked ops (ops carry client ids + sequence numbers for dedupe).
- Large audiences (1 editor, 10k viewers): fan out via a pub/sub layer; viewers receive ops but don't send them.
- Permissions checked at session join; comments and metadata via ordinary REST services.

> [!INTERVIEW] Explain the concurrency problem with a concrete insert/delete example, choose **OT with a per-document authoritative server** (or CRDT and why), then cover **op log + snapshots, presence as ephemeral data, offline sync, and document-to-server routing.**
