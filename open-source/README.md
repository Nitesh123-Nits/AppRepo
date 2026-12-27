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

## Adding an entry

1. Copy `TEMPLATE.md` to `<project>/<PR number>-<name>/README.md` and fill it in.
2. Save the commit next to it: `git format-patch -1 --stdout > change.patch`.
3. Add a row to the table above.

Call a fix "merged" only when its badge says so. Until then it is an open pull request.
