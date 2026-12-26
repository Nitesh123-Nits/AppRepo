# Vector store lost its thread safety after `load()`

[![PR state](https://img.shields.io/github/pulls/detail/state/spring-projects/spring-ai/7707)](https://github.com/spring-projects/spring-ai/pull/7707)

| | |
|---|---|
| Project | [Spring AI](https://github.com/spring-projects/spring-ai) |
| Pull request | [#7707](https://github.com/spring-projects/spring-ai/pull/7707) |
| Issue | None. Found by reading the code |
| Opened | 2026-12-26 |
| Area | Concurrency, RAG |
| Full diff | [change.patch](change.patch) |

## Problem

`SimpleVectorStore` keeps documents in a `ConcurrentHashMap`. Both `load()` methods replaced that map with a plain `HashMap`.

## Why it matters

After loading a saved store, adding or deleting documents during a similarity search could fail with a `ConcurrentModificationException`. A store that was never loaded from disk worked fine, which makes the bug hard to spot.

## Root cause

The Jackson `TypeReference` asked for a `HashMap`. The field is declared as `Map`, so the compiler accepted the swap.

## Fix

Ask Jackson for a `ConcurrentHashMap` in both `load()` methods.

```java
TypeReference<ConcurrentHashMap<String, SimpleVectorStoreContent>> typeRef = new TypeReference<>() {

};
```

## How it was checked

- 2 new tests, one for loading from a `File` and one from a `Resource`. They modify the store while iterating over it, so they fail every time without the fix and need no threads.
- All 30 tests in `SimpleVectorStoreTests` pass. Full build: project CI.

## Trade-off

`ConcurrentHashMap` iterators are weakly consistent: a search may or may not see a document added while it runs. That is already how the store works before `load()`.

## In an interview

> The store used a ConcurrentHashMap, but loading from disk quietly swapped it for a HashMap because the deserialization type said HashMap. The field type was just Map, so nothing complained. I changed the type and wrote a deterministic test that adds a document while iterating, instead of a flaky multi-threaded one.

### Likely questions

**Why does `HashMap` throw here and `ConcurrentHashMap` does not?**

`HashMap` iterators are fail-fast: they check a modification counter. `ConcurrentHashMap` iterators are weakly consistent and never throw it.

**How would you prevent this class of bug?**

Declare the field as `ConcurrentMap`. Then assigning a `HashMap` does not compile.

**Is a `HashMap` only a problem because of the exception?**

No. Unsynchronized writes can also lose updates or leave readers with stale data.
