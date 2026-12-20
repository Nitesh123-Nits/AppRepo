title: Cloud Fundamentals
blurb: Service models, regions and zones, compute, storage, networking, IAM, autoscaling and load balancers across AWS, Azure and GCP.
group: Cloud

<!-- roadmap:start -->
### Cloud & DevOps roadmap
Work down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.

![Cloud & DevOps roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-cloud)

1. **Cloud basics** · [[cloud-fundamentals|Cloud Fundamentals]]: IaaS, PaaS, SaaS, Regions & AZs, Compute & storage, IAM. *Go deeper:* VPC networking, Autoscaling & LB.
2. **AWS for Java** · [[aws-services|AWS Focus]]: EC2, S3, RDS, SQS & SNS, API Gateway & CDN. *Go deeper:* CloudWatch, Secrets Manager.
3. **Containers** · [[containers-kubernetes|Docker and Kubernetes]]: Docker images, Dockerfile best practice. *Go deeper:* Image size & security.
4. **Kubernetes** · [[containers-kubernetes|Docker and Kubernetes]]: Pods & Deployments, Services & Ingress, Probes, HPA. *Go deeper:* Helm, Troubleshooting.
5. **Delivery** · [[cicd-and-iac|CI/CD, Deployments and Infrastructure as Code]]: CI/CD pipelines, Blue-green & canary, Terraform. *Go deeper:* GitOps.
6. **Operate** · [[observability-and-debugging|Observability and Debugging Toolkit]]: Metrics & logs, K8s troubleshooting. *Go deeper:* Cost awareness.
<!-- roadmap:end -->

## IaaS, PaaS, SaaS (and serverless)
id: cloud-service-models
level: Easy
time: 5
tags: iaas, paas, saas, serverless, shared responsibility
related: aws-core-services

### Quick
**IaaS**: you rent VMs, networks and disks and manage the OS upwards (EC2, Azure VMs, Compute Engine). **PaaS**: you deploy code or containers and the platform runs it (Elastic Beanstalk, App Service, Cloud Run, managed Kubernetes partially). **SaaS**: finished software (Gmail, Salesforce). **Serverless/FaaS**: functions or containers that scale to zero, billed per use (Lambda, Cloud Functions). The **shared responsibility model** shifts more operations to the provider as you move up.

### Explanation
Cloud service models describe **how much of the stack you manage versus the provider**. Picture the layers: hardware → virtualisation → operating system → runtime → your application → your data.

![The higher up you go, the more the provider manages](illus:service-models)

- **IaaS (Infrastructure as a Service)**: the provider gives you virtual machines, disks and networks (AWS EC2, EBS, VPC). You manage the OS, patches, runtime, scaling and your app. Maximum control, most operational work. Like renting an empty flat.
- **PaaS (Platform as a Service)**: you hand over your code or container; the platform runs, scales and patches it (AWS Elastic Beanstalk, Google App Engine, Heroku, Azure App Service; managed databases like RDS are platform services too). Less control, much less ops. Like a furnished serviced apartment.
- **SaaS (Software as a Service)**: complete applications you just use (Gmail, Salesforce, Jira, Slack). No infrastructure to manage at all.
- **Serverless / FaaS**: you deploy functions (AWS Lambda) or containers (Fargate, Cloud Run) and pay per execution; the provider handles servers and scaling, including scaling to zero. Great for event-driven, spiky workloads; watch for cold starts (JVM startup matters: SnapStart, GraalVM native images), execution time limits and harder local testing.
- **Containers as a Service / managed Kubernetes** (EKS, GKE, AKS) sit between IaaS and PaaS: the control plane is managed, you manage workloads and often nodes.

**The shared responsibility model**: the provider secures the cloud (data centres, hardware, hypervisor); you secure what you put in it (IAM, network rules, data encryption, OS patching on IaaS). The more managed the service, the more the provider takes on.

**How teams choose**: managed services by default (RDS over self-run PostgreSQL on EC2) to reduce operational burden, Kubernetes for many containerised microservices, Lambda for event-driven glue and irregular workloads.

### Answer
- Trade-off: control and portability (IaaS) vs speed and less ops (PaaS/serverless).
- Managed databases, queues and caches are the biggest productivity win for backend teams.
- Lock-in grows with proprietary services; mitigate where it matters (standard protocols: PostgreSQL, Kafka API, S3 API).

### How to say it in the interview
"IaaS gives virtual machines, storage and networks where I manage the OS and runtime; PaaS runs my code or containers and handles scaling and patching; SaaS is a finished application; and serverless runs functions or containers on demand, scaling to zero but with cold starts and limits. Under the shared responsibility model the provider secures the infrastructure and I secure identities, configuration and data. I prefer managed services to reduce operational work."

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

### Explanation
- A **region** is a geographic area (e.g. `ap-south-1` Mumbai, `us-east-1` N. Virginia) containing several data centres. Regions are independent: an outage in one usually doesn't affect others.
- An **availability zone (AZ)** is one or more physically separate data centres within a region, with independent power, cooling and networking, connected to other AZs by low-latency links (single-digit milliseconds).
- **Edge locations / PoPs** are many smaller sites worldwide used by CDNs (CloudFront) and DNS (Route 53).

![A region contains several isolated availability zones](illus:bb-cloud)

**Designing for failures**
- **Multi-AZ** is the baseline for production: run instances in at least 2–3 AZs behind a load balancer, use Multi-AZ databases (synchronous standby in another AZ, automatic failover), and spread Kubernetes nodes and pods across zones (topology spread constraints). This survives a data-centre failure with almost no data loss.
- **Multi-region** protects against a whole region failing and reduces latency for global users, but is much harder: cross-region replication is asynchronous (possible data loss on failover), you need global routing (Route 53 latency/failover routing), and active-active writes create conflicts. Use it when the business needs it (strict RTO/RPO, data residency, global latency).

**Choosing a region**: proximity to users (latency), **data residency laws** (e.g. Indian payment data must stay in India), service availability (new services launch in some regions first) and price.

**Cost note**: traffic between AZs and between regions is billed; chatty cross-AZ calls add up.

### Answer
- Multi-AZ: stateless services spread by the load balancer and autoscaling group; databases with synchronous standby (RDS Multi-AZ).
- Multi-region: async replication, DNS/global load balancing failover, conflict handling for writes.
- Cross-AZ data transfer costs money; chatty cross-AZ traffic shows up on bills.
- Data residency laws may pin data to a region.

### How to say it in the interview
"A region is an independent geographic area made of several availability zones, which are isolated data centres with separate power and networking but low-latency links. For production I deploy across at least two or three AZs with a load balancer and Multi-AZ databases, which survives a data-centre outage. Multi-region adds protection against regional failures and lowers global latency, but brings asynchronous replication, global routing and conflict handling, so I use it when RTO, RPO, residency or latency requirements justify it."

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

### Explanation
Almost every cloud architecture combines three building blocks.

**Compute**
- **Virtual machines** (EC2): full control; you pick instance types (general, compute-optimised, memory-optimised, ARM/Graviton for cost) and pricing (on-demand, reserved/savings plans, spot for interruptible work).
- **Containers**: ECS/EKS on EC2 or **Fargate** (serverless containers, no nodes to manage).
- **Functions**: Lambda for event-driven code.

**Storage**
- **Block storage** (EBS): a disk attached to one VM; databases and boot volumes.
- **File storage** (EFS): a shared network file system mounted by many instances.
- **Object storage** (S3): files by key over HTTP, virtually unlimited and highly durable, with storage classes (Standard → Infrequent Access → Glacier) and lifecycle rules. The default for uploads, backups, logs, data lakes.
- **Databases** as managed services: RDS/Aurora (relational), DynamoDB (key-value), ElastiCache (Redis), OpenSearch.

**Networking**
- **VPC**: your private network; **subnets** per AZ, **public** (route to an internet gateway) and **private** (no direct internet; outbound via a **NAT gateway**).
- **Security groups** (stateful, per instance/ENI firewall rules) and **network ACLs** (stateless, per subnet).
- **Load balancers**: ALB (HTTP/L7), NLB (TCP/L4).
- **Private connectivity**: VPC endpoints/PrivateLink (reach S3 or other services without the internet), VPC peering/Transit Gateway, VPN/Direct Connect to on-premises.
- **DNS** (Route 53) and **CDN** (CloudFront).

**Typical layout for a Java service**: ALB in public subnets → ECS/EKS tasks in private subnets across 3 AZs → RDS Multi-AZ and ElastiCache in private subnets → S3 via a VPC endpoint → NAT gateway for outbound calls to partner APIs.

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

### How to say it in the interview
"Compute is VMs, containers on ECS, EKS or Fargate, or Lambda functions; storage is block volumes for single instances, shared file systems, object storage like S3 for files and backups, plus managed databases and caches; networking is a VPC with public and private subnets per AZ, security groups, NAT for outbound traffic, load balancers, VPC endpoints and DNS. A typical service puts the load balancer in public subnets and the application and data tiers in private subnets across three AZs."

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

### Explanation
**IAM (Identity and Access Management)** controls **who** (identity) can do **what** (actions) on **which resources**, under **which conditions**.

**Core pieces (AWS terms; other clouds are similar)**
- **Users**: long-lived identities for people (prefer SSO/IAM Identity Center instead of individual IAM users).
- **Groups**: collections of users sharing permissions.
- **Roles**: identities **assumed temporarily** by services, applications or federated users; they issue short-lived credentials. EC2 instance profiles, ECS task roles and **EKS IRSA / Pod Identity** give workloads credentials without storing keys.
- **Policies**: JSON documents listing allowed/denied actions on resources, e.g. allow `s3:GetObject` on `arn:aws:s3:::invoices-bucket/*`. Identity-based (attached to users/roles) and resource-based (attached to S3 buckets, KMS keys, SQS queues).
- **Evaluation**: everything is denied by default; an explicit **Deny** always wins over any Allow.

**Least privilege in practice**
- Grant only the actions and resources a workload needs (not `s3:*` on `*`).
- One role per service; separate roles per environment.
- **No long-lived access keys** in code, config or CI: use roles, OIDC federation for GitHub Actions/Jenkins, and short-lived credentials.
- Conditions: restrict by source VPC endpoint, required MFA, tags, IP ranges.
- Guardrails: AWS Organizations **SCPs** (service control policies) limit what any account can do; **permission boundaries** cap what delegated admins can grant.
- Review with IAM Access Analyzer, last-accessed data, and CloudTrail audit logs.

**Example**: an order service on EKS gets a role (via IRSA) that can `sqs:SendMessage` to the orders queue, `s3:PutObject` to `invoices/` and `secretsmanager:GetSecretValue` for its DB secret, nothing else.

### Answer
- Policy evaluation (AWS): explicit deny > explicit allow > implicit deny; SCPs and permission boundaries cap what can be granted.
- Human access via SSO with MFA; break-glass accounts monitored.
- Rotate and avoid long-lived keys; detect unused permissions (IAM Access Analyzer).

### How to say it in the interview
"IAM defines which identity can perform which actions on which resources under which conditions. People use SSO, workloads assume roles with short-lived credentials, such as ECS task roles or IRSA on EKS, and policies are deny-by-default with explicit denies winning. I apply least privilege with one narrowly scoped role per service and environment, avoid long-lived access keys by using roles and OIDC federation for CI, add guardrails with SCPs, and audit with CloudTrail and Access Analyzer."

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

### Explanation
**Load balancers** spread traffic across healthy targets:
- **ALB (Application Load Balancer)**: HTTP/HTTPS, layer 7. Path/host routing, TLS termination, WebSockets, HTTP/2, integrates with WAF, Cognito auth. Default for web APIs.
- **NLB (Network Load Balancer)**: TCP/UDP, layer 4. Extremely high throughput, static IPs, preserves client IP, for non-HTTP protocols or very low latency.
- **Health checks** remove failing targets; **connection draining / deregistration delay** lets in-flight requests finish during deployments.

**Autoscaling** adjusts capacity to demand:
- **EC2 Auto Scaling Groups**: min/desired/max instances across AZs, replacing unhealthy instances automatically.
- **Scaling policies**:
  - *Target tracking*: keep a metric at a target (CPU 60%, ALB requests per target 1,000). Simplest and most common.
  - *Step scaling*: add N instances when a threshold is crossed.
  - *Scheduled*: scale up before known peaks (sale at 10 AM, lunch-time orders).
  - *Predictive*: forecast from history.
- **Containers**: ECS Service Auto Scaling, Kubernetes HPA for pods plus Cluster Autoscaler/Karpenter for nodes.
- **Serverless** scales per request automatically (with concurrency limits).

**Getting it right**
- Scale on a metric that reflects load: CPU for CPU-bound services; request rate, latency or **queue depth** (consumer lag) for I/O-bound services and workers.
- Account for **warm-up**: JVM apps need time before they're fast; use readiness checks and instance warm-up periods, and scale out early (lower target).
- **Cooldowns** to avoid flapping; scale in slowly.
- Remember **downstream limits**: more app instances mean more database connections.
- Set sensible **max** limits to cap cost and protect dependencies.

### Answer
- Scale on the right signal: CPU for compute-bound, request count per target or queue depth/lag for I/O-bound and workers.
- Warm-up and cooldown periods prevent flapping; JVM services need warm-up time before full traffic.
- Scale-in protection for instances doing long jobs; graceful shutdown hooks.

### How to say it in the interview
"An ALB handles HTTP routing, TLS and health checks at layer 7 and an NLB handles TCP at layer 4 with very high throughput. Auto Scaling keeps capacity across AZs and scales with target tracking on CPU, request count or queue depth, plus scheduled scaling for known peaks. I account for JVM warm-up with readiness checks, use cooldowns to avoid flapping, cap the maximum and remember that more instances mean more load on databases and other downstream limits."

### Key points
- Policy types and signals
- ALB vs NLB
- Warm-up, cooldown, draining

### Mistakes
- Scaling workers on CPU when the backlog (queue depth) is what matters.

### Follow-ups
- Why can autoscaling make a database outage worse? (More instances → more connections and retries.)
