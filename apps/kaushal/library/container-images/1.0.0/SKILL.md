---
name: container-images
description: "Writes and reviews Dockerfiles for production, mainly Java and Spring Boot - multi-stage builds, layer caching, non-root users, pinned bases, JVM memory settings and scanning. Use when containerizing an application or fixing slow builds, large images or container security findings."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Container Images for Java Services

## Purpose

Ship an image that starts the same everywhere, rebuilds in seconds and gives an attacker little to work with.

## Scope

Covers building images. Running them is in kubernetes-workloads.

## When to use

- Writing or reviewing a Dockerfile.
- Builds are slow, images are large, or a scanner complains.

## When not to use

- Cloud Native Buildpacks (`spring-boot:build-image`) or Jib already meet your needs. Prefer them to a handwritten file.

## Prerequisites

- Docker with BuildKit.

## Core principles

- One image for all environments. Configuration arrives at runtime.
- Order layers from rarely to often changed.
- What is not in the image cannot be exploited.

## Mandatory engineering rules

1. Use a multi-stage build. The final image contains a JRE and the application, no build tools.
2. Pin the base image to a version, and to a digest for release builds. Never `latest`.
3. Copy dependency files before source code, so that the dependency layer is cached.
4. Split the Spring Boot jar into layers, so that a code change replaces kilobytes and not the whole jar.
5. Run as a numeric non-root user, and keep application files owned by root and read-only.
6. Use the exec form of `ENTRYPOINT`, so that the JVM is process 1 and receives SIGTERM.
7. Never pass secrets with `ARG`, `ENV` or `COPY`. Use `RUN --mount=type=secret`.
8. Add a `.dockerignore` with `.git`, `target`, `.env` and local files.
9. Set the heap as a percentage of the container's memory.
10. Scan images in CI, and rebuild regularly, so that base image fixes arrive.
11. Tag with the commit SHA, and deploy by that tag or digest.

## Recommended implementation patterns

- Distroless or a slim JRE base to drop the shell and package manager.
- A cache mount for Maven: `RUN --mount=type=cache,target=/root/.m2`.
- Class data sharing or an AOT cache to shorten startup.

## Project structure

```
Dockerfile
.dockerignore
compose.yaml      # local development only
```

## Naming conventions

- `registry/team/service:<git-sha>`. Human-readable versions are additional tags.

## Security requirements

- Drop all Linux capabilities and use a read-only root file system at runtime, with a writable `/tmp`.
- Sign images and keep a software bill of materials for releases.
- Do not mount the Docker socket into containers.

## Performance considerations

- Measure the rebuild after a one-line change. It should take seconds.
- Use the same CPU architecture as production, or build for several.

## Testing requirements

- Start the image in CI, call the health endpoint, send SIGTERM, and expect a clean exit.
- Check that the user is not root and that the scan has no critical finding.

## Anti-patterns

- `COPY . .` before resolving dependencies.
- `ENTRYPOINT java -jar app.jar` without brackets. A shell receives the signal and the JVM is killed.
- One Dockerfile per environment.
- SSH or cron inside the application container.

## Code examples

- [`examples/Dockerfile`](examples/Dockerfile): Multi-stage, layered, non-root, with signals reaching the JVM.

## Implementation checklist

- [ ] The final stage has no compiler, source or build cache.
- [ ] The base is pinned and the process is not root.
- [ ] `docker history` shows no secret.
- [ ] SIGTERM leads to a graceful stop.
- [ ] The scan runs in CI and blocks on critical findings.

## Definition of Done

- The same image runs in test and production.
- A one-line change rebuilds and pushes in well under a minute.

## References

- [Docker build best practices](https://docs.docker.com/build/building/best-practices/)
- [Spring Boot: efficient container images](https://docs.spring.io/spring-boot/reference/packaging/container-images/efficient-images.html)
