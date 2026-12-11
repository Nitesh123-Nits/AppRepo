---
id: observability
title: Observability — Logs, Metrics, Traces and SLOs
summary: The three pillars, correlation ids, RED/USE/golden signals, OpenTelemetry in Spring Boot, SLIs/SLOs and alerting.
---
With dozens of services, "it's slow" could mean any hop. Observability is the ability to answer **new questions about production behaviour from the telemetry you emit**, without shipping new code.

## The three pillars

| Signal | Answers | Tools |
|---|---|---|
| **Metrics** | Is something wrong? How much, since when? (cheap, aggregated numbers) | Micrometer → Prometheus → Grafana; CloudWatch; Datadog |
| **Logs** | What exactly happened in this request? (detailed events) | Structured JSON logs → Loki / ELK / OpenSearch |
| **Traces** | Where did the time go across services? (causal path of one request) | OpenTelemetry → Tempo / Jaeger / Zipkin |

Plus **profiles** (continuous profiling: CPU/allocations — Pyroscope, async-profiler) as the "fourth pillar".

```mermaid
flowchart TB
  S1[Spring services + OTel agent / Micrometer] --> COL[OpenTelemetry Collector]
  COL --> PROM[(Prometheus / Mimir: metrics)]
  COL --> LOKI[(Loki: logs)]
  COL --> TEMPO[(Tempo: traces)]
  PROM --> G[Grafana dashboards + alerts]
  LOKI --> G
  TEMPO --> G
  G --> PD[On-call: PagerDuty / Opsgenie]
```

## What to measure

- **RED** (per service/endpoint): **R**ate, **E**rrors, **D**uration (latency histograms → p50/p95/p99).
- **USE** (per resource: CPU, memory, disk, pools): **U**tilisation, **S**aturation, **E**rrors.
- **Four golden signals** (Google SRE): latency, traffic, errors, saturation.
- **Business metrics:** orders/min, payment success rate, sign-ups — often the first to reveal an incident.
- JVM: heap after GC, GC pause time, thread pool queue depth, connection pool usage (Hikari active/pending).

> [!WARN] Use **histograms** for latency, not averages — averages hide tail latency. And avoid high-cardinality labels (user id, order id) on metrics; put those in logs/traces.

## Correlation: tie the signals together

- Propagate **W3C Trace Context** (`traceparent` header) across HTTP, gRPC and Kafka message headers.
- Put `traceId`/`spanId` in every log line (MDC) so you can jump from a log to its trace and back.
- Exemplars link a latency spike on a metric to an example trace.

```yaml
# Spring Boot 3: Micrometer Tracing + OTLP export
management:
  tracing:
    sampling.probability: 0.1          # head sampling 10%; use tail sampling in the collector for errors/slow traces
  otlp:
    tracing.endpoint: http://otel-collector:4318/v1/traces
  endpoints.web.exposure.include: health,info,prometheus
logging:
  pattern:
    level: "%5p [${spring.application.name:},%X{traceId:-},%X{spanId:-}]"
```

## SLIs, SLOs and error budgets

- **SLI** (indicator): a measured ratio, e.g. "fraction of checkout requests answered successfully in < 500 ms".
- **SLO** (objective): target for the SLI over a window, e.g. 99.9% over 30 days.
- **Error budget** = 1 − SLO (0.1% ≈ 43 minutes/month). Burn it on releases and experiments; if it's exhausted, freeze risky changes and invest in reliability.
- **SLA:** contractual promise to customers, looser than the internal SLO.

## Alerting

- Alert on **symptoms users feel** (SLO burn rate, error rate, latency), not on every cause (CPU 80%).
- **Multi-window burn-rate alerts** (e.g. fast burn over 1 h and 5 min) catch both sudden and slow degradations with few false pages.
- Every page must be **actionable** and link to a runbook and a dashboard.

## Structured logging basics

- JSON logs with consistent fields: timestamp, level, service, traceId, userId (if allowed), event name, key ids.
- Log **events**, not prose; no secrets or full PII; sample noisy debug logs.
- Centralise and set retention by value (debug 3 days, audit years in cheaper storage).
