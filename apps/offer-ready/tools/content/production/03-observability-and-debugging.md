title: Observability and Debugging Toolkit
blurb: Logs, metrics and traces with Micrometer and OpenTelemetry, the Grafana stack, JVM diagnostics, and Linux, Docker and Kubernetes commands.
group: Toolkit

## Observability with Micrometer, OpenTelemetry, Prometheus and Grafana
id: observability-micrometer-otel
level: Medium
time: 10
tags: observability, micrometer, opentelemetry, prometheus, grafana, loki, tempo, actuator
related: distributed-tracing, spring-actuator-health, hld-observability

### Quick
In Spring Boot 3: **Micrometer** for metrics (exposed at `/actuator/prometheus`, scraped by **Prometheus**), **Micrometer Tracing** with an OpenTelemetry bridge for traces (exported via OTLP to **Tempo**/Jaeger), structured logs with trace IDs shipped to **Loki**/OpenSearch, and **Grafana** dashboards linking all three (exemplars: metric → trace; trace → logs).

### Explanation
These tools form a standard, vendor-neutral observability stack for Spring Boot:

![The telemetry pipeline for Spring Boot services](illus:bb-observability)

- **Micrometer** is Spring Boot's instrumentation facade (like SLF4J for metrics and tracing). Spring Boot auto-instruments HTTP server/client requests, JVM (memory, GC, threads), HikariCP, Kafka, caches, executors, and you add business metrics (`Counter`, `Timer`, `DistributionSummary`, `@Observed`). The **Observation API** produces both metrics and traces from one instrumentation point.
- **OpenTelemetry (OTel)** is the open standard for telemetry: APIs/SDKs, the **OTLP** protocol, semantic conventions, and the **Collector** (receives, processes, samples and exports telemetry). Micrometer Tracing has an OTel bridge, or you use the OTel Java agent.
- **Prometheus** scrapes metrics from `/actuator/prometheus` and stores them as time series; **PromQL** queries them (rates, percentiles via histograms); **Alertmanager** routes alerts.
- **Grafana** visualises metrics (Prometheus/Mimir), logs (**Loki**) and traces (**Tempo**), linking them: from a latency spike on a dashboard, jump via **exemplars** to an example trace, then to the logs with the same trace id.

**Typical setup**: Spring Boot app → Micrometer → Prometheus scrape (metrics) + OTLP export of traces (and logs) to an OTel Collector → Tempo/Jaeger, Loki → Grafana dashboards and alerts on SLOs.

**Good practices**
- Use **histograms** for latency so you can compute p95/p99 across instances; never average percentiles.
- Keep **metric label cardinality low** (no user ids, order ids, full URLs in tags; use route templates).
- Standard tags (service, environment, version, region) on everything.
- **RED** dashboards per service (rate, errors, duration) and **USE** for resources; business metrics (orders/min, payment success rate).
- Trace id in log lines (MDC) for correlation.

### Answer
```yaml
management:
  endpoints.web.exposure.include: health,info,prometheus
  metrics.distribution.percentiles-histogram.http.server.requests: true
  tracing.sampling.probability: 0.1
  otlp.tracing.endpoint: http://otel-collector:4318/v1/traces
logging.pattern.level: "%5p [${spring.application.name},%X{traceId:-},%X{spanId:-}]"
```
- Custom metrics: `Counter`, `Timer`, `DistributionSummary`, `@Observed`; keep label cardinality bounded (no user IDs).
- The OpenTelemetry Collector receives, processes (batching, sampling, redaction) and exports telemetry to backends.
- Signals: RED per endpoint, JVM (heap, GC, threads), pools (Hikari, executors), Kafka lag, business KPIs.

### How to say it in the interview
"Micrometer is Spring Boot's instrumentation facade, auto-instrumenting HTTP, JVM, Hikari and Kafka and letting me add business metrics and observations; OpenTelemetry provides the standard protocol, collector and tracing; Prometheus scrapes and stores metrics for PromQL and alerting; Grafana ties metrics, Loki logs and Tempo traces together through trace ids and exemplars. I use histograms for latency percentiles, keep label cardinality low, build RED dashboards and SLO alerts, and put trace ids in logs."

### Key points
- Three pillars and their Spring Boot wiring
- Collector role
- Cardinality discipline
- Correlation via trace IDs and exemplars

### Mistakes
- Labels like `userId` or full URLs in metrics (cardinality explosion).

### Follow-ups
- Design the dashboard you'd want during an incident for one service.

## Logging best practices
id: logging-best-practices
level: Easy
time: 6
tags: logging, structured logging, mdc, log levels, pii
related: observability-micrometer-otel, lld-logging-framework

### Quick
Log structured JSON to stdout with timestamp, level, service, environment, trace/span IDs and meaningful context (order ID, tenant), at the right level (ERROR for actionable failures, WARN for degraded behaviour, INFO for business events, DEBUG off in production). Never log secrets or sensitive PII; log exceptions once with stack traces at the boundary.

### Explanation
Logs are your evidence during incidents, but bad logs are noisy, expensive and can leak data.

**Practices that matter**
- **Structured logs (JSON)** with consistent fields: timestamp, level, service, environment, version, **trace id / span id**, request id, user/tenant id (if allowed), event name, error code. Machine-parseable logs make searching in Loki/ELK fast and reliable. Spring Boot 3.4+ supports structured logging formats natively.
- **Log events, not noise**: meaningful business events (order placed, payment failed with reason), errors with context, state transitions. Avoid logging every method entry or large payloads.
- **Right levels**: ERROR = needs attention (unexpected failure), WARN = something odd but handled, INFO = significant business/lifecycle events, DEBUG = diagnostics (off in production by default, enable per logger temporarily via Actuator `/loggers`).
- **Log exceptions once**, where they're handled, with the stack trace and context; don't log-and-rethrow at every layer.
- **Never log secrets or sensitive data**: passwords, tokens, full card numbers, OTPs, personal data; use masking utilities and review logging in code review.
- **Correlation**: MDC with trace id so a request's logs can be found across services.
- **Write to stdout** in containers; let the platform ship logs (Fluent Bit/OTel Collector). Avoid local log files filling disks.
- **Asynchronous appenders** for high-volume services so logging doesn't block request threads.
- **Parameterised messages** (`log.info("order {} placed", id)`) to avoid string building when disabled.
- **Retention and cost**: sample or drop repetitive logs, set retention per log type (audit logs longer, debug shorter).

### Answer
- Use parameterised messages (`log.info("Order {} paid", id)`).
- MDC for request-scoped context; clear it in `finally`; propagate across async boundaries.
- Sample noisy logs; rely on metrics for counts rather than log lines.

### How to say it in the interview
"I log structured JSON to stdout with consistent fields including service, version and trace id, so logs correlate with traces. I log meaningful events and handled errors once with context, use levels consistently with DEBUG off by default but switchable at runtime, never log secrets or personal data, use parameterised and asynchronous logging for performance, and manage volume and cost with sampling and retention policies."

### Key points
- Structured, correlated, leveled
- No secrets/PII
- Log once at the boundary

### Mistakes
- Logging the same exception at every layer.

### Follow-ups
- How would you find all logs for one user's failed checkout across 6 services? (Trace ID / correlation ID search.)

## JVM metrics, heap dumps, thread dumps, GC logs and JFR in production
id: jvm-diagnostics-production
level: Medium
time: 8
tags: jvm metrics, heap dump, thread dump, gc logs, jfr, async-profiler
related: heap-thread-dumps-jfr, thread-dumps-analysis, gc-logs

### Quick
Always-on: JVM metrics via Micrometer (heap/non-heap, GC pauses, threads, classes), GC logs to a rotated file, heap dump on OOM to a persistent volume, and low-overhead continuous JFR (or async-profiler). On demand: `jcmd` for thread dumps, heap info, class histograms, JFR recordings and native memory.

### Explanation
A production JVM should be **diagnosable without redeploying**. Prepare the tools before you need them:

**Always on**
- **JVM metrics** via Micrometer/Prometheus: heap and non-heap usage per pool, **heap after GC**, GC pause time and count, allocation rate, threads (live, daemon, by state), classes loaded, CPU (process and system), file descriptors, Hikari pool metrics.
- **GC logs** with rotation (`-Xlog:gc*:file=…:time,uptime:filecount=5,filesize=20m`).
- **Startup flags** for evidence on failure: `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps` (a mounted volume with space), `-XX:+ExitOnOutOfMemoryError`, `-XX:ErrorFile` for crash logs.
- **JFR** continuously in a low-overhead mode (`-XX:StartFlightRecording=…maxage=1h`) so you can dump the last hour after an incident.

**On demand** (with `jcmd <pid> …` inside the container, or via Actuator/kubectl exec)
- `Thread.print`: thread dumps (take several, a few seconds apart).
- `GC.heap_dump`: heap dump (pauses the JVM; large; contains sensitive data; take from a pod removed from traffic if possible).
- `JFR.start`/`JFR.dump`: profiling recordings for CPU, allocations, locks, I/O.
- `VM.native_memory summary`: native memory breakdown (needs NMT enabled).
- `GC.class_histogram`: quick object counts without a full dump.
- **async-profiler** for CPU/allocation flame graphs.

**Analysis tools**: Eclipse MAT (heap dumps), JDK Mission Control (JFR), GCeasy/GCViewer (GC logs), fastThread (thread dumps).

**Operational tips**: ensure the container image includes `jcmd` (JDK tools) or use ephemeral debug containers; secure dumps (they contain secrets/PII), delete after analysis.

### Answer
```bash
jcmd <pid> help                                     # what's available
jcmd <pid> Thread.print                             # thread dump
jcmd <pid> GC.heap_info ; jcmd <pid> GC.class_histogram
jcmd <pid> GC.heap_dump /dumps/app.hprof
jcmd <pid> JFR.start name=prof duration=120s filename=/dumps/prof.jfr settings=profile
jcmd <pid> VM.native_memory summary
```
- JVM flags baseline: `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps -Xlog:gc*:file=/logs/gc.log:time,uptime:filecount=5,filesize=20m -XX:MaxRAMPercentage=75`.
- Analyse: JDK Mission Control (JFR), Eclipse MAT (heap), fastThread (threads), GCeasy (GC logs).

### How to say it in the interview
"I keep JVM metrics, rotated GC logs and continuous low-overhead JFR always on, with heap dump and exit on OOM configured to a writable volume. During incidents I use jcmd for repeated thread dumps, class histograms, heap dumps, JFR recordings and native memory tracking, plus async-profiler for flame graphs, and analyse them in MAT, Mission Control and GC log tools, treating dumps as sensitive data."

### Key points
- Always-on vs on-demand diagnostics
- jcmd as the Swiss-army knife
- Baseline flags
- Analysis tools

### Mistakes
- No heap dump path on a persistent volume, so the evidence disappears with the pod.

### Follow-ups
- How do you profile a production service safely? (JFR at ~1% overhead, sample a subset of pods.)

## Linux troubleshooting commands for backend engineers
id: linux-troubleshooting
level: Medium
time: 8
tags: linux, top, vmstat, iostat, ss, lsof, strace, journalctl
related: prod-high-cpu, prod-disk-space-exhaustion, prod-network-latency

### Quick
Know the first-minute toolkit: `uptime` (load), `top`/`htop` (CPU, memory per process/thread), `vmstat 1` (run queue, swap, CPU split), `iostat -x 1` (disk utilisation, await), `free -m`, `df -h`/`du`, `ss -tanp` (connections and states), `lsof -p` (open files/sockets), `dmesg -T` (kernel: OOM kills), `journalctl -u`, `strace -p` (syscalls), `tcpdump` (packets).

### Explanation
When a service misbehaves, a handful of Linux commands quickly tell you whether the problem is CPU, memory, disk, network or the process itself.

| Question | Commands |
|---|---|
| Is the machine overloaded? | `uptime` (load average vs CPU count), `top`/`htop`, `vmstat 1` (run queue, swap, CPU wait), `mpstat -P ALL 1` |
| Which process/thread uses CPU? | `top -H -p <pid>` (threads), `pidstat -t -p <pid> 1`, `perf top` |
| Memory? | `free -m`, `ps aux --sort=-rss \| head`, `cat /proc/<pid>/status` (VmRSS), `dmesg -T \| grep -i -E "oom\|killed"` (kernel OOM killer) |
| Disk space and I/O? | `df -h`, `du -sh /var/log/* \| sort -h`, `iostat -xz 1` (utilisation, await), `lsof +L1` (deleted files still open) |
| Network? | `ss -tanp` (connections and states, e.g. many `TIME_WAIT`/`CLOSE_WAIT`), `ss -s`, `netstat -s` (retransmits), `curl -v -w` (timing breakdown), `dig`, `nslookup`, `mtr`, `tcpdump -i any port 443` |
| Files and limits? | `lsof -p <pid> \| wc -l`, `ulimit -n`, `cat /proc/<pid>/limits` ("Too many open files") |
| Logs and services? | `journalctl -u <service> --since "10 min ago"`, `tail -f`, `grep -c ERROR` |
| What is the process doing? | `strace -p <pid> -f -e trace=network` (careful in prod), `jcmd` for JVMs |

**USE method** (Brendan Gregg): for each resource (CPU, memory, disk, network), check **U**tilisation, **S**aturation (queues, waits) and **E**rrors. It gives a systematic first pass instead of guessing.

**Examples**: many `CLOSE_WAIT` connections → the app doesn't close sockets (leak); high `%wa` in `vmstat` → I/O bound; load average 40 on 8 cores with low CPU → processes stuck in uninterruptible I/O; `dmesg` shows "Killed process 1234 (java)" → kernel OOM killer.

### Answer
```bash
uptime; dmesg -T | tail; vmstat 1 5; mpstat -P ALL 1 3; pidstat 1 3; iostat -xz 1 3; free -m; sar -n DEV 1 3; sar -n TCP,ETCP 1 3; top
ss -s ; ss -tan state time-wait | wc -l          # connection churn
lsof -p <pid> | wc -l ; ulimit -n                 # file descriptor exhaustion
```
- This is Brendan Gregg's "Linux performance analysis in 60 seconds" sequence: memorise its order.
- USE method: for each resource check Utilisation, Saturation, Errors.

### How to say it in the interview
"I start with the USE method per resource: uptime, top or vmstat for CPU load and saturation, top -H for hot threads, free and dmesg for memory and OOM kills, df, du, iostat and lsof +L1 for disk, ss, curl timing, dig and tcpdump for network, and ulimit and /proc limits for file descriptors. For JVMs I pair that with jcmd thread dumps. For example, many CLOSE_WAIT sockets point to connections the application isn't closing."

### Key points
- 60-second checklist
- USE method
- Connections and file descriptors

### Mistakes
- Jumping into application code before checking whether the host is saturated.

### Follow-ups
- What does a high load average with low CPU usage mean? (Threads blocked on I/O: uninterruptible sleep.)

## Docker troubleshooting
id: docker-troubleshooting
level: Easy
time: 5
tags: docker, troubleshooting, logs, exec, inspect
related: docker-basics, prod-application-crashing

### Quick
`docker ps -a` (status, exit codes), `docker logs --tail 200 -f <c>`, `docker inspect <c>` (config, env, mounts, `OOMKilled`, health), `docker exec -it <c> sh`, `docker stats` (live CPU/memory), `docker events`, `docker system df` (disk usage by images/volumes).

### Explanation
Common Docker problems and how to investigate them:

**Container exits immediately or keeps restarting**
- `docker ps -a` (status and exit code), `docker logs <container>` (including previous output), `docker inspect <container>` (`State.ExitCode`, `OOMKilled`, `Error`).
- Exit **137** = killed by SIGKILL (often OOM: check `docker inspect` → `OOMKilled: true`, `docker stats` for memory); **143** = SIGTERM; **1** = application error; **126/127** = command not executable/not found (wrong entrypoint, missing binary, Windows line endings in scripts).

**Can't connect to the app**
- Port mapping (`-p 8080:8080`), app listening on `localhost` inside the container instead of `0.0.0.0`, wrong network (containers reach each other by service/container name only on the same user-defined network), firewall/security groups.
- `docker exec -it <c> sh` then `curl localhost:8080`, `docker network inspect`, `docker port`.

**Build problems**
- Slow builds: dependency layer invalidated by copying source before `pom.xml` (reorder for caching), large build context (`.dockerignore`).
- Huge images: build tools in the runtime image (use multi-stage), unnecessary files.
- Platform mismatch: building on ARM (Apple Silicon) for AMD64 servers → `exec format error`; use `docker buildx --platform linux/amd64`.

**Resource and host issues**
- `docker stats` (CPU/memory per container), `docker system df` and `docker system prune` (disk used by images, volumes, build cache).
- Permission errors with volumes (container runs as non-root user, host directory owned by root).
- Time zone or locale differences, missing CA certificates for outbound HTTPS in slim images.

**JVM-specific**: ensure container-aware memory flags (`MaxRAMPercentage`), and include `jcmd` (or use a debug image) to take dumps.

### Answer
- Exit code 137 → killed (often memory); 143 → SIGTERM; 1 → application error.
- Distroless images have no shell: use `docker debug` or a sidecar/ephemeral debug container.
- Clean disk: `docker system prune` (carefully, not on shared hosts during incidents).

### How to say it in the interview
"I check docker ps -a and docker inspect for the exit code and OOMKilled flag, read docker logs, and exec into the container to test the app locally. Exit 137 usually means OOM or SIGKILL, 1 an application error, 127 a wrong command. For connectivity I check port mappings, that the app binds to 0.0.0.0, and the Docker network. For builds I fix layer ordering, .dockerignore, multi-stage images and platform mismatches, and use docker stats and system df for resource and disk issues."

### Key points
- Status, logs, inspect, exec, stats
- Exit codes
- Debugging minimal images

### Mistakes
- Debugging by rebuilding images with extra tools under pressure.

### Follow-ups
- Container works locally but not in the cluster: what differs? (Env vars, secrets, network policies, resource limits, architecture of the image.)

## Kubernetes troubleshooting
id: k8s-troubleshooting
level: Medium
time: 8
tags: kubernetes, kubectl, troubleshooting, events, describe, debug
related: prod-pod-restarts, prod-k8s-oomkilled, k8s-probes

### Quick
Work outside-in: `kubectl get pods -o wide` (status, restarts, node), `kubectl describe pod` (events: scheduling, image pulls, probes, OOM), `kubectl logs [--previous]`, `kubectl get events --sort-by=.lastTimestamp`, `kubectl top`, Services/endpoints (`kubectl get endpoints`), and `kubectl debug` for ephemeral debug containers.

### Explanation
Kubernetes problems follow a predictable path: **object status → events → logs → resources → networking**.

**Pod not starting**
- `kubectl get pods` → status: `Pending` (no node fits: insufficient CPU/memory, node selectors/taints, PVC not bound), `ImagePullBackOff` (wrong image/tag, registry auth), `CrashLoopBackOff` (app crashes), `CreateContainerConfigError` (missing ConfigMap/Secret key).
- `kubectl describe pod <p>` (events at the bottom explain most problems), `kubectl get events --sort-by=.lastTimestamp`.
- `kubectl logs <p> [-c container] --previous` for crashed containers.

**Pod running but not working**
- Readiness failing → not in Service endpoints: `kubectl get endpoints <svc>` / `kubectl get endpointslices`.
- Service selector doesn't match pod labels; wrong `targetPort`.
- Test from inside the cluster: `kubectl exec -it <p> -- curl http://svc:8080/actuator/health`, or an ephemeral debug pod (`kubectl debug`, netshoot image).
- DNS: `nslookup <svc>.<ns>.svc.cluster.local`; CoreDNS health.
- NetworkPolicies blocking traffic; Ingress rules/hosts/paths and controller logs.

**Resources and restarts**
- `kubectl top pod/node`, `describe` for `OOMKilled`, CPU **throttling** (container hitting CPU limit → latency), node pressure evictions.
- HPA status: `kubectl describe hpa` (metrics unavailable?).

**Deployments**
- `kubectl rollout status/history/undo deployment/<d>`; check maxUnavailable/maxSurge, PodDisruptionBudgets blocking drains.

**Configuration**
- `kubectl get configmap/secret -o yaml` (careful with secrets), environment in the pod (`kubectl exec … env`), mounted files.

**A quick example**: a new service returns 503 through the Ingress. `kubectl get endpoints orders` is empty → readiness failing. `describe pod` shows the readiness probe hitting `/health` on port 8081, but the app serves Actuator on 8080 at `/actuator/health/readiness`. Fix the probe; endpoints populate; 503s stop.

### Answer
| Status | Usual cause |
|---|---|
| Pending | insufficient resources, node selectors/taints, PVC not bound |
| ImagePullBackOff | wrong tag, registry auth |
| CrashLoopBackOff | app exits at startup, liveness kills |
| Running but not Ready | readiness failing |
| OOMKilled | memory limit |
| Evicted | node pressure (disk/memory) |

```bash
kubectl get endpoints orders -n orders          # empty → no ready pods behind the Service
kubectl debug -it <pod> --image=busybox --target=app
kubectl auth can-i list secrets --as=system:serviceaccount:orders:default -n orders
```

### How to say it in the interview
"I go from status to events to logs: kubectl get pods for the state, describe for events like scheduling failures, image pull errors or probe failures, and logs with --previous for crashes. If pods run but traffic fails, I check readiness, endpoints, Service selectors and target ports, test from inside the cluster with exec or a debug pod, verify DNS, NetworkPolicies and Ingress rules. For performance I check kubectl top, OOMKilled and CPU throttling, and for releases rollout status and undo."

### Key points
- Status → cause table
- Events and previous logs
- Endpoints for routing problems
- Ephemeral debug containers

### Mistakes
- Deleting pods to "fix" problems before collecting evidence.

### Follow-ups
- A Service returns connection refused but pods are Running: what do you check? (Readiness, endpoints, targetPort vs containerPort, network policies.)
