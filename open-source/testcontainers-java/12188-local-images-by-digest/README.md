# Images pinned by digest could not be used offline

[![PR state](https://img.shields.io/github/pulls/detail/state/testcontainers/testcontainers-java/12188)](https://github.com/testcontainers/testcontainers-java/pull/12188)

| | |
|---|---|
| Project | [Testcontainers](https://github.com/testcontainers/testcontainers-java) |
| Pull request | [#12188](https://github.com/testcontainers/testcontainers-java/pull/12188) |
| Issue | [#1406](https://github.com/testcontainers/testcontainers-java/issues/1406) |
| Opened | 2026-11-28 |
| Area | Docker, caching |
| Full diff | [change.patch](change.patch) |

## Problem

An image referenced by digest (`repo@sha256:...`) was never found in the local image cache, even when it was already on the machine.

## Why it matters

Pinning by digest is the reproducible way to reference an image, but those images could not be used offline.

## Root cause

`LocalImagesCache` indexed images only by `RepoTags`. It ignored the `RepoDigests` that Docker also reports, and skipped images that had no tags.

## Fix

Index each image by its tags and its digests. Skip an image only when it has neither.

```java
Stream.concat(
    Stream.of(repoTags == null ? new String[0] : repoTags),
    Stream.of(repoDigests == null ? new String[0] : repoDigests)
)
```

## How it was checked

- New `LocalImagesCacheTest` covers tags only, tags and digests, digests only, neither, and duplicates.
- `populateFromList` is now package-private, so the tests need no Docker daemon.

## Trade-off

Only exact `repo@sha256:...` references are covered. `repo:tag@sha256:...` is not, and the PR says so.

## In an interview

> Testcontainers keeps a cache of local images so it can avoid pulling. It was keyed only by tag, so an image pinned by digest always looked missing and could not be used offline. I added the digests as keys and made the method testable without Docker.

### Likely questions

**Tag or digest, what is the difference?**

A tag is a movable name. A digest is a hash of the content, so it always refers to the same image.

**Why `distinct()` before `toMap`?**

`Collectors.toMap` throws on duplicate keys, and Docker can report duplicates.
