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

### Answer
- **ECS vs EKS**: ECS is simpler and deeply AWS-integrated; EKS gives portable Kubernetes and its ecosystem at higher operational complexity.
- **Lambda**: cold starts (SnapStart helps Java), 15-minute limit, concurrency limits; great for event glue, not for steady high-throughput APIs.
- **RDS vs Aurora**: Aurora separates compute from a 6-way replicated storage layer across 3 AZs, faster failover, up to 15 read replicas.
- **DynamoDB** for predictable key-value access at any scale; design keys for access patterns ([[dynamodb]]).
- **ElastiCache Redis**: cluster mode for sharding, Multi-AZ with automatic failover.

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

### Answer
- Set visibility timeout > processing time; extend it for long jobs.
- Redrive policy → DLQ after N receives; alarm on DLQ depth.
- Long polling (`WaitTimeSeconds=20`) reduces empty receives and cost.
- Kafka/MSK instead when you need replay, high-throughput streams or many independent consumer groups with retention.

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

### Answer
- Common edge stack: Route 53 → CloudFront (static + cached API) → ALB → ECS/EKS services.
- Route 53 failover records + health checks enable active-passive multi-region.
- API Gateway suits Lambda-backed or partner APIs; for container services an ALB/ingress plus your own gateway is often cheaper at high volume.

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

### Answer
- Spring Boot: `spring.config.import=aws-secretsmanager:/prod/orders/db` (Spring Cloud AWS) or the External Secrets Operator syncing into Kubernetes Secrets.
- Rotation requires apps to reconnect with new credentials (connection pool max lifetime helps).
- Many teams export metrics to Prometheus/Grafana instead of CloudWatch for richer querying; logs often go to OpenSearch/Loki.

### Key points
- Monitoring and logging basics
- VPC structure
- Secrets with rotation and IAM access

### Mistakes
- Secrets in environment files committed to Git, or baked into container images.

### Follow-ups
- How does a rotated DB password reach running pods without downtime? (Dual-user rotation or pool refresh on auth failure.)
