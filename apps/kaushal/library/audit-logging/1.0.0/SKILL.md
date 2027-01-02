---
name: audit-logging
description: "Designs audit trails for sensitive actions - event content, append-only storage, tamper evidence, retention and access. Use when building financial, healthcare or admin features, when compliance asks who changed what, or when reviewing an audit log design."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Audit Logging

## Purpose

Be able to prove later who did what, and that the record was not changed.

## Scope

Covers records of business and administrative actions. Debug logs are in structured-logging.

## When to use

- Money, permissions, personal data, configuration or approvals change.
- Staff can read sensitive records.

## When not to use

- Following a bug. Use logs and traces.

## Prerequisites

- A list of actions that must be recorded, agreed with whoever answers to auditors.

## Core principles

- An audit record is data, with the same guarantees as the change it describes.
- Record the decision and its reason, not only the new value.
- Nobody can edit it, including administrators of the application.

## Mandatory engineering rules

1. Write the record in the same transaction as the change. If it cannot be written, the change does not happen.
2. Record: time, actor, actor type, acting on behalf of, action, object type and id, result, reason, source address and request id.
3. Record refused attempts at sensitive actions as well.
4. Store which fields changed, with old and new values. Mask or reference sensitive ones.
5. Allow only `INSERT` and `SELECT` to the application's role. Reject updates and deletes in the database too.
6. Make tampering visible with a hash chain or by exporting to write-once storage (such as S3 Object Lock) that another team controls.
7. Identify people by a stable internal id, and keep the display name as it was at the time.
8. For support staff acting as a customer, record both identities.
9. Set retention per type of record, and delete by partition when it ends.
10. Record access to the audit log itself.

## Recommended implementation patterns

- A small `Audit` interface that use cases call on purpose. Automatic entity listeners miss the reason.
- An outbox to copy records to a security data store.
- Partition by month.

## Project structure

```
audit/
├── AuditEvent.java
├── AuditRepository.java     # insert and query only
└── V9__audit_event.sql
```

## Naming conventions

- Actions are `object.verb` in the past tense: `refund.approved`, `user.role_changed`.

## Security requirements

- Do not copy passwords, tokens or full card numbers into the record.
- Use the server's clock, and synchronise it.
- Plan for deletion requests: keep the id, and hold personal data elsewhere where it can be erased.

## Performance considerations

- Index by object and by actor, both with time. Do not index the JSON by default.
- Keep it out of the busiest tables' row locks. It is an insert only.

## Testing requirements

- Every listed action writes exactly one record, and a rolled-back action writes none.
- An `UPDATE` by the application's role fails.
- Changing a row breaks the chain check.

## Anti-patterns

- Publishing audit events after commit without an outbox.
- `updated_by` and `updated_at` columns as the audit trail. They keep only the last change.
- Free-text messages that nobody can query.

## Code examples

- [`examples/audit-event.sql`](examples/audit-event.sql): Append-only table that refuses changes, with a hash chain that shows tampering.

## Implementation checklist

- [ ] Each agreed action writes a record in the same transaction.
- [ ] Refusals are recorded.
- [ ] The application cannot update or delete records.
- [ ] Tampering is detectable from outside the application.
- [ ] Retention and access are defined.

## Definition of Done

- For any object, one query lists every change with actor and reason.
- An outside check confirms that the chain is unbroken.

## References

- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
- [NIST SP 800-92: log management](https://csrc.nist.gov/pubs/sp/800/92/final)
