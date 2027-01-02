---
name: github-actions-cicd
description: "Designs GitHub Actions workflows for build, test, security scanning and deployment - caching, pinned actions, least-privilege tokens, OIDC, environments, rollout and rollback. Use when writing or reviewing workflows, speeding up CI, or setting up deployment."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# CI/CD with GitHub Actions

## Purpose

Turn each merged change into a tested, traceable release that can be taken back in minutes.

## Scope

Covers GitHub Actions. The principles fit other CI systems.

## When to use

- Creating or reviewing workflows.
- CI is slow, flaky, or holds long-lived cloud keys.

## When not to use

- Long-running jobs or scheduled business processing. Use a job platform.

## Prerequisites

- A repository with a build that runs with one command locally.

## Core principles

- Build once, and promote the same artifact through environments.
- A pipeline is production code with access to production.
- A red main branch stops everyone. Fix it first.

## Mandatory engineering rules

1. Set `permissions: contents: read` at the top, and raise it per job only where needed.
2. Pin third-party actions to a full commit SHA, and let Renovate or Dependabot update them.
3. Use OIDC to obtain short-lived cloud credentials. Store no cloud keys as secrets.
4. Never run code from a fork in a `pull_request_target` workflow that has secrets.
5. Pass untrusted values such as the PR title through `env`, never with `${{ }}` inside `run`.
6. Order jobs so that failures come early: format and compile, unit tests, integration tests, image, deploy.
7. Cancel outdated runs of a branch with `concurrency`. Never cancel a deployment halfway.
8. Set `timeout-minutes` on every job.
9. Build the image once per commit, tag it with the SHA, and deploy that tag everywhere.
10. Protect production with a GitHub environment: required reviewers and limited branches.
11. Run database migrations as their own step that stays compatible with the running version.
12. Check after the deploy, and roll back automatically when the check fails.
13. Test the rollback at least once a quarter, and after each change to the pipeline.

## Recommended implementation patterns

- Canary: send a small share of traffic, compare error rate and latency, then continue.
- Blue-green: switch traffic between two full environments for a fast way back.
- Feature flags separate deploying from releasing.
- Reusable workflows for teams with many similar services.

## Project structure

```
.github/
├── workflows/ci.yml        # every push and pull request
├── workflows/deploy.yml    # main only, uses the built image
└── dependabot.yml
```

## Naming conventions

- Job names say what they prove: `unit-tests`, `image-scan`. Required checks refer to them.

## Security requirements

- Scan for secrets, vulnerable dependencies and image findings on each pull request.
- Require review for changes in `.github/` through CODEOWNERS.
- Do not print secrets. Masking fails for transformed values.

## Performance considerations

- Aim for under ten minutes until the result of a pull request. Cache dependencies and split slow tests.
- Run path-filtered jobs in monorepos, with one final job that reports to the required check.

## Testing requirements

- Lint workflows with actionlint.
- Break a test on purpose, and check that the merge is blocked.
- Deploy a broken version to staging, and watch the rollback.

## Anti-patterns

- `continue-on-error` to get a green tick.
- Rebuilding for each environment.
- A deploy job on `workflow_dispatch` that can run from any branch.
- Re-running flaky tests until they pass.

## Code examples

- [`examples/ci.yml`](examples/ci.yml): Least privilege, one image per commit and keyless access to the cloud.

## Implementation checklist

- [ ] The default token is read-only.
- [ ] Third-party actions are pinned to a SHA.
- [ ] No long-lived cloud key is stored.
- [ ] The same image goes through all environments.
- [ ] The rollback was tried this quarter.

## Definition of Done

- From merge to production needs no manual step except an approval.
- A bad release is taken back in under five minutes.

## References

- [GitHub: secure use reference](https://docs.github.com/en/actions/reference/security/secure-use)
- [GitHub: OpenID Connect](https://docs.github.com/en/actions/concepts/security/openid-connect)
