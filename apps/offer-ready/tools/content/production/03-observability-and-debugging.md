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

### Answer
- Use parameterised messages (`log.info("Order {} paid", id)`).
- MDC for request-scoped context; clear it in `finally`; propagate across async boundaries.
- Sample noisy logs; rely on metrics for counts rather than log lines.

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

### Answer
```bash
uptime; dmesg -T | tail; vmstat 1 5; mpstat -P ALL 1 3; pidstat 1 3; iostat -xz 1 3; free -m; sar -n DEV 1 3; sar -n TCP,ETCP 1 3; top
ss -s ; ss -tan state time-wait | wc -l          # connection churn
lsof -p <pid> | wc -l ; ulimit -n                 # file descriptor exhaustion
```
- This is Brendan Gregg's "Linux performance analysis in 60 seconds" sequence: memorise its order.
- USE method: for each resource check Utilisation, Saturation, Errors.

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

### Answer
- Exit code 137 → killed (often memory); 143 → SIGTERM; 1 → application error.
- Distroless images have no shell: use `docker debug` or a sidecar/ephemeral debug container.
- Clean disk: `docker system prune` (carefully, not on shared hosts during incidents).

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

### Key points
- Status → cause table
- Events and previous logs
- Endpoints for routing problems
- Ephemeral debug containers

### Mistakes
- Deleting pods to "fix" problems before collecting evidence.

### Follow-ups
- A Service returns connection refused but pods are Running: what do you check? (Readiness, endpoints, targetPort vs containerPort, network policies.)
