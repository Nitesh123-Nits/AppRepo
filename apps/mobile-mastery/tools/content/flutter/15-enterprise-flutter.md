---
id: f-m15
module: f-m15
title: Enterprise Flutter
blurb: Scale Flutter across teams and products: multi-module apps, large-scale architecture, environments, white-label and multi-tenant builds, design systems, plugins and packages, monorepos, collaboration and release strategy.
mins: 55
objectives: Split an app into modules with enforced dependency boundaries and a thin composition root | Design white-label and multi-tenant variants without forking the codebase | Build and publish an internal design system, custom package and federated plugin | Organise a monorepo, code ownership and release trains for many teams
prereqs: f-m08, f-m12
links: Dart pub workspaces | https://dart.dev/tools/pub/workspaces ;; Developing packages and plugins | https://docs.flutter.dev/packages-and-plugins/developing-packages ;; Flutter flavors | https://docs.flutter.dev/deployment/flavors ;; Publishing packages | https://dart.dev/tools/pub/publishing
---
## What changes at enterprise scale

One team on one app can survive on convention. With thirty developers, several products, regulated releases and long-lived code, the problems shift: **build and test time grow, teams block each other, boundaries erode, and changes in shared code break unrelated features**. The solutions are structural: modules with enforced dependencies, clear ownership, automation of everything repeatable, and release processes designed for slow, irreversible store deployments.

> [!NOTE] Coming from Spring: this is the move from one Maven module to a multi-module build with BOMs, shared libraries published to an internal artifact repository, code owners and an API stability policy.

Apply these techniques only as far as the pain justifies. A five-person team does not need twenty packages.

## Multi-module applications

A multi-module Flutter app is a set of Dart packages in one repository, each with its own `pubspec.yaml`, tests and public API.

```
repo/
  app/                       # Flutter application: main, routing, DI wiring (composition root)
  packages/
    core_network/            # Dio setup, interceptors, AppFailure
    core_storage/            # database, secure storage
    design_system/           # tokens, theme, components
    feature_auth/            # screens, view models, domain, data
    feature_payments/
    feature_catalogue/
```

Dependency rules:

- **Features depend on core and design_system, never on each other.** Cross-feature navigation goes through interfaces or route names defined in a small shared contracts package.
- **Core packages do not depend on features.**
- **The app package** is the only place that knows all modules; it creates the dependency graph and registers routes.

```yaml
# packages/feature_payments/pubspec.yaml
name: feature_payments
resolution: workspace            # with Dart pub workspaces
dependencies:
  flutter: { sdk: flutter }
  core_network: ^1.0.0
  design_system: ^1.0.0
```

A package boundary turns an illegal import into a build error, allows analysis and tests to run per package, and lets teams own a module. Costs: configuration, cross-package refactoring and version management, so draw boundaries around stable business capabilities.

## Large-scale application architecture

Architecture at scale is mostly about **contracts and isolation**:

- **Layers inside features** (presentation, domain, data) as covered earlier, with the domain independent of Flutter.
- **A public API per module:** an exported barrel file lists what others may use; `src/` is private.
- **Dependency injection at the root:** modules expose factory functions or an `init` hook, and the app assembles them.
- **Event and navigation contracts:** features publish route builders and events through interfaces, not direct class references.
- **Consistent cross-cutting concerns:** one networking stack, one error model, one logging and analytics interface, one authentication session.
- **Backwards compatibility:** the API and local database schemas evolve without breaking installed versions, with explicit deprecation windows.
- **Architectural decision records (ADRs):** short documents recording why a decision was made.

```dart
// packages/feature_payments/lib/feature_payments.dart  (public API)
export 'src/payments_routes.dart' show paymentsRoutes;
export 'src/domain/payment_service.dart' show PaymentService;

abstract interface class FeatureModule {
  List<RouteBase> get routes;
  void register(Container c);   // bind this module's implementations
}
```

Automate boundary checks (a custom lint, `dart_code_linter`, or a script that parses `pubspec.yaml` files) so rules are enforced, not remembered.

## Multiple environments

At scale, environments are many: local, dev, QA, UAT, staging and production, plus per-region backends. Manage them with the tools from the deployment module, made systematic:

- **One build, many configs where possible:** config selected through `--dart-define-from-file` per environment, with an `Env` class as the only reader.
- **Flavors for app identity:** different application ids and icons so QA and production builds coexist on one device.
- **Per-environment backend endpoints, Firebase projects and feature flag sets.**
- **Visual environment markers** (a banner or badge) in non-production builds, so testers never confuse them.
- **Secrets from CI**, never from the repository; production credentials available only to the release pipeline.
- **A debug menu** in internal builds to switch environment, view logs, reset state and toggle flags.

```json
// config/uat.json
{ "ENV": "uat", "API_URL": "https://api.uat.example.com", "ANALYTICS": "false" }
```

Keep the number of environments as small as your process needs, because each one is a pipeline to maintain.

## White-label applications

A white-label product ships the same functionality under different brands: names, logos, colours, copy, sometimes features. The goal is **one codebase, many apps**, not forks.

- **Brand configuration as data:** a `BrandConfig` (name, theme tokens, assets, support links, enabled features) loaded per build.
- **Flavors per brand** for application id, name, icon, splash screen, signing key and store listing; each brand is a separate app in the stores.
- **Theme from design tokens**, never hard-coded colours.
- **Assets by brand** (a folder per brand, selected in the flavor).
- **Feature toggles per brand** in configuration.
- **Automation:** a script or Fastlane lane that builds all brands, since doing it by hand does not scale.

```dart
class BrandConfig {
  const BrandConfig({required this.name, required this.seed, required this.logo, this.features = const {}});
  final String name;
  final Color seed;
  final String logo;
  final Set<String> features;
}

ThemeData themeFor(BrandConfig b) => ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: b.seed));
```

Watch for code that checks brand names with `if` chains, a sign that variation belongs in configuration or an interface. Ten brands means ten store accounts, review cycles and release notes, so budget operations work, not just code.

## Multi-tenant applications

Here **one app** serves many customers (tenants), each with its own data, branding, configuration and users.

- **Tenant resolution:** from the user's account, an organisation code, a sign-in domain, or a deep link.
- **Data isolation is a backend duty:** the server enforces tenant scoping from the token; the client never decides what data a tenant may see.
- **Runtime configuration per tenant:** theme, enabled modules and terminology loaded after sign-in from a tenant config endpoint and cached.
- **Local storage separated by tenant:** database name or table prefix per tenant, and caches cleared on tenant or account switch.
- **Switching tenants:** a user belonging to several organisations needs a clean switch that resets state and in-memory caches.
- **Per-tenant analytics and flags,** with care to avoid mixing data.

```dart
class TenantContext {
  const TenantContext({required this.id, required this.config});
  final String id;
  final TenantConfig config;
}

// Providers watch the tenant, so a tenant change rebuilds the dependent graph:
final dbProvider = Provider((ref) => AppDatabase.open('tenant_${ref.watch(tenantProvider).id}'));
```

Choose between **white-label** (compile-time brand, separate store listing) and **multi-tenant** (runtime configuration, one listing): choose by whether customers need their own app in the store and whether branding can be applied after sign-in.

## Reusable design systems

A design system is shared, versioned UI: **tokens** (colour, typography, spacing, radius, motion), **components** (buttons, fields, cards, dialogs), **patterns** and documentation.

- **Tokens as a `ThemeExtension`** and `ThemeData`, so light, dark and brand variants are data.
- **Components with a stable API,** accessible by default, tested with widget and golden tests.
- **A gallery app** (a catalogue, or Widgetbook / Storybook-style tooling) to browse, review and test components in all states, themes and text scales.
- **Semantic versioning and a changelog** in the package, with deprecation before removal.
- **Governance:** a small owning team, a contribution process, and a rule that product code uses components, not raw `ElevatedButton` styling.
- **Design-to-code alignment:** tokens exported from the design tool where feasible, to avoid drift.

```dart
class AppTokens extends ThemeExtension<AppTokens> {
  const AppTokens({required this.spacing, required this.radius, required this.success});
  final double spacing, radius;
  final Color success;
  @override
  AppTokens copyWith({double? spacing, double? radius, Color? success}) =>
      AppTokens(spacing: spacing ?? this.spacing, radius: radius ?? this.radius, success: success ?? this.success);
  @override
  AppTokens lerp(AppTokens? o, double t) =>
      o == null ? this : AppTokens(spacing: spacing, radius: radius, success: Color.lerp(success, o.success, t)!);
}
```

Since Flutter's bundled Material and Cupertino libraries are moving to standalone packages, a design system package that wraps them gives you a single place to absorb that kind of change.

## Custom packages

A **package** is Dart code with a `pubspec.yaml`. Use packages to share code across apps or modules.

```bash
flutter create --template=package packages/core_network
```

Good package practice: a small public API through one library file and `src/` implementation, `dartdoc` comments on public members, a `README`, a `CHANGELOG.md`, tests, an example, and `analysis_options.yaml` with strict lints. Run `dart pub publish --dry-run` to check, and `dart doc` to preview the documentation.

Distribution options:

- **Path dependency** inside a monorepo: `core_network: { path: ../core_network }` (or a workspace).
- **Git dependency** with a tag: simple, but no version solving or caching benefits.
- **A private pub server or hosted repository** (for example a self-hosted `unpub`-style server or your artifact registry's Dart support) for versioned internal releases.
- **pub.dev** for open-source packages, with `publish_to: none` set to prevent accidental publishing of internal ones.

Treat an internal package like an external one: semantic versions, breaking changes only in major releases, and a changelog consumers can trust.

## Plugin development

A **plugin** is a package that includes platform-specific code (Kotlin, Swift, C++, or web) behind a Dart API.

```bash
flutter create --template=plugin --platforms=android,ios,web packages/biometrics
```

Structure:

- `lib/` Dart API and a platform interface.
- `android/`, `ios/` native implementations.
- `example/` an app that exercises the plugin and runs integration tests.

**Federated plugins** split a plugin into packages: an app-facing package, a platform interface package, and one package per platform (`biometrics_android`, `biometrics_ios`). This lets other teams add a platform without changing the others and keeps the API stable. The platform interface uses `plugin_platform_interface` so implementations can be swapped and mocked.

```dart
abstract class BiometricsPlatform extends PlatformInterface {
  BiometricsPlatform() : super(token: _token);
  static final Object _token = Object();
  static BiometricsPlatform _instance = MethodChannelBiometrics();
  static BiometricsPlatform get instance => _instance;
  static set instance(BiometricsPlatform i) {
    PlatformInterface.verifyToken(i, _token);
    _instance = i;
  }
  Future<bool> authenticate(String reason);
}
```

Use **Pigeon** for typed channel code, test the Dart side with mocks and the native side with platform unit tests, and test on real devices in CI where possible. Newer approaches (FFI with native code, and generated bindings tooling) exist for calling C and other native libraries directly, so check the current guidance on `dart:ffi` and native assets before choosing. Plugins carry long-term costs: platform SDK upgrades, deprecations and OS changes, so budget maintenance.

## Monorepos

A **monorepo** keeps the app and all packages in one repository. Benefits: atomic cross-package changes, one version of every dependency, shared tooling and easy refactoring. Costs: CI must be smart about what to build, and repository size and permissions need care.

Tools and practices:

- **Dart pub workspaces:** a root `pubspec.yaml` with a `workspace:` list; packages declare `resolution: workspace`; one `dart pub get` resolves everything with a single lockfile.
- **Melos** (or similar) for running commands across packages (`analyze`, `test`, `format`), versioning and publishing. Its configuration has changed along with workspace support, so follow its current documentation.
- **Affected-only CI:** compute which packages changed (and their dependents) and run only those, with a full run on the main branch.
- **Caching:** the pub cache, build outputs and a remote build cache where available.
- **One lint configuration** shared by all packages through an included `analysis_options.yaml`.

```yaml
# root pubspec.yaml
name: workspace
environment: { sdk: ^3.6.0 }
workspace:
  - app
  - packages/core_network
  - packages/design_system
  - packages/feature_auth
```

Choose a monorepo when teams share code and release together; use separate repositories when teams are independent and release on separate cadences.

## Large-team collaboration

People are the scaling limit. Practices that help:

- **Code ownership:** `CODEOWNERS` maps each package to a team, so reviews are routed and responsibilities are clear.
- **Small, frequent pull requests,** trunk-based development with short-lived branches, and feature flags for unfinished work.
- **Automated gates:** format, analysis, tests, golden checks, dependency and licence scans, and size checks; reviewers focus on design.
- **Shared standards:** a written style guide, architecture rules, ADRs and a pull request template.
- **API contracts with the backend:** OpenAPI or schema-first definitions, generated clients, and contract tests, so mobile and server teams do not break each other.
- **Onboarding:** a one-command setup (`make setup`), a pinned Flutter version through a tool like FVM or a `.fvmrc`, and a documented "first PR".
- **Communication:** design reviews for cross-module changes, a changelog, and regular dependency upgrade windows to avoid large, risky updates.
- **Measure the developer experience:** CI duration, flaky test rate and time to merge, and treat them as product metrics.

## Production release strategies

Large apps need predictable, low-risk releases:

- **Release trains:** fixed cadence (every two weeks, for example) with code freeze, release candidate testing, and cherry-picks only for blocking fixes.
- **Trunk-based development with flags:** merge continuously, hide incomplete features, and release from a stabilised branch.
- **Staged rollouts and monitoring gates:** percentages with automatic checks on crash-free rate and business metrics.
- **Backward compatibility window:** the backend supports old clients for a published period, and minimum-version gates retire them.
- **Hotfix process:** a defined path from the release tag with expedited testing and review.
- **Multiple apps and brands:** automate builds for every variant and keep a release calendar to coordinate store review times.
- **Regulatory and audit needs:** traceable builds (commit, pipeline, signer), artefact retention and approvals for regulated industries.
- **Communication:** release notes for users and internal notes for support, and a rollback or mitigation plan agreed before rollout.

Combine these with the deployment and production engineering practices from the previous modules: signed reproducible builds, symbols uploaded, flags ready, and dashboards watching the release.

## Summary

At scale, structure and automation matter more than any single technique. Split the app into packages with enforced dependency rules and a thin composition root; handle many environments, white-label brands and tenants through configuration rather than forks; build a versioned design system, internal packages and federated plugins; and use a monorepo with affected-only CI, code owners and clear contracts. Ship through release trains, flags and staged rollouts, because installed binaries cannot be recalled.

## Knowledge check

### Which dependency rule keeps a multi-module app maintainable?
- Features import each other freely
- Core packages depend on features
- [x] Features depend on core and design system, not on other features
- Only the app package may have tests
Why: Feature-to-feature imports create a tangle that defeats modularity. Features communicate through contracts and the app package wires them.

### What best distinguishes a white-label app from a multi-tenant app?
- White-label apps have no branding
- Multi-tenant apps need separate source code per customer
- [x] White-label builds a branded app per customer at compile time; multi-tenant configures one app per customer at runtime
- They are the same
Why: White-label produces separate store listings with brand flavors. Multi-tenant loads tenant configuration after sign-in in a single app.

### Who must enforce tenant data isolation in a multi-tenant mobile app?
- The widget tree
- The local database name
- [x] The backend, based on the authenticated identity
- The design system
Why: A client can be modified, so only the server can reliably restrict data. Client-side separation is a convenience and a privacy measure, not security.

### What is a federated plugin?
- A plugin that works only offline
- A plugin published only to Git
- [x] A plugin split into an app-facing package, a platform interface and separate platform implementations
- A plugin that runs in multiple isolates
Why: Federation lets different packages implement different platforms behind a shared interface, so platforms can be added or maintained independently.

### Why use affected-only CI in a monorepo?
- To skip tests permanently
- To avoid code review
- [x] To run analysis and tests only for changed packages and their dependents, keeping feedback fast
- To publish every package at once
Why: Running everything on every change does not scale. Dependency graphs identify what a change can affect, with a full run on the main branch as a safety net.

## Exercises

### Enforce a dependency rule {medium}
Write a Dart script that reads every `packages/feature_*/pubspec.yaml`, and fails with a message when a feature package lists another `feature_*` package under `dependencies`.
Expected: Exit code 1 and a list of violations if any feature depends on another feature.
Hint: Use the `yaml` package to parse, and `dart:io` to list files.
Solution:
```dart
import 'dart:io';
import 'package:yaml/yaml.dart';

void main() {
  final violations = <String>[];
  for (final dir in Directory('packages').listSync().whereType<Directory>()) {
    final name = dir.uri.pathSegments.where((s) => s.isNotEmpty).last;
    if (!name.startsWith('feature_')) continue;

    final pubspec = loadYaml(File('${dir.path}/pubspec.yaml').readAsStringSync()) as YamlMap;
    final deps = (pubspec['dependencies'] as YamlMap?)?.keys.cast<String>() ?? const <String>[];
    for (final dep in deps) {
      if (dep.startsWith('feature_') && dep != name) {
        violations.add('$name depends on $dep');
      }
    }
  }
  if (violations.isNotEmpty) {
    stderr.writeln('Feature dependency violations:\n${violations.join('\n')}');
    exit(1);
  }
  stdout.writeln('Feature boundaries OK');
}
```
Explain: The architecture rule becomes a check that CI runs, so it cannot silently erode. Checking `pubspec.yaml` catches package-level dependencies; it does not catch relative imports across folders, which a custom lint or path rules would add. Reference code, not executed here.

### Brand configuration without if-chains {medium}
Replace `if (brand == 'acme') ... else if (brand == 'globex') ...` with a configuration-driven approach for name, seed colour and feature set, selected by a compile-time define.
Input: `--dart-define=BRAND=globex`
Expected: A `BrandConfig` selected by name with a safe failure for an unknown brand.
Hint: Keep a `Map<String, BrandConfig>` and read `String.fromEnvironment`.
Solution:
```dart
const _brandName = String.fromEnvironment('BRAND', defaultValue: 'acme');

const brands = <String, BrandConfig>{
  'acme': BrandConfig(name: 'Acme Pay', seed: Color(0xFF0057B8), logo: 'assets/acme/logo.svg', features: {'cards', 'loans'}),
  'globex': BrandConfig(name: 'Globex Wallet', seed: Color(0xFF0B8A5F), logo: 'assets/globex/logo.svg', features: {'cards'}),
};

BrandConfig get brand {
  final b = brands[_brandName];
  if (b == null) {
    throw StateError('Unknown BRAND "$_brandName". Known: ${brands.keys.join(', ')}');
  }
  return b;
}

bool hasFeature(String f) => brand.features.contains(f);
```
Explain: Adding a brand is now a data change rather than new branches in many files. An unknown brand fails fast at startup instead of showing the wrong app. Feature checks go through one function. Reference code, not executed here.

### Design a migration to modules {hard}
A 300,000-line single-package app with layer-first folders is slow to build and tests take 25 minutes. Propose a safe, incremental plan to move to a multi-module structure without a long freeze.
Expected: An ordered plan with checks at each step.
Hint: Extract leaf dependencies first, and keep the app shippable at each step.
Solution:
```text
1. Baseline: record CI time, test time and crash-free rate. Add a pub workspace and an empty app/ + packages/ layout.
2. Extract leaf packages first (no dependencies on app code): design_system, then core_network and core_storage. Re-export from the old locations so imports keep working.
3. Add boundary checks to CI (package dependency script and import lint) before moving features.
4. Move one low-risk feature at a time into packages/feature_x, hiding its internals behind a single public file. Replace direct cross-feature imports with contracts in a small shared package.
5. Convert routing and DI to per-feature registration in the app package.
6. Switch CI to affected-only runs, keeping a full run on main.
7. After each step: tests pass, a release candidate is smoke-tested, and the metrics are compared with the baseline.
```
Explain: Extracting from the leaves up never creates circular dependencies, and re-exports keep each change small and shippable. Enforcing boundaries before moving features stops new violations during the migration, and a metric baseline shows whether the effort is paying off. Reference plan, not executed here.

## Interview

### When would you split a Flutter app into multiple packages? {beginner}
Short: When boundaries are stable and the benefits of enforced dependencies, ownership and parallel builds outweigh the overhead.
Detail: Packages make illegal imports a build error and let teams test and analyse their own code. They also add configuration and versioning work. A small app is better off with folders and a feature-first layout. Start by extracting shared leaf code (design system, networking), then features that have clear owners.
Mistake: Splitting everything early, then spending sprints on package plumbing.
Follow-up: How do features navigate to each other? | How do you share models between features?

### How do you support several brands or customers from one codebase? {intermediate}
Short: Use flavors and configuration for white-label builds, and runtime tenant configuration for multi-tenant apps.
Detail: For white-label, each brand is a flavor with its own application id, assets, signing and store listing, and a `BrandConfig` supplies names, tokens and features. For multi-tenant, the tenant is resolved after sign-in and the app loads its theme and module configuration, with isolated local storage and cleared caches on switch. The backend always enforces data isolation. The design system and feature toggles keep variation out of business code.
Mistake: Forking the repository per customer, which multiplies every fix.
Follow-up: How do you test all brands in CI? | How would you roll out a change to only one tenant?

### How would you organise a Flutter monorepo for fifty engineers? {advanced}
Short: Pub workspaces, feature and core packages with owners, enforced boundaries, affected-only CI and release trains.
Detail: A root workspace resolves one lockfile. Packages map to teams in `CODEOWNERS`, with a thin app package as the composition root. CI computes affected packages and runs analysis, unit, widget and golden tests for them, plus a full run on main and integration tests nightly. Shared lint rules, ADRs and a design system keep consistency. Releases follow a train with flags, staged rollout and monitoring gates, and the backend supports a defined window of old clients. Developer experience metrics (CI time, flake rate) are tracked and improved.
Mistake: A single shared `common` package that everyone changes, which becomes a bottleneck and a dependency cycle.
Follow-up: How do you handle breaking changes in a shared package? | When would you split the monorepo?
