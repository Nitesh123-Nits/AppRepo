---
name: terraform-aws
description: "Writes and reviews Terraform or OpenTofu - remote state, module design, environments, plan review, protection against destruction, drift and secrets. Use when creating cloud infrastructure, structuring Terraform repositories, or reviewing a plan."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Infrastructure as Code with Terraform

## Purpose

Change infrastructure through reviewed code, with no surprises at apply time.

## Scope

Covers Terraform 1.10 and later, and OpenTofu, with AWS examples.

## When to use

- Creating or changing cloud resources.
- Nobody knows why a resource exists or who changed it.

## When not to use

- Application deployments several times a day. Let the deployment tool own the image version.

## Prerequisites

- A cloud account per environment, and a state bucket with versioning.

## Core principles

- Review the plan, not only the code.
- State is sensitive and valuable. Losing it means importing everything again.
- Small states limit how much one mistake can destroy.

## Mandatory engineering rules

1. Keep state in a remote backend with encryption, versioning and locking. The S3 backend can lock with `use_lockfile`.
2. Separate state by environment and by lifecycle: network, data, application.
3. Use one directory per environment that calls shared modules. Do not use workspaces to separate production.
4. Pin Terraform and provider versions, and commit `.terraform.lock.hcl`.
5. Run `plan` on the pull request and apply exactly that saved plan after approval.
6. Stop and ask when a plan replaces or destroys a stateful resource.
7. Protect databases and buckets with `prevent_destroy` and with the provider's own deletion protection.
8. Use `for_each` with stable keys. With `count`, removing an item renumbers the rest and recreates them.
9. Rename with `moved` blocks, and adopt existing resources with `import` blocks.
10. Keep secrets out of variables and state. Refer to a secret manager, or use ephemeral values and write-only arguments where the provider supports them.
11. Tag everything with owner, environment and repository through `default_tags`.
12. Detect drift with a scheduled plan, and make manual changes the exception that gets imported.

## Recommended implementation patterns

- A module is a useful building block with few inputs, not a wrapper around one resource.
- Read outputs of other states through a parameter store instead of `terraform_remote_state`.
- Policy checks (Checkov, Trivy or OPA) in CI.

## Project structure

```
infra/
├── modules/service/  main.tf, variables.tf, outputs.tf, README.md
└── live/
    ├── staging/app/   main.tf, backend.tf
    └── production/app/
```

## Naming conventions

- Names use `snake_case` and do not repeat the type: `aws_db_instance.orders`.
- Cloud names include the environment: `orders-production`.

## Security requirements

- Use short-lived credentials from CI, with separate roles for plan (read) and apply (write).
- Restrict who can read the state. It holds attribute values in plain text.

## Performance considerations

- Slow plans usually mean a state that is too large. Split it.

## Testing requirements

- Run `fmt -check`, `validate`, a linter and a policy scan on each pull request.
- Test modules with `terraform test`.
- Create an environment from nothing once in a while.

## Anti-patterns

- Applying from a laptop.
- `-target` as a habit.
- `-auto-approve` without a reviewed plan.
- One state for the whole company.

## Code examples

- [`examples/main.tf`](examples/main.tf): Locked remote state, a protected database, and no password in code or state.

## Implementation checklist

- [ ] State is remote, encrypted, versioned and locked.
- [ ] The plan was read line by line, above all "replace" and "destroy".
- [ ] Stateful resources are protected twice.
- [ ] No secret is in code, variables or state.
- [ ] Versions are pinned.

## Definition of Done

- A fresh plan on main shows no changes.
- An environment can be rebuilt from the repository and a data backup.

## References

- [Terraform documentation](https://developer.hashicorp.com/terraform/docs)
- [OpenTofu documentation](https://opentofu.org/docs/)
