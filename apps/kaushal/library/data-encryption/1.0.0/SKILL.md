---
name: data-encryption
description: "Implements encryption at rest and in transit, field-level encryption with AES-GCM and envelope keys, key rotation, searchable blind indexes and secret management. Use when storing personal, health or financial data, handling keys or secrets, or reviewing cryptographic code."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Encryption and Secrets Management

## Purpose

Limit what a stolen disk, backup, dump or repository gives away.

## Scope

Covers application-level encryption and secrets. Passwords are hashed, not encrypted: see spring-security-jwt.

## When to use

- Storing identity numbers, bank details, health data or tokens.
- Reviewing code that touches keys or ciphers.

## When not to use

- Data you do not need. Delete it. That is the strongest protection.

## Prerequisites

- A key management service (AWS KMS, Google Cloud KMS, Azure Key Vault or HashiCorp Vault).

## Core principles

- Name the attacker. Disk encryption stops a stolen disk. It does nothing against SQL injection.
- Key management is the hard part. The cipher is easy.
- Use proven libraries and standard modes. Invent nothing.

## Mandatory engineering rules

1. Use authenticated encryption: AES-256-GCM or ChaCha20-Poly1305. Never ECB, and never CBC without a MAC.
2. Generate a fresh random 96-bit nonce with `SecureRandom` for each encryption. Reusing a nonce with the same GCM key breaks it completely.
3. Use envelope encryption: KMS keeps the master key, a data key encrypts the fields, and you store the wrapped data key next to the data.
4. Store a version and a key id with each ciphertext, so that old data can be read after a rotation.
5. Bind the ciphertext to its place by passing table, column and row id as associated data.
6. To search an encrypted field, store an HMAC of the normalised value with a separate key. Accept that equal values are visible as equal.
7. Require TLS 1.2 or later everywhere, including database, cache and broker connections, and verify certificates and host names.
8. Load secrets at runtime from a secret manager or workload identity. Never from the repository, an image or a build argument.
9. Scan commits for secrets. When one leaks, rotate it. Removing the commit is not enough.
10. Separate duties: those who manage keys cannot read the data, and the reverse.

## Recommended implementation patterns

- Tokenisation: keep card numbers out of your system by using the provider's tokens.
- Crypto-shredding: a data key per person or tenant, deleted on request, makes backups unreadable too.
- Google Tink offers safe defaults and key rotation.

## Project structure

```
crypto/
├── FieldCipher.java       # encrypt and decrypt with key id and context
├── DataKeys.java          # unwrap through KMS, cache briefly
└── BlindIndex.java        # HMAC for lookups
```

## Naming conventions

- Columns: `pan_encrypted`, `pan_blind_index`, `pan_last4`.
- Key ids carry purpose and year: `customer-pii-2027`.

## Security requirements

- Mask in the user interface and in logs, even for staff.
- Log each use of a decryption key, and alert on unusual volume.
- Never expose the reason of a decryption failure to the client.

## Performance considerations

- Cache data keys in memory for minutes, so that KMS is not called for every row.
- AES-GCM is fast. Calls to KMS are not.

## Testing requirements

- Encrypting the same value twice gives different ciphertexts.
- A changed byte, or moving a ciphertext to another row, makes decryption fail.
- Data written with the old key is readable after a rotation.

## Anti-patterns

- A key in `application.yml`, even a Base64-encoded one.
- A fixed nonce, or one derived from the row id.
- Hashing phone numbers without a key. All possible numbers can be tried in minutes.
- A client that trusts every certificate.

## Code examples

- [`examples/FieldCipher.java`](examples/FieldCipher.java): AES-GCM with a fresh nonce, a key id for rotation, and a binding to the row.

## Implementation checklist

- [ ] The threat each encryption layer stops is written down.
- [ ] Ciphertexts carry a key id, and rotation was tested.
- [ ] Nonces are random and never reused.
- [ ] No secret is in the repository, the image or the logs.
- [ ] TLS verification is on for every connection.

## Definition of Done

- A database dump without KMS access shows no sensitive field.
- A key can be rotated on a normal day without downtime.

## References

- [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- [NIST SP 800-38D: GCM](https://csrc.nist.gov/pubs/sp/800/38/d/final)
- [Google Tink](https://developers.google.com/tink)
