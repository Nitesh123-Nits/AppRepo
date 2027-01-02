---
name: aws-backend-foundations
description: "Sets up AWS for backend services - account separation, IAM roles, VPC layout, choosing compute, RDS, SQS and S3 settings, backups, alarms and cost control. Use when designing or reviewing an AWS architecture or hardening an account."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# AWS Foundations for Backend Services

## Purpose

Start on AWS with choices that will not need undoing when the product grows or an auditor calls.

## Scope

Covers common building blocks for web backends. It gives no prices, since they change. Check the AWS calculator.

## When to use

- Planning or reviewing an AWS setup.

## When not to use

- A prototype that fits a managed platform.

## Prerequisites

- Expected load, recovery targets (RPO and RTO), and data residency rules.

## Core principles

- Accounts are the strongest boundary that AWS offers.
- Prefer managed services. Your time costs more than the difference.
- Availability comes from several zones, and recovery from tested backups.

## Mandatory engineering rules

1. Use separate accounts for production, staging and shared tools through AWS Organizations.
2. Lock away the root user with a hardware or passkey second factor, and give people access through IAM Identity Center.
3. Give each workload its own role with the actions and resources it needs. Create no IAM user keys for applications.
4. Put load balancers in public subnets, and applications and databases in private ones, across at least two zones.
5. Refer to security groups in rules instead of address ranges.
6. Choose compute by operation cost: Lambda for short events, ECS on Fargate for services, EKS when you already need Kubernetes.
7. Run RDS in Multi-AZ with automated backups, deletion protection and encryption. Use RDS Proxy or PgBouncer for many short connections.
8. Give every SQS queue a dead-letter queue and an alarm, and set the visibility timeout to at least six times the function timeout for Lambda.
9. Block public access to S3 for the whole account. Use presigned URLs with a short life for uploads and downloads.
10. Turn on CloudTrail for all regions and GuardDuty, and send the logs to a separate account.
11. Set a budget with alerts on the first day, and tag by team and environment.
12. Restore a backup into an empty account at least twice a year.

## Recommended implementation patterns

- VPC endpoints for S3 and DynamoDB (free gateway endpoints) keep traffic off the NAT gateway.
- EventBridge for events between services, SQS between an event and its worker.
- Service control policies that forbid unused regions.

## Project structure

```
aws/
├── organization/   # accounts, guard rails
├── network/        # VPC, subnets, endpoints
└── services/<name>/
```

## Naming conventions

- `<service>-<environment>` for resources, and `<service>-<environment>-task` for roles.

## Security requirements

- Require IMDSv2 on instances.
- Encrypt with customer-managed KMS keys where you must control or revoke access.
- Keep the database without a public address, always.

## Performance considerations

- Watch connection counts and burst credits for small databases.
- Put CloudFront in front of static files and cacheable responses.
- NAT traffic, idle environments and unlimited log retention are common surprises on the bill.

## Testing requirements

- Use IAM Access Analyzer for unused and public access.
- Simulate the loss of a zone with AWS Fault Injection Service.
- Measure the real time needed to restore.

## Anti-patterns

- One account for everything.
- `"Action": "*", "Resource": "*"`.
- Access keys in environment files.
- Kubernetes for three small services because it might be needed later.

## Code examples

- [`examples/task-role-policy.json`](examples/task-role-policy.json): Only the actions and resources that one service uses.

## Implementation checklist

- [ ] Production has its own account.
- [ ] No application uses long-lived keys.
- [ ] Databases and applications have no public address.
- [ ] Each queue has a dead-letter queue with an alarm.
- [ ] Budget alerts and a tested restore exist.

## Definition of Done

- The loss of one zone causes no outage.
- A stranger with the repository can name every public entry point.

## References

- [AWS Well-Architected Framework](https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html)
- [IAM security best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)
