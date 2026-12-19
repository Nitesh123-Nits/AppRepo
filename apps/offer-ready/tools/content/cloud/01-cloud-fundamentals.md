title: Cloud Fundamentals
blurb: Service models, regions and zones, compute, storage, networking, IAM, autoscaling and load balancers across AWS, Azure and GCP.
group: Cloud

## IaaS, PaaS, SaaS (and serverless)
id: cloud-service-models
level: Easy
time: 5
tags: iaas, paas, saas, serverless, shared responsibility
related: aws-core-services

### Quick
**IaaS**: you rent VMs, networks and disks and manage the OS upwards (EC2, Azure VMs, Compute Engine). **PaaS**: you deploy code or containers and the platform runs it (Elastic Beanstalk, App Service, Cloud Run, managed Kubernetes partially). **SaaS**: finished software (Gmail, Salesforce). **Serverless/FaaS**: functions or containers that scale to zero, billed per use (Lambda, Cloud Functions). The **shared responsibility model** shifts more operations to the provider as you move up.

### Answer
- Trade-off: control and portability (IaaS) vs speed and less ops (PaaS/serverless).
- Managed databases, queues and caches are the biggest productivity win for backend teams.
- Lock-in grows with proprietary services; mitigate where it matters (standard protocols: PostgreSQL, Kafka API, S3 API).

### Key points
- Who manages what in each model
- Shared responsibility
- Managed services and lock-in

### Mistakes
- Assuming the provider secures your application configuration (IAM, open buckets are on you).

### Follow-ups
- When would you choose Lambda over a container on ECS/EKS? (Spiky, event-driven, short tasks; avoid for latency-sensitive steady load with cold starts or long runs.)

## Regions and availability zones
id: cloud-regions-azs
level: Easy
time: 5
tags: regions, availability zones, multi-az, multi-region, latency
related: availability-reliability, disaster-recovery

### Quick
A **region** is a geographic area with several isolated **availability zones** (separate data centres with independent power/networking, low-latency links). Deploy across ≥ 2–3 AZs for high availability; go multi-region for disaster recovery, data residency or global latency, at higher cost and complexity.

### Answer
- Multi-AZ: stateless services spread by the load balancer and autoscaling group; databases with synchronous standby (RDS Multi-AZ).
- Multi-region: async replication, DNS/global load balancing failover, conflict handling for writes.
- Cross-AZ data transfer costs money; chatty cross-AZ traffic shows up on bills.
- Data residency laws may pin data to a region.

### Key points
- Region vs AZ isolation
- Multi-AZ for HA, multi-region for DR/latency
- Cost and residency considerations

### Mistakes
- Running a "highly available" service in one AZ.

### Follow-ups
- What breaks first in a full-region outage of your stack? (Often IAM/DNS/CI dependencies or single-region databases.)

## Compute, storage and networking building blocks
id: cloud-compute-storage-networking
level: Medium
time: 8
tags: compute, storage, networking, block storage, object storage, file storage, vpc
related: aws-core-services, object-storage

### Quick
**Compute**: VMs, containers (managed orchestration), functions. **Storage**: block (EBS: disks for one instance, low latency), file (EFS: shared POSIX), object (S3: HTTP blobs, cheapest, most durable), plus managed databases. **Networking**: VPCs with subnets (public/private), route tables, NAT gateways, security groups (stateful, per instance) and NACLs (stateless, per subnet), load balancers, private endpoints, DNS.

### Answer
| Need | AWS | Azure | GCP |
|---|---|---|---|
| VMs | EC2 | Virtual Machines | Compute Engine |
| Kubernetes | EKS | AKS | GKE |
| Functions | Lambda | Functions | Cloud Functions / Run |
| Object storage | S3 | Blob Storage | Cloud Storage |
| Relational DB | RDS / Aurora | Azure SQL / PostgreSQL | Cloud SQL / AlloyDB |
| Queue | SQS | Service Bus / Queue | Pub/Sub |
| CDN | CloudFront | Front Door / CDN | Cloud CDN |

### Key points
- Block vs file vs object storage
- VPC, subnets, security groups vs NACLs
- Cross-cloud service mapping

### Mistakes
- Putting databases in public subnets.

### Follow-ups
- How do private services reach S3 without the internet? (VPC gateway endpoints.)

## IAM: identities, roles and least privilege
id: cloud-iam
level: Medium
time: 8
tags: iam, roles, policies, least privilege, irsa, workload identity
related: aws-core-services, k8s-configmaps-secrets

### Quick
IAM controls **who** (users, roles, service accounts) can do **what** (actions) on **which resources**, under **conditions**. Workloads should assume **roles** with short-lived credentials (instance profiles, IRSA/EKS Pod Identity, GCP Workload Identity), never embed access keys. Grant least privilege, scope by resource ARN, and audit with CloudTrail.

### Answer
- Policy evaluation (AWS): explicit deny > explicit allow > implicit deny; SCPs and permission boundaries cap what can be granted.
- Human access via SSO with MFA; break-glass accounts monitored.
- Rotate and avoid long-lived keys; detect unused permissions (IAM Access Analyzer).

### Key points
- Roles and short-lived credentials for workloads
- Least privilege and resource scoping
- Evaluation logic
- Auditing

### Mistakes
- `"Action": "*", "Resource": "*"` on application roles.

### Follow-ups
- How does a Spring Boot pod on EKS get S3 access without secrets? (IRSA: service account annotated with a role; the SDK picks up web-identity credentials.)

## Autoscaling and load balancers in the cloud
id: cloud-autoscaling-lb
level: Medium
time: 7
tags: autoscaling, alb, nlb, target tracking, scaling policies
related: load-balancing, k8s-hpa

### Quick
Autoscaling adds/removes instances based on metrics: target tracking (keep CPU at 50%), step scaling, scheduled scaling, or predictive. Pair with load balancers: **ALB** (L7, HTTP routing, WebSockets, gRPC), **NLB** (L4, extreme throughput, static IPs, TLS passthrough), **GWLB** for appliances. Health checks and connection draining make scaling safe.

### Answer
- Scale on the right signal: CPU for compute-bound, request count per target or queue depth/lag for I/O-bound and workers.
- Warm-up and cooldown periods prevent flapping; JVM services need warm-up time before full traffic.
- Scale-in protection for instances doing long jobs; graceful shutdown hooks.

### Key points
- Policy types and signals
- ALB vs NLB
- Warm-up, cooldown, draining

### Mistakes
- Scaling workers on CPU when the backlog (queue depth) is what matters.

### Follow-ups
- Why can autoscaling make a database outage worse? (More instances → more connections and retries.)
