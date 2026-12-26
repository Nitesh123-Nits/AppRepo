# Retry filter resent POST requests after a timeout

[![PR state](https://img.shields.io/github/pulls/detail/state/spring-cloud/spring-cloud-gateway/4421)](https://github.com/spring-cloud/spring-cloud-gateway/pull/4421)

| | |
|---|---|
| Project | [Spring Cloud Gateway](https://github.com/spring-cloud/spring-cloud-gateway) |
| Pull request | [#4421](https://github.com/spring-cloud/spring-cloud-gateway/pull/4421) |
| Issue | None. Found by reading the code |
| Opened | 2026-12-26 |
| Area | Resilience, idempotency |
| Full diff | [change.patch](change.patch) |

## Problem

The MVC `Retry` filter has a `methods` setting that defaults to `GET`. It was honoured when the downstream service answered with a retryable status code, but ignored when the call failed with an exception. A `POST` that hit an `IOException` or `TimeoutException` was sent again.

## Why it matters

A timeout does not mean the request failed. The downstream service may already have processed it, so a retry can create a duplicate order or payment. With the default of 3 retries, one `POST` could be sent up to 4 times.

## Root cause

`FrameworkRetryFilterFunctions` has two retry paths. The status path called `isRetryableMethod(...)`. The exception path only compared the exception type.

## Fix

Pass the request method into the retry policy and check it on the exception path too.

```java
shouldRetry = isRetryableMethod(this.method, config) && config.getExceptions()
	.stream()
	.anyMatch(exceptionClass -> exceptionClass.isInstance(throwable));
```

## How it was checked

- 4 new tests. The one for a `POST` with a `GET`-only config failed before the fix (3 sends with `retries=2`) and passes after it.
- Run on Spring Framework 7.0.12 together with the existing backoff test. Full build: project CI.
- The WebFlux version of the filter already behaves this way and has a test for it (`shouldNotRetryWhenSleepyRequestPost`).

## Trade-off

Anyone who relied on exception retries for other methods now has to list them in `methods`. That is what the setting is documented to do.

## In an interview

> I was reading the gateway's MVC retry filter and saw it had two retry paths, one for status codes and one for exceptions. Only the first checked the HTTP method. So with the default GET-only setting, a POST that timed out was still resent. That matters because a timeout tells you nothing about whether the server did the work. I wrote a failing test, passed the method into the policy, and pointed to the WebFlux filter, which already did it right.

### Likely questions

**Why is retrying a POST dangerous?**

It is not idempotent. The first attempt may have succeeded with only the response lost, so a retry repeats the side effect.

**How would you retry a POST safely?**

Send an idempotency key and have the server store the key with its result, so a repeat returns the stored result.

**Is a connection refused error safe to retry for POST?**

Usually yes, because the request never reached the server. This filter cannot tell that apart from a read timeout by the `IOException` type alone, so checking the method is the safe default.
