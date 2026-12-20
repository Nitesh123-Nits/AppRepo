title: Docker and Kubernetes
blurb: Containers, images, Compose, and the Kubernetes objects and behaviours you must explain in interviews.
group: DevOps

## Docker: images, layers and good Dockerfiles for Java
id: docker-basics
level: Easy
time: 8
tags: docker, images, layers, multi-stage build, jvm in containers
related: k8s-core-objects, jvm-memory-areas

### Quick
A Docker image is a stack of read-only layers built from a Dockerfile; a container is a running instance with its own filesystem, network and process namespace, limited by cgroups. For Java: multi-stage builds, a slim JRE base (or distroless), layered jars (`spring-boot-jarmode`), non-root user, and container-aware memory flags (`-XX:MaxRAMPercentage`).

### Explanation
**Docker** packages an application with everything it needs (runtime, libraries, config defaults) into an **image** that runs the same way on a laptop, in CI and in production as a **container**.

![Order Dockerfile steps from least to most frequently changing](illus:docker-layers)

**Key concepts**
- **Image**: a read-only template built from a `Dockerfile`, made of stacked **layers**; each instruction (`FROM`, `COPY`, `RUN`) creates a layer. Layers are cached and shared between images.
- **Container**: a running instance of an image, isolated with Linux namespaces (process, network, filesystem) and limited with cgroups (CPU, memory). Not a VM: it shares the host kernel, so it starts in milliseconds.
- **Registry**: stores images (Docker Hub, ECR, GHCR).

**A good Dockerfile for a Spring Boot app**
1. **Multi-stage build**: stage 1 uses a JDK + Maven/Gradle image to build the jar; stage 2 copies only the result into a small **JRE** base image (e.g. `eclipse-temurin:21-jre`), so build tools don't ship to production.
2. **Layer caching**: copy `pom.xml`/build files and download dependencies **before** copying source code, so dependency layers are reused when only code changes. Spring Boot **layered jars** (`java -Djarmode=tools … extract --layers`) split dependencies, Spring Boot loader, snapshot deps and application classes into separate layers.
3. **Run as a non-root user** (`USER app`).
4. **Container-aware JVM settings**: `-XX:MaxRAMPercentage=75` instead of a fixed `-Xmx`, so the heap follows the container memory limit; the JVM respects cgroup CPU/memory limits since Java 10.
5. **Small, patched base images** (distroless or slim), scanned for vulnerabilities (Trivy, ECR scanning); pin versions/digests.
6. Use `.dockerignore` (exclude `target/`, `.git`, secrets).
7. **No secrets in images**: pass them at runtime.
8. Use the exec form `ENTRYPOINT ["java", …]` so the JVM is PID 1 and receives SIGTERM for graceful shutdown.
9. Alternatives: **Jib** or **Spring Boot buildpacks** (`spring-boot:build-image`) create optimised images without a Dockerfile.

### Answer
```dockerfile
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY . .
RUN ./mvnw -q -DskipTests package && java -Djarmode=tools -jar target/app.jar extract --layers --launcher --destination out

FROM eclipse-temurin:21-jre
RUN useradd -r -u 1001 app
WORKDIR /app
COPY --from=build /app/out/dependencies/ ./
COPY --from=build /app/out/spring-boot-loader/ ./
COPY --from=build /app/out/snapshot-dependencies/ ./
COPY --from=build /app/out/application/ ./
USER 1001
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "org.springframework.boot.loader.launch.JarLauncher"]
```
- Order layers from least to most frequently changing to maximise cache hits.
- Pin base image versions; scan images (Trivy); never bake secrets into layers.
- Alternatives: Buildpacks (`spring-boot:build-image`), Jib (no Docker daemon).

### How to say it in the interview
"An image is a stack of cached read-only layers built from a Dockerfile, and a container is an isolated process using namespaces and cgroups on the host kernel. For Spring Boot I use a multi-stage build onto a slim JRE base, copy dependency descriptors before source so layers cache, use Spring Boot layered jars, run as non-root, set MaxRAMPercentage so the heap respects container limits, use exec-form ENTRYPOINT for graceful shutdown, keep secrets out and scan images; Jib or buildpacks are good alternatives."

### Key points
- Image vs container, layers, cgroups/namespaces
- Multi-stage + layered jars
- Non-root, pinned, scanned images
- JVM container memory settings

### Mistakes
- `COPY . .` first and rebuilding all layers on every code change.

### Follow-ups
- Why did older JVMs misbehave in containers? (Pre-Java 10 ignored cgroup limits for heap and CPU sizing.)

## Docker Compose for local development
id: docker-compose
level: Easy
time: 4
tags: docker compose, local development, testcontainers
related: docker-basics, spring-boot-testing

### Quick
Compose defines multi-container setups in YAML (app + PostgreSQL + Redis + Kafka) with networks, volumes, environment and health checks, started with `docker compose up`. Great for local development and demos; not a production orchestrator. Spring Boot 3.1+ can auto-start a `compose.yaml` (`spring-boot-docker-compose`).

### Explanation
**Docker Compose** defines and runs **multi-container environments** from one YAML file (`compose.yaml`). It's ideal for **local development and integration testing**: run your service with PostgreSQL, Redis, Kafka and an observability stack with one command (`docker compose up`).

**What you define**
- **services**: image or build context, ports, environment variables, volumes, command, `depends_on`.
- **networks**: services on the same Compose network reach each other by **service name** (`jdbc:postgresql://postgres:5432/orders`).
- **volumes**: persist database data between restarts (`pgdata:/var/lib/postgresql/data`) or mount init scripts.
- **healthchecks** and `depends_on: condition: service_healthy` so the app starts only after the database is ready (plain `depends_on` only orders startup, it doesn't wait for readiness).
- **profiles** to start optional parts (`--profile observability`), `.env` files for variables, override files (`compose.override.yaml`) for local tweaks.

**Spring Boot integration**: `spring-boot-docker-compose` (Boot 3.1+) starts the Compose file automatically when you run the app and configures connection properties from the containers. For tests, **Testcontainers** is usually better (each test run gets fresh, isolated containers managed from code).

**Not for production orchestration**: Compose runs on a single host without self-healing across machines, rolling deployments or autoscaling; production uses Kubernetes, ECS or similar.

### Answer
- `depends_on` with `condition: service_healthy` waits for health checks, not just container start.
- Named volumes persist data between runs.
- For tests prefer Testcontainers (lifecycle per test run, isolated).

### How to say it in the interview
"Docker Compose describes a multi-container environment in YAML: services, networks where containers reach each other by service name, volumes for persistence and health checks so dependencies are ready before the app starts. I use it to run a service locally with PostgreSQL, Redis and Kafka, and Spring Boot can start it automatically, while tests use Testcontainers and production uses Kubernetes or ECS."

### Key points
- Multi-service local stacks
- Health-check-based dependencies
- Compose vs Testcontainers

### Mistakes
- Using Compose in production for anything needing self-healing and scaling.

### Follow-ups
- How would you seed a local database for Compose? (Init scripts mounted to the entrypoint directory, or Flyway on app start.)

## Kubernetes core objects: Pods, Deployments, Services, Ingress
id: k8s-core-objects
level: Medium
time: 10
tags: kubernetes, pods, deployments, replicasets, services, ingress
related: k8s-services-ingress, k8s-probes, k8s-configmaps-secrets

### Quick
A **Pod** is the smallest unit: one or more containers sharing network and volumes, ephemeral. A **Deployment** declares desired replicas and a pod template; it manages **ReplicaSets** to do rolling updates and rollbacks. A **Service** gives pods a stable virtual IP/DNS and load-balances across ready pods. **Ingress** (or the newer Gateway API) routes external HTTP(S) to Services by host/path through an ingress controller.

### Explanation
**Kubernetes** runs containers across a cluster of machines and keeps the system in the **desired state** you declare in YAML: if a container crashes or a node dies, it recreates what's missing.

![How the core objects relate](illus:k8s-objects)

**Core objects**
- **Pod**: the smallest deployable unit: one or more containers sharing a network namespace (same IP) and volumes. Usually one app container (+ optional sidecars). Pods are **ephemeral**: they're replaced, not repaired, and get new IPs.
- **ReplicaSet**: keeps N identical pods running.
- **Deployment**: manages ReplicaSets for **stateless** apps and performs **rolling updates** and rollbacks (`maxSurge`, `maxUnavailable`). What you normally create for a Spring Boot service.
- **Service**: a stable virtual IP and DNS name in front of a changing set of pods (selected by **labels**), load-balancing traffic to ready pods.
- **Ingress** (+ an ingress controller like NGINX or AWS Load Balancer Controller): HTTP routing from outside the cluster to Services by host/path, with TLS. The newer **Gateway API** is its successor.
- **ConfigMap / Secret**: configuration and sensitive data injected as environment variables or files.
- **Namespace**: logical isolation of resources per team/environment, with quotas and RBAC.
- **StatefulSet**: for stateful apps needing stable identities and per-pod storage (Kafka, databases); **DaemonSet**: one pod per node (log agents); **Job/CronJob**: run-to-completion and scheduled tasks.
- **PersistentVolume/Claim**: storage that outlives pods.

**Resources**: each container declares **requests** (guaranteed CPU/memory used for scheduling) and **limits** (caps; exceeding memory → OOMKilled, exceeding CPU → throttled).

**How a deploy flows**: you apply a Deployment → the API server stores it → the scheduler places pods on nodes with enough resources → kubelet starts containers → readiness probes pass → the Service sends traffic to them.

### Answer
- Controllers reconcile desired state continuously (self-healing): a deleted pod is recreated.
- Other workloads: **StatefulSet** (stable identities and volumes: databases, Kafka), **DaemonSet** (one per node: log agents), **Job/CronJob** (batch).
- Resources: `requests` (scheduling guarantee) and `limits` (cgroup caps; memory limit breach → OOMKilled; CPU limit → throttling).
- Namespaces, labels and selectors organise and connect everything.

### How to say it in the interview
"A Pod is one or more containers sharing a network and volumes, and pods are disposable. A Deployment keeps a desired number of identical pods through ReplicaSets and does rolling updates and rollbacks. A Service gives a stable name and IP that load-balances to ready pods selected by labels, and an Ingress or Gateway routes external HTTP traffic to Services. ConfigMaps and Secrets inject configuration, namespaces isolate teams, and StatefulSets, DaemonSets and Jobs cover stateful, per-node and batch workloads. Each container declares resource requests and limits."

### Key points
- Pod/Deployment/ReplicaSet/Service/Ingress roles
- Reconciliation loop
- Workload types
- Requests vs limits consequences

### Mistakes
- No resource requests (noisy neighbours, bad scheduling) or CPU limits so tight that Java threads are throttled.

### Follow-ups
- What happens step by step when you `kubectl apply` a new image tag? (New ReplicaSet scales up, old scales down per `maxSurge/maxUnavailable`, gated by readiness.)

## Kubernetes Services and Ingress in more depth
id: k8s-services-ingress
level: Medium
time: 7
tags: clusterip, nodeport, loadbalancer, headless service, ingress controller, gateway api
related: k8s-core-objects, service-discovery, load-balancing

### Quick
Service types: **ClusterIP** (internal only, default), **NodePort** (port on every node), **LoadBalancer** (cloud LB provisioned), **ExternalName** (DNS alias), and **headless** (`clusterIP: None`, DNS returns pod IPs for client-side balancing/StatefulSets). Ingress controllers (NGINX, AWS Load Balancer Controller, Traefik) implement Ingress rules: TLS, host/path routing.

### Explanation
**Service types**
- **ClusterIP** (default): a virtual IP reachable only inside the cluster; DNS name `orders.shop.svc.cluster.local`. Used for service-to-service calls.
- **NodePort**: exposes the Service on a port of every node (30000–32767); mostly a building block.
- **LoadBalancer**: provisions a cloud load balancer (e.g. AWS NLB) pointing at the Service; one per Service, which gets expensive with many services.
- **Headless** (`clusterIP: None`): DNS returns individual pod IPs, used by StatefulSets (Kafka brokers, databases) and client-side load balancing.
- **ExternalName**: DNS alias to an external hostname.

Under the hood, **kube-proxy** (iptables/IPVS) or an eBPF data plane (Cilium) routes Service traffic to **EndpointSlices** containing only **ready** pods. Note: long-lived connections (HTTP/2, gRPC) stick to one pod, so a plain ClusterIP doesn't balance them per request; use client-side load balancing or a service mesh.

**Ingress**: one entry point for HTTP(S) traffic routing to many Services:
- Rules by **host** (`api.shop.com`) and **path** (`/orders` → orders-svc, `/payments` → payments-svc).
- **TLS** termination with certificates (cert-manager automates Let's Encrypt).
- Implemented by an **ingress controller** (NGINX, Traefik, AWS Load Balancer Controller creating an ALB, Istio gateway); annotations configure controller-specific features (timeouts, rate limits, body size).
- **Gateway API** is the more expressive, role-oriented successor (GatewayClass, Gateway, HTTPRoute), supporting traffic splitting for canaries natively.

**Typical setup**: one cloud load balancer → ingress controller → Ingress rules → ClusterIP Services → pods.

### Answer
- kube-proxy (iptables/IPVS) or eBPF dataplanes (Cilium) implement Service load balancing at L4, so long-lived HTTP/2/gRPC connections stick to one pod.
- Only **Ready** pods are added to Service endpoints (readiness probe matters).
- Gateway API is the successor to Ingress with richer routing and role separation.

### How to say it in the interview
"ClusterIP is the internal virtual IP and DNS name used between services, NodePort exposes a port on every node, LoadBalancer provisions a cloud load balancer per Service, and headless Services return pod IPs for StatefulSets. Traffic only goes to ready endpoints, and long-lived HTTP/2 or gRPC connections need client-side balancing or a mesh. Ingress, implemented by a controller like NGINX or the AWS Load Balancer Controller, routes external HTTP by host and path with TLS, and the Gateway API is its more capable successor."

### Key points
- Service types and use cases
- Readiness gates endpoints
- L4 balancing and long-lived connections
- Ingress controllers and Gateway API

### Mistakes
- Exposing every service with type LoadBalancer (cost, sprawl).

### Follow-ups
- How do you get even load for gRPC in Kubernetes? (Headless service + client-side LB, or a mesh/L7 proxy.)

## ConfigMaps and Secrets
id: k8s-configmaps-secrets
level: Easy
time: 5
tags: configmap, secrets, external secrets, configuration
related: spring-configuration-properties, aws-secrets-manager

### Quick
**ConfigMaps** hold non-sensitive configuration; **Secrets** hold sensitive values (base64-encoded, not encrypted by default: enable etcd encryption and restrict RBAC). Inject as environment variables (read at startup) or mounted files (can update in place). Production setups often sync from a vault (External Secrets Operator, Secrets Store CSI) instead of committing secrets to Git.

### Explanation
Images should be the same in every environment; **configuration** changes per environment. Kubernetes provides:

- **ConfigMap**: non-sensitive key-value configuration (feature flags, URLs, `application.yml` content). Inject as **environment variables** (`envFrom`) or **mounted files** (a volume).
- **Secret**: sensitive data (passwords, API keys, TLS certs). Same injection options. **Important**: Secrets are only **Base64-encoded**, not encrypted, by default. Protect them with **encryption at rest** in etcd (KMS provider), strict **RBAC** (who can `get secrets`), and avoid committing them to Git in plain form.

**Env vars vs files**
- Environment variables are read once at startup; changing the ConfigMap requires a pod restart.
- Mounted files are updated automatically (after a delay), so apps that watch files (or Spring Cloud Kubernetes reload) can pick up changes; `subPath` mounts don't update.
- Common practice: trigger a rolling restart on config change by putting a checksum of the ConfigMap in a pod annotation (Helm pattern).

**Better secret management**
- **External Secrets Operator** or the **Secrets Store CSI driver** syncs secrets from AWS Secrets Manager, Vault, GCP Secret Manager into pods; rotation stays in the external system.
- **Sealed Secrets** or SOPS for encrypting secrets stored in Git (GitOps).
- Workload identity (IRSA / Pod Identity) so pods fetch secrets themselves without static credentials.

**Spring Boot**: read env vars with relaxed binding (`SPRING_DATASOURCE_PASSWORD`), or mount files and use `spring.config.import=configtree:/etc/secrets/`.

### Answer
- Env vars don't update in running pods; mounted files do (with delay), but apps must reload them.
- Roll pods on config change via a checksum annotation in the pod template (Helm pattern).
- Spring: `spring.config.import=optional:configtree:/etc/config/`.

### How to say it in the interview
"ConfigMaps hold non-sensitive configuration and Secrets hold sensitive values, both injected as environment variables, which need a restart to change, or mounted files, which update in place. Secrets are only Base64-encoded by default, so I enable encryption at rest, restrict access with RBAC and prefer syncing from an external manager like AWS Secrets Manager or Vault through External Secrets or the CSI driver, using Sealed Secrets or SOPS if secrets live in Git. Spring Boot reads them via relaxed binding or configtree."

### Key points
- ConfigMap vs Secret
- Secret encoding is not encryption
- Env vs file injection
- Vault-backed secrets

### Mistakes
- Committing plain Secret manifests to Git.

### Follow-ups
- How do you trigger a rollout when only a ConfigMap changed?

## Liveness, readiness and startup probes
id: k8s-probes
level: Medium
time: 7
tags: liveness probe, readiness probe, startup probe, health checks, graceful shutdown
related: spring-actuator-health, prod-pod-restarts

### Quick
**Readiness**: can this pod receive traffic now? Failing removes it from Service endpoints (no restart). **Liveness**: is the process stuck? Failing restarts the container. **Startup**: gives slow-starting apps (JVMs) time before liveness kicks in. Keep liveness cheap and independent of dependencies; put dependency checks (if any) in readiness.

### Explanation
Kubernetes asks three different questions about each container, through **probes** (HTTP GET, TCP or exec commands, with intervals, timeouts and failure thresholds):

![Three probes, three different reactions](illus:probes)

- **Liveness probe**: "Is this container **alive**, or is it stuck and should be **restarted**?" If it fails repeatedly, the kubelet kills and restarts the container.
  - Keep it **cheap and internal**: the process responds, no deadlock. **Never check external dependencies** (database, other services) here: if the database goes down, every pod would fail liveness and restart in a loop, turning a DB incident into a full outage.
- **Readiness probe**: "Can this container **serve traffic right now**?" If it fails, the pod is removed from Service endpoints (no traffic) but **not restarted**.
  - Use it for warm-up (caches loaded, JIT warm), temporary overload, or loss of a **critical** dependency without which every request would fail.
- **Startup probe**: "Has the application **finished starting**?" While it's running, liveness and readiness checks are disabled. Essential for **slow-starting JVM apps**: without it, a liveness probe with a short initial delay kills the app before Spring finishes booting (crash loop).

**Spring Boot**: Actuator exposes `/actuator/health/liveness` and `/actuator/health/readiness` (auto-enabled on Kubernetes), driven by application availability states. Add custom indicators to the readiness group only when appropriate.

**Graceful shutdown**: on pod termination, Kubernetes sends SIGTERM; enable `server.shutdown=graceful`, set `terminationGracePeriodSeconds`, and optionally a short `preStop` sleep so the endpoint is removed from load balancers before the app stops accepting requests.

### Answer
```yaml
startupProbe:   { httpGet: { path: /actuator/health/liveness, port: 8081 }, periodSeconds: 5, failureThreshold: 30 }
livenessProbe:  { httpGet: { path: /actuator/health/liveness, port: 8081 }, periodSeconds: 10, failureThreshold: 3 }
readinessProbe: { httpGet: { path: /actuator/health/readiness, port: 8081 }, periodSeconds: 5, failureThreshold: 3 }
lifecycle:      { preStop: { exec: { command: ["sh", "-c", "sleep 10"] } } }   # let endpoints update before SIGTERM handling
```
- Graceful shutdown: on SIGTERM, Spring Boot (`server.shutdown=graceful`) stops accepting new requests and finishes in-flight ones within `terminationGracePeriodSeconds`.

### How to say it in the interview
"Liveness decides whether to restart a container, so it stays cheap and never depends on external systems, otherwise a database outage restarts every pod. Readiness decides whether a pod receives traffic, so it covers warm-up and critical dependencies without restarting anything. Startup probes give slow JVM apps time to boot before liveness kicks in. Spring Boot Actuator exposes liveness and readiness groups, and I pair them with graceful shutdown and a preStop delay."

### Key points
- Semantics and consequences of each probe
- Dependency checks only in readiness (if at all)
- Startup probe for JVM warm-up
- Graceful termination sequence

### Mistakes
- Liveness hitting the database: a DB blip restarts every pod (crash loop amplifies the outage).

### Follow-ups
- Pods restart every few minutes after a deploy: what do you check? ([[prod-pod-restarts]])

## Helm
id: k8s-helm
level: Easy
time: 5
tags: helm, charts, templating, releases, values
related: k8s-core-objects, cicd-pipelines

### Quick
Helm packages Kubernetes manifests into versioned **charts** with templates and `values.yaml`, installs them as **releases**, and supports upgrades and rollbacks (`helm upgrade --install`, `helm rollback`). Use one chart per service (or a shared library chart) with environment-specific values files.

### Explanation
Deploying one microservice to Kubernetes means several YAML files (Deployment, Service, Ingress, ConfigMap, HPA, ServiceAccount, PodDisruptionBudget), and they differ slightly per environment (replicas, resources, hostnames). Copy-pasting them for 30 services and 4 environments doesn't scale.

**Helm** is the **package manager for Kubernetes**:
- A **chart** is a package of templated manifests (`templates/`) plus default values (`values.yaml`) and metadata (`Chart.yaml`).
- **Values** customise a chart per environment: `values-dev.yaml`, `values-prod.yaml` override image tag, replicas, resources, ingress host.
- `helm install/upgrade orders ./chart -f values-prod.yaml` renders the templates (Go templating) and applies them as a **release**; Helm tracks revisions so you can `helm rollback`.
- **Dependencies**: a chart can depend on others (e.g. a Redis chart for dev).
- **Repositories / OCI registries** share charts (Bitnami charts for PostgreSQL, Kafka, etc.).

**Good practices**
- One **common chart** (library or "service" chart) reused by all microservices, so every service gets probes, resources, security context, PDB and HPA consistently.
- Keep logic in templates simple; validate with `helm lint`, `helm template` and schema files (`values.schema.json`).
- Use **checksum annotations** to restart pods when ConfigMaps change.
- Combine with **GitOps** (Argo CD, Flux) so the cluster syncs from Git instead of running `helm upgrade` from laptops.
- Alternatives: **Kustomize** (patch-based overlays without templating, built into kubectl).

### Answer
- Keep templates simple; complex logic in templates is hard to review.
- `helm template` + diff in CI to review changes; GitOps tools (Argo CD, Flux) apply charts declaratively.
- Alternatives: Kustomize overlays (no templating), CDK8s.

### How to say it in the interview
"Helm packages Kubernetes manifests as charts: templates plus default values, customised per environment with values files, installed as releases with revision history and rollback. I use a shared service chart so every microservice gets consistent probes, resources, HPA and PDB, validate with lint and schemas, restart pods on config changes with checksum annotations, and deploy through GitOps with Argo CD; Kustomize overlays are the template-free alternative."

### Key points
- Charts, values, releases
- Upgrade/rollback
- GitOps integration

### Mistakes
- Storing secrets in values files in Git.

### Follow-ups
- Helm vs Kustomize: when would you pick each?

## Horizontal Pod Autoscaler
id: k8s-hpa
level: Medium
time: 5
tags: hpa, autoscaling, keda, metrics, vpa, cluster autoscaler
related: cloud-autoscaling-lb, k8s-core-objects

### Quick
HPA scales a Deployment's replicas to hit a target metric (CPU/memory utilisation relative to **requests**, or custom/external metrics such as requests per second or Kafka lag via KEDA). The Cluster Autoscaler/Karpenter adds nodes when pods can't be scheduled; VPA tunes requests.

### Explanation
The **Horizontal Pod Autoscaler (HPA)** changes the **number of pod replicas** of a Deployment based on metrics, so capacity follows demand.

![The autoscaler adds instances when the target metric is exceeded](illus:bb-scale)

**How it works**: every ~15 seconds, the HPA reads metrics and computes
`desiredReplicas = ceil(currentReplicas × currentMetricValue / targetValue)`,
clamped between `minReplicas` and `maxReplicas`. E.g. 4 pods at 90% average CPU with a 60% target → 6 pods.

**Metrics**
- **CPU/memory utilisation** relative to the pods' **requests** (via metrics-server). **Requests must be set**, or utilisation can't be computed. CPU works for CPU-bound services; memory is a poor scaling signal for JVM apps (the heap doesn't shrink after load drops).
- **Custom metrics** (Prometheus Adapter): requests per second per pod, p95 latency, active threads.
- **External metrics**: **queue depth / Kafka consumer lag** for workers. **KEDA** makes event-driven scaling easy (scale on lag, SQS depth, cron) and can scale to zero.

**Tuning**
- `behavior` settings: scale up quickly (stabilization window 0–60 s, add pods aggressively), scale down slowly (5-minute stabilization) to avoid flapping.
- JVM **warm-up**: new pods are slow at first; use readiness/startup probes and a slightly lower target to scale earlier.
- **Cluster capacity**: new pods need nodes; pair HPA with Cluster Autoscaler or **Karpenter** to add nodes, or pods stay Pending.
- **Downstream limits**: more pods → more DB connections; set `maxReplicas` accordingly.
- **VPA** (Vertical Pod Autoscaler) adjusts requests/limits instead of replica counts; don't use both on the same CPU/memory metric.

### Answer
- HPA needs resource requests set to compute utilisation.
- For consumers, scale on lag (KEDA Kafka scaler), not CPU.
- Stabilisation windows prevent flapping; JVM warm-up means scale earlier.
- `maxReplicas` must respect downstream limits (DB connections).

### How to say it in the interview
"The HPA periodically computes desired replicas as current replicas times the ratio of the current metric to the target, within min and max. CPU utilisation relative to requests works for CPU-bound services, so requests must be set; for I/O-bound services and workers I scale on request rate or Kafka lag with KEDA. I scale up fast and down slowly, account for JVM warm-up, pair it with Cluster Autoscaler or Karpenter for nodes, and cap replicas so downstream databases aren't overwhelmed."

### Key points
- Target-based scaling on resource or custom metrics
- KEDA for event-driven scaling
- Node autoscaling layer
- Downstream limits

### Mistakes
- Using memory utilisation for JVM scaling (heap rarely shrinks).

### Follow-ups
- How do HPA and the Cluster Autoscaler interact during a spike?
