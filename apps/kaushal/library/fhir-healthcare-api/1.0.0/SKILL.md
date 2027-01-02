---
name: fhir-healthcare-api
description: "Builds healthcare integrations on HL7 FHIR R4 - resources and profiles, identifiers, coding systems, search, bundles, SMART on FHIR, consent and audit of access. Use when working with patient records, appointments, lab results or hospital systems."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Healthcare APIs with FHIR

## Purpose

Exchange health data so that the meaning survives, the patient stays safe, and every access can be explained.

## Scope

Covers FHIR R4 APIs and the handling of patient data in software. Regulation differs by country, so involve your privacy officer. This is not medical or legal advice.

## When to use

- Connecting to hospital, laboratory or insurance systems.
- Storing or sharing patient records.

## When not to use

- Wellness apps that never exchange clinical data. FHIR adds cost there.

## Prerequisites

- The FHIR version and national profile your partners use (for example US Core, or the ABDM profiles in India).

## Core principles

- A wrong match between patient and record can harm someone. Prefer "not found" to a guess.
- Codes carry the meaning. Text is for people.
- Collect and show the least data that the task needs.

## Mandatory engineering rules

1. Agree on the FHIR version and profiles first, and validate every resource against them, both in and out.
2. Use an existing library (HAPI FHIR for Java). Do not write your own models.
3. Identify patients by `identifier` with its `system`. Never match by name and date of birth alone.
4. Keep the original code, system and display next to any mapping (LOINC, SNOMED CT, ICD-10).
5. Keep units with every value (UCUM), and never convert silently.
6. Respect `status`. An `entered-in-error` or cancelled resource must never look valid on a screen.
7. Do not ignore a `modifierExtension` you do not understand. It changes the meaning, so refuse or show a warning.
8. Say when data is incomplete. "No allergies recorded" is not "no allergies".
9. Authorise with SMART on FHIR scopes, and check the patient compartment on the server.
10. Record each access: who, which patient, what, why, and whether it was an emergency override.
11. Use conditional create (`If-None-Exist`) and `ETag` with `If-Match`, to prevent duplicates and lost updates.
12. Return `OperationOutcome` for errors, without patient data in the message.

## Recommended implementation patterns

- An anti-corruption layer between FHIR resources and your own model.
- `Bundle` of type `transaction` when several resources must be saved together.
- Subscriptions or polling by `_lastUpdated` for synchronisation, with overlap and deduplication.

## Project structure

```
clinical/
├── domain/          # your model
├── fhir/            # mappers and profile validation
├── access/          # consent, scopes, emergency access
└── audit/
```

## Naming conventions

- Keep FHIR names at the edge (`Patient`, `Encounter`), and your own terms inside.

## Security requirements

- Encrypt in transit and at rest, and field by field for the most sensitive data.
- Never put patient data in URLs, logs, analytics or error trackers. FHIR searches with identifiers can use `POST …/_search`.
- Use synthetic patients (Synthea) for tests.

## Performance considerations

- Page with the `next` link that the server returns. Limit `_include` chains.
- Cache terminology lookups, not patient data.

## Testing requirements

- Validate samples against the official profile in CI.
- Test with missing fields, unknown codes, an unknown `modifierExtension` and two patients of the same name.
- Test that access without consent is refused and recorded.

## Anti-patterns

- Storing health data as free text only.
- Merging patients automatically.
- Showing a lab value without unit, reference range and time.
- Real patient data in a test environment.

## Code examples

- [`examples/observation.json`](examples/observation.json): A laboratory result with coded meaning, unit, status and range.

## Implementation checklist

- [ ] Profiles are validated in both directions.
- [ ] Patients are matched only by trusted identifiers.
- [ ] Status, unit and missing data are visible to the user.
- [ ] Every access is authorised, tied to consent and recorded.
- [ ] No real patient data is outside production.

## Definition of Done

- A partner system reads your resources without special handling.
- For any patient, you can list who accessed the record and why.

## References

- [HL7 FHIR R4](https://hl7.org/fhir/R4/)
- [SMART App Launch](https://hl7.org/fhir/smart-app-launch/)
- [HAPI FHIR](https://hapifhir.io/)
