# Broken CI and approval APIs without explicit authorization

[![PR state](https://img.shields.io/github/pulls/detail/state/HackerspaceMumbai/bethuya/103)](https://github.com/HackerspaceMumbai/bethuya/pull/103)

| | |
|---|---|
| Project | [Bethuya](https://github.com/HackerspaceMumbai/bethuya) |
| Pull request | [#103](https://github.com/HackerspaceMumbai/bethuya/pull/103) |
| Issue | [#83](https://github.com/HackerspaceMumbai/bethuya/issues/83) and [#70](https://github.com/HackerspaceMumbai/bethuya/issues/70) |
| Opened | 2026-11-28 |
| Area | Security, CI/CD, C#/.NET |
| Full diff | [change.patch](change.patch) |

## Problem

CI on `main` was failing, and the `/api/approvals` routes had no explicit authorization policy.

## Why it matters

With CI red, no change could be trusted. The approval routes relied on an opt-in global setting for protection.

## Root cause

The E2E job started SQL Server while the backend only talks to PostgreSQL, and ran on an OS version the browser tests did not support. The security scan used `secrets` inside a step's `if:`, which GitHub rejects.

## Fix

Run E2E on Ubuntu 24.04 with PostgreSQL 17 and a health check. Pass the secret through the job environment. Give every approval route its own policy: organizers and curators can read, only organizers can approve or reject.

## How it was checked

- New endpoint tests for anonymous, wrong-role and authorized callers. They also check that a denied call leaves the decision unchanged.
- The build passes. The tests had not been run on CI when the PR was opened, so check CI.

## Trade-off

One PR covers two issues, which makes it harder to review. I would split them next time.

## In an interview

> I fixed the red pipeline first, because nothing else could be verified without it. The E2E job was running a different database from the one the app uses. Then I put an explicit policy on every approval route, so access no longer depended on a global switch, and tested that a denied request changes nothing.

### Likely questions

**Why explicit policies if there is a global fallback?**

The fallback was opt-in. If someone turns it off, the routes open silently. An explicit policy fails safe.

**What does the read/write split give you?**

Least privilege: curators can see decisions without being able to make them.
