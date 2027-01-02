---
name: threat-modeling
description: "Runs a practical threat modeling session using data flow diagrams, trust boundaries and STRIDE, and produces ranked threats with decisions and tests. Use when designing a feature that handles money, identity, personal data or external input, or before a security review."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Threat Modeling

## Purpose

Find design flaws while they still cost a conversation, not an incident.

## Scope

Covers features and services. Company-wide risk management is out of scope.

## When to use

- New features with money, login, personal data, uploads, third parties or AI agents.
- A change that adds a trust boundary.

## When not to use

- Changes without new data, access or input. Note that and move on.

## Prerequisites

- A diagram of the real system, someone who builds it, and someone who will argue as the attacker.

## Core principles

- Four questions: what are we building, what can go wrong, what will we do about it, did we do it well?
- Threats live where data crosses a trust boundary.
- A list without decisions is not a threat model.

## Mandatory engineering rules

1. Draw processes, data stores, external parties and data flows on one page, and mark the trust boundaries.
2. Name the assets: what would hurt if it leaked, changed or stopped?
3. Walk STRIDE for every flow that crosses a boundary: spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege.
4. Write each threat as "An attacker who … can … which leads to …".
5. Include insiders, stolen laptops, compromised dependencies and honest mistakes.
6. Rank by harm and by ease. Three levels are enough.
7. Decide for each one: fix, reduce, transfer or accept. Acceptance needs a name and a review date.
8. Turn every "fix" into a ticket and a test.
9. Update the model when a boundary, data type or third party changes. Keep it in the repository.

## Recommended implementation patterns

- Timebox: 15 minutes to draw, 30 for threats, 15 for decisions.
- Ask "what if this message arrives twice, late, or from someone else?"
- Abuse stories next to user stories.

## Project structure

```
docs/security/
├── payments-threat-model.md
└── accepted-risks.md
```

## Naming conventions

- Number threats (`T-07`), and use the number in tickets and test names.

## Security requirements

- The document lists weaknesses. Restrict who can read it.

## Performance considerations

- Include resource exhaustion: which single request costs you the most?

## Testing requirements

- Each mitigated threat has a test that attempts the attack.
- Check in production configuration that the control is switched on.

## Anti-patterns

- A model made after release to satisfy an audit.
- Eighty generic threats copied from a tool.
- "We use HTTPS" as the answer to everything.

## Code examples

- [`examples/threat-model.md`](examples/threat-model.md): A filled-in example for a refund feature.

## Implementation checklist

- [ ] The diagram shows what is deployed, not what was planned.
- [ ] Every boundary crossing was walked with STRIDE.
- [ ] Each threat has a decision and an owner.
- [ ] Fixes have tests.
- [ ] Accepted risks have a review date.

## Definition of Done

- A newcomer can read the page and name the three worst risks and what stops them.
- No high risk is open without a decision.

## References

- [Threat Modeling Manifesto](https://www.threatmodelingmanifesto.org/)
- [OWASP Threat Modeling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html)
