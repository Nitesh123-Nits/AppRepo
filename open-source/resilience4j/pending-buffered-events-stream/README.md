# Streaming buffered events failed while new events arrived

| | |
|---|---|
| Project | [Resilience4j](https://github.com/resilience4j/resilience4j) |
| Pull request | Not open yet. [Open it with the title and description filled in](https://github.com/resilience4j/resilience4j/compare/master...Nitesh123-Nits:resilience4j:fix/circular-buffer-stream-snapshot?expand=1&title=Issue%20%232189%3A%20Fixed%20ConcurrentModificationException%20when%20streaming%20buffered%20events&body=%60ConcurrentCircularFifoBuffer.toStream%28%29%60%20streams%20over%20the%20fail-fast%20iterator%20of%20its%20queue.%20If%20an%20element%20is%20added%20while%20the%20stream%20is%20being%20consumed%2C%20it%20throws%20a%20%60ConcurrentModificationException%60.%20%60CircularEventConsumer.getBufferedEventsStream%28%29%60%20exposes%20this%20to%20users.%0A%0A%232406%20fixed%20the%20actuator%20endpoints%20for%20%232189%20by%20no%20longer%20calling%20this%20method.%20This%20fixes%20the%20method%20itself%2C%20by%20streaming%20over%20a%20snapshot%20as%20%60toList%28%29%60%20already%20does.%20The%20iterator%20of%20%60ConcurrentEvictingQueue%60%20stays%20fail-fast%2C%20because%20its%20tests%20expect%20that.%0A%0ABehavior%20change%3A%20the%20elements%20are%20now%20copied%20when%20the%20stream%20is%20created%2C%20instead%20of%20being%20read%20when%20it%20is%20consumed.%0A%0AThe%20new%20test%20fails%20with%20the%20%60ConcurrentModificationException%60%20before%20the%20change%20and%20passes%20after%20it.%20I%20ran%20the%20tests%20of%20the%20circularbuffer%20and%20consumer%20modules%20outside%20Gradle%2C%20not%20the%20full%20build.%0A) |
| Branch | [fix/circular-buffer-stream-snapshot](https://github.com/Nitesh123-Nits/resilience4j/tree/fix/circular-buffer-stream-snapshot) |
| Issue | [#2189](https://github.com/resilience4j/resilience4j/issues/2189) |
| Prepared | 2026-12-30 |
| Area | Concurrency, observability |
| Full diff | [change.patch](change.patch) |

## Problem

`CircularEventConsumer` keeps the last N events of a circuit breaker, retry or other component. Reading them with `getBufferedEventsStream()` threw a `ConcurrentModificationException` if a new event arrived before the stream was consumed.

## Why it matters

Events are read for monitoring while calls are running, so the two overlap under load. The reporter of #2189 saw about 50 errors in 500,000 requests to the `circuitbreakerevents` actuator endpoint.

[#2406](https://github.com/resilience4j/resilience4j/pull/2406) fixed the Spring Boot 3 and 4 endpoints by making them call `getBufferedEvents().stream()`. The public method was left as it was, so other code that calls it still fails.

## Root cause

`ConcurrentCircularFifoBuffer` is documented as thread safe, and `toList()` copies the elements under a lock. `toStream()` returned `queue.stream()`, which reads through the queue's iterator. That iterator is fail-fast: it throws as soon as the queue has changed.

## Fix

Stream over the same snapshot that `toList()` returns:

```java
public Stream<T> toStream() {
    return toList().stream();
}
```

The Javadoc of `CircularFifoBuffer.toStream()` now says that the stream is a snapshot.

## How it was checked

- 1 new test that adds elements while the stream is consumed. It failed with the `ConcurrentModificationException` before the fix, with the same frames as the stack trace in #2406, and passes after it.
- All 22 tests of the circularbuffer and consumer modules pass.
- One thread adding events and one reading a buffer of 100, 100,000 rounds: 1,649 exceptions before the fix, 0 after it. This check is not part of the commit.
- Not run: the full Gradle build. Its downloads were blocked, so the modules were compiled with `javac` 21 and tested with JUnit 5.10 from Ubuntu.
- The branch starts from the fork's `master` of 2026-10-30. Upstream had 2 newer commits, a README change and a Kotlin Flow retry fix. Neither is about this code, going by their commit messages.

## Trade-off

The elements are copied each time a stream is created, even if only the first one is read. The buffers are small (the size is set per instance), and the actuator endpoints already make the same copy.

The stream also shows the buffer as it was when the stream was created, not when it is consumed.

## In an interview

> A Resilience4j user got random ConcurrentModificationExceptions from a monitoring endpoint. The endpoints had been fixed by avoiding one method, but the method itself was still broken for everyone else. The list version copied under a lock, the stream version used a fail-fast iterator. I wrote a test that adds an event in the middle of the stream, and made the stream use the same snapshot.

### Likely questions

**Why not make the iterator weakly consistent instead?**

The queue has tests that expect its iterator to be fail-fast. A ring buffer also overwrites its oldest slot, so an iterator without that check could skip or mix elements. A snapshot is simpler and gives a consistent view.

**Why was it only an occasional failure?**

An event has to be added in the short time between creating the iterator and reading the last element. That is rare at low traffic and grows with the event rate and the buffer size.
