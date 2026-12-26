# `RewriteRequestParameter` added a parameter the client never sent

[![PR state](https://img.shields.io/github/pulls/detail/state/spring-cloud/spring-cloud-gateway/4422)](https://github.com/spring-cloud/spring-cloud-gateway/pull/4422)

| | |
|---|---|
| Project | [Spring Cloud Gateway](https://github.com/spring-cloud/spring-cloud-gateway) |
| Pull request | [#4422](https://github.com/spring-cloud/spring-cloud-gateway/pull/4422) |
| Issue | None. Found by reading the code |
| Opened | 2026-12-26 |
| Area | Request handling |
| Full diff | [change.patch](change.patch) |

## Problem

`RewriteRequestParameter=campaign,fall2023` should replace the value of `campaign`. If the request had no `campaign` parameter, the filter added one.

## Why it matters

The downstream service received a query parameter the client never sent. The docs say: "If no request parameter is found, no changes will be made."

## Root cause

The filter updates two things: the URI and the request params. The URI update checked that the parameter existed. The params update did not, and the proxied URL is built from the params.

## Fix

Return the request unchanged when the parameter is missing.

```java
if (!request.params().containsKey(name)) {
	return request;
}
```

## How it was checked

- 1 new test for a request without the parameter. It failed before the fix and passes after it.
- All 25 tests in `BeforeFilterFunctionsTests` pass on Spring Framework 7.0.12. Full build: project CI.

## Trade-off

None. The new behaviour matches the docs and the WebFlux filter.

## In an interview

> The filter kept the same information in two places, the URI and the params map, and only one of them was guarded. I compared the code with the documentation and with the WebFlux version, saw both disagreed with the MVC filter, and fixed it with an early return and a test.

### Likely questions

**How did you know it was a bug and not a feature?**

Three sources agreed: the reference docs, the WebFlux implementation and the WebFlux tests.

**Why return early instead of guarding the second update?**

It makes "no changes" literally true. The URI is not rebuilt or re-encoded either.
