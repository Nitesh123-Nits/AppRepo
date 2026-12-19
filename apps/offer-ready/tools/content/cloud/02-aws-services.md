title: AWS Focus
blurb: The AWS services backend engineers are asked about, grouped by what they solve.
group: Cloud

## AWS core services for a Java backend
id: aws-core-services
level: Medium
time: 12
tags: aws, ec2, ecs, eks, lambda, s3, rds, dynamodb, elasticache, sqs, sns
related: cloud-compute-storage-networking, aws-messaging-sqs-sns

### Quick
Compute: **EC2** (VMs), **ECS** (AWS-native container orchestration, Fargate for serverless containers), **EKS** (managed Kubernetes), **Lambda** (functions). Data: **S3** (objects), **RDS/Aurora** (managed relational, Aurora with storage-level replication and fast failover), **DynamoDB** (managed key-value), **ElastiCache** (Redis/Memcached). Messaging: **SQS** (queues), **SNS** (pub/sub fan-out), plus MSK (managed Kafka) and EventBridge (event bus).

### Explanation
A typical Java/Spring Boot backend on AWS uses a small, recurring set of services:

| Need | AWS service | Notes |
|---|---|---|
| Run the app | **ECS** (Fargate or EC2), **EKS**, Elastic Beanstalk, **Lambda** | ECS Fargate is the simplest for containers; EKS when standardising on Kubernetes |
| Relational DB | **RDS** (PostgreSQL/MySQL), **Aurora** | Multi-AZ, automated backups, read replicas; Aurora scales storage and replicas faster |
| Key-value / NoSQL | **DynamoDB** | Serverless, single-digit ms, Streams, TTL |
| Cache | **ElastiCache** (Redis/Valkey, Memcached), MemoryDB | Sessions, caching, rate limits |
| Files | **S3** | Uploads, exports, backups, static assets |
| Messaging | **SQS**, **SNS**, **EventBridge**, **MSK** (managed Kafka), Kinesis | Queues, fan-out, event routing, streaming |
| Edge | **CloudFront**, **Route 53**, **API Gateway**, **ALB** | CDN, DNS, managed APIs, load balancing |
| Security | **IAM**, **KMS** (encryption keys), **Secrets Manager**/Parameter Store, **WAF**, **Cognito** | Least privilege, encryption, secrets, auth |
| Observability | **CloudWatch** (logs, metrics, alarms), **X-Ray**, managed Prometheus/Grafana | Plus OpenTelemetry |
| Network | **VPC**, subnets, security groups, NAT, VPC endpoints | Private by default |
| Delivery | **ECR** (container images), CodePipeline/CodeBuild or GitHub Actions, **CloudFormation/CDK/Terraform** | IaC for everything |

**Example architecture**: Route 53 → CloudFront (static assets) and ALB (API) → ECS Fargate tasks in private subnets across 3 AZs running Spring Boot → RDS PostgreSQL Multi-AZ + ElastiCache Redis → SQS/SNS or MSK for async work → S3 for documents → Secrets Manager for credentials, KMS for encryption, CloudWatch + OpenTelemetry for observability, all defined in Terraform/CDK.

The Spring ecosystem integrates through the AWS SDK v2 and **Spring Cloud AWS** (SQS listeners, S3, Secrets Manager/Parameter Store as property sources).

### Answer
- **ECS vs EKS**: ECS is simpler and deeply AWS-integrated; EKS gives portable Kubernetes and its ecosystem at higher operational complexity.
- **Lambda**: cold starts (SnapStart helps Java), 15-minute limit, concurrency limits; great for event glue, not for steady high-throughput APIs.
- **RDS vs Aurora**: Aurora separates compute from a 6-way replicated storage layer across 3 AZs, faster failover, up to 15 read replicas.
- **DynamoDB** for predictable key-value access at any scale; design keys for access patterns ([[dynamodb]]).
- **ElastiCache Redis**: cluster mode for sharding, Multi-AZ with automatic failover.

### How to say it in the interview
"For a Spring Boot backend I'd run containers on ECS Fargate or EKS behind an ALB, use RDS or Aurora PostgreSQL Multi-AZ and ElastiCache Redis, S3 for files, SQS and SNS or MSK for messaging, CloudFront and Route 53 at the edge, Secrets Manager and KMS for secrets and encryption, CloudWatch with OpenTelemetry for observability and ECR plus Terraform or CDK for delivery, everything in private subnets across three AZs."

### Key points
- Service-to-problem mapping
- ECS vs EKS vs Lambda trade-offs
- RDS vs Aurora
- Managed cache and NoSQL options

### Mistakes
- Picking EKS for a two-service app without Kubernetes expertise.

### Follow-ups
- Design the AWS deployment for a Spring Boot service with PostgreSQL, Redis and a Kafka consumer.

## SQS and SNS: queues and fan-out
id: aws-messaging-sqs-sns
level: Medium
time: 7
tags: sqs, sns, fifo, visibility timeout, dlq, fan-out
related: hld-message-queues, kafka-vs-rabbitmq

### Quick
**SQS** is a managed queue: consumers poll, a received message becomes invisible for the **visibility timeout**, and is deleted after successful processing; otherwise it reappears (at-least-once). Standard queues are nearly unlimited throughput with best-effort ordering; **FIFO** queues give ordering per message group and deduplication (lower throughput). **SNS** fans out one message to many subscribers (SQS queues, Lambdas, HTTP, email). SNS → multiple SQS is the classic fan-out pattern.

### Explanation
**SQS (Simple Queue Service)** is a managed **queue**: producers send messages, consumers poll, process and **delete** them.
- **Visibility timeout**: when a consumer receives a message, it's hidden from others for a period; if the consumer doesn't delete it in time (crash, slow processing), it becomes visible again and is redelivered. Set it longer than processing time (or extend it).
- **Standard queues**: nearly unlimited throughput, **at-least-once** delivery, **best-effort ordering** (duplicates and reordering possible): consumers must be idempotent.
- **FIFO queues**: strict ordering per **message group id** and **exactly-once processing** within a 5-minute deduplication window; lower throughput (higher with high-throughput mode).
- **Dead-letter queue (DLQ)**: after `maxReceiveCount` failed attempts, messages move to a DLQ for investigation and redrive.
- **Long polling** (`WaitTimeSeconds` up to 20) reduces empty responses and cost; **delay queues** postpone delivery; messages up to 256 KB (store large payloads in S3 and send a pointer).

**SNS (Simple Notification Service)** is managed **pub/sub**: publish once to a topic, and SNS pushes to all subscribers: SQS queues, Lambda, HTTP endpoints, email/SMS/mobile push. **Message filtering** policies let each subscriber receive only relevant messages.

**SNS + SQS fan-out** is the classic pattern: an `order-events` SNS topic with one SQS queue per consuming service (inventory, email, analytics). Each service gets its own durable copy, processes at its own pace, has its own DLQ, and a slow consumer doesn't affect others.

**Compared with Kafka (MSK)**: SQS/SNS are simpler, serverless and cheap at moderate scale, but have no replay of consumed messages and limited ordering; Kafka suits event streaming with retention, replay, high throughput and stream processing. **EventBridge** adds content-based routing between services and SaaS integrations.

### Answer
- Set visibility timeout > processing time; extend it for long jobs.
- Redrive policy → DLQ after N receives; alarm on DLQ depth.
- Long polling (`WaitTimeSeconds=20`) reduces empty receives and cost.
- Kafka/MSK instead when you need replay, high-throughput streams or many independent consumer groups with retention.

### How to say it in the interview
"SQS is a managed queue where consumers poll, process and delete messages; the visibility timeout causes redelivery if processing doesn't finish, standard queues are at-least-once with best-effort ordering, FIFO queues give ordering per message group with deduplication, and DLQs catch poison messages. SNS is pub/sub that pushes to many subscribers. The common pattern is SNS fan-out to one SQS queue per consumer, each with its own DLQ. For replayable high-throughput streams I'd use Kafka on MSK instead."

### Key points
- Visibility timeout and at-least-once
- Standard vs FIFO
- DLQ redrive
- SNS + SQS fan-out

### Mistakes
- Processing longer than the visibility timeout → duplicates.

### Follow-ups
- How do you guarantee ordering per customer in SQS? (FIFO queue with `MessageGroupId = customerId`.)

## API Gateway, CloudFront and Route 53
id: aws-edge-services
level: Easy
time: 6
tags: api gateway, cloudfront, route 53, dns, edge
related: api-gateway, cdn, load-balancing

### Quick
**Amazon API Gateway** exposes REST/HTTP/WebSocket APIs with auth (Cognito, Lambda authorizers, IAM), throttling, usage plans and Lambda/HTTP integrations. **CloudFront** is AWS's CDN with edge caching, TLS, WAF integration and origin access control for private S3. **Route 53** is DNS with health checks and routing policies (weighted, latency-based, failover, geolocation).

### Explanation
These three services sit at the **front door** of an application.

**Route 53 (DNS)**
- Translates domain names to addresses; alias records point at AWS resources (ALB, CloudFront) at the zone apex.
- **Routing policies**: simple, weighted (canary 10%/90%), latency-based (nearest region), geolocation, **failover** (primary/secondary with health checks): the building block for multi-region DR.
- Low TTLs speed up failover but increase DNS queries.

**CloudFront (CDN)**
- Caches content at hundreds of edge locations close to users: static assets from S3, video segments, cacheable API responses.
- TLS at the edge (ACM certificates), HTTP/2/3, compression, **origin shield** to reduce origin load, **signed URLs/cookies** for private content, **Origin Access Control** so the S3 bucket isn't public, **WAF** and AWS Shield for DDoS protection, edge functions for small request rewrites.
- Cache behaviour controlled by Cache-Control headers and cache policies; invalidate or use versioned file names.

**API Gateway**
- Managed API front door: REST/HTTP APIs and WebSockets in front of Lambda, ALB/NLB (via VPC link) or HTTP backends.
- Built-in **authentication** (IAM, Cognito, JWT authorizers, Lambda authorizers), **throttling** and **usage plans with API keys** for partners, request validation, transformations, caching, stages and canary deployments.
- Great for serverless APIs and partner-facing APIs with quotas; for high-throughput container services, an ALB (plus your own gateway like Spring Cloud Gateway) is often cheaper.

**Typical setup**: `api.example.com` (Route 53) → CloudFront (+WAF) → API Gateway or ALB → services; `static.example.com` → CloudFront → S3.

### Answer
- Common edge stack: Route 53 → CloudFront (static + cached API) → ALB → ECS/EKS services.
- Route 53 failover records + health checks enable active-passive multi-region.
- API Gateway suits Lambda-backed or partner APIs; for container services an ALB/ingress plus your own gateway is often cheaper at high volume.

### How to say it in the interview
"Route 53 provides DNS with weighted, latency, geolocation and health-checked failover routing, which I use for canaries and multi-region DR. CloudFront is the CDN that caches static and media content at the edge with TLS, origin access control for private S3 buckets, signed URLs and WAF and Shield protection. API Gateway is a managed API front door with authorizers, throttling, usage plans and API keys, ideal for serverless or partner APIs, while container services are often fronted by an ALB."

### Key points
- What each edge service does
- Typical composition
- DNS routing policies

### Mistakes
- Long DNS TTLs on records you plan to fail over.

### Follow-ups
- How do you serve a private S3 bucket through CloudFront? (Origin access control + signed URLs/cookies.)

## CloudWatch, VPC and Secrets Manager
id: aws-secrets-manager
level: Medium
time: 7
tags: cloudwatch, vpc, secrets manager, parameter store, logging, monitoring
related: cloud-iam, observability-micrometer-otel

### Quick
**CloudWatch**: metrics, logs, alarms and dashboards for AWS resources and apps (Container Insights for ECS/EKS). **VPC**: your isolated network (subnets per AZ, route tables, NAT, security groups, endpoints). **Secrets Manager**: stores and **rotates** secrets (DB passwords, API keys) with IAM-controlled access; **SSM Parameter Store** for configuration (and cheaper secrets without rotation).

### Explanation
**CloudWatch: observability**
- **Logs**: log groups/streams from ECS, Lambda, EC2 agents; **Logs Insights** queries; metric filters turn log patterns into metrics; set **retention** (default is never expire, which gets expensive).
- **Metrics**: AWS services publish metrics automatically (ALB latency, RDS CPU, SQS queue depth); apps publish custom metrics (EMF, Micrometer CloudWatch registry, or OpenTelemetry).
- **Alarms** → SNS → on-call; composite alarms reduce noise. **Dashboards**, **Container Insights**, **Synthetics** canaries; **X-Ray** for tracing.

**VPC: network isolation**
- Private network with public/private subnets per AZ, route tables, internet gateway, **NAT gateway** for outbound traffic from private subnets (costly at high volume), security groups (stateful allow rules referencing other security groups: "the app SG may reach the DB SG on 5432"), NACLs.
- **VPC endpoints** (gateway endpoints for S3/DynamoDB, interface endpoints/PrivateLink for other services) keep AWS traffic off the internet and reduce NAT costs.
- **Flow logs** for network troubleshooting and auditing.

**Secrets Manager: credentials**
- Stores secrets (DB passwords, API keys) encrypted with **KMS**, controlled by IAM, audited in CloudTrail.
- **Automatic rotation** (built-in for RDS) via Lambda; apps fetch the current secret at runtime and cache it, refreshing on rotation/authentication failure.
- **Parameter Store** (SSM) is a cheaper alternative for configuration and simple secrets (SecureString), without built-in rotation.
- Integration: Spring Cloud AWS can load secrets as Spring properties; on EKS, the Secrets Store CSI driver or External Secrets Operator syncs them into Kubernetes.
- Never put secrets in code, Docker images, environment files in Git or plain Kubernetes manifests.

### Answer
- Spring Boot: `spring.config.import=aws-secretsmanager:/prod/orders/db` (Spring Cloud AWS) or the External Secrets Operator syncing into Kubernetes Secrets.
- Rotation requires apps to reconnect with new credentials (connection pool max lifetime helps).
- Many teams export metrics to Prometheus/Grafana instead of CloudWatch for richer querying; logs often go to OpenSearch/Loki.

### How to say it in the interview
"CloudWatch gives logs with Insights queries and retention policies, metrics from AWS services and my apps, alarms routed to on-call, dashboards and X-Ray tracing. The VPC isolates the network with public and private subnets, security groups referencing each other, NAT for outbound traffic and VPC endpoints to keep AWS traffic private. Secrets Manager stores credentials encrypted with KMS under IAM control with automatic rotation; apps fetch and cache them at runtime, and Parameter Store covers plain configuration."

### Key points
- Monitoring and logging basics
- VPC structure
- Secrets with rotation and IAM access

### Mistakes
- Secrets in environment files committed to Git, or baked into container images.

### Follow-ups
- How does a rotated DB password reach running pods without downtime? (Dual-user rotation or pool refresh on auth failure.)
