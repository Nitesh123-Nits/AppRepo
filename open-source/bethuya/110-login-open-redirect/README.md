# Open redirect on the login endpoint

[![PR state](https://img.shields.io/github/pulls/detail/state/HackerspaceMumbai/bethuya/110)](https://github.com/HackerspaceMumbai/bethuya/pull/110)

| | |
|---|---|
| Project | [Bethuya](https://github.com/HackerspaceMumbai/bethuya) |
| Pull request | [#110](https://github.com/HackerspaceMumbai/bethuya/pull/110) |
| Issue | [#81](https://github.com/HackerspaceMumbai/bethuya/issues/81) (the login redirect part) |
| Opened | 2026-11-28 |
| Area | Security, C#/.NET |
| Full diff | [change.patch](change.patch) |

## Problem

`/authentication/login` redirected to whatever was in the `returnUrl` parameter after sign-in.

## Why it matters

An attacker could send a link to the real site that lands the user on a fake one right after a genuine login. This is a common phishing step.

## Root cause

`returnUrl` was passed straight into two redirects without validation.

## Fix

Add a validator that accepts only local paths and falls back to `/`. It rejects absolute URLs, `//host`, `/\host` and values with control characters. The Blazor component now sends a relative path.

```csharp
if (returnUrl[0] != '/' || (returnUrl.Length > 1 && (returnUrl[1] == '/' || returnUrl[1] == '\\')))
{
    return DefaultPath;
}
```

## How it was checked

- Tests for 3 valid and 12 invalid values, plus endpoint tests that check the `Location` header.
- The projects build without errors or warnings. The tests had not been run locally when the PR was opened, so check CI.

## Trade-off

External return URLs no longer work at all. An allow-list would be needed if the app ever has a trusted second domain.

## In an interview

> The login endpoint trusted a returnUrl from the query string, which is a classic open redirect. I added a small allow-only-local-paths validator and used it on both login branches. The interesting part was the edge cases: browsers treat `/\host` like `//host` and strip tabs, so a simple starts-with-slash check is not enough.

### Likely questions

**Why reject control characters?**

Browsers strip tabs and newlines from URLs, so `/<tab>/evil.example` becomes `//evil.example`.

**Why validate on the server and not in the UI?**

The attacker writes the link by hand and never touches the UI.
