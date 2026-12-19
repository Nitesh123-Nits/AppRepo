title: CI/CD, Deployments and Infrastructure as Code
blurb: Pipelines with Jenkins and GitHub Actions, deployment strategies, and Terraform.
group: DevOps

## CI/CD pipelines with Jenkins and GitHub Actions
id: cicd-pipelines
level: Medium
time: 8
tags: ci cd, jenkins, github actions, pipeline, quality gates, artifacts
related: deployment-strategies, k8s-helm

### Quick
**CI** builds and tests every change (compile, unit/integration tests, static analysis, dependency and image scanning) and produces an immutable, versioned artifact (container image). **CD** promotes that same artifact through environments with automated checks and approvals, deploying with a safe strategy and automatic rollback. Jenkins uses `Jenkinsfile` pipelines on self-managed agents; GitHub Actions uses YAML workflows on hosted or self-hosted runners.

### Answer
```yaml
# .github/workflows/service.yml (sketch)
on: { push: { branches: [main] }, pull_request: {} }
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-java@v5
        with: { distribution: temurin, java-version: '21', cache: maven }
      - run: ./mvnw -B verify            # unit + Testcontainers integration tests
      - run: docker build -t ghcr.io/acme/orders:${{ github.sha }} .
      - run: trivy image --exit-code 1 --severity CRITICAL ghcr.io/acme/orders:${{ github.sha }}
```
- Build once, deploy many: tag images by commit SHA, never rebuild per environment.
- Secrets via OIDC federation to the cloud (no long-lived keys in CI).
- Fast feedback: cache dependencies, parallelise tests, fail fast.

### Key points
- CI vs CD responsibilities
- Immutable artifacts promoted across environments
- Quality and security gates
- OIDC for cloud access

### Mistakes
- Rebuilding the artifact for production (what you tested isn't what you ship).

### Follow-ups
- How would you add database migrations to the pipeline safely? (Backward-compatible expand/contract migrations run before or with the deploy.)

## Blue-green, canary and rolling deployments
id: deployment-strategies
level: Medium
time: 8
tags: blue green, canary, rolling deployment, feature flags, rollback
related: cicd-pipelines, k8s-core-objects, business-error-rollouts

### Quick
**Rolling**: replace instances gradually (Kubernetes default): no extra capacity, but old and new versions run together. **Blue-green**: run a full new environment and switch traffic at once: instant rollback, double capacity. **Canary**: send a small percentage (1% → 10% → 50% → 100%) to the new version, compare metrics, and promote or roll back automatically. Feature flags decouple deploy from release.

### Answer
- All strategies require **backward-compatible** changes (APIs, events, DB schema) while versions overlap: expand → migrate → contract.
- Canary analysis compares error rate, latency and business KPIs (Argo Rollouts, Flagger, Spinnaker).
- Database changes are the hardest part to roll back: keep migrations additive.

### Key points
- Mechanics and trade-offs of each
- Version overlap and compatibility
- Automated canary analysis
- Feature flags

### Mistakes
- Renaming a column in the same release that reads it (old pods break during rollout).

### Follow-ups
- How do you roll back if the new version already wrote data in a new format? (Write formats readable by both versions until fully rolled out.)

## Infrastructure as Code and Terraform
id: terraform-iac
level: Medium
time: 8
tags: infrastructure as code, terraform, state, modules, plan apply, drift
related: cicd-pipelines, cloud-iam

### Quick
IaC defines infrastructure in versioned code reviewed like application code. **Terraform** declares resources in HCL, computes a **plan** (diff between code and the recorded **state**), and **applies** it. Store state remotely with locking (S3 + DynamoDB lock or Terraform Cloud), structure code into reusable **modules**, and run plan/apply in CI with approvals.

### Answer
```hcl
module "orders_db" {
  source            = "./modules/postgres"
  name              = "orders-prod"
  instance_class    = "db.r6g.large"
  multi_az          = true
  backup_retention  = 14
}
```
- Drift: manual console changes diverge from code; detect with scheduled plans.
- Separate state per environment/component to limit blast radius.
- Sensitive values: never in plain state outputs; state files contain secrets, so encrypt and restrict access.
- Alternatives: CloudFormation/CDK (AWS-native), Pulumi (general-purpose languages).

### Key points
- Declarative plan/apply with state
- Remote state with locking
- Modules and environment separation
- Drift detection, state security

### Mistakes
- Local state files on laptops; one giant state for everything.

### Follow-ups
- Two engineers apply at the same time: what protects you? (State locking.)
