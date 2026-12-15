---
id: k8s-lab
title: Kubernetes Troubleshooting Lab
blurb: Pod lifecycle, probes, resources, scheduling, networking and rollouts, with the commands that matter.
icon: box
order: 7
---

Kubernetes problems are usually **configuration meeting reality**: limits, probes, selectors and capacity. The cluster is very good at telling you what is wrong, if you read the events.

## Triage in four commands

```text
kubectl get pods -n <ns> -o wide                    # status, restarts, node
kubectl describe pod <pod> -n <ns>                  # last state, events, probes
kubectl logs <pod> -n <ns> --previous --tail=100    # why the last container died
kubectl get events -n <ns> --sort-by=.lastTimestamp | tail -20
```

## Pod status decoder

| Status | Meaning | Where to look |
|---|---|---|
| `Pending` | Not scheduled | Events: Insufficient cpu/memory, taints, PVC unbound |
| `ContainerCreating` | Pulling image, mounting volumes | Events: FailedMount, pull progress |
| `ImagePullBackOff` / `ErrImagePull` | Cannot pull image | Tag exists? Pull secret? Registry rate limit? |
| `CrashLoopBackOff` | Container exits repeatedly | `logs --previous`, exit code |
| `OOMKilled` (last state) | Exceeded memory limit | Limit vs working set |
| `Error` + exit 1 | Application error | Startup logs |
| `Evicted` | Node pressure | Node conditions, QoS class |
| `Running` but not `Ready` | Readiness probe failing | Probe events, health endpoint |
| `Terminating` (stuck) | Finalizer or slow shutdown | `terminationGracePeriodSeconds`, finalizers |

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Clean exit (a job, or app exited by itself) |
| 1 | Application error |
| 137 | SIGKILL: OOMKilled, or killed after grace period |
| 143 | SIGTERM: stopped by Kubernetes (rollout, probe, eviction) |
| 139 | Segfault |

## Resources: requests and limits

- **Requests** decide scheduling and are the guaranteed share. **Limits** are the ceiling.
- **Memory over limit = OOMKilled.** CPU over limit = throttled (slow), not killed.
- QoS class: *Guaranteed* (requests = limits), *Burstable*, *BestEffort*. Eviction order: BestEffort, then Burstable, then Guaranteed.

```yaml
resources:
  requests: { cpu: "500m", memory: "1Gi" }
  limits:   { memory: "1Gi" }          # no CPU limit for latency-critical services is a valid choice
```

> [!WARN] CPU limits cause throttling even when the node is idle. Check `container_cpu_cfs_throttled_periods_total` before blaming the code.

## Probes

| Probe | Purpose | Failure effect |
|---|---|---|
| `startupProbe` | Gives slow apps time to start | Container restarted |
| `livenessProbe` | Detect a stuck process | Container restarted |
| `readinessProbe` | Can serve traffic now | Removed from Service endpoints |

Rules:

1. **Liveness must be shallow**: internal state only. If it checks the database, a database outage restarts every pod.
2. **Readiness** reflects ability to serve. It may depend on critical dependencies.
3. Use `startupProbe` for slow-starting apps instead of large `initialDelaySeconds`.
4. Timeouts must exceed worst-case GC pause and CPU throttling.

```yaml
startupProbe:   { httpGet: { path: /actuator/health/liveness, port: 8080 }, failureThreshold: 30, periodSeconds: 5 }
livenessProbe:  { httpGet: { path: /actuator/health/liveness, port: 8080 }, periodSeconds: 10, timeoutSeconds: 3, failureThreshold: 3 }
readinessProbe: { httpGet: { path: /actuator/health/readiness, port: 8080 }, periodSeconds: 5, timeoutSeconds: 2, failureThreshold: 3 }
```

## Scheduling failures

```text
kubectl describe pod <pod> | sed -n '/Events:/,$p'
kubectl describe nodes | grep -A6 'Allocated resources'
kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints
```

Typical messages: `Insufficient cpu`, `node(s) had untolerated taint`, `didn't match Pod's node affinity`, `volume node affinity conflict` (zonal disk in another zone), `exceeded quota`.

## Services, endpoints and ingress

```text
kubectl get svc,endpoints <name>          # empty endpoints = no ready pods behind selector
kubectl get pods -l app=<label>           # does the selector match anything?
kubectl describe ingress <name>
kubectl -n ingress-nginx logs deploy/ingress-nginx-controller --tail=100
```

Empty endpoints have two causes: the Service selector does not match pod labels, or pods are not Ready.

## Rollouts

```text
kubectl rollout status deploy/<d> --timeout=60s
kubectl rollout history deploy/<d>
kubectl rollout undo deploy/<d>             # changes production: confirm context first
```

For zero-downtime deploys:

- `maxUnavailable: 0`, `maxSurge: 1` or a percentage.
- `preStop: sleep 10` so endpoints are removed before SIGTERM takes effect.
- `server.shutdown=graceful` and `terminationGracePeriodSeconds` longer than drain time.
- `PodDisruptionBudget` so drains cannot remove too many pods.

## Autoscaling

- HPA needs CPU **requests** to compute utilisation.
- `kubectl describe hpa` shows current vs target and why it did not scale.
- Scaling is slow: metrics (15-60s) + scheduling + image pull + startup + warm-up. Keep `minReplicas` and node headroom for known peaks.
- CPU is a poor signal for I/O-bound services; scale on requests per second or queue depth (KEDA).

## Nodes

```text
kubectl describe node <node> | sed -n '/Conditions:/,/Addresses:/p'
kubectl top node
kubectl cordon <node>; kubectl drain <node> --ignore-daemonsets --delete-emptydir-data
```

Watch `MemoryPressure`, `DiskPressure`, `PIDPressure`. Logs and image layers fill disks; garbage-collect and rotate.

## Config and secrets

- `CreateContainerConfigError`: missing ConfigMap/Secret or key.
- Env vars are read at start; **changing a Secret does not update running pods' env**.
- Mounted files update eventually, but the app must reload them.
- Compare `helm get values` with live objects when behaviour differs between environments.

## Debugging tools

```text
kubectl exec -it <pod> -- sh
kubectl debug -it <pod> --image=nicolaka/netshoot --target=<container>     # ephemeral debug container
kubectl port-forward <pod> 8080:8080                                         # hit one pod directly
kubectl get pod <pod> -o yaml                                                # the truth about spec and status
```

> [!TIP] `kubectl debug` with an ephemeral container lets you use `tcpdump`, `dig` and `curl` against a minimal image without changing it.

## Safe habits

- **Check your context and namespace** before every command: `kubectl config current-context`.
- Prefer `rollout undo` over hand-editing resources.
- Never `kubectl delete` something you cannot recreate from source control.
- Record every change you make during an incident in the timeline.
