---
name: offline-first-mobile
description: "Designs offline-first mobile apps on Android, iOS or Flutter - local database, outbox queue, sync protocol, conflict resolution, background work and storage security. Use when an app must work without a network, when edits get lost or duplicated, or when designing mobile sync."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Offline-First Mobile Apps

## Purpose

Let people read and work anywhere, and never lose or repeat what they entered.

## Scope

Covers the client and the sync protocol it needs from the server.

## When to use

- Field work, travel, patchy networks.
- Users report lost edits or duplicates.

## When not to use

- Actions that need an answer now, such as paying or booking the last seat. Say that a connection is needed.

## Prerequisites

- A server that accepts idempotency keys and can report changes since a point in time.

## Core principles

- The screen reads only the local database. The network updates that database.
- Being offline is a normal state, not an error.
- Conflicts will happen. The product decides who wins, per field or per record.

## Mandatory engineering rules

1. Write changes locally, together with an outbox entry, in one transaction. Show the result at once, marked as not yet synced.
2. Create ids on the device (UUID), so that new records can be linked before the server knows them.
3. Send outbox entries in order per record, each with an idempotency key that survives restarts.
4. Separate failures: retry network errors and 5xx with backoff, and stop on 4xx and show the user what to do.
5. Pull changes with a cursor from the server. Never use the device's clock to decide what is new.
6. Send the version you edited. The server answers 409 with its current record when it has moved on.
7. Choose a conflict rule for each type: last write wins, field merge, append only, or ask the user.
8. Send deletions as tombstones, and keep them longer than the longest time a device is offline.
9. Use the platform's background system (WorkManager, BGTaskScheduler) and respect its limits. Do not promise immediate sync.
10. Treat a push message as a hint to sync, not as the data.
11. Migrate the local database with tested migrations. Never drop unsynced changes.
12. Warn before logout when unsynced changes exist, and delete local data afterwards.

## Recommended implementation patterns

- A small status: "3 changes waiting". Hide it when everything is synced.
- Priorities: small text first, photos on Wi-Fi.
- Compact the outbox: several edits of one field become one.

## Project structure

```
data/
├── local/  AppDatabase, NoteDao, OutboxDao
├── remote/ SyncApi
└── sync/   SyncWorker, ConflictPolicy
```

## Naming conventions

- `syncState`: `SYNCED`, `PENDING`, `REJECTED`, `CONFLICT`.

## Security requirements

- Store as little as possible, encrypt sensitive databases, and keep keys in the Keystore or Keychain.
- Exclude sensitive files from cloud backups.
- Check access on the server on each sync. Rights may have changed since the edit.

## Performance considerations

- Batch pushes and pulls, and combine work with other radio use.
- Observe queries on small pages, and not on whole tables.

## Testing requirements

- Turn on airplane mode in the middle of each step, kill the app, start again.
- Edit one record on two devices offline, then connect them in both orders.
- Answer the same push twice: one effect.
- Upgrade from an old version with unsynced data.

## Anti-patterns

- A cache of API responses that is called "offline support".
- `updatedAt` from the device deciding conflicts.
- Retrying a rejected change forever, which blocks everything behind it.
- A full download on each start.

## Code examples

- [`examples/SyncEngine.kt`](examples/SyncEngine.kt): Pushes in order, stops a record after a rejection, and keeps unsent edits when pulling.

## Implementation checklist

- [ ] Screens read only local data.
- [ ] Each change and its outbox entry share a transaction.
- [ ] Pushes are idempotent and ordered per record.
- [ ] Every record type has a conflict rule.
- [ ] Upgrades keep unsynced data.

## Definition of Done

- The app is usable for a day in airplane mode, and everything arrives once afterwards.
- Users can see what is not synced and what needs their decision.

## References

- [Android: offline-first apps](https://developer.android.com/topic/architecture/data-layer/offline-first)
- [Apple: background tasks](https://developer.apple.com/documentation/backgroundtasks)
