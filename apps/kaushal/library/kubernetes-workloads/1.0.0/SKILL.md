---
name: kubernetes-workloads
description: "Writes and reviews Kubernetes manifests for services - probes, requests and limits, graceful shutdown, rolling updates, autoscaling, disruption budgets, security context and network policy. Use when deploying to Kubernetes or fixing restarts, evictions, dropped requests during deploys, or OOMKilled and throttled pods."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Kubernetes Workloads

## Purpose

Run a service on Kubernetes so that deploys, node failures and traffic peaks go unnoticed by users.

## Scope

Covers stateless services. Databases on Kubernetes need an operator and their own expertise.

## When to use

- Writing or reviewing manifests or Helm charts.
- Requests fail during deploys, or pods restart.

## When not to use

- One small service without scaling needs. A managed container platform costs less attention.

## Prerequisites

- Measured memory and CPU under load, and an image that handles SIGTERM.

## Core principles

- Pods are temporary. Anything that matters lives elsewhere.
- Requests are for scheduling. Limits are for protection.
- Every deploy is a rolling mix of two versions.

## Mandatory engineering rules

1. Set CPU and memory requests from measurements. Set the memory limit equal to the request for the JVM.
2. Be careful with CPU limits. They throttle, and for a JVM that looks like long pauses. If you leave them out, set honest requests.
3. Use a startup probe for slow starts, a readiness probe for "can serve now", and a liveness probe only for "must be restarted". Liveness never checks dependencies.
4. Handle shutdown: fail readiness, wait a few seconds for endpoints to update, finish requests, and keep the total below `terminationGracePeriodSeconds`.
5. Run at least two replicas, spread over nodes and zones with topology spread constraints, and add a PodDisruptionBudget.
6. Roll out with `maxUnavailable: 0` and a small `maxSurge`.
7. Scale on what limits you: CPU for computation, lag or queue length for consumers. Make sure the database can take the connections of `maxReplicas`.
8. Run as non-root with a read-only root file system, no privilege escalation, all capabilities dropped and the `RuntimeDefault` seccomp profile.
9. Give each workload its own service account, and turn off token mounting when it does not call the API.
10. Start from a default-deny network policy, and allow the flows you need.
11. Deploy immutable tags or digests, and keep all manifests in Git.
12. Restart pods when configuration changes, for example with a checksum annotation.

## Recommended implementation patterns

- Kustomize overlays or Helm values for differences between environments. Keep those differences small.
- GitOps with Argo CD or Flux: the cluster follows the repository.
- Database migrations as a separate job before the rollout.

## Project structure

```
deploy/
├── base/ deployment.yaml, service.yaml, pdb.yaml, hpa.yaml, networkpolicy.yaml
└── overlays/ staging/, production/
```

## Naming conventions

- Use the recommended labels: `app.kubernetes.io/name`, `/instance`, `/version`, `/part-of`.

## Security requirements

- A Kubernetes Secret is only encoded. Encrypt etcd, restrict RBAC, and prefer an external secret store.
- Enforce the `restricted` Pod Security Standard on namespaces.
- Do not give CI cluster-admin rights.

## Performance considerations

- Leave at least 25 percent of memory outside the heap.
- Watch throttling (`container_cpu_cfs_throttled_periods_total`) and restarts.

## Testing requirements

- Validate manifests in CI with kubeconform and a policy tool.
- Roll out under load, and expect no failed request.
- Drain a node and watch the service.

## Anti-patterns

- The same endpoint for liveness and readiness that checks the database.
- `kubectl edit` in production.
- `latest` as a tag.
- One replica with a disruption budget, which blocks node upgrades.

## Code examples

- [`examples/deployment.yaml`](examples/deployment.yaml): Probes, resources, shutdown, spreading and a restricted security context.

## Implementation checklist

- [ ] Requests come from measurements.
- [ ] Liveness is independent of other systems.
- [ ] A rollout under load drops no request.
- [ ] The pod passes the restricted security standard.
- [ ] Replicas are spread, and a disruption budget exists.

## Definition of Done

- A deploy, a node drain and a pod kill cause no user-visible error.
- The cluster state can be recreated from Git.

## References

- [Kubernetes: configure probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)
- [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/)
