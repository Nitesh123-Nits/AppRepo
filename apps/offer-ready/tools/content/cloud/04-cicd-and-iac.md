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

### Explanation
**Continuous Integration (CI)**: every push or pull request automatically builds and tests the code so problems are found within minutes. **Continuous Delivery/Deployment (CD)**: every change that passes the pipeline is deployable (delivery) or automatically deployed (deployment) to environments.

![A typical pipeline for a Spring Boot service](illus:cicd)

**A typical pipeline for a Spring Boot microservice**
1. **Trigger**: pull request or merge to main.
2. **Build**: compile with Maven/Gradle (dependency caching).
3. **Test**: unit tests, then integration tests (Testcontainers), contract tests; publish reports and coverage.
4. **Quality and security**: static analysis (SonarQube), dependency vulnerability scan (OWASP Dependency-Check, Snyk, Dependabot), secret scanning, license checks.
5. **Package**: build a container image (Jib/buildpacks/Dockerfile), tag with the commit SHA, scan it (Trivy), push to the registry (ECR).
6. **Deploy to dev/staging** (Helm/Argo CD), run smoke and end-to-end tests.
7. **Promote to production** with an approval gate (or automatically), using a progressive strategy (canary/blue-green), automatic rollback on failing health/metrics.
8. **Notify** and record the release.

**Tools**
- **GitHub Actions**: YAML workflows in the repo (`.github/workflows`), runners, marketplace actions, environments with protection rules, **OIDC federation** to AWS (no long-lived keys).
- **Jenkins**: self-hosted, `Jenkinsfile` declarative pipelines, huge plugin ecosystem, agents on Kubernetes; more maintenance.
- GitLab CI, CircleCI, Argo CD/Flux (GitOps CD).

**Good practices**: build once, deploy the same artifact everywhere; fast feedback (parallel jobs, caching); pipelines as code; trunk-based development with feature flags; database migrations (Flyway/Liquibase) backward compatible; secrets from a vault; protected branches with required checks.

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

### How to say it in the interview
"CI builds and tests every change automatically; CD makes every passing change deployable or deploys it. My pipeline runs build, unit and Testcontainers integration tests, static analysis and dependency and secret scans, builds and scans an image tagged with the commit SHA, deploys to staging with smoke tests, then promotes the same image to production through a canary with automatic rollback. I write it as code in GitHub Actions or a Jenkinsfile, use OIDC instead of stored cloud keys, and keep migrations backward compatible."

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

### Explanation
How you replace version 1 with version 2 determines downtime and risk.

![Blue-green switches everything at once; canary shifts traffic gradually](illus:deploy-strats)

**Recreate**: stop all v1, start v2. Simple, but downtime; only for dev or when versions can't coexist.

**Rolling update** (Kubernetes default): replace pods gradually (`maxSurge`, `maxUnavailable`). No downtime and no extra environment, but **v1 and v2 run side by side** during the rollout, so APIs, messages and database schemas must be backward compatible; rollback is another rolling update.

**Blue-green**: run the new version (green) alongside the current one (blue) at full capacity, test green, then **switch all traffic** at the load balancer/DNS. Instant cutover and **instant rollback** (switch back), clean testing of the new environment. Costs double capacity during the switch; database changes still need compatibility because rollback must work with the migrated schema.

**Canary**: send a **small percentage** of traffic (1% → 10% → 50% → 100%) to the new version while watching error rates, latency and business metrics; roll back automatically if they degrade (Argo Rollouts, Flagger, service mesh, ALB weighted target groups). Limits blast radius with real production traffic; needs good observability and traffic splitting.

**Related techniques**
- **Feature flags**: deploy code dark, enable per user/cohort later; decouples deploy from release.
- **Shadow/mirroring**: copy production traffic to the new version without returning its responses (careful with side effects).
- **A/B testing**: routing by user attributes to compare business outcomes.

**Database migrations with zero downtime**: **expand–contract**: (1) add new columns/tables compatible with both versions, (2) deploy code that writes both/reads new, (3) backfill, (4) remove old usage, (5) drop old columns later.

### Answer
- All strategies require **backward-compatible** changes (APIs, events, DB schema) while versions overlap: expand → migrate → contract.
- Canary analysis compares error rate, latency and business KPIs (Argo Rollouts, Flagger, Spinnaker).
- Database changes are the hardest part to roll back: keep migrations additive.

### How to say it in the interview
"Rolling updates replace pods gradually without extra capacity but run old and new versions together, so changes must be backward compatible. Blue-green deploys a full new environment and switches traffic at once, giving instant rollback at the cost of double capacity. Canary shifts a small percentage of traffic first and expands or rolls back automatically based on error and latency metrics. I combine these with feature flags to separate deploy from release and expand-contract database migrations for zero downtime."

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

### Explanation
**Infrastructure as Code (IaC)** means defining infrastructure (VPCs, databases, clusters, IAM roles, DNS) in versioned code files instead of clicking in a console. Benefits: **reproducible** environments (dev/staging/prod identical in structure), **reviewable** changes (pull requests), **history and rollback**, automation, and disaster recovery (recreate everything from code).

![Plan shows the diff; apply makes reality match the code](illus:terraform)

**Terraform**
- **Declarative** HCL: you describe the desired end state; Terraform figures out the steps.
- **Providers** talk to APIs (AWS, GCP, Kubernetes, GitHub, Datadog…).
- **Workflow**: `terraform init` → `plan` (shows exactly what will be created/changed/destroyed) → review → `apply`.
- **State**: Terraform records what it manages in a **state file**, mapping code to real resource ids. Store it **remotely** (S3 + DynamoDB locking, or Terraform Cloud) so teams share it and two applies can't run at once; it can contain secrets, so encrypt and restrict it.
- **Modules**: reusable building blocks (a standard "service" module with ECS service, ALB target group, alarms), versioned and parameterised by variables; **outputs** pass values between modules/stacks.
- **Environments**: separate state per environment (directories or workspaces) with different variable files.

**Good practices**
- Run `plan` in CI on every pull request and `apply` from CI after approval, never from laptops.
- Avoid **drift** (manual console changes): detect with scheduled plans.
- Keep state small per component (network, data, apps) to limit blast radius.
- `lifecycle { prevent_destroy = true }` on critical resources (databases); policy checks (OPA/Sentinel, Checkov/tfsec).
- Alternatives: AWS CloudFormation/CDK (AWS-native), Pulumi (general-purpose languages), Crossplane (Kubernetes-native).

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

### How to say it in the interview
"IaC defines infrastructure in versioned code so environments are reproducible, reviewable and recoverable. Terraform is declarative: providers call cloud APIs, plan shows the exact changes and apply performs them, with state mapping code to real resources stored remotely with locking and encryption. I build reusable modules, separate state per environment and component, run plan on pull requests and apply from CI after approval, detect drift, and protect critical resources from deletion."

### Key points
- Declarative plan/apply with state
- Remote state with locking
- Modules and environment separation
- Drift detection, state security

### Mistakes
- Local state files on laptops; one giant state for everything.

### Follow-ups
- Two engineers apply at the same time: what protects you? (State locking.)
