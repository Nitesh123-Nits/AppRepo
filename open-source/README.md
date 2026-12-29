# Open source contributions

Bug fixes by [Nitesh Kumar Sah](https://github.com/Nitesh123-Nits), by project and by issue.
Each entry explains the problem, the root cause, the fix and how to talk about it in an interview, and keeps the full patch.

| Project | What was fixed | Area | PR | State |
|---|---|---|---|---|
| [Spring Cloud Gateway](https://github.com/spring-cloud/spring-cloud-gateway) | [Retry filter resent POST requests after a timeout](spring-cloud-gateway/4421-retry-resends-post/README.md) | Resilience, idempotency | [#4421](https://github.com/spring-cloud/spring-cloud-gateway/pull/4421) | [![PR state](https://img.shields.io/github/pulls/detail/state/spring-cloud/spring-cloud-gateway/4421)](https://github.com/spring-cloud/spring-cloud-gateway/pull/4421) |
| [Spring Cloud Gateway](https://github.com/spring-cloud/spring-cloud-gateway) | [`RewriteRequestParameter` added a parameter the client never sent](spring-cloud-gateway/4422-rewrite-adds-missing-parameter/README.md) | Request handling | [#4422](https://github.com/spring-cloud/spring-cloud-gateway/pull/4422) | [![PR state](https://img.shields.io/github/pulls/detail/state/spring-cloud/spring-cloud-gateway/4422)](https://github.com/spring-cloud/spring-cloud-gateway/pull/4422) |
| [Spring AI](https://github.com/spring-projects/spring-ai) | [Vector store lost its thread safety after `load()`](spring-ai/7707-simple-vector-store-thread-safety/README.md) | Concurrency, RAG | [#7707](https://github.com/spring-projects/spring-ai/pull/7707) | [![PR state](https://img.shields.io/github/pulls/detail/state/spring-projects/spring-ai/7707)](https://github.com/spring-projects/spring-ai/pull/7707) |
| [LangChain4j](https://github.com/langchain4j/langchain4j) | [Loading documents from a JAR failed under concurrency](langchain4j/7781-classpath-loader-concurrent-jar/README.md) | Concurrency, file I/O | [#7781](https://github.com/langchain4j/langchain4j/pull/7781) | [![PR state](https://img.shields.io/github/pulls/detail/state/langchain4j/langchain4j/7781)](https://github.com/langchain4j/langchain4j/pull/7781) |
| [Testcontainers](https://github.com/testcontainers/testcontainers-java) | [Images pinned by digest could not be used offline](testcontainers-java/12188-local-images-by-digest/README.md) | Docker, caching | [#12188](https://github.com/testcontainers/testcontainers-java/pull/12188) | [![PR state](https://img.shields.io/github/pulls/detail/state/testcontainers/testcontainers-java/12188)](https://github.com/testcontainers/testcontainers-java/pull/12188) |
| [Bethuya](https://github.com/HackerspaceMumbai/bethuya) | [Open redirect on the login endpoint](bethuya/110-login-open-redirect/README.md) | Security, C#/.NET | [#110](https://github.com/HackerspaceMumbai/bethuya/pull/110) | [![PR state](https://img.shields.io/github/pulls/detail/state/HackerspaceMumbai/bethuya/110)](https://github.com/HackerspaceMumbai/bethuya/pull/110) |
| [Bethuya](https://github.com/HackerspaceMumbai/bethuya) | [Broken CI and approval APIs without explicit authorization](bethuya/103-ci-and-approval-authorization/README.md) | Security, CI/CD, C#/.NET | [#103](https://github.com/HackerspaceMumbai/bethuya/pull/103) | [![PR state](https://img.shields.io/github/pulls/detail/state/HackerspaceMumbai/bethuya/103)](https://github.com/HackerspaceMumbai/bethuya/pull/103) |

The state badges are live: they change by themselves when a PR is merged or closed.

## Layout

```
open-source/
  README.md                        this list
  TEMPLATE.md                      copy this for a new entry
  <project>/<PR number>-<name>/
    README.md                      problem, cause, fix, checks, interview notes
    change.patch                   the exact commit
  tools/                           build helpers and notes
```

## Ready, waiting for a pull request

Finished fixes whose pull request is not open yet. Each has its own folder, named `<project>/pending-<name>/`.

- [Failsafe-go](https://github.com/failsafe-go/failsafe-go): [hedged retries raced on the retry count](failsafe-go/pending-retry-state-race/README.md). Not on a fork yet: [fork the project](https://github.com/failsafe-go/failsafe-go/fork), then follow the steps in the entry.
- [Resilience4j](https://github.com/resilience4j/resilience4j): [streaming buffered events failed while new events arrived](resilience4j/pending-buffered-events-stream/README.md). Branch pushed: [open the pull request](https://github.com/resilience4j/resilience4j/compare/master...Nitesh123-Nits:resilience4j:fix/circular-buffer-stream-snapshot?expand=1&title=Issue%20%232189%3A%20Fixed%20ConcurrentModificationException%20when%20streaming%20buffered%20events&body=%60ConcurrentCircularFifoBuffer.toStream%28%29%60%20streams%20over%20the%20fail-fast%20iterator%20of%20its%20queue.%20If%20an%20element%20is%20added%20while%20the%20stream%20is%20being%20consumed%2C%20it%20throws%20a%20%60ConcurrentModificationException%60.%20%60CircularEventConsumer.getBufferedEventsStream%28%29%60%20exposes%20this%20to%20users.%0A%0A%232406%20fixed%20the%20actuator%20endpoints%20for%20%232189%20by%20no%20longer%20calling%20this%20method.%20This%20fixes%20the%20method%20itself%2C%20by%20streaming%20over%20a%20snapshot%20as%20%60toList%28%29%60%20already%20does.%20The%20iterator%20of%20%60ConcurrentEvictingQueue%60%20stays%20fail-fast%2C%20because%20its%20tests%20expect%20that.%0A%0ABehavior%20change%3A%20the%20elements%20are%20now%20copied%20when%20the%20stream%20is%20created%2C%20instead%20of%20being%20read%20when%20it%20is%20consumed.%0A%0AThe%20new%20test%20fails%20with%20the%20%60ConcurrentModificationException%60%20before%20the%20change%20and%20passes%20after%20it.%20I%20ran%20the%20tests%20of%20the%20circularbuffer%20and%20consumer%20modules%20outside%20Gradle%2C%20not%20the%20full%20build.%0A).

## Adding an entry

1. Copy `TEMPLATE.md` to `<project>/<PR number>-<name>/README.md` and fill it in.
2. Save the commit next to it: `git format-patch -1 --stdout > change.patch`.
3. Add a row to the table above.

Call a fix "merged" only when its badge says so. Until then it is an open pull request.
