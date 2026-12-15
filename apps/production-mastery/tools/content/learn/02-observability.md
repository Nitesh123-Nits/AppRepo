---
id: observability
title: Observability Masterclass
blurb: Metrics, PromQL, logs, traces and the ten dashboards every service should have.
icon: pulse
order: 2
---

Observability is the ability to ask new questions about a running system without shipping new code. You need three signals that point at each other: **metrics** say *that* something is wrong, **traces** say *where*, **logs** say *why*.

## The three signals and how they connect

| Signal | Best at | Weak at | Join key |
|---|---|---|---|
| Metrics | Trends, alerting, capacity, SLOs | Single-request detail | Labels (service, pod, route) |
| Traces | Where time goes across services | Aggregate trends | Trace ID |
| Logs | Exact error and context | Cost at volume | Trace ID, request ID |

> [!TIP] Put the trace ID in every log line (MDC in Java). It is the single cheapest change that makes an incident faster.

## The four golden signals

Measure these for every service, per endpoint where it matters.

1. **Latency**: p50, p95, p99 of successful and failed requests separately.
2. **Traffic**: requests per second.
3. **Errors**: share of failing requests, including slow-but-successful ones if they break the SLO.
4. **Saturation**: how full the scarcest resource is: threads, connections, CPU, memory, queue depth.

For resources use **USE** (Utilisation, Saturation, Errors). For request-driven services use **RED** (Rate, Errors, Duration).

## Metrics: what to emit from a Spring Boot service

With Micrometer and Actuator you get most of this for free:

```text
http_server_requests_seconds_*       latency histogram by uri, method, status
jvm_memory_used_bytes / max          heap and non-heap
jvm_gc_pause_seconds_*               GC pauses
jvm_threads_live_threads             thread count
hikaricp_connections_active/pending  connection pool
tomcat_threads_busy_threads          request threads
process_cpu_usage, system_cpu_usage  CPU
```

Add business metrics too: orders created per minute, payment failures by reason, queue depth. They tell you the impact before users do.

> [!WARN] Never label metrics with unbounded values (user ID, request ID, full URL). High cardinality is the top cause of Prometheus outages.

## PromQL you will use constantly

```text
# Request rate per service
sum by (service) (rate(http_server_requests_seconds_count[5m]))

# Error ratio
sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m]))
  / sum(rate(http_server_requests_seconds_count[5m]))

# p99 latency per route
histogram_quantile(0.99,
  sum by (le, uri) (rate(http_server_requests_seconds_bucket[5m])))

# Heap after GC pressure
jvm_memory_used_bytes{area="heap"} / jvm_memory_max_bytes{area="heap"}

# Share of time spent in GC
sum(rate(jvm_gc_pause_seconds_sum[5m]))

# Connection pool saturation
hikaricp_connections_active / hikaricp_connections_max

# Pods restarting
increase(kube_pod_container_status_restarts_total[30m]) > 0

# Kafka consumer lag
sum by (consumergroup, topic) (kafka_consumergroup_lag)

# CPU throttling
sum by (pod) (rate(container_cpu_cfs_throttled_periods_total[5m]))
  / sum by (pod) (rate(container_cpu_cfs_periods_total[5m]))
```

### PromQL pitfalls

- `rate()` needs a counter and a window of at least 4 scrape intervals.
- Aggregate buckets with `sum by (le, ...)` before `histogram_quantile`. Never average percentiles.
- Use `increase()` for "how many in this period", `rate()` for "per second".
- A flat line of zero is not the same as "no data". Check `up` and `absent()`.

## Logging that helps during an incident

**Structure** logs as JSON with these fields: timestamp, level, service, version, traceId, spanId, request ID, user or tenant (hashed), message, exception.

| Do | Avoid |
|---|---|
| One log per meaningful event with context | Logging inside tight loops |
| Log the decision and the reason | Logging secrets, tokens, card data |
| Stable error codes and messages | Free-form messages that change often |
| Sample noisy debug logs | Leaving DEBUG on in production |

### LogQL (Loki) examples

```text
# Errors for a service, excluding noise
{app="orders"} |= "ERROR" != "HealthCheck"

# Parse JSON and filter by field
{app="orders"} | json | level="ERROR" | line_format "{{.traceId}} {{.message}}"

# Error rate per app
sum by (app) (rate({namespace="prod"} |= "Exception" [5m]))

# Slow requests from structured logs
{app="orders"} | json | duration_ms > 2000
```

### Elasticsearch / Kibana (KQL)

```text
level:ERROR and service.name:"orders" and message:"Connection is not available"
trace.id:"4bf92f3577b34da6a3ce929d0e0e4736"
http.response.status_code >= 500 and not url.path:"/health"
```

## Distributed tracing

A trace is a tree of spans. Read it from the top:

1. Find the **longest span** on the critical path.
2. Compare **client span vs server span** durations. The difference is network, queueing or connection pool wait.
3. Look for **gaps** between sibling spans (serial work that could be parallel).
4. Check **span attributes** for the DB statement, status code and error flags.

> [!TIP] Always sample errors and slow traces at 100% (tail-based sampling), and sample the rest at a low rate.

### OpenTelemetry in a Java service

```text
java -javaagent:opentelemetry-javaagent.jar \
  -Dotel.service.name=orders \
  -Dotel.exporter.otlp.endpoint=http://otel-collector:4317 \
  -Dotel.traces.sampler=parentbased_traceidratio \
  -Dotel.traces.sampler.arg=0.1 \
  -jar app.jar
```

## The ten dashboards

Build these once as templates. Each lists the panels and starting thresholds. Tune thresholds to your SLOs.

### 1. Service overview (RED)

| Panel | Query idea | Alert threshold |
|---|---|---|
| Request rate | `sum(rate(http_server_requests_seconds_count[5m]))` | Drop of 50% vs last week |
| Error ratio | 5xx / total | >1% for 5 minutes |
| p50/p95/p99 latency | `histogram_quantile` | p99 above SLO for 10 minutes |
| Saturation summary | threads, pool, CPU | any above 80% |

### 2. JVM

Heap used vs max, heap after GC, GC pause p99 and time share, allocation rate, live threads, loaded classes, Metaspace, direct buffers. Alert on heap-after-GC above 80% and GC time share above 5%.

### 3. Database

Connections by state, active sessions vs vCPU, query latency p99 per statement, lock waits, replication lag, cache hit ratio, disk IO. Alert on active sessions above vCPU count for 5 minutes and replication lag above your staleness budget.

### 4. Connection pools

Active, idle, pending, acquire time, usage time per connection. Alert when pending is above 0 for 1 minute.

### 5. Kafka

Consumer lag per partition, lag growth rate, produce vs consume rate, rebalance rate, under-replicated partitions, request latency. Alert on lag growth for 10 minutes and under-replicated partitions above 0.

### 6. Redis

Hit ratio, ops/sec, latency, memory vs max, evictions, connected clients, slow log count. Alert on hit ratio drop of 10 points and memory above 75%.

### 7. Kubernetes workload

Pod restarts, readiness, CPU vs request and limit, throttling, memory working set vs limit, OOMKilled, Pending pods, HPA current vs desired. Alert on restarts and any OOMKilled.

### 8. Nodes and infrastructure

CPU, memory available, disk and inodes, network errors, conntrack usage, node conditions. Alert on disk above 80% and node NotReady.

### 9. Dependencies and external calls

Per downstream: request rate, error ratio, p99, timeout count, circuit breaker state, retries. Alert on breaker open and timeout rate.

### 10. Business and SLO

Orders or payments per minute, success rate, SLO error budget remaining, burn rate. Alert on fast burn (14.4x over 1h) and slow burn (6x over 6h).

## Alerting principles

- Alert on **symptoms users feel** (errors, latency, SLO burn). Use causes (CPU, disk) for dashboards and warnings.
- Every page needs a **runbook link** and an owner.
- Use **multi-window burn-rate alerts** for SLOs to avoid flapping.
- If an alert fires and nobody acts, **delete or fix it**.

## Debugging with all three signals

1. Alert fires on error ratio.
2. Dashboard: which route and which pod? Is it all or a slice?
3. Trace: open a failing trace, find the failing or slowest span.
4. Logs: search by trace ID for the exception and context.
5. Metrics again: confirm the resource or dependency saturation that explains it.
6. Mitigate, verify on the same dashboard, then write the timeline.
