# Hedged retries raced on the retry count

| | |
|---|---|
| Project | [Failsafe-go](https://github.com/failsafe-go/failsafe-go) |
| Pull request | Not open yet. [Fork the project](https://github.com/failsafe-go/failsafe-go/fork) first |
| Issue | None. Found by reading the code |
| Prepared | 2026-12-28 |
| Area | Concurrency, resilience |
| Full diff | [change.patch](change.patch) |

## Problem

With a `RetryPolicy` inside a `HedgePolicy`, hedged attempts that failed at the same time read and wrote the retry count, the "retries exceeded" flag and the last backoff delay without synchronization.

## Why it matters

Hedging and retries are both used to cut tail latency, so they are easily combined. The race detector fails on it, and lost updates let a call retry more often than `WithMaxRetries` allows. In my check, with 2 concurrent attempts and a limit of 100 retries, 72 of 2000 calls went over the expected maximum of 102 executions.

## Root cause

A policy creates one executor per call, and that executor holds the retry state in plain fields. A `HedgePolicy` runs its inner policies in several goroutines, so all hedges use the same retry executor. `CircuitBreaker` already accounted for this by keeping its per-attempt state separate; `RetryPolicy` did not.

## Fix

Guard the three fields with a mutex. The limits are checked and the count updated in one locked step:

```go
func (e *executor[R]) recordFailedAttempt(elapsed time.Duration) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.failedAttempts++
	maxRetriesExceeded := e.maxRetries != -1 && e.failedAttempts > e.maxRetries
	maxDurationExceeded := e.maxDuration != 0 && elapsed > e.maxDuration
	e.retriesExceeded = maxRetriesExceeded || maxDurationExceeded
	return e.retriesExceeded
}
```

Event listeners still run without the lock.

## How it was checked

- 1 new test. With `-race` it failed in 10 of 10 runs before the fix, and passed 200 of 200 after it.
- 2000 calls without the race detector: 72 went over the limit before the fix, 0 after it.
- All packages except `examples` pass with `-race` on Go 1.27, the same selection the project's CI uses. Go 1.22 and macOS, which CI also covers, were not run.

## Trade-off

Hedges still share one retry limit. Giving each hedge its own state would also remove the race, but it would multiply the load on a failing service, and the project's nested retry tests expect the state to last for the whole call.

Not changed: once one hedge has used up the retries, another hedge's failure is returned as it is, without `ExceededError`.

## In an interview

> A Go resilience library lets you combine hedging with retries. The hedges run in parallel but shared one unsynchronized retry counter, so it was a data race, and lost updates allowed extra retries. I wrote a test that makes both hedges fail together, confirmed it with the race detector, and put the state behind a mutex. I kept the limit shared between hedges on purpose, to avoid retry amplification.

### Likely questions

**Why a mutex and not atomics?**

The count and the flag change together, and the next backoff delay is computed from the last one. A mutex keeps each of those steps whole. It is only taken after an attempt, so its cost is small next to the call being retried.

**Why not one retry counter per hedge?**

With 2 attempts in parallel and 3 retries each, a failing service would get up to 8 calls instead of about 5. Sharing the limit is safer under overload, and it keeps the behavior the existing tests describe.

## Opening the pull request

1. [Fork the project](https://github.com/failsafe-go/failsafe-go/fork).
2. Apply the patch and push it. `git am` keeps the commit message and author:

```
git clone https://github.com/Nitesh123-Nits/failsafe-go && cd failsafe-go
git checkout -b fix-retry-state-race
curl -sL https://raw.githubusercontent.com/Nitesh123-Nits/AppRepo/main/open-source/failsafe-go/pending-retry-state-race/change.patch | git am
git push -u origin fix-retry-state-race
```

3. [Open the pull request with the title and description filled in](https://github.com/failsafe-go/failsafe-go/compare/main...Nitesh123-Nits:failsafe-go:fix-retry-state-race?expand=1&title=Fix%20data%20race%20in%20RetryPolicy%20when%20used%20inside%20a%20HedgePolicy&body=When%20a%20%60RetryPolicy%60%20is%20composed%20inside%20a%20%60HedgePolicy%60%2C%20as%20in%20%60failsafe.With%28hedgePolicy%2C%20retryPolicy%29%60%2C%20hedges%20run%20the%20retry%20policy%20concurrently%2C%20but%20they%20all%20share%20one%20retry%20executor.%20Its%20%60failedAttempts%60%2C%20%60retriesExceeded%60%20and%20%60lastDelay%60%20fields%20were%20not%20synchronized%2C%20so%20concurrent%20failures%20race.%20Lost%20updates%20can%20also%20allow%20more%20retries%20than%20%60WithMaxRetries%60%20configures.%0A%0AThis%20guards%20those%20fields%20with%20a%20mutex.%20It%20does%20not%20change%20the%20existing%20behavior%20where%20retry%20state%20is%20shared%20for%20a%20whole%20execution%2C%20which%20the%20nested%20%60RetryPolicy%60%20tests%20rely%20on.%20Listeners%20are%20still%20called%20without%20the%20lock%20held.%0A%0AThe%20new%20test%20in%20%60TestHedgePolicy_Composition%60%20fails%20with%20%60-race%60%20before%20the%20change%20and%20passes%20after%20it.%0A).
