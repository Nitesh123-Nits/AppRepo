# Loading documents from a JAR failed under concurrency

[![PR state](https://img.shields.io/github/pulls/detail/state/langchain4j/langchain4j/7781)](https://github.com/langchain4j/langchain4j/pull/7781)

| | |
|---|---|
| Project | [LangChain4j](https://github.com/langchain4j/langchain4j) |
| Pull request | [#7781](https://github.com/langchain4j/langchain4j/pull/7781) |
| Issue | None. [#7188](https://github.com/langchain4j/langchain4j/issues/7188) reports a similar problem in a sibling class |
| Opened | 2026-12-26 |
| Area | Concurrency, file I/O |
| Full diff | [change.patch](change.patch) |

## Problem

`ClassPathDocumentLoader` failed with `FileSystemAlreadyExistsException` when two threads loaded documents from the same JAR.

## Why it matters

It worked in the IDE, where classpath files are plain files, and failed in a packaged application under load. In my check, 392 of 400 loads on 8 threads failed.

## Root cause

`FileSystems.newFileSystem(URI, Map)` registers the JAR's file system for the whole JVM and allows only one at a time.

## Fix

Take the JAR's path out of the `jar:` URI and open it with `newFileSystem(Path, Map)`, which gives each caller a private file system.

```java
var archiveAndEntry = uri.getRawSchemeSpecificPart();
var separator = archiveAndEntry.indexOf("!/");
var archive = separator < 0 ? archiveAndEntry : archiveAndEntry.substring(0, separator);
return FileSystems.newFileSystem(Path.of(new URI(archive)), Map.of());
```

## How it was checked

- 1 new test that loads documents while the same JAR is already open. It failed before the fix and passes after it.
- 8 threads, 400 loads: 8 succeeded before the fix, 400 after it.
- All 23 tests in `ClassPathDocumentLoaderTest` pass. Full build: project CI.

## Trade-off

Each load opens the JAR separately, which costs a little more than sharing one file system. Sharing needs reference counting, because closing it in one thread breaks the others.

## In an interview

> The loader opened JARs through a JDK call that allows one open file system per JAR in the whole JVM, so two concurrent requests collided. It only showed up in packaged apps. I switched to the path-based call, which gives each caller its own file system, and measured it: 8 of 400 concurrent loads worked before, all 400 after.

### Likely questions

**Why not catch the exception and reuse the open file system?**

Whoever opened it will close it, possibly while you are still reading. The sibling class did this and has a bug report for it.

**Why not a lock?**

It would serialise all loading in this class and still collide with other libraries that open the same JAR.
