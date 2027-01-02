# The community server

Browsing, matching, bundles and downloads need no server. Accounts, submissions, review, ratings, reports, download counts and administration do. The server is a Spring Boot application with PostgreSQL, in [`java/kaushal`]({{REPO}}/tree/main/java/kaushal).

## Run it

```bash
git clone {{REPO}} && cd AppRepo/java/kaushal
cp .env.example .env      # JWT_SECRET, DATABASE_PASSWORD, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up --build
```

At the first start it creates the tables, the administrator and the whole official library. Then enter the address on the [account page](/profile/). To build the site with a fixed address, set `NEXT_PUBLIC_API_URL`.

Put it behind HTTPS. Add your site to `CORS_ALLOWED_ORIGINS`, and set `TRUST_PROXY=true` only when your own proxy overwrites `X-Forwarded-For`.

## Roles

| Role | May |
|---|---|
| Visitor | Search, read and download |
| Member | Submit and maintain skills, rate, report |
| Moderator | Decide on submissions and reports, never on their own |
| Administrator | Publish, edit and hide skills, manage categories, tags, collections and people |

## API

Reading needs no key. The full description is at `/api/v1/openapi`.

```bash
curl "https://your-server/api/v1/skills?q=kafka&level=advanced"
curl "https://your-server/api/v1/skills/kafka-messaging/raw"
curl -O "https://your-server/api/v1/skills/bundle.zip?slugs=modern-java,kafka-messaging"
```

Without a server, the same library is available as files:

- Catalogue: `{{SITE}}/data/catalog.json`
- One file: `{{SITE}}/packages/kafka-messaging/1.0.0/SKILL.md`
- Package: `{{SITE}}/packages/kafka-messaging-1.0.0.zip`
- Collection: `{{SITE}}/packages/collections/production-java-backend.zip`

## Known limits

- There is no email: no address verification and no password reset. Add a mail provider before opening sign-up to the public.
- Rate limits and login limits are kept in memory, so they count per instance.
- Package files are stored in PostgreSQL. They are small text files, so this keeps publishing in one transaction. For thousands of large packages, move them to object storage behind `SkillRepository`.
- The website loads up to 1,000 skills and searches them in the browser. The API has its own full-text search for more.
