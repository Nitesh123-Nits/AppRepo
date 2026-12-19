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

### Answer
- `depends_on` with `condition: service_healthy` waits for health checks, not just container start.
- Named volumes persist data between runs.
- For tests prefer Testcontainers (lifecycle per test run, isolated).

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

### Answer
- Controllers reconcile desired state continuously (self-healing): a deleted pod is recreated.
- Other workloads: **StatefulSet** (stable identities and volumes: databases, Kafka), **DaemonSet** (one per node: log agents), **Job/CronJob** (batch).
- Resources: `requests` (scheduling guarantee) and `limits` (cgroup caps; memory limit breach → OOMKilled; CPU limit → throttling).
- Namespaces, labels and selectors organise and connect everything.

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

### Answer
- kube-proxy (iptables/IPVS) or eBPF dataplanes (Cilium) implement Service load balancing at L4, so long-lived HTTP/2/gRPC connections stick to one pod.
- Only **Ready** pods are added to Service endpoints (readiness probe matters).
- Gateway API is the successor to Ingress with richer routing and role separation.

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

### Answer
- Env vars don't update in running pods; mounted files do (with delay), but apps must reload them.
- Roll pods on config change via a checksum annotation in the pod template (Helm pattern).
- Spring: `spring.config.import=optional:configtree:/etc/config/`.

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

### Answer
```yaml
startupProbe:   { httpGet: { path: /actuator/health/liveness, port: 8081 }, periodSeconds: 5, failureThreshold: 30 }
livenessProbe:  { httpGet: { path: /actuator/health/liveness, port: 8081 }, periodSeconds: 10, failureThreshold: 3 }
readinessProbe: { httpGet: { path: /actuator/health/readiness, port: 8081 }, periodSeconds: 5, failureThreshold: 3 }
lifecycle:      { preStop: { exec: { command: ["sh", "-c", "sleep 10"] } } }   # let endpoints update before SIGTERM handling
```
- Graceful shutdown: on SIGTERM, Spring Boot (`server.shutdown=graceful`) stops accepting new requests and finishes in-flight ones within `terminationGracePeriodSeconds`.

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

### Answer
- Keep templates simple; complex logic in templates is hard to review.
- `helm template` + diff in CI to review changes; GitOps tools (Argo CD, Flux) apply charts declaratively.
- Alternatives: Kustomize overlays (no templating), CDK8s.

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

### Answer
- HPA needs resource requests set to compute utilisation.
- For consumers, scale on lag (KEDA Kafka scaler), not CPU.
- Stabilisation windows prevent flapping; JVM warm-up means scale earlier.
- `maxReplicas` must respect downstream limits (DB connections).

### Key points
- Target-based scaling on resource or custom metrics
- KEDA for event-driven scaling
- Node autoscaling layer
- Downstream limits

### Mistakes
- Using memory utilisation for JVM scaling (heap rarely shrinks).

### Follow-ups
- How do HPA and the Cluster Autoscaler interact during a spike?
