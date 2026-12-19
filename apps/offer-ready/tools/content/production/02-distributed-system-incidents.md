title: Distributed System and Platform Incidents
blurb: Slow queries, latency spikes, 5xx, Kafka, downstream failures, network and timeouts, caches, Redis, deployments, Kubernetes, disks, traffic spikes and tracing gaps.
group: Scenarios

## Database slow queries
id: prod-database-slow-queries
level: Hard
time: 12
type: scenario
tags: slow query, explain analyze, index, pg_stat_statements
related: sql-query-optimization, sql-execution-plans, prod-connection-pool-exhaustion

### Quick
Find the top queries by total time (`pg_stat_statements` / slow query log), read their plans with `EXPLAIN (ANALYZE, BUFFERS)`, and fix the access pattern: missing/wrong index, N+1 from the ORM, stale statistics, lock waits, or data growth. Mitigate quickly with an index (concurrently) or by disabling the expensive feature.

### Explanation
Slow queries are the most common cause of backend latency. They often appear **gradually** (a table grows past the point where a missing index matters) or **suddenly** (a deploy adds a query, statistics go stale, a plan flips, a lock is held by a migration).

**How to find the culprit**
- Use database-side evidence: `pg_stat_statements` sorted by **total time** and mean time, the slow-query log, Performance Insights (RDS), plus APM traces linking slow endpoints to specific statements.
- Check **what changed**: deploys (new queries, ORM changes causing N+1), data growth, index drops, statistics, configuration, concurrent batch jobs.
- Check **waits** vs CPU: is the query slow because it does too much work (plan problem) or because it waits for locks/IO?

**A worked example**: `GET /customers/{id}/orders` p99 went from 80 ms to 2.5 s over two weeks. `pg_stat_statements` shows `SELECT … FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 20` with mean 1.9 s. `EXPLAIN ANALYZE` shows a sequential scan over 40M rows: the index on `customer_id` exists, but the planner chose a scan of the `created_at` index walking backwards and filtering 3M rows per call for high-volume customers. Fix: composite index `(customer_id, created_at DESC)` created `CONCURRENTLY`; query now uses an index range scan returning 20 rows in 2 ms. Prevention: query-latency dashboards, review of new queries' plans, periodic `pg_stat_statements` reviews.

### What is the problem?
Database queries take much longer than normal, raising API latency and exhausting connection pools.

### Symptoms
- Endpoint latency up, DB CPU or I/O high, connection pool pending, lock waits.

### Dashboards and metrics
- DB CPU, IOPS, read/write latency, active sessions, top queries by time, buffer cache hit ratio, replication lag.

### Logs to check
- Slow query log (`log_min_duration_statement`), application SQL timing, ORM query counts per request.

### Commands
```sql
SELECT query, calls, total_exec_time, mean_exec_time
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;
EXPLAIN (ANALYZE, BUFFERS) <the slow query>;
CREATE INDEX CONCURRENTLY idx_orders_customer_created ON orders (customer_id, created_at DESC);
ANALYZE orders;
```

### Narrowing down the root cause
- Seq Scan on a large table with a selective filter → missing index.
- Estimated vs actual rows far apart → stale statistics.
- Many identical fast queries → N+1.
- Waiting on locks → contention, not plan.

### Evidence that confirms it
- Plan shows the expensive node; latency drops after the fix in the same metric.

### Fix
- Add/adjust indexes, rewrite queries, fix N+1 with fetch joins/batching, update statistics, add pagination, cache hot reads, kill runaway queries.

### Prevention
- Query count assertions in tests, plan review for new queries, slow query alerts, capacity reviews as data grows.

### What to say in the interview
"I rank queries by total time, read the actual plan, and fix the access pattern, using `CREATE INDEX CONCURRENTLY` as a safe mitigation and statistics checks for sudden plan changes."

### Key points
- Rank by total time
- EXPLAIN ANALYZE evidence
- Index concurrently, fix N+1, stats

## API latency spikes
id: prod-api-latency-spikes
level: Hard
time: 12
type: scenario
tags: latency, p99, tracing, gc pauses, dependencies
related: distributed-tracing, prod-frequent-full-gc, prod-downstream-service-failure

### Quick
Break latency down by endpoint, instance and dependency using traces: is it everywhere or one pod (GC, noisy neighbour), one endpoint (query), or one dependency (downstream, DB, cache misses)? Correlate with deploys, traffic, GC pauses and infrastructure events.

### Explanation
Latency spikes are **intermittent** periods where p95/p99 response times jump while averages may look fine. Because they come and go, the most useful technique is **correlation**: line up the spike timestamps with every other signal.

**Common causes and their fingerprints**
- **GC pauses**: spikes on every endpoint at the same moments, GC logs show long pauses.
- **Downstream slowness**: only endpoints using a particular dependency spike; traces show the span.
- **Database**: lock waits during batch jobs or migrations, autovacuum, checkpoint I/O; DB metrics spike together.
- **Resource saturation**: thread or connection pools momentarily full; **CPU throttling** in containers (CFS quota reached) even when average CPU looks low.
- **Noisy neighbours/infrastructure**: node contention, network issues in one AZ, DNS resolution delays.
- **Cold paths**: cache expiry stampedes (many entries expiring together), pods just started (JIT warm-up), autoscaling events.
- **Traffic bursts**: a partner's batch, retries amplifying load.

**A worked example**: every hour at :00, checkout p99 jumps from 200 ms to 2 s for about a minute. Correlating: Redis CPU and DB QPS also spike at :00. A cache of product prices is populated with a 1-hour TTL at startup, so all keys expire together and thousands of requests hit the database at once (cache stampede). Fix: add random jitter to TTLs, use single-flight loading (one request refreshes a key while others wait or get the stale value), pre-warm hot keys. Spikes disappear.

**Mindset**: find the **pattern** (which endpoints, which pods, what time, periodic or random), correlate with infrastructure, dependencies and deploys, then use traces on slow requests to see where the time went.

### What is the problem?
p95/p99 latency periodically jumps well above the SLO.

### Symptoms
- SLO burn alerts, client timeouts, retries amplifying load.

### Dashboards and metrics
- Latency histograms per endpoint and pod, dependency client latencies, GC pauses, CPU throttling, cache hit ratio, traffic.

### Logs to check
- Slow request logs with trace IDs; exemplars linking metrics to traces.

### Commands
```bash
# PromQL: which pod/endpoint is slow?
# histogram_quantile(0.99, sum by (le, uri, pod) (rate(http_server_requests_seconds_bucket[5m])))
kubectl top pods -n orders
```

### Narrowing down the root cause
- One pod → GC/throttling/noisy node. All pods, one endpoint → that code path or its query. All endpoints → shared dependency or infrastructure.
- Trace spans show where time goes (waiting for pool vs executing).

### Evidence that confirms it
- Slow traces consistently dominated by one span; matching metric for that component.

### Fix
- Fix the dominating component; add timeouts, caching or hedged requests for tail latency; remove CPU limits causing throttling.

### Prevention
- Per-endpoint SLOs, exemplars, load tests at peak, dependency latency budgets.

### What to say in the interview
"I slice latency by endpoint, pod and dependency, then use traces to see which span dominates, which turns a vague 'it's slow' into one component to fix."

### Key points
- Slice by endpoint/pod/dependency
- Traces show the dominating span
- Tail latency techniques

## Intermittent 5xx errors
id: prod-intermittent-5xx
level: Medium
time: 12
type: scenario
tags: 5xx, 502, 503, 504, load balancer, keep alive
related: prod-timeout-issues, k8s-probes

### Quick
Classify by status and source: 500 (application exception), 502 (proxy got a bad/closed upstream connection: often keep-alive timeout mismatch or pods dying), 503 (no healthy upstream / overload / readiness), 504 (upstream timeout). Check whether errors cluster on deploys, specific pods or specific dependencies.

### Explanation
Intermittent 5xx errors (a small percentage of requests failing randomly) are tricky because the system is mostly working. **Split them by code and source first**: they mean different things and come from different places.
- **500** from your app: unhandled exception (look at logs with trace ids).
- **502 Bad Gateway** from a proxy/LB: the upstream closed the connection or returned an invalid response: often **keep-alive timeout mismatches** (the app closes idle connections before the load balancer does), pods being killed mid-request, or crashes.
- **503**: no healthy upstream (all pods unready, circuit open, overload shedding), or during deploys when endpoints aren't updated in time.
- **504 Gateway Timeout**: upstream too slow vs the proxy's timeout.

Then ask: **is it one pod, one AZ, one endpoint, one client, one time window?**

**A worked example**: 0.3% of requests return 502 from the ALB, more during deployments. ALB logs show `target_processing_time = -1` and the error "connection reset". Two causes: (1) Tomcat's keep-alive timeout (20 s default) is shorter than the ALB idle timeout (60 s), so the ALB occasionally reuses a connection the app just closed; (2) during rolling deploys, pods receive SIGTERM and stop immediately while the ALB still sends traffic. Fix: set the server keep-alive timeout longer than the LB idle timeout, enable graceful shutdown with a `preStop` sleep and proper deregistration delay. 502s drop to near zero.

**Mindset**: break errors down by status code, source (app vs proxy), pod and time; read the proxy's own logs, not just the app's.

### What is the problem?
A small percentage of requests fail with 5xx without an obvious pattern.

### Symptoms
- Error-rate blips, user-reported random failures, retries hiding some failures.

### Dashboards and metrics
- 5xx by code, route, pod and source (LB vs app), deploy markers, pod restarts.

### Logs to check
- LB/ingress access logs (upstream status, upstream response time), app error logs with trace IDs.

### Commands
```bash
kubectl logs -n ingress-nginx deploy/ingress-nginx-controller | grep ' 502 ' | tail
kubectl get events -n orders --sort-by=.lastTimestamp | tail -20
```

### Narrowing down the root cause
- 502 during deploys → missing graceful shutdown/preStop; 502 randomly → upstream keep-alive timeout shorter than the proxy's.
- 503 → readiness flapping or no capacity; 504 → slow dependency.
- 500 → exception stack traces grouped by type.

### Evidence that confirms it
- LB logs showing upstream reset; error timestamps aligning with pod terminations.

### Fix
- Graceful shutdown + preStop sleep, align idle timeouts (app keep-alive > LB idle timeout), fix exceptions, tune readiness.

### Prevention
- Error budgets, deploy-time error monitoring, chaos tests for pod termination.

### What to say in the interview
"I split 5xx by code and by whether the LB or the app generated it, because 502/503/504 usually point to infrastructure behaviour while 500 points to code."

### Key points
- Status code meanings
- LB vs application source
- Deploy correlation

## Kafka consumer lag
id: prod-kafka-consumer-lag
level: Hard
time: 15
type: scenario
tags: kafka, consumer lag, rebalancing, partitions, throughput
related: kafka-fundamentals, kafka-delivery-semantics, prod-message-processing-failure

### Quick
Lag grows when consumers process slower than producers write. Check per-partition lag (all partitions vs one hot partition), consumer group state (rebalancing loops), processing time per record (slow DB/HTTP calls), and errors/retries. Scale consumers up to the partition count, batch work, fix slow dependencies, or add partitions.

### Explanation
**Consumer lag** = the difference between the latest offset produced and the offset a consumer group has committed, per partition. Growing lag means consumers process messages **slower than they arrive**: events are delayed (notifications late, inventory stale), and if lag exceeds retention, **data is lost**.

**Causes**
- **Slow processing**: a slow downstream (DB, API) per message, heavy logic, synchronous calls without batching.
- **Too few consumers** for the throughput, or **fewer partitions than consumers needed** (max parallelism = partitions).
- **Rebalance storms**: consumers exceeding `max.poll.interval.ms` (processing a batch too slowly) get kicked out, triggering rebalances; processing stops during each rebalance, lag grows, repeat.
- **Poison message**: one message keeps failing and the consumer retries it forever, blocking its partition.
- **Skewed partitions**: one hot key sends most traffic to one partition, so one consumer is overloaded while others idle.
- **Producer spike** (a backfill, a big campaign).

**A worked example**: lag on `order-events` for the notification service grows to 2 million after a marketing campaign. Metrics: consumers frequently rebalancing; logs show `CommitFailedException` and "consumer poll timeout has expired". Each poll returns 500 records, each record calls an email API taking 300 ms → 150 s per batch, beyond `max.poll.interval.ms` (300 s at peak latency). Fix: reduce `max.poll.records` to 50, process emails asynchronously with a bounded executor and commit after completion, add a DLQ for failing messages, scale consumers to match the 12 partitions. Lag drains within an hour.

**Mindset**: lag is a throughput mismatch; measure per-partition lag, processing time per message and rebalance frequency, then fix the bottleneck rather than just adding consumers.

### What is the problem?
Messages wait longer and longer before being processed; downstream data becomes stale.

### Symptoms
- Growing `records-lag-max`, delayed notifications/updates, eventually retention may delete unprocessed data.

### Dashboards and metrics
- Lag per partition, consumption vs production rate, processing time, rebalance count, consumer errors, `max.poll.interval.ms` violations.

### Logs to check
- Consumer logs for rebalances ("Member … sending LeaveGroup"), poll timeouts, retry/DLT activity.

### Commands
```bash
kafka-consumer-groups.sh --bootstrap-server $B --describe --group orders-consumer
kafka-consumer-groups.sh --bootstrap-server $B --describe --group orders-consumer --members --verbose
```

### Narrowing down the root cause
- One partition lagging → hot key or a poison message being retried.
- All partitions, frequent rebalances → processing exceeds `max.poll.interval.ms` (large batches + slow calls).
- All partitions, steady → under-provisioned consumers or slow downstream.

### Evidence that confirms it
- Per-partition lag shape + processing time metrics + rebalance logs.

### Fix
- Reduce `max.poll.records` or speed up processing; scale consumers (≤ partitions); parallelise per partition with ordered key handling; send poison messages to DLT; add partitions for future scale.

### Prevention
- Lag and lag-growth alerts, autoscaling on lag (KEDA), load tests for peak throughput.

### What to say in the interview
"I read lag per partition first: one hot partition and uniform lag have different fixes. Then I check rebalances and per-record processing time before scaling consumers up to the partition count."

### Key points
- Per-partition lag shape
- Rebalance loops
- Processing time and poison messages
- Scale within partition limits

## Message duplication
id: prod-message-duplication
level: Medium
time: 12
type: scenario
tags: duplicates, at least once, idempotent consumer, rebalance
related: kafka-delivery-semantics, idempotency, outbox-pattern

### Quick
Duplicates are expected with at-least-once delivery: producer retries, consumer crashes or rebalances before committing offsets, and redeliveries in queues. The fix is idempotent processing (dedupe by event ID or naturally idempotent writes), not trying to remove duplicates at the broker.

### Explanation
In real systems **messages are delivered more than once**. That's not a bug in Kafka/SQS; it's the price of **at-least-once delivery**, which avoids losing messages. Duplicates come from:
- **Producer retries**: the broker wrote the message, but the acknowledgment was lost, so the producer sends it again (mitigated by idempotent producers in Kafka within a session).
- **Consumer crash or rebalance** after processing but before committing the offset → the next consumer reprocesses.
- **SQS visibility timeout** expiring while processing is still running → another consumer gets it.
- **Upstream duplicates**: the publisher itself emitted the event twice (outbox relay retry, client retries without idempotency keys).

**The fix is idempotent consumers**, not "exactly-once" settings alone:
- Deduplicate by a **unique event id**: a `processed_events(event_id PRIMARY KEY)` table inserted in the **same transaction** as the side effect; a duplicate violates the key and is skipped.
- Design effects to be naturally idempotent: upserts, `UPDATE … WHERE status = 'PENDING'`, setting values instead of incrementing.
- Pass idempotency keys to downstream APIs (payment providers).

**A worked example**: customers occasionally receive two "order shipped" SMS and, worse, loyalty points are credited twice. Logs show the same event id processed by two consumer instances during a rebalance. Fix: the loyalty consumer inserts the event id into `processed_events` in the same transaction as the points update; the SMS sender checks a Redis key `sms:{eventId}` with `SET NX EX`. Duplicates stop having effects. Prevention: every consumer has a documented idempotency strategy; chaos tests that force rebalances.

### What is the problem?
The same event is processed more than once: double emails, double charges, inflated counts.

### Symptoms
- Duplicate rows or side effects, often clustered around deploys, rebalances or broker incidents.

### Dashboards and metrics
- Rebalance count, consumer restarts, producer retries, DLT replays.

### Logs to check
- Processing logs with event IDs (same ID twice), rebalance events, commit failures (`CommitFailedException`).

### Commands
```sql
SELECT event_id, count(*) FROM processed_payments GROUP BY event_id HAVING count(*) > 1;
```

### Narrowing down the root cause
- Duplicates near rebalances → offsets not committed after processing.
- Duplicates with different event IDs → producer-side retries without idempotent producer, or the dual-write problem.

### Evidence that confirms it
- Same event ID processed twice with timestamps around a rebalance or restart.

### Fix
- Idempotent consumer table (unique event ID, same transaction as the effect), conditional updates, idempotent producer, outbox for publishing.

### Prevention
- Contract that every event has a unique ID; duplicate-delivery tests.

### What to say in the interview
"I assume at-least-once and make consumers idempotent with a unique event ID stored in the same transaction as the side effect; exactly-once effects come from that, not from the broker alone."

### Key points
- Sources of duplicates
- Idempotent consumers
- Unique event IDs

## Message processing failure
id: prod-message-processing-failure
level: Medium
time: 12
type: scenario
tags: poison message, dlq, retries, deserialization, schema
related: kafka-delivery-semantics, prod-kafka-consumer-lag

### Quick
A message that always fails (bad schema, missing data, bug) blocks its partition if retried forever. Classify errors: transient (retry with backoff), permanent (send to a DLQ/DLT immediately with error context), deserialization errors (handle with an error-handling deserializer). Fix the cause, then replay from the DLQ safely.

### Explanation
A message that **fails processing** needs a deliberate strategy; otherwise one bad message can block a partition forever (poison pill) or be silently dropped.

**Classify the failure**
- **Transient** (DB timeout, downstream 503, rate limit) → retry later; it will likely succeed.
- **Permanent** (invalid payload, schema mismatch, referenced entity doesn't exist, business rule violated) → retrying won't help; set aside for investigation.

**Patterns**
- **In-place retries with backoff** for a few attempts (Spring Kafka `DefaultErrorHandler` with `FixedBackOff`/`ExponentialBackOff`), careful not to block the partition too long.
- **Retry topics** (non-blocking retries): move the message to `orders-retry-1m`, `-5m`, `-30m` topics consumed later, so the main partition keeps flowing (Spring Kafka `@RetryableTopic`). Note this sacrifices strict ordering for that key.
- **Dead-letter topic/queue (DLQ)** after the final attempt, with error details in headers (exception, stack trace, original topic/partition/offset).
- **Alerting** on DLQ arrivals, **dashboards** of DLQ size, and **tooling to replay** messages after the fix (idempotent consumers make replay safe).
- **Schema validation** at the producer (schema registry) to prevent bad messages in the first place.

**A worked example**: after the pricing team adds a new `currency` field as non-null in their schema but some producers still send old messages, the invoice consumer throws `NullPointerException` and retries endlessly, blocking partition 3 and creating lag. Fix: configure 3 quick retries then DLQ for deserialisation/validation errors, deploy a tolerant reader (default currency for old messages), replay the DLQ messages after deploying. Prevention: backward-compatible schema rules enforced by the schema registry, alerts on DLQ.

### What is the problem?
Consumers repeatedly fail on certain messages, stalling processing or dropping data.

### Symptoms
- Lag on one partition, error log spam, DLQ growth, missing downstream updates.

### Dashboards and metrics
- Consumer error rate by exception, DLQ depth/age, retry counts, partition lag.

### Logs to check
- Exception stack traces with topic/partition/offset, deserialization errors, schema registry compatibility errors.

### Commands
```bash
kafka-console-consumer.sh --bootstrap-server $B --topic orders.DLT --from-beginning --max-messages 5 --property print.headers=true
```

### Narrowing down the root cause
- Deserialization/schema errors → producer deployed an incompatible schema.
- NPE/validation errors → bad data or missing reference data.
- Timeouts → transient dependency issues (should be retried, not DLT'd).

### Evidence that confirms it
- DLT headers with exception and original offset; reproducing with the payload locally.

### Fix
- Correct the bug or data; enforce schema compatibility; replay DLT messages with an idempotent consumer; quarantine truly invalid ones with an owner.

### Prevention
- Schema registry compatibility checks in CI, contract tests, DLQ alerts with ownership, runbooks for replay.

### What to say in the interview
"I separate transient from permanent failures so retries don't block partitions, route poison messages to a DLT with full context, and replay after fixing because consumers are idempotent."

### Key points
- Transient vs permanent errors
- DLT with context
- Schema compatibility
- Safe replay

## Downstream service failure
id: prod-downstream-service-failure
level: Medium
time: 12
type: scenario
tags: downstream failure, circuit breaker, fallback, cascading failure
related: circuit-breaker, bulkhead, timeouts

### Quick
When a dependency fails or slows, protect yourself: timeouts, circuit breakers that fail fast, bulkheads to keep other endpoints healthy, and fallbacks (cached/degraded responses or queued work). Without them, one dependency's outage cascades into yours via thread and connection exhaustion and retry storms.

### Explanation
Every service depends on others (payment provider, user service, a partner API). When one fails or slows down, the danger is not the failure itself but **cascading failure**: your threads, connections and retries pile up, and **your** service fails too, spreading the outage upstream.

**Resilience toolkit, applied together**
1. **Timeouts** on every call (connect + read + overall deadline).
2. **Retries** only for transient errors, with backoff, jitter and small limits; never retry storms.
3. **Circuit breaker**: after a failure threshold, fail fast for a while instead of waiting on timeouts; half-open probes to detect recovery.
4. **Bulkhead**: cap concurrent calls to that dependency so it can't consume all threads.
5. **Fallbacks / graceful degradation**: cached data, default values, partial responses, feature hidden, or queue the work for later.
6. **Asynchrony**: for non-urgent work, publish to a queue so the dependency's downtime just delays processing.
7. **Load shedding** at the edge if you're overloaded.

**A worked example**: the recommendations service starts timing out (5 s). Product pages, which call it synchronously without a timeout, slow to 5+ s, Tomcat threads saturate, and checkout (on the same service) starts failing too. Mitigation: hotfix config to set a 300 ms timeout and enable the circuit breaker with a "popular items" fallback from cache; product pages recover immediately. Long term: bulkhead for recommendations, move the widget to an async client-side call, and an SLO alert on dependency latency.

**Mindset**: design so a dependency failure **degrades a feature**, not the whole product.

### What is the problem?
A service you depend on returns errors or responds very slowly.

### Symptoms
- Your error rate and latency rise on endpoints that call it; thread pools saturate; retries multiply its load.

### Dashboards and metrics
- Client-side latency/error per dependency, circuit breaker state, retry counts, thread/connection pools.

### Logs to check
- Timeout and connection exceptions per dependency host; breaker state transitions.

### Commands
```bash
curl -s localhost:8081/actuator/circuitbreakers | jq .
curl -s localhost:8081/actuator/metrics/http.client.requests?tag=uri:/v1/rates | jq .
```

### Narrowing down the root cause
- Confirm it's the dependency (their dashboards/status page, other callers affected) vs your network path or your request pattern (did you start calling more?).

### Evidence that confirms it
- Dependency latency spike preceding your symptoms; their incident confirmation.

### Fix
- Open breakers/serve fallbacks, reduce retries, shed non-critical calls, coordinate with the owning team; afterwards add missing timeouts/breakers/bulkheads.

### Prevention
- Resilience defaults in a shared client library, dependency SLOs, chaos experiments.

### What to say in the interview
"I contain the blast radius first with timeouts, breakers and bulkheads so our service degrades gracefully, then work with the owning team; and I make sure retries don't turn their slowdown into an outage."

### Key points
- Cascading failure mechanics
- Breakers, bulkheads, fallbacks
- Retry discipline

## Network latency
id: prod-network-latency
level: Medium
time: 10
type: scenario
tags: network latency, dns, tls, cross-az, packet loss
related: prod-timeout-issues, prod-api-latency-spikes

### Quick
Decompose a request's time: DNS lookup, TCP connect, TLS handshake, time to first byte, transfer. Network problems show up as elevated connect/TLS times, retransmissions, or cross-AZ/region hops; app problems as slow TTFB. Reuse connections (keep-alive, pooling), cache DNS sensibly and keep chatty traffic within a zone.

### Explanation
Network latency issues show up as **slow calls where neither side's processing time explains the delay**: the client's span is 800 ms, but the server's handling span is 20 ms. The time is spent somewhere in between.

**Where network time hides**
- **DNS resolution**: slow or failing resolvers, low TTLs causing frequent lookups, Kubernetes `ndots:5` causing several failed lookups per external hostname, JVM DNS caching behaviour.
- **Connection setup**: TCP + TLS handshakes for every request when connection pooling/keep-alive isn't used (each new HTTPS connection can cost 2–3 round trips).
- **Cross-AZ or cross-region calls** (a service accidentally calling a dependency in another region adds 50–150 ms per call), routing through NAT gateways or proxies.
- **Packet loss and retransmissions** (bad nodes, overloaded network interfaces), MTU issues.
- **Bandwidth saturation**: large payloads, missing compression.
- **Service mesh sidecars** adding hops; load balancer queuing.

**Tools**: distributed traces (gap between client and server spans), `curl -w` timing breakdown (DNS, connect, TLS, first byte), `dig`, `mtr`/`traceroute`, `ss -ti` (retransmits, RTT), `tcpdump`, cloud flow logs, mesh telemetry.

**A worked example**: calls from the order service to a payment API intermittently take +1 s. `curl -w` from a pod shows `time_namelookup` of 1.0 s for some requests. The pod's `/etc/resolv.conf` has `ndots:5`, so `api.payments.example.com` is first tried with each cluster search domain, and CoreDNS is under heavy load. Fix: use fully qualified names with a trailing dot or lower `ndots`, enable NodeLocal DNSCache, and reuse HTTP connections (keep-alive pool) so DNS and TLS aren't repeated per request. Latency returns to normal.

### What is the problem?
Calls between services or to clients are slow due to the network path.

### Symptoms
- Higher latency without CPU/DB changes, timeouts on connect, variance between AZs or regions.

### Dashboards and metrics
- Client connect/TLS timings, TCP retransmits, cross-AZ traffic, DNS lookup latency, service mesh metrics.

### Logs to check
- Connect timeouts vs read timeouts, DNS resolution errors (`UnknownHostException`).

### Commands
```bash
curl -w 'dns=%{time_namelookup} connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\n' -o /dev/null -s https://payments.internal/health
dig payments.internal ; mtr -rwzc 50 payments.internal
ss -ti | grep -E "retrans|rtt" | head
```

### Narrowing down the root cause
- Connect slow → network path, SYN backlog, security groups/NAT limits. TLS slow → no connection reuse. TTFB slow → server-side.

### Evidence that confirms it
- Timing breakdown + retransmission stats + improvement when testing in the same AZ.

### Fix
- Connection pooling/keep-alive, HTTP/2, zone-aware routing, fix DNS caching (JVM `networkaddress.cache.ttl`), escalate to network/cloud provider for packet loss.

### Prevention
- Synthetic probes, client timing metrics, topology-aware routing.

### What to say in the interview
"I break the latency into DNS, connect, TLS and server time; that tells me whether it's the network, connection management or the server, and each has a different fix."

### Key points
- Timing breakdown
- Connection reuse
- Zone-aware topology

## Timeout issues
id: prod-timeout-issues
level: Medium
time: 10
type: scenario
tags: timeouts, retries, deadlines, gateway timeout
related: timeouts, retry-backoff, prod-intermittent-5xx

### Quick
Map every timeout along the request path (client, CDN, gateway/LB, service HTTP client, DB query, connection pool acquire) and check they nest correctly (outer > inner). Look at what is actually slow, whether retries multiply attempts, and whether operations are idempotent before retrying.

### Explanation
Timeout problems come in two opposite forms:
- **Missing/too-long timeouts**: calls hang for minutes (or forever), threads and connections pile up, and a slow dependency takes the whole service down.
- **Too-short or misaligned timeouts**: healthy-but-slightly-slow calls fail, retries multiply load, and layers disagree (the gateway gives up at 5 s while the service keeps working for 30 s, wasting resources on responses nobody will read).

**Principles for fixing them**
- **Every remote call has explicit timeouts**: connect, read/response, pool acquisition, plus database statement and lock timeouts. Check library defaults (some are infinite).
- **Base values on measured latency** (dependency p99 plus margin), not guesses.
- **Align the hierarchy**: outer timeouts must be **longer** than inner ones plus retries: client (10 s) > gateway (8 s) > service total budget (6 s) > each downstream call (1–2 s).
- **Deadline propagation**: pass the remaining time downstream (gRPC deadlines, a header) and stop work when it's exceeded.
- **Retries fit inside the budget**: 3 attempts × 2 s timeout doesn't fit in a 3 s budget.
- **Async/long work** shouldn't be done within a synchronous HTTP timeout at all: return 202 and process in the background.

**A worked example**: users see "504 Gateway Timeout" on report downloads, yet the report service logs show successful 45 s responses. The ALB idle timeout is 30 s, the service's own timeout is 60 s, so the ALB gives up first, the browser retries, and the service generates the same report again (load doubles). Fix: make report generation asynchronous (202 + polling/download link), align timeouts for remaining synchronous endpoints, and add an idempotency key so retries don't regenerate work.

### What is the problem?
Requests fail with timeouts (504s, `SocketTimeoutException`, query timeouts).

### Symptoms
- Errors at a fixed duration (exactly 30 s, 60 s), duplicate side effects from retried timeouts.

### Dashboards and metrics
- Latency histograms with a spike at the timeout value, retry counts, dependency latency.

### Logs to check
- Which layer timed out first (gateway vs service vs DB); request IDs across layers.

### Commands
```bash
grep -E "SocketTimeoutException|ReadTimeout|statement timeout|504" app.log | awk '{print $1,$2,$NF}' | tail
```

### Narrowing down the root cause
- Inner timeout longer than outer → outer gives up while inner keeps working (wasted work, duplicates).
- Consistent timeouts on one dependency → slow dependency; sporadic → pool waits or GC.

### Evidence that confirms it
- Layer-by-layer timing in traces showing where the deadline was exhausted.

### Fix
- Align timeout budgets, propagate deadlines, reduce retries to one layer, make retried operations idempotent, fix the slow component.

### Prevention
- Documented timeout budgets per endpoint, configuration review, tests with injected latency.

### What to say in the interview
"Timeouts must nest from outside in and match latency budgets; otherwise you get wasted work and duplicate effects. I trace which layer fired and fix the budget and the slow component."

### Key points
- Timeout map and nesting
- Retry amplification
- Idempotency before retry

## Cache inconsistency
id: prod-cache-inconsistency
level: Medium
time: 12
type: scenario
tags: cache inconsistency, stale data, invalidation, race condition
related: cache-invalidation, caching-strategies

### Quick
Users see stale data because cache entries weren't invalidated, were repopulated with old data (read/write race), were deleted before the DB transaction committed, or local per-pod caches diverge. Find which key holds stale data, compare TTL and write paths, and fix invalidation ordering (delete after commit) with TTL as a safety net.

### Explanation
Cache inconsistency means users see **stale or wrong data** because the cache and the source of truth disagree: a price change not reflected, a deleted product still shown, a user seeing someone else's data (the worst case: a key collision or missing tenant in the key).

**Typical causes**
- **Missing invalidation** on some write paths (admin tool, batch job, direct SQL fix, another service writing the same data).
- **Race conditions** in cache-aside: a reader loads the old value from the DB, the writer updates the DB and deletes the cache, then the reader writes the stale value back into the cache.
- **Updating the cache instead of deleting** with concurrent writers committing in a different order.
- **Local in-memory caches** on many instances: one instance evicts, others keep stale copies.
- **TTL too long** or missing; **cache keys** missing important dimensions (locale, tenant, version).
- Replication lag when the cache is filled from a read replica right after a write.

**A worked example**: after a price update in the admin panel, some customers still see the old price for hours. The admin service updates the database directly; only the catalogue service's API path evicts the Redis key. Also, each catalogue pod has a Caffeine L1 cache with a 6-hour TTL. Fix: publish a `PriceChanged` event via the outbox; the catalogue service evicts both Redis and local caches on every pod (each pod consumes the invalidation topic); reduce L1 TTL to 60 s as a safety net. For the cache-aside race, add short TTLs and delayed double-delete for price keys.

**Mindset**: find every path that writes the data, make invalidation event-driven where writes come from many places, and keep TTLs as a safety net.

### What is the problem?
Cached data differs from the source of truth for longer than acceptable.

### Symptoms
- "I updated my profile but still see the old one", different answers from different pods.

### Dashboards and metrics
- Cache hit ratio, invalidation event rates, local cache sizes, replication lag (if reading from replicas to repopulate).

### Logs to check
- Write path logs (was the evict called? before or after commit?), invalidation consumer errors.

### Commands
```bash
redis-cli GET user:42 ; redis-cli TTL user:42
# compare with DB value and updated_at
```

### Narrowing down the root cause
- Stale only on some pods → local cache without broadcast invalidation.
- Stale after writes under concurrency → read-repopulate race or eviction before commit.
- Stale after replica reads → repopulating from a lagging replica.

### Evidence that confirms it
- Timeline of write, evict and repopulate events with timestamps.

### Fix
- `@TransactionalEventListener(AFTER_COMMIT)` eviction, versioned writes, delayed double delete, broadcast invalidation (pub/sub or CDC), repopulate from the primary, shorter TTLs.

### Prevention
- Consistency tests under concurrency, per-entity staleness budgets, CDC-driven invalidation.

### What to say in the interview
"I reconstruct the timeline of write, invalidate and repopulate; most bugs are ordering races or per-pod caches, fixed by evicting after commit, broadcasting invalidations and keeping a TTL safety net."

### Key points
- Common staleness causes
- Timeline reconstruction
- After-commit eviction, broadcast, TTL

## Redis outage
id: prod-redis-outage
level: Hard
time: 12
type: scenario
tags: redis outage, cache failure, fallback, thundering herd
related: redis-fundamentals, hld-caching, circuit-breaker

### Quick
If Redis is a cache, the app must keep working (slower) by falling back to the database, but the sudden load can topple the DB: use short Redis timeouts, circuit breakers, request coalescing, local caches and load shedding. If Redis holds critical state (sessions, rate limits, locks), you need replication/failover and a decided fail-open/fail-closed behaviour.

### Explanation
Redis often sits on the hot path (cache, sessions, rate limits, locks), so its outage can turn into an application outage, especially because the **database suddenly receives all the traffic the cache was absorbing** (a thundering herd).

**What breaks, by use**
- **Cache**: misses go to the database; if the DB can't handle full load, it collapses too.
- **Sessions**: users logged out or errors on every request.
- **Rate limiting**: either everything is blocked (fail-closed) or nothing is limited (fail-open).
- **Distributed locks / idempotency keys**: duplicate processing risk.

**Designing for it**
- **Timeouts** on Redis calls (tens of ms) and a **circuit breaker**, so a slow Redis doesn't block threads.
- **Fallback per use case**: cache → read from DB **with protection** (rate-limit DB reads, serve stale local cache, degrade non-critical features); rate limiter → fail-open for normal endpoints, fail-closed for sensitive ones (OTP, login); sessions → stateless tokens or re-login.
- **High availability**: Redis Sentinel/managed failover (ElastiCache Multi-AZ) or Redis Cluster; clients that handle failover (topology refresh).
- **Small local L1 caches** for the hottest keys to survive brief outages.
- **Capacity**: avoid memory exhaustion (maxmemory + eviction policy), avoid blocking commands (`KEYS`, huge values), monitor latency and evictions.

**A worked example**: an ElastiCache primary fails over (~20 s). The app's Lettuce client has a 60 s command timeout and no topology refresh, so request threads hang; when the cache returns empty after failover, 100% of product reads hit PostgreSQL, CPU goes to 100%. Fix: Redis timeouts of 100 ms, circuit breaker with fallback to a local Caffeine cache, enable adaptive topology refresh, and a DB read limiter during cache cold start; warm the cache for top products after recovery.

### What is the problem?
Redis becomes unavailable or very slow.

### Symptoms
- Spikes in latency (waiting on Redis timeouts), DB load jumps, session loss, rate limiter errors.

### Dashboards and metrics
- Redis availability, latency, memory, evictions, connected clients, failover events; app Redis client errors; DB load.

### Logs to check
- `RedisConnectionFailureException`, command timeouts, Sentinel/cluster failover logs.

### Commands
```bash
redis-cli -h $R PING ; redis-cli -h $R INFO replication ; redis-cli -h $R INFO memory | grep -E "used_memory_human|maxmemory"
redis-cli -h $R --latency
```

### Narrowing down the root cause
- Memory full + `noeviction` → writes fail; failover in progress → brief unavailability; big keys or `KEYS *` → server blocked.

### Evidence that confirms it
- Redis metrics/logs aligning with app errors.

### Fix
- Restore/fail over Redis; in the app: short timeouts, breaker around cache calls, serve from DB with coalescing, temporarily disable non-critical features.

### Prevention
- Replication and automatic failover, maxmemory + eviction policy, big-key monitoring, game days simulating cache loss.

### What to say in the interview
"I design the cache as optional: tight timeouts and a breaker so a Redis outage degrades latency rather than availability, while coalescing and shedding protect the database from the miss storm."

### Key points
- Cache as optional dependency
- Protect the DB from the miss storm
- Critical state needs HA and policy

## Deployment failure
id: prod-deployment-failure
level: Medium
time: 10
type: scenario
tags: deployment, rollback, migration, canary, configuration
related: deployment-strategies, prod-pod-restarts

### Quick
A deploy fails to roll out (pods never become ready) or rolls out and breaks things. First: stop the rollout and roll back to restore service. Then diagnose: image/config/secret errors, failing migrations, incompatible schema or API changes, insufficient resources, or probe misconfiguration.

### Explanation
A deployment failure is either **the rollout itself fails** (new pods never become ready) or **the new version is live and broken** (errors, latency, wrong behaviour). The priority in both cases: **restore service first** (stop/roll back), investigate second.

**Rollout fails (pods not ready)**
- `ImagePullBackOff` (wrong tag, registry permissions), `CrashLoopBackOff` (startup error: missing config/secret, failing DB migration, incompatible dependency), readiness never passing (dependency unreachable, wrong probe path/port, startup too slow without a startup probe), insufficient cluster resources (Pending).
- Evidence: `kubectl rollout status`, `kubectl describe pod`, `kubectl logs --previous`, events.

**New version broken**
- Error rate or latency jump correlated with the deploy time; canary analysis catching it on a small slice.
- Causes: bugs, config differences between environments, **incompatible schema or API changes** (old and new versions running together during a rolling update), missing feature flag defaults, performance regressions.

**A worked example**: a release adds a NOT NULL column and the migration runs at startup. New pods start fine, but **old pods** still running during the rollout insert rows without the column and fail with constraint errors (5% 500s). Mitigation: roll back the application (the migration stays). Root cause: a non-backward-compatible migration. Fix with **expand–contract**: add the column as nullable with a default, deploy code that writes it, backfill, then add the constraint in a later release. Prevention: migration review checklist, canary deployments with automatic rollback on error rate, deploy-marked dashboards.

**Mindset**: make rollback fast and boring (keep previous images and Helm releases), and make changes backward compatible so rollback is always safe.

### What is the problem?
A new version can't start or causes errors after release.

### Symptoms
- Rollout stuck, `ImagePullBackOff`, `CrashLoopBackOff`, readiness failures, error-rate jump right after deploy.

### Dashboards and metrics
- Deploy markers vs error rate/latency, rollout status, canary analysis results.

### Logs to check
- New pod logs, migration logs (Flyway), Kubernetes events, CI/CD pipeline logs.

### Commands
```bash
kubectl rollout status deploy/orders -n orders
kubectl rollout undo deploy/orders -n orders
kubectl describe pod -l app=orders -n orders | sed -n '/Events/,$p'
```

### Narrowing down the root cause
- Image pull errors → tag/registry auth. Startup errors → missing env/secret, incompatible config. Errors only on new pods → code regression. Errors on old pods too → shared change (migration, config, dependency).

### Evidence that confirms it
- Diff between versions (code, config, schema) and the first error after rollout.

### Fix
- Roll back, fix forward with a patch, revert the migration safely (or forward-fix), correct config.

### Prevention
- Canary + automated analysis, backward-compatible migrations (expand/contract), config validation at startup, deploy freezes on high-risk periods.

### What to say in the interview
"Restore first by rolling back, then diagnose with the diff and the first errors; and design deployments so rollback is always possible, especially for schema changes."

### Key points
- Roll back first
- Classify by where errors appear
- Expand/contract migrations

## Pod restarts
id: prod-pod-restarts
level: Medium
time: 10
type: scenario
tags: pod restarts, crashloopbackoff, liveness probe, oomkilled
related: k8s-probes, prod-k8s-oomkilled, prod-application-crashing

### Quick
Check the last termination reason: OOMKilled (memory), Error with exit code (crash), or liveness probe failures (the app is alive but slow, often during GC or warm-up). Misconfigured liveness probes cause restart loops that amplify incidents.

### Explanation
A pod restarting repeatedly is Kubernetes telling you a **container keeps stopping**. The restart count and **last termination reason** are the first clues: `kubectl describe pod` shows `Last State: Terminated, Reason: …, Exit Code: …`.

| Reason / exit code | Meaning | Typical cause |
|---|---|---|
| `OOMKilled` / 137 | Container exceeded its memory limit | JVM sized wrong for the container, leaks, native memory |
| `Error` / 1 | App exited with an error | Startup failure: config, secrets, migrations, dependency unreachable |
| 137 without OOM | Killed with SIGKILL | Liveness probe failed, or didn't stop within the grace period |
| 143 | SIGTERM handled | Normal termination (deploys, scaling, node drain) |
| `Completed` / 0 | Process finished | Wrong command for a long-running service |

**Investigation**: `kubectl logs <pod> --previous` (logs of the crashed container), events (`kubectl get events --sort-by=.lastTimestamp`), probe configuration, resource requests/limits, node conditions.

**A worked example**: after migrating to Java 21, pods restart every 2–3 minutes right after deploy, `CrashLoopBackOff`. Events: "Liveness probe failed: connection refused". The app takes ~90 s to start (Flyway migrations + cache warm-up), but the liveness probe starts after 30 s with 3 failures allowed, so Kubernetes kills it before it's ready, forever. Fix: add a **startup probe** (`failureThreshold × period` > 2 minutes), keep liveness cheap; also move cache warm-up after readiness. Pods stabilise.

### What is the problem?
Pods restart repeatedly, reducing capacity and dropping requests.

### Symptoms
- Restart count climbing, `CrashLoopBackOff`, 503s while pods recycle.

### Dashboards and metrics
- `kube_pod_container_status_restarts_total`, termination reasons, memory vs limit, probe failure events.

### Logs to check
- `kubectl logs --previous`, events showing "Liveness probe failed".

### Commands
```bash
kubectl get pods -n orders -o wide
kubectl describe pod <pod> -n orders | grep -A5 -E "Last State|Liveness|Readiness"
kubectl logs <pod> -n orders --previous | tail -50
```

### Narrowing down the root cause
- Probe failures during startup → missing startup probe; during load → liveness too strict or checking dependencies; OOMKilled → memory sizing.

### Evidence that confirms it
- Events and termination reason consistent across restarts.

### Fix
- Add startup probe, relax liveness timeouts, remove dependency checks from liveness, fix memory sizing or the crash.

### Prevention
- Probe guidelines, alerts on restart rate, load tests including GC behaviour.

### What to say in the interview
"I read the termination reason and probe events; a surprising number of restart loops are self-inflicted by liveness probes that are too strict or check dependencies."

### Key points
- Termination reason first
- Probe misconfiguration
- Startup probes for JVMs

## Kubernetes OOMKilled
id: prod-k8s-oomkilled
level: Hard
time: 12
type: scenario
tags: oomkilled, container memory, maxrampercentage, native memory
related: jvm-memory-areas, prod-high-memory, prod-pod-restarts

### Quick
Exit code 137 with reason OOMKilled means the container exceeded its **memory limit** and the kernel killed it: no Java OOM error, no heap dump. The JVM's total footprint (heap + metaspace + thread stacks + direct buffers + code cache + GC overhead) must fit below the limit. Size heap as a percentage (`MaxRAMPercentage=70–75`) and measure native memory.

### Explanation
`OOMKilled` means the Linux kernel killed the container because its **total memory usage exceeded the cgroup limit**. For a JVM, total memory is much more than the heap:

**JVM process memory ≈ heap + metaspace + code cache + thread stacks (threads × ~1 MB) + direct/off-heap buffers + GC internal structures + native libraries + malloc arenas.**

So a container with a 1 GiB limit and `-Xmx1g` will be OOMKilled even if the heap never fills up.

**How to diagnose**
- Confirm it's the container OOM (`Reason: OOMKilled`, exit 137) rather than a Java `OutOfMemoryError` (which appears in logs).
- Compare **container memory usage** (cAdvisor/`container_memory_working_set_bytes`) with **JVM heap metrics**: if RSS grows while heap is stable, the growth is native.
- **Native Memory Tracking** (`-XX:NativeMemoryTracking=summary`, `jcmd <pid> VM.native_memory summary`) breaks native usage down by category.
- Check thread counts, Netty/direct buffer metrics, and glibc arena growth (`MALLOC_ARENA_MAX`).

**Fixes**
- Size the heap as a **percentage**: `-XX:MaxRAMPercentage=70–75` (leaving 25–30% for non-heap), or set the container limit = heap + measured non-heap + margin.
- Cap direct memory (`-XX:MaxDirectMemorySize`), metaspace (`-XX:MaxMetaspaceSize` to surface leaks), thread pool sizes.
- Set **requests = limits** for memory on critical JVM services (predictable scheduling, no node-level overcommit surprises).
- Fix actual leaks (heap or native) if usage grows without bound.

**A worked example**: a Spring Boot + Netty service with a 1.5 GiB limit and `-Xmx1200m` is OOMKilled under heavy upload traffic. NMT shows ~350 MB of direct buffers from large multipart uploads. Fix: stream uploads to S3 instead of buffering, cap direct memory at 128 MB, switch to `MaxRAMPercentage=65`. No more OOMKills.

### What is the problem?
The JVM process is killed by the kernel for exceeding the container memory limit.

### Symptoms
- Abrupt restarts, no stack trace, `OOMKilled` in pod status, often under load.

### Dashboards and metrics
- Container working set vs limit, JVM heap vs non-heap, thread count, direct buffer usage.

### Logs to check
- Pod status/events, node `dmesg` OOM killer entries.

### Commands
```bash
kubectl get pod <pod> -o jsonpath='{.status.containerStatuses[0].lastState.terminated}'
kubectl exec <pod> -- jcmd 1 VM.native_memory summary
kubectl exec <pod> -- jcmd 1 VM.flags | tr ' ' '\n' | grep -E "MaxHeapSize|MaxRAMPercentage"
```

### Narrowing down the root cause
- `-Xmx` ≈ limit → no room for non-heap. Thread count high → stacks. Netty/NIO → direct memory. Metaspace growing → class loading leak.

### Evidence that confirms it
- NMT summary adding up to the limit; working set graph hitting the limit before each kill.

### Fix
- Lower heap percentage or raise the limit, cap direct memory, reduce threads, fix native leaks.

### Prevention
- Memory limits from measured footprint + headroom, alerts at 85% of limit, NMT in staging.

### What to say in the interview
"OOMKilled is the kernel, not the JVM, so I account for the whole JVM footprint with Native Memory Tracking and leave headroom between heap size and the container limit."

### Key points
- Kernel kill vs Java OOM
- Full JVM footprint
- MaxRAMPercentage and headroom

## Disk space exhaustion
id: prod-disk-space-exhaustion
level: Easy
time: 8
type: scenario
tags: disk full, logs, ephemeral storage, inodes, eviction
related: prod-pod-restarts

### Quick
A full disk breaks writes: logs, temp files, databases, Kafka brokers, even the container runtime. Find what's growing (`du`), free space safely (rotate/compress logs, delete temp files, expand volumes), then fix the cause: missing log rotation, unbounded temp files, heap dumps, retention misconfiguration.

### Explanation
When a disk fills up, very different things break: applications can't write logs or temp files (errors, sometimes crashes), databases stop accepting writes or crash, Kafka brokers go offline, Kubernetes nodes report **DiskPressure** and start **evicting pods**, and container image pulls fail.

**Common causes**
- **Logs**: verbose logging (DEBUG left on), no rotation, log files written inside containers instead of stdout.
- **Temp files**: file uploads, report generation, heap dumps written to the container filesystem.
- **Container images and layers** accumulating on nodes (garbage collection thresholds).
- **Database growth**: tables without retention, bloat (PostgreSQL dead tuples), WAL accumulating because a replication slot or archiving is stuck, binary logs not purged.
- **Kafka** retention too long for the traffic volume.
- **Deleted but still open files**: a process holds a deleted log file open, so space isn't freed (`lsof +L1`).

**Investigation**: `df -h` (which filesystem), `du -sh /path/* | sort -h` (what's big), `lsof +L1` (deleted-but-open), `kubectl describe node` (DiskPressure, evictions), ephemeral storage metrics, database size queries.

**A worked example**: a PostgreSQL RDS instance's free storage drops 50 GB in a day and writes are about to stop. `pg_replication_slots` shows an inactive logical replication slot from a decommissioned Debezium connector; the database keeps all WAL for it. Fix: drop the unused slot (after confirming it's unused) → WAL is recycled and space returns; enable storage autoscaling. Prevention: alerts on free storage and on replication slot lag, decommissioning checklists for CDC connectors.

**Mindset**: free space safely first (rotate/compress logs, remove known-safe files, expand the volume), then fix the growth source and add alerts on disk usage trends.

### What is the problem?
A filesystem reaches 100% usage (or inodes run out).

### Symptoms
- `No space left on device`, failed writes, pods evicted for ephemeral storage, database read-only mode.

### Dashboards and metrics
- Filesystem usage and inode usage per node/volume, growth rate, Kubernetes ephemeral-storage evictions.

### Logs to check
- Application write errors, kubelet eviction messages, database logs.

### Commands
```bash
df -h ; df -i
du -xh /var/log | sort -h | tail -20
sudo lsof +L1 | head        # deleted files still held open by processes
```

### Narrowing down the root cause
- Logs without rotation, debug logging left on, deleted-but-open files, core/heap dumps, DB WAL/binlog retention, Kafka retention too long.

### Evidence that confirms it
- Directory growth over time matching the usage graph.

### Fix
- Rotate/truncate, restart processes holding deleted files, expand the volume, correct retention.

### Prevention
- Log to stdout in containers, logrotate, ephemeral-storage limits, disk usage alerts with growth-based forecasting.

### What to say in the interview
"I find what's growing, free space safely including deleted-but-open files, and then fix rotation and retention so it doesn't recur, with alerts based on growth rate."

### Key points
- Find the growth
- Deleted-but-open files
- Rotation and retention

## Traffic spikes
id: prod-traffic-spikes
level: Medium
time: 10
type: scenario
tags: traffic spike, autoscaling, load shedding, rate limiting, ddos
related: rate-limiting, k8s-hpa, cloud-autoscaling-lb

### Quick
Decide whether the spike is legitimate (marketing event, viral content) or abusive (bots, DDoS, retry storm). Protect the system with rate limiting, autoscaling (with pre-warming for planned events), caching, load shedding of non-critical work and queueing; protect dependencies like the database from being overwhelmed by the scale-out.

### Explanation
A traffic spike can be **legitimate** (sale, marketing campaign, news event, a big customer's batch), **abusive** (bots, scraping, DDoS, credential stuffing) or **self-inflicted** (a client bug in a retry loop, a mobile app release hammering an endpoint, retry storms after a partial outage).

**Absorbing spikes**
- **Autoscaling** (HPA, ASGs), but it reacts in minutes and JVM warm-up delays capacity; for known events, **scale out beforehand** (scheduled scaling) and pre-warm caches.
- **Caching and CDN** to keep repeated reads away from the backend.
- **Queues** to buffer writes and process at a sustainable rate (e.g. orders accepted then processed).
- **Rate limiting** per client and **load shedding**: reject low-priority traffic early (with 429/503 + Retry-After) to protect critical paths; better to serve 90% of users well than 100% badly.
- **Bulkheads and circuit breakers** so overloaded dependencies degrade features instead of everything.
- **Graceful degradation**: disable expensive features (recommendations, search suggestions) under load via feature flags.
- **Protect the database**: connection limits, read replicas, caching; it's usually the first thing to fall over and the hardest to scale quickly.

**A worked example**: a flash sale at 12:00 brings 20× traffic. Product pages hold (CDN), but checkout fails because inventory reservation does `SELECT … FOR UPDATE` on a single hot row per product, and DB connections run out. Mitigation during the event: virtual waiting room to admit users gradually, increase pool and pods. Fix afterwards: pre-load sale stock into Redis with atomic decrements (Lua), create orders asynchronously from a queue, scheduled pre-scaling, load tests at 30× before the next sale.

### What is the problem?
Incoming traffic far exceeds normal levels.

### Symptoms
- Latency and errors rise, autoscaling lags, database saturation, queue backlogs.

### Dashboards and metrics
- Requests per second by route, client, region and user agent; error rates; autoscaling events; DB connections.

### Logs to check
- Access logs for top clients/IPs/paths, WAF logs.

### Commands
```bash
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head      # top client IPs
kubectl get hpa -n orders
```

### Narrowing down the root cause
- Concentrated sources/user agents → bots/abuse; broad organic → real demand; same clients repeating failures → retry storm.

### Evidence that confirms it
- Traffic breakdown by source and route.

### Fix
- WAF/rate limits for abuse; scale out and enable caching for real demand; shed or defer non-critical features; virtual waiting room for extreme events.

### Prevention
- Capacity planning and load tests for known events, pre-scaling, per-client quotas, retry budgets.

### What to say in the interview
"I classify the spike first; abusive traffic gets blocked at the edge, real demand gets scaled and cached, and I make sure scaling out doesn't just move the bottleneck to the database."

### Key points
- Legitimate vs abusive vs retry storm
- Edge protection and quotas
- Scale and protect dependencies

## Distributed tracing failures
id: prod-distributed-tracing-failures
level: Medium
time: 10
type: scenario
tags: distributed tracing, context propagation, sampling, opentelemetry
related: distributed-tracing, observability-micrometer-otel

### Quick
Broken or missing traces usually come from lost context propagation (async executors, message headers, unsupported clients), inconsistent sampling decisions between services, collector overload dropping spans, or mismatched propagation formats (B3 vs W3C). Fix propagation at boundaries and align sampling and formats.

### Explanation
"Distributed tracing isn't working" usually means **broken or missing traces**: a request shows up as several unrelated traces, spans are missing for some services, or nothing arrives at the tracing backend. Since tracing is how you debug cross-service problems, gaps hurt exactly when you need it most.

**Common causes**
- **Context not propagated**:
  - A service uses an HTTP client that isn't instrumented (a raw client created with `new` instead of the auto-configured `RestClient.Builder`/`WebClient.Builder` bean).
  - **Async boundaries**: `@Async`, `CompletableFuture`, custom thread pools, reactive operators where the context isn't carried to the new thread (need context-propagating executors / Micrometer context propagation).
  - **Messaging**: trace headers not added to Kafka/SQS messages or not extracted by consumers.
  - Proxies or gateways stripping `traceparent`/`b3` headers, or **mixed propagation formats** (B3 in one service, W3C in another).
- **Sampling**: inconsistent sampling decisions per service (head sampling not respected), or sampling rate too low to find specific requests.
- **Export problems**: collector unreachable, exporter misconfigured, batch queue dropping spans under load, wrong endpoint/protocol (gRPC vs HTTP OTLP).
- **Clock skew** making spans look out of order.

**A worked example**: traces for checkout end at the order service; the payment service's spans appear as separate root traces. The order service calls payment through a `RestTemplate` built with `new RestTemplate()` in a config class, so it isn't instrumented. Also, the Kafka `OrderPlaced` consumer starts new traces. Fix: build clients from the auto-configured builders, enable observation on `KafkaTemplate` and listener containers so trace headers flow through messages, standardise on W3C propagation. Traces become end-to-end.

### What is the problem?
Traces are fragmented, missing spans, or absent for many requests.

### Symptoms
- Traces stop at a service boundary or async hop; logs lack trace IDs; collector shows dropped spans.

### Dashboards and metrics
- Collector received/dropped/exported spans, exporter errors, trace completeness ratio.

### Logs to check
- Application logs with/without `traceId` in MDC, collector logs.

### Commands
```bash
curl -s -H 'traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' https://orders.internal/api/v1/orders/1 -o /dev/null -w '%{http_code}\n'
# then search that trace id in Tempo/Jaeger and in downstream logs
```

### Narrowing down the root cause
- Gaps at `@Async`/executor boundaries → context not propagated (use context-propagating executors).
- Gaps at Kafka → headers not injected/extracted.
- Random missing traces → sampling decided independently per service.

### Evidence that confirms it
- A test request with a known `traceparent` showing exactly where the chain breaks.

### Fix
- Instrumented clients and executors, Micrometer context propagation, W3C trace context everywhere, parent-based sampling, scale/tune the collector.

### Prevention
- Trace completeness checks in staging, standard platform libraries for instrumentation.

### What to say in the interview
"I send a request with a known trace ID and follow it hop by hop; breaks almost always occur at async boundaries, messaging headers or sampling mismatches."

### Key points
- Propagation at async and messaging boundaries
- Consistent formats and parent-based sampling
- Collector capacity
