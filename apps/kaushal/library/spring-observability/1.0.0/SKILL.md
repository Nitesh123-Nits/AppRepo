---
name: spring-observability
description: "Adds metrics, distributed tracing, health probes, SLOs and alerts to Spring Boot services with Actuator, Micrometer and OpenTelemetry. Use when instrumenting a service, adding custom metrics or spans, designing dashboards or alerts, or connecting traces across HTTP and Kafka."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Spring Boot Observability

## Purpose

Let the on-call engineer see a problem before customers report it, and find the failing part within minutes.

## Scope

Covers metrics, traces, probes and alerts. Log content is in structured-logging.

## When to use

- Taking a service to production.
- An incident took long because nobody could see what was slow.

## When not to use

- Business analytics. Use events in a data store.

## Prerequisites

- Spring Boot 3.5 or 4.x, a Prometheus-compatible store and a trace backend that accepts OTLP.

## Core principles

- Measure what users feel first: rate, errors and duration for each endpoint.
- Alert on symptoms, and use causes for diagnosis.
- Labels are for groups, never for individuals.

## Mandatory engineering rules

1. Expose `health` and `prometheus` only, on a management port that is not public.
2. Separate liveness from readiness. Liveness must not check the database, or one database problem restarts every instance.
3. Publish histograms for request durations (`percentiles-histogram`), so that percentiles can be aggregated over instances.
4. Never use a user id, order id, email or raw URL as a metric label. Each new value creates a new time series.
5. Count business outcomes by reason: `payments.completed{result="declined"}`.
6. Instrument each remote dependency with its own timer and error count.
7. Propagate W3C `traceparent` over HTTP and messaging, and let Micrometer Tracing put the trace id in the logs.
8. Build HTTP clients from the auto-configured builders. A client you create by hand carries no trace context.
9. Define an SLO per critical journey, and alert on how fast the error budget burns, not on single errors.
10. Give every alert an owner, a severity and a runbook link.
11. Watch saturation: connection pool pending, executor queue, Kafka lag and heap after GC.

## Recommended implementation patterns

- Use `@Observed` or the `Observation` API to get a metric and a span from one piece of code.
- Sample traces at a low rate in production, and keep all errors with tail sampling in the collector.
- Exemplars link a slow histogram bucket to one trace.
- Dashboard order: the journey at the top, then dependencies, then resources.

## Project structure

```
ops/
├── dashboards/orders.json
├── alerts/orders.yaml
└── runbooks/payment-errors.md
```

## Naming conventions

- Metric names use dots and base units: `orders.placed`, `payment.duration`.
- Label values come from a small fixed set.

## Security requirements

- Actuator endpoints such as `env`, `heapdump` and `loggers` can leak secrets or change behaviour. Keep them closed.
- Do not put personal data in span attributes.

## Performance considerations

- Instrumentation costs little. Label combinations cost a lot, so estimate them before adding a label.
- Export in the background, and drop telemetry instead of blocking requests.

## Testing requirements

- Assert that a custom metric increases, using `SimpleMeterRegistry`.
- In staging, follow one request through every service by its trace id.
- Fire each alert once on purpose.

## Anti-patterns

- Averages for latency. They hide the slow tail.
- An alert for every exception.
- A readiness check that calls five other services.
- Dashboards with sixty panels and no first question.

## Code examples

- [`examples/PaymentMetrics.java`](examples/PaymentMetrics.java): Outcome counter and timer with a fixed, small set of label values.

## Implementation checklist

- [ ] Rate, errors and duration exist for every endpoint and dependency.
- [ ] No label has an unbounded set of values.
- [ ] One trace id connects gateway, services, messages and logs.
- [ ] Liveness does not depend on other systems.
- [ ] Each alert has a runbook and has been fired in a test.

## Definition of Done

- For a made-up failure, a colleague finds the failing dependency from the dashboard in under five minutes.
- Alerts in a normal week all needed a human.

## References

- [Spring Boot Actuator and metrics](https://docs.spring.io/spring-boot/reference/actuator/metrics.html)
- [Google SRE workbook: alerting on SLOs](https://sre.google/workbook/alerting-on-slos/)
- [OpenTelemetry documentation](https://opentelemetry.io/docs/)
