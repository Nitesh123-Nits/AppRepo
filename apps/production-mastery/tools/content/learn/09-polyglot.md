---
id: polyglot
title: Beyond Java: Polyglot Playbook
blurb: The same troubleshooting method for Go, Python, Node.js, .NET, Rust, PHP and Kotlin services.
icon: git
order: 9
---

The method does not change with the language: **symptom, evidence, hypothesis, test, mitigate, fix, prevent.** What changes is the runtime: how memory, concurrency and failure look, and which tools reveal them. Use the scenarios in this app for the architecture-level problem, then use this page for the runtime-level tools.

## Quick map: runtime problems and tools

| Runtime | Concurrency model | Memory | Profiler / dump |
|---|---|---|---|
| JVM (Java, Kotlin) | OS threads (virtual threads in 21+) | GC heap + native | `jcmd`, JFR, async-profiler, MAT |
| Go | Goroutines, scheduler | GC heap | `pprof`, `go tool trace` |
| Python | Threads (GIL), asyncio, processes | Refcount + GC | `py-spy`, `tracemalloc` |
| Node.js | Single-threaded event loop | V8 heap + native | `--inspect`, clinic, heap snapshots |
| .NET | Thread pool, async/await | GC heap (generations) | `dotnet-counters`, `dotnet-dump`, `dotnet-trace` |
| Rust | Threads, async runtimes (tokio) | No GC, ownership | `tokio-console`, `perf`, flamegraph |
| PHP | Process per request (FPM) | Per request | Xdebug/XHProf, FPM status |

## Go

**Typical incidents**: goroutine leaks, blocked channels, unbounded concurrency, GC pressure from allocations, missing context cancellation, lock contention.

```text
# Enable in the service:  import _ "net/http/pprof"
curl -s localhost:6060/debug/pprof/goroutine?debug=2 | head -100     # all goroutine stacks
go tool pprof -http=:8080 http://localhost:6060/debug/pprof/profile?seconds=30   # CPU
go tool pprof http://localhost:6060/debug/pprof/heap                              # memory
curl -s localhost:6060/debug/pprof/mutex?debug=1                                  # lock contention
```

- **Goroutine count rising** = leak. Group stacks: many goroutines blocked on `chan send` or `select` with no receiver.
- Always pass `context.Context`, set `http.Client{Timeout: ...}` and bound concurrency with a semaphore or worker pool.
- `GOMEMLIMIT` and `GOGC` tune the GC; in containers set `GOMEMLIMIT` to about 90% of the limit to avoid OOMKills.
- Race detector: `go test -race`, and `go run -race` in staging.

## Python (FastAPI, Django, Flask)

**Typical incidents**: blocking calls inside `async def` handlers, GIL-bound CPU work, worker exhaustion (gunicorn/uvicorn), memory growth from caches and large objects, slow ORM queries.

```text
py-spy dump --pid <pid>                        # stack of every thread, no restart needed
py-spy top --pid <pid>                         # live hot functions
py-spy record -d 30 -o profile.svg --pid <pid> # flame graph
```

- A blocking call (`requests.get`, a sync DB driver) inside `async def` **stalls the event loop** for all requests. Use async clients or `run_in_executor`.
- CPU-heavy code needs processes (gunicorn workers, Celery), not threads.
- Size workers from cores and memory; one worker per core for sync, fewer for async.
- Memory: `tracemalloc` snapshots compare allocation sites over time.
- Django/SQLAlchemy N+1: `select_related` / `prefetch_related` / `joinedload`, and log query counts.

## Node.js (Express, NestJS)

**Typical incidents**: event loop blocked by synchronous work, unhandled promise rejections, memory leaks via closures and listeners, connection pool exhaustion, too many open sockets.

```text
node --inspect app.js                              # attach Chrome DevTools
node --heapsnapshot-signal=SIGUSR2 app.js          # kill -USR2 <pid> writes a heap snapshot
clinic doctor -- node app.js                       # detect event loop delay, CPU, memory
```

- Measure **event loop delay** (`perf_hooks.monitorEventLoopDelay`). Rising delay with low CPU on other cores means one blocking function.
- Avoid sync fs/crypto/JSON.parse of huge payloads in handlers; offload to worker threads.
- Set `--max-old-space-size` below the container limit (about 75%).
- Always handle `unhandledRejection`; set timeouts on outbound calls; use `AbortController`.
- Memory leaks: compare two heap snapshots, look at retained closures, event listeners (`MaxListenersExceededWarning`) and caches.

## .NET (ASP.NET Core)

**Typical incidents**: thread pool starvation from sync-over-async (`.Result`, `.Wait()`), `HttpClient` misuse (new instance per request, socket exhaustion), EF Core N+1 and tracking overhead, GC pauses in Gen2.

```text
dotnet-counters monitor --process-id <pid> System.Runtime Microsoft.AspNetCore.Hosting
dotnet-dump collect -p <pid> && dotnet-dump analyze <file>   # then: clrstack, dumpheap -stat, gcroot
dotnet-trace collect -p <pid> --duration 00:00:30
```

- `ThreadPool Queue Length` rising and CPU low = starvation. Remove blocking on async code.
- Use `IHttpClientFactory`; one `HttpClient` per request leaks sockets in TIME_WAIT.
- EF Core: `AsNoTracking` for reads, `Include`/projections to avoid N+1, check generated SQL.
- Server GC vs workstation GC and container memory limits affect pauses.

## Rust

**Typical incidents**: blocking inside async tasks (stalls tokio workers), unbounded channels growing memory, deadlocks from lock ordering or holding a lock across `.await`, panics crashing tasks.

```text
tokio-console                                  # live view of tasks stuck or slow
perf record -g -p <pid> -- sleep 30; perf script | stackcollapse-perf.pl | flamegraph.pl > f.svg
RUST_BACKTRACE=1                               # readable panics
```

- Do blocking work with `spawn_blocking`. Holding a `std::sync::Mutex` guard across `.await` can deadlock.
- Use bounded channels for backpressure.
- No GC means memory problems are leaks via `Rc`/`Arc` cycles or unbounded structures; check allocator stats (jemalloc).

## PHP (Laravel, Symfony with PHP-FPM)

**Typical incidents**: FPM workers exhausted by slow requests, opcache problems, slow DB queries, memory limits per request, queue workers that grow memory.

```text
curl -s localhost/fpm-status?full                # active/idle workers, slow requests
php-fpm -tt                                      # effective config
tail -f /var/log/php-fpm/slow.log                # enable request_slowlog_timeout
```

- `pm.max_children` times per-request memory must fit the container. Exhausted children = queued or refused requests (502/504 at the proxy).
- Enable `request_slowlog_timeout` to capture stack traces of slow requests.
- Laravel: eager load relations (`with()`), cache config and routes, restart long-running queue workers periodically (`--max-jobs`, `--max-time`).

## Kotlin (JVM) specifics

Kotlin runs on the JVM, so all JVM tools apply. Additional notes:

- **Coroutines**: a blocking call inside a coroutine on `Dispatchers.Default` starves it; use `Dispatchers.IO` or `withContext`. Thread dumps show `DefaultDispatcher-worker-N` threads.
- Missing `timeout` (`withTimeout`) and unstructured `GlobalScope` launches leak work.
- Ktor/Spring WebFlux share the **never block the event loop** rule.
- Debug coroutines with the `kotlinx-coroutines-debug` agent and `DebugProbes.dumpCoroutines()`.

## Cross-language checklist

1. **Concurrency**: what is the unit of concurrency, and what bounds it?
2. **Blocking**: is anything blocking where it should not (event loop, async runtime, shared pool)?
3. **Timeouts and cancellation**: do all outbound calls have them?
4. **Memory**: what grows, and what limit applies in the container?
5. **Pools**: DB, HTTP and worker pools sized against dependencies.
6. **Observability**: metrics, structured logs with trace IDs and tracing in every language.
7. **Graceful shutdown**: handle SIGTERM, stop accepting, finish in-flight, exit within the grace period.
