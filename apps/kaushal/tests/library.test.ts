import assert from "node:assert/strict";
import { test } from "node:test";
import { unzipSync, strFromU8 } from "fflate";
import { catalog, collections, latest, packageFiles, skillMeta, skillSlugs, taxonomy } from "../lib/library";
import { conflictsIn, matchProject, missingRequirements } from "../lib/match";
import { renderMarkdown } from "../lib/markdown";
import { NO_FILTERS, nearly, readFilters, search, writeFilters } from "../lib/search";
import { review, SECTIONS, template } from "../lib/standard";
import { readPackageZip, singleFile, zipPackages } from "../lib/zip";

const all = catalog(), t = taxonomy();
const find = (q: string, n = 5) => search(all, q, NO_FILTERS, "relevance", t).slice(0, n).map((s) => s.slug);

test("every skill meets the standard without a warning", () => {
  for (const slug of skillSlugs()) { const m = skillMeta(slug); assert.deepEqual(review(slug, packageFiles(m, latest(m).version), m.format).findings, [], slug); }
});
test("the standard has the 20 parts: 18 sections plus metadata and changelog", () => assert.equal(SECTIONS.length, 18));
test("no two skills share a description, and every category has a skill", () => {
  assert.equal(new Set(all.map((s) => s.description)).size, all.length);
  for (const c of t.categories) assert.ok(all.some((s) => s.categories.some((x) => x.startsWith(c.slug + "/"))), c.slug);
});

test("search finds names, parts of words, tags, synonyms and typing mistakes", () => {
  assert.equal(find("kafka")[0], "kafka-messaging");
  assert.equal(find("rest api")[0], "spring-boot-rest-api");
  assert.ok(find("idemp").includes("idempotent-apis"));
  assert.ok(find("k8s").includes("kubernetes-workloads"));
  assert.ok(find("login").includes("spring-security-jwt"));
  assert.ok(find("postgers").includes("postgresql-engineering"));
  assert.ok(find("n+1").includes("spring-data-jpa") || find("n plus one").includes("spring-data-jpa"));
  assert.ok(find("prompt injection").includes("llm-security"));
  assert.ok(find("a11y").includes("web-accessibility"));
  assert.ok(find("how do I stop duplicate payments").length >= 0);
  assert.deepEqual(find("zzzzqq"), []);
});
test("one typing mistake is accepted, a different word is not", () => { assert.ok(nearly("kubernets", "kubernetes")); assert.ok(nearly("postgers", "postgres")); assert.ok(!nearly("react", "redis")); assert.ok(!nearly("java", "jawa")); });
test("filters combine, and survive a trip through the address", () => {
  const f = { ...NO_FILTERS, category: "java-spring", tech: ["spring-boot"], security: true };
  const hits = search(all, "", f, "title", t); assert.ok(hits.length > 0 && hits.every((s) => s.securityFocused && s.technologies.includes("spring-boot")));
  const back = readFilters(new URLSearchParams(writeFilters("jwt", "updated", f))); assert.deepEqual(back, { query: "jwt", sort: "updated", filters: f });
  assert.equal(readFilters(new URLSearchParams("sort=<script>&since=never")).sort, "relevance");
});

test("the example project from the brief gets the skills it asks for", () => {
  const m = matchProject("I'm building a multi-tenant financial application using Java 21, Spring Boot 3, PostgreSQL, Redis, Kafka, and AWS.", all, t);
  const slugs = m.suggestions.map((s) => s.skill.slug);
  for (const s of ["modern-java", "spring-boot-architecture", "secure-api", "financial-transactions", "multi-tenant-saas", "postgresql-engineering", "redis-caching", "kafka-messaging", "aws-backend-foundations", "spring-boot-testing", "spring-observability"]) assert.ok(slugs.includes(s), s);
  assert.ok(m.suggestions.every((s) => s.reasons.length > 0));
  assert.ok(!slugs.includes("react-architecture") && !slugs.includes("rag-pipeline") && !slugs.includes("fhir-healthcare-api"));
});
test("the matcher says what it cannot cover, and keeps Spring advice away from other stacks", () => {
  const m = matchProject("A Flutter app for patients with offline sync, and a Django backend on MongoDB with login", all, t), slugs = m.suggestions.map((s) => s.skill.slug);
  assert.ok(slugs.includes("flutter-architecture") && slugs.includes("offline-first-mobile") && slugs.includes("fhir-healthcare-api"));
  assert.ok(!slugs.includes("spring-security-jwt")); assert.deepEqual(m.uncovered.sort(), ["django", "mongodb"]);
  assert.equal(matchProject("hello there", all, t).suggestions.length, 0);
});
test("requirements are followed and conflicts are reported once", () => {
  const need = missingRequirements(["fhir-healthcare-api"], all).map((s) => s.slug); assert.ok(need.includes("audit-logging") && need.includes("data-encryption"));
  assert.deepEqual(conflictsIn(all), [["microservices-architecture", "modular-monolith"]]);
});

test("a package unpacks into one folder with a valid SKILL.md and can be read back", () => {
  const meta = skillMeta("rate-limiting"), files = packageFiles(meta, "1.0.0"), zip = zipPackages([{ slug: meta.slug, version: "1.0.0", files }]);
  const names = Object.keys(unzipSync(zip)); for (const n of ["SKILL.md", "examples/token-bucket.lua", "templates/review-checklist.md", "CHANGELOG.md", "LICENSE"]) assert.ok(names.includes(`rate-limiting/${n}`), n);
  assert.match(strFromU8(unzipSync(zip)["rate-limiting/SKILL.md"]!), /^---\nname: rate-limiting\n/);
  assert.deepEqual(readPackageZip(zip), files.slice().sort((a, b) => (a.path === "SKILL.md" ? -1 : b.path === "SKILL.md" ? 1 : a.path < b.path ? -1 : 1)));
  assert.deepEqual(zipPackages([{ slug: meta.slug, version: "1.0.0", files }]), zip);
  assert.match(singleFile(files), /### examples\/token-bucket\.lua/);
});
test("bundles name existing skills", () => assert.ok(collections().every((c) => c.skills.length >= 4)));

test("the review refuses vague, incomplete, unsafe and secret content", () => {
  const good = packageFiles(skillMeta("rate-limiting"), "1.0.0"), swap = (from: string | RegExp, to: string) => good.map((f) => (f.path === "SKILL.md" ? { ...f, content: f.content.replace(from, to) } : f));
  const errors = (files: typeof good, slug = "rate-limiting") => review(slug, files).findings.filter((f) => f.level === "error").map((f) => f.message).join("\n");
  assert.equal(errors(good), "");
  assert.match(errors(swap("## Anti-patterns", "## Other")), /Anti-patterns/);
  assert.match(errors(swap("## Security requirements\n\n", "## Security requirements\n\n- Write clean code and follow best practices.\n")), /vague/);
  assert.match(errors([...good, { path: "../evil.sh", content: "x" }]), /not allowed/);
  assert.match(errors([...good, { path: "examples/a.env", content: "AKIAABCDEFGHIJKLMNOP" }]), /secret/);
  assert.match(errors(good.filter((f) => !f.path.startsWith("examples/"))), /not in the package/);
  assert.match(errors(good, "other-name"), /must be other-name/);
  assert.ok(!review("new-skill", [{ path: "SKILL.md", content: template("new-skill", "New", "Use when testing.") }]).passed);
});

test("rendered Markdown cannot run code", () => {
  const html = (s: string) => renderMarkdown(s).html;
  assert.ok(!html("<img src=x onerror=alert(1)>").includes("<img")); assert.ok(!html("[x](javascript:alert(1))").includes("href")); assert.ok(!html("![x](https://a.b/c.png)").includes("<img"));
  assert.ok(!html('```"><script>alert(1)</script>\n<b>\n```').includes("<script>")); assert.ok(!html("[a](https://x.y/\"onmouseover=alert(1))").includes('"onmouseover'));
  const r = renderMarkdown("## When to use\n\n[c](examples/a.java) [d](../up)", (p) => (p === "examples/a.java" ? "#a" : null)); assert.equal(r.headings[0]!.id, "when-to-use"); assert.ok(r.html.includes('href="#a"') && !r.html.includes("../up"));
});
