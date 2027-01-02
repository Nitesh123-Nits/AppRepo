// Project-aware recommendations. Reads a description, finds what it mentions, and explains every suggestion.
// Plain rules on the device: nothing is sent anywhere and the same text always gives the same answer.
import type { CatalogEntry, Taxonomy } from "./types";

export interface Suggestion { skill: CatalogEntry; reasons: string[]; score: number; essential: boolean }
export interface Match { technologies: string[]; domains: string[]; concerns: string[]; suggestions: Suggestion[]; uncovered: string[]; conflicts: [string, string][] }

/** Needs that are not a technology: the words that signal them, and the skills that answer them. */
const CONCERNS: { name: string; words: RegExp; skills: string[] }[] = [
  { name: "Multi-tenancy", words: /\b(multi[- ]?tenan\w*|tenants?|organi[sz]ations|workspaces)\b/, skills: ["multi-tenant-saas"] },
  { name: "REST API", words: /\b(rest|apis?|endpoints?)\b/, skills: ["spring-boot-rest-api", "secure-api"] },
  { name: "Microservices", words: /\b(micro-?services?|distributed)\b/, skills: ["microservices-architecture", "resilience-patterns", "event-driven-architecture"] },
  { name: "Modular monolith", words: /\b(monolith\w*|modular)\b/, skills: ["modular-monolith"] },
  { name: "Payments", words: /\b(payments?|checkout|upi|cards?|refunds?|razorpay|stripe)\b/, skills: ["payment-gateway-integration", "idempotent-apis"] },
  { name: "Money and balances", words: /\b(ledgers?|wallets?|balances?|transactions?|payouts?)\b/, skills: ["financial-transactions", "idempotent-apis"] },
  { name: "Investments", words: /\b(mutual funds?|sips?|gold|invest\w*|insurance|fixed deposits?)\b/, skills: ["finance-backend"] },
  { name: "Sign-in and access", words: /\b(login|sign[- ]?in|auth\w*|oauth2?|jwt|roles?|permissions?)\b/, skills: ["spring-security-jwt"] },
  { name: "Events", words: /\b(events?|event-driven|saga|outbox|queues?|messag\w+)\b/, skills: ["event-driven-architecture"] },
  { name: "Personal or sensitive data", words: /\b(personal data|pii|sensitive|encrypt\w*|gdpr|dpdp|patients?|kyc)\b/, skills: ["data-encryption", "audit-logging"] },
  { name: "Compliance and audit", words: /\b(audit\w*|complian\w+|regulat\w+)\b/, skills: ["audit-logging"] },
  { name: "Retrieval (RAG)", words: /\b(rag|retrieval|embeddings?|vector|semantic search|knowledge base|documents? (search|chat))\b/, skills: ["rag-pipeline"] },
  { name: "Agents", words: /\b(agents?|agentic|tool[- ]calling|autonomous)\b/, skills: ["agent-workflows", "llm-security"] },
  { name: "Offline use", words: /\b(offline|sync\w*)\b/, skills: ["offline-first-mobile"] },
  { name: "High traffic", words: /\b(high[- ]traffic|scal\w+|millions?|low latency|flash sales?)\b/, skills: ["redis-caching", "rate-limiting", "resilience-patterns"] },
  { name: "Legacy code", words: /\b(legacy|refactor\w*|rewrite|moderni[sz]\w*)\b/, skills: ["refactoring-legacy-code"] },
  { name: "Feed or timeline", words: /\b(feed|timeline|followers?|social)\b/, skills: ["news-feed-design"] },
  { name: "Accessibility", words: /\b(accessib\w+|a11y|wcag)\b/, skills: ["web-accessibility"] },
  { name: "Monitoring", words: /\b(observab\w+|monitor\w*|tracing|metrics)\b/, skills: ["spring-observability", "structured-logging"] },
];
/** Worth having in any project of this kind, even when nobody mentions it. */
const ALWAYS: { when: (tech: Set<string>) => boolean; reason: string; skills: string[] }[] = [
  { when: (t) => t.has("spring-boot"), reason: "Every Spring Boot service needs this", skills: ["spring-boot-architecture", "spring-boot-testing", "spring-observability", "error-handling-strategy"] },
  { when: (t) => t.has("java"), reason: "Baseline for Java code", skills: ["modern-java", "java-clean-code"] },
  { when: (t) => t.has("postgresql"), reason: "You will change the schema while it is live", skills: ["database-migrations"] },
  { when: (t) => t.has("react") || t.has("nextjs"), reason: "Baseline for a web frontend", skills: ["typescript-standards", "frontend-testing", "web-accessibility", "frontend-security"] },
  { when: (t) => t.has("llm"), reason: "Every LLM feature needs this", skills: ["llm-evaluation", "llm-security", "context-engineering"] },
];
const CORE: Record<string, string[]> = { java: ["modern-java"], "spring-boot": ["spring-boot-architecture"], postgresql: ["postgresql-engineering"], redis: ["redis-caching"], kafka: ["kafka-messaging"], aws: ["aws-backend-foundations"], docker: ["container-images"], kubernetes: ["kubernetes-workloads"], terraform: ["terraform-aws"], react: ["react-architecture"], nextjs: ["nextjs-app-router"], typescript: ["typescript-standards"], flutter: ["flutter-architecture"], llm: ["llm-application-architecture"], mcp: ["mcp-server-development"], "github-actions": ["github-actions-cicd"], hibernate: ["spring-data-jpa"], fhir: ["fhir-healthcare-api"], "spring-security": ["spring-security-jwt"], tailwind: ["component-design"], playwright: ["frontend-testing"], testcontainers: ["spring-boot-testing"], junit: ["spring-boot-testing"], langgraph: ["agent-workflows"], opentelemetry: ["spring-observability"], prometheus: ["spring-observability"], grafana: ["spring-observability"], resilience4j: ["resilience-patterns"], android: ["offline-first-mobile"], pgvector: ["rag-pipeline"] };
const DOMAIN_CORE: Record<string, string[]> = { fintech: ["financial-transactions", "secure-api", "audit-logging", "idempotent-apis", "data-encryption"], ecommerce: ["ecommerce-backend", "payment-gateway-integration"], logistics: ["delivery-backend"], healthcare: ["fhir-healthcare-api", "data-encryption", "audit-logging"], social: ["news-feed-design"], saas: ["multi-tenant-saas", "rate-limiting"] };
/** Common technologies that the library does not cover yet, so the person is told instead of being left to guess. */
const KNOWN_GAPS = ["mongodb", "mysql", "cassandra", "dynamodb", "rabbitmq", "elasticsearch", "opensearch", "graphql", "grpc", "angular", "vue", "svelte", "django", "fastapi", "flask", "golang", "rust", "node.js", "express", "nestjs", ".net", "c#", "php", "laravel", "ruby", "rails", "azure", "gcp", "google cloud", "jenkins", "react native", "websocket", "websockets", "webflux", "quarkus", "micronaut"];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const mentions = (text: string, term: string) => new RegExp(`(^|[^a-z0-9])${escape(term.toLowerCase())}s?($|[^a-z0-9])`).test(text);

export function matchProject(description: string, all: CatalogEntry[], t: Taxonomy): Match {
  const text = description.toLowerCase().slice(0, 5_000), bySlug = new Map(all.map((s) => [s.slug, s]));
  const tech = new Set(t.technologies.filter((x) => [x.name, ...x.aliases].some((a) => a.length > 1 && mentions(text, a))).map((x) => x.slug));
  if (["spring-boot", "hibernate", "spring-security"].some((x) => tech.has(x))) tech.add("java");
  if (tech.has("nextjs")) tech.add("react");
  if (mentions(text, "react native")) tech.delete("react");
  const domains = t.domains.filter((d) => [d.name, d.slug, ...d.aliases].some((a) => mentions(text, a)));
  const concerns = CONCERNS.filter((c) => c.words.test(text));
  const found = new Map<string, Suggestion>();
  const add = (slug: string, reason: string, points: number, essential: boolean) => {
    const skill = bySlug.get(slug); if (!skill) return;
    const s = found.get(slug) ?? { skill, reasons: [], score: 0, essential: false };
    if (!s.reasons.includes(reason)) { s.reasons.push(reason); s.score += points; }
    s.essential ||= essential; found.set(slug, s);
  };
  const techName = (slug: string) => t.technologies.find((x) => x.slug === slug)?.name ?? slug;
  for (const x of tech) for (const slug of CORE[x] ?? []) add(slug, `You mentioned ${techName(x)}`, 10, true);
  for (const d of domains) for (const slug of DOMAIN_CORE[d.slug] ?? []) add(slug, `${d.name} project`, 9, true);
  for (const c of concerns) for (const slug of c.skills) {
    // A Spring skill is no help to a project that is clearly built with something else.
    const skill = bySlug.get(slug); if (skill?.technologies.includes("spring-boot") && skill.categories.some((k) => k.startsWith("java-spring/")) && tech.size > 0 && !tech.has("java")) continue;
    add(slug, `Needed for: ${c.name.toLowerCase()}`, 8, true);
  }
  if (found.size) for (const rule of ALWAYS) if (rule.when(tech)) for (const slug of rule.skills) add(slug, rule.reason, 4, false);
  for (const s of [...found.values()]) for (const need of s.skill.requires) add(need, `Required by ${s.skill.title}`, 3, s.essential);
  const suggestions = [...found.values()].sort((a, b) => Number(b.essential) - Number(a.essential) || b.score - a.score || a.skill.title.localeCompare(b.skill.title));
  return {
    technologies: [...tech].map(techName), domains: domains.map((d) => d.name), concerns: concerns.map((c) => c.name), suggestions,
    uncovered: KNOWN_GAPS.filter((g) => mentions(text, g)), conflicts: conflictsIn(suggestions.map((s) => s.skill)),
  };
}
export function conflictsIn(skills: CatalogEntry[]): [string, string][] {
  const chosen = new Set(skills.map((s) => s.slug));
  return skills.flatMap((s) => s.conflicts.filter((c) => chosen.has(c) && s.slug < c).map((c) => [s.slug, c] as [string, string]));
}
/** Skills that the chosen ones rely on and that are not chosen yet. */
export function missingRequirements(chosen: string[], all: CatalogEntry[]): CatalogEntry[] {
  const have = new Set(chosen), out = new Map<string, CatalogEntry>(), queue = [...chosen], bySlug = new Map(all.map((s) => [s.slug, s]));
  while (queue.length) for (const need of bySlug.get(queue.pop()!)?.requires ?? []) if (!have.has(need) && !out.has(need) && bySlug.has(need)) { out.set(need, bySlug.get(need)!); queue.push(need); }
  return [...out.values()];
}
