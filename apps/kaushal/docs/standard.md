# The skill standard

Every skill in the standard format has the same 20 parts. The editor, the server and the build check them with the same rules, so an incomplete skill cannot be published.

{{SECTIONS}}

The other two parts are the **metadata** (id, description, license, version, category, technology, tags) and the **changelog**.

## What gets refused

- Advice that nobody can check, such as "write clean code" or "handle errors properly".
- Missing sections, fewer items than the minimum, or links to files that are not in the package.
- Anything that looks like a real secret key.
- Packages with more than 40 files or more than 1 MB.

## What makes a rule good

| Weak | Good |
|---|---|
| Use proper timeouts. | Set a connect timeout and a response timeout on every client. Most libraries wait forever, or nearly so, by default. |
| Validate input. | Put a maximum size on every string and collection. |
| Avoid N+1 queries. | Count queries in tests. An endpoint that lists 20 orders should not run 21 statements. |

A good rule names the setting, the number or the query. It gives the reason when the reason is not obvious. And it says in which version it applies, if that matters.

## Description

Agents choose a skill by its description alone. Say what it does, then "Use when …" with the words people really use in such a request. Stay under 1,024 characters.

## Versions

Versions are `major.minor.patch`. Raise the major number when following the new version would change existing code. A published version never changes, and old ones stay available.
