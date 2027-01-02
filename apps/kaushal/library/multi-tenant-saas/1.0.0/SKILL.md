---
name: multi-tenant-saas
description: "Designs multi-tenant systems - shared table, schema or database isolation, tenant context, PostgreSQL row-level security, noisy neighbours, per-tenant config and offboarding. Use when building SaaS, adding tenants or organizations, or reviewing tenant isolation."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Multi-Tenant SaaS Architecture

## Purpose

Serve many customers from one system without one ever seeing or slowing down another.

## Scope

Covers isolation, tenant context, limits and lifecycle. Billing logic is out of scope.

## When to use

- Several organisations share one deployment.
- Reviewing whether a data leak between tenants is possible.

## When not to use

- Single-customer installations.

## Prerequisites

- Expected number of tenants, the size of the largest, and any contract that demands separate storage.

## Core principles

- One missing `WHERE tenant_id` must not become a breach. Have a second barrier.
- Choose isolation by contract and risk, not by taste.
- The largest tenant is a hundred times the median. Plan for it.

## Mandatory engineering rules

1. Choose the model on purpose: shared tables (cheapest, thousands of tenants), schema per tenant (hundreds, migrations get slow), database per tenant (strongest isolation, highest cost).
2. Take the tenant from the verified token or host name. Never from a request body or an unchecked header.
3. Put `tenant_id` on every tenant table, `NOT NULL`, first in primary or unique keys and in most indexes.
4. Use composite foreign keys `(tenant_id, order_id)`, so that a row cannot point into another tenant.
5. Turn on row-level security as a second barrier. Use `FORCE ROW LEVEL SECURITY`, and connect as a role that is neither owner nor superuser.
6. Set the tenant per transaction with `set_config('app.tenant_id', …, true)`. A session setting leaks through the connection pool.
7. Carry the tenant into async work, messages, cache keys, file paths, search indexes, logs and metrics.
8. Fail when no tenant is set. Never fall back to "all".
9. Limit per tenant: requests, concurrent jobs, rows per export.
10. Give staff access through a separate, recorded path with a reason and an end time.
11. Write and test offboarding: export, deletion, and backups.

## Recommended implementation patterns

- A mixed model: shared for most, a dedicated database for the few that pay for it, behind one tenant directory.
- Feature flags and settings per tenant as typed data, not as code branches.
- Fair queues: take work from tenants in turn.

## Project structure

```
tenancy/
├── TenantContext.java          # set by the filter, cleared in finally
├── TenantTransaction.java      # sets app.tenant_id for the transaction
└── TenantDirectory.java        # plan, region, database
```

## Naming conventions

- `tenant_id` everywhere. Do not mix it with `org_id` and `account_id`.

## Security requirements

- Use the same 404 for "does not exist" and "belongs to another tenant".
- Encrypt with a key per tenant where contracts require it.
- Test isolation in CI for every endpoint and every job.

## Performance considerations

- Start indexes with `tenant_id`. Partition by tenant only when a few are huge.
- Measure load per tenant, in logs and not as metric labels when there are thousands.

## Testing requirements

- Create two tenants with the same data, and check every endpoint with the other one's ids.
- Run a query without a tenant: it returns nothing or fails.
- Check that the pool carries no tenant from one request to the next.

## Anti-patterns

- Relying on developers to remember the filter.
- A `ThreadLocal` that is never cleared.
- One Redis key or search index without the tenant.
- Running the application as the table owner, which bypasses row-level security.

## Code examples

- [`examples/tenant-isolation.sql`](examples/tenant-isolation.sql): Row-level security as a second barrier, and keys that cannot cross tenants.

## Implementation checklist

- [ ] The isolation model and its reason are written down.
- [ ] The tenant comes only from verified identity.
- [ ] A query without a tenant returns nothing.
- [ ] Caches, queues, files and search carry the tenant.
- [ ] Two-tenant tests cover every endpoint and job.

## Definition of Done

- Removing a tenant filter from application code still leaks nothing, shown by a test.
- A tenant can be exported and deleted with one documented command.

## References

- [PostgreSQL: row security policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [AWS SaaS tenant isolation strategies](https://docs.aws.amazon.com/whitepapers/latest/saas-tenant-isolation-strategies/saas-tenant-isolation-strategies.html)
