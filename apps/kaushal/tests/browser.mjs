// Walks through the exported site like a visitor. With SERVER set, also as an author, a moderator and an administrator.
//   node tests/browser.mjs            (after npm run build)
//   SERVER=http://localhost:8080 ADMIN_EMAIL=… ADMIN_PASSWORD=… node tests/browser.mjs
import { chromium } from "@playwright/test";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".zip": "application/zip", ".md": "text/markdown", ".txt": "text/plain", ".webmanifest": "application/manifest+json" };
const site = createServer((req, res) => {
  let f = join("out", decodeURIComponent(new URL(req.url, "http://x").pathname)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
  if (!existsSync(f)) { res.writeHead(404, { "Content-Type": "text/html" }); return res.end(readFileSync("out/404.html")); }
  res.writeHead(200, { "Content-Type": TYPES[extname(f)] ?? "application/octet-stream" }); res.end(readFileSync(f));
});
await new Promise((r) => site.listen(3000, r));
const URL_ = "http://localhost:3000", SERVER = process.env.SERVER, SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const problems = [];
async function person(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, serviceWorkers: "block", ...options }), page = await context.newPage();
  page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(`${page.url()}: ${m.text()}`); });
  page.on("dialog", (d) => d.accept(d.defaultValue() === "examples/" ? "examples/Extra.java" : undefined));
  return page;
}
const open = async (page, path) => { await page.goto(URL_ + path); await page.waitForLoadState("networkidle"); };
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const names = async (download) => Object.keys(unzipSync(new Uint8Array(readFileSync(await download.path()))));
const saved = async (page, click) => { const [d] = await Promise.all([page.waitForEvent("download"), click()]); return d; };
const shot = (page, name, fullPage = false) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage }) : null);
const step = (name) => console.log("✓", name);

// Visitor ---------------------------------------------------------------------------------------------------------------
{
  const page = await person();
  await open(page, "/"); await shot(page, "home"); await shot(page, "home-full", true);
  await button(page, "Kafka").click(); await page.getByText("Separate errors").waitFor();
  await page.getByRole("searchbox").fill("k8s"); await button(page, "Search").click(); await page.waitForURL(/explore\/\?q=k8s/);
  await page.getByRole("link", { name: "Kubernetes Workloads" }).waitFor(); step("search from the home page finds another name for a technology");

  await page.getByRole("searchbox", { name: "Search skills" }).fill(""); await page.getByLabel("Category", { exact: true }).selectOption("java-spring"); await page.getByRole("checkbox", { name: "Security-focused" }).check();
  await page.waitForURL(/category=java-spring&security=1/); await page.getByRole("link", { name: "Spring Security with JWT and OAuth 2" }).waitFor(); await shot(page, "explore");
  await page.reload(); await page.getByRole("checkbox", { name: "Security-focused" }).waitFor(); assert.ok(await page.getByRole("checkbox", { name: "Security-focused" }).isChecked()); step("filters survive a reload");
  await page.getByRole("searchbox", { name: "Search skills" }).fill("qqqqzz"); await page.getByText("No skill matches").waitFor();

  await open(page, "/skills/financial-transactions/"); await shot(page, "skill"); await shot(page, "skill-full", true);
  const zip = await names(await saved(page, () => button(page, "Download skill").click()));
  for (const f of ["SKILL.md", "examples/Money.java", "examples/ledger.sql", "templates/review-checklist.md", "CHANGELOG.md", "LICENSE"]) assert.ok(zip.includes(`financial-transactions/${f}`), f);
  await page.getByRole("link", { name: "examples/Money.java" }).first().click(); await page.getByRole("tab", { name: /Files/, selected: true }).waitFor(); await page.locator("pre[aria-label='examples/Money.java'] .hljs-keyword").first().waitFor(); await page.waitForTimeout(700); assert.ok((await page.locator("pre[aria-label='examples/Money.java']").boundingBox()).y < 500, "the file is in view"); await shot(page, "files");
  await button(page, "templates/review-checklist.md").click(); const reader = page.getByRole("article", { name: "templates/review-checklist.md" }); await reader.getByRole("heading", { name: /Review checklist/ }).waitFor(); await shot(page, "viewer");
  await button(page, "Source").click(); await page.locator("pre[aria-label='templates/review-checklist.md']").getByText("# Review checklist").waitFor(); await button(page, "Formatted").click();
  await button(page, "SKILL.md").click(); await page.getByRole("article", { name: "SKILL.md" }).getByRole("link", { name: "examples/Money.java" }).click(); await page.locator("pre[aria-label='examples/Money.java']").waitFor(); step("Markdown files open formatted or as source, and their links work");
  await button(page, "Kiro").click(); await page.getByText(/-d \.kiro\/skills/).waitFor(); await shot(page, "kiro");
  await page.getByRole("tab", { name: /Versions/ }).click(); await page.getByRole("heading", { name: "1.0.0" }).waitFor(); step("a skill can be read, browsed and downloaded");

  await open(page, "/match/"); await button(page, "FinTech backend").click(); await page.getByText(/\d+ skills fit this project/).waitFor(); await shot(page, "match");
  for (const s of ["Kafka Producers and Consumers", "Multi-Tenant SaaS Architecture", "Financial Transaction Design", "AWS Foundations for Backend Services"]) await page.getByRole("link", { name: s }).waitFor();
  await page.getByRole("checkbox", { name: /Caching with Redis/ }).uncheck();
  const project = await names(await saved(page, () => button(page, /^Download \d+ skills/).click())); assert.ok(project.includes("kafka-messaging/SKILL.md") && !project.some((f) => f.startsWith("redis-caching/"))); step("the matcher explains, lets you choose and packs the result");

  await open(page, "/explore/?q=fhir"); await button(page, /Add.*FHIR/).click(); await open(page, "/bundle/"); await page.getByText("These skills are built on by others").waitFor(); await button(page, "Add them").click();
  const bundle = await names(await saved(page, () => button(page, "Download 3 skills").click())); assert.equal(new Set(bundle.map((f) => f.split("/")[0])).size, 3); step("a bundle points out what it still needs");
  await open(page, "/bundle/?skills=modular-monolith,microservices-architecture"); await page.getByText("give opposite advice").waitFor();
  await open(page, "/collections/secure-fintech/"); assert.ok((await names(await saved(page, () => button(page, /^Download \d+ skills/).click()))).includes("banking-backend/assets/ledger/schema.sql")); step("collections include the large domain skills");

  for (const [path, text] of [["/trending/", "editor’s picks instead"], ["/recent/", "2 Jan 2027"], ["/community/", "No community skills yet"], ["/profile/", "runs without a server"], ["/docs/agents/", "One folder for a mixed team"], ["/docs/standard/", "What makes a rule good"], ["/docs/server/", "Known limits"], ["/technologies/java/", "Java skills"], ["/domains/fintech/", "Banking Backend"], ["/categories/", "Ten areas"]]) { await open(page, path); await page.getByText(text).first().waitFor(); }
  await open(page, "/docs/"); await page.getByRole("link", { name: "Explore", exact: true }).last().click(); await page.waitForURL(/\/explore\//); step("every other page opens");

  await open(page, "/submit/"); await page.getByLabel("Title").fill("GraphQL API Design"); assert.equal(await page.getByLabel("Id, also the folder name").inputValue(), "graphql-api-design");
  await page.getByLabel("Summary, one sentence").fill("Schemas that last."); await button(page, "Insert template").click(); await page.getByText(/problems to fix/).waitFor(); await shot(page, "submit");
  const source = readFileSync("public/packages/rate-limiting-1.0.0.zip"); await page.getByLabel("Skill package as ZIP").setInputFiles({ name: "x.zip", mimeType: "application/zip", buffer: source });
  await page.getByText(/files read from x.zip/).waitFor(); await page.getByText('must be graphql-api-design').waitFor(); await page.getByLabel("Id, also the folder name").fill("rate-limiting"); await page.getByText("Meets the standard").waitFor();
  await page.waitForTimeout(700); await page.reload(); await page.getByText("Meets the standard").waitFor(); step("the editor checks, loads a ZIP and keeps the draft");

  await button(page, "Switch between light and dark").click(); const theme = await page.evaluate(() => document.documentElement.dataset.theme); await page.reload(); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
  await open(page, "/"); await shot(page, "home-dark"); await open(page, "/skills/kafka-messaging/"); await shot(page, "skill-dark"); step("the theme is remembered");
}
{ // Phone
  const page = await person({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  for (const path of ["/", "/explore/", "/skills/spring-boot-rest-api/", "/skills/banking-backend/", "/match/", "/collections/", "/collections/production-frontend/", "/submit/", "/docs/agents/", "/categories/", "/bundle/?skills=modern-java,rate-limiting", "/profile/"]) {
    await open(page, path); const over = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, innerWidth) - 360); assert.ok(over <= 0, `${path} is ${over}px too wide`); await shot(page, `m-${path.replace(/\W+/g, "-")}`);
  }
  await open(page, "/skills/banking-backend/"); await page.getByRole("tab", { name: /Files/ }).click(); await page.getByRole("button", { name: /^references\/.*\.md$/ }).first().click(); await page.getByRole("article", { name: /^references/ }).getByRole("heading").first().waitFor(); assert.ok(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, innerWidth)) <= 360, "a formatted file fits a phone"); await page.waitForTimeout(700); assert.ok((await page.getByRole("article", { name: /^references/ }).boundingBox()).y < 400, "the tapped file is in view"); await shot(page, "m-viewer");
  await button(page, "Menu").click(); await page.getByRole("dialog").getByRole("link", { name: "Industries" }).click(); await page.waitForURL(/domains/); step("nothing is wider than a phone, and the menu works");
}
{ // Offline
  const page = await person({ serviceWorkers: "allow" }); await open(page, "/"); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(1500); await open(page, "/skills/modern-java/");
  await page.context().setOffline(true); await page.goto(`${URL_}/explore/?q=java`); await page.getByRole("link", { name: "Modern Java (17, 21, 25)" }).waitFor(); await page.goto(`${URL_}/skills/modern-java/`); await page.getByRole("heading", { name: "Modern Java (17, 21, 25)" }).waitFor(); step("search and visited skills work offline");
}

// With the server ---------------------------------------------------------------------------------------------------------
if (SERVER) {
  const connect = async (page) => { await open(page, "/profile/"); await page.getByLabel("Server address").fill(SERVER); await button(page, "Save").click(); await page.getByRole("heading", { name: "Sign in" }).waitFor(); };
  const author = await person(), admin = await person(), id = Date.now().toString(36), slug = `limits-${id}`;
  await connect(author); await button(author, "Create an account").click(); await author.getByLabel("Username").fill(`asha-${id}`); await author.getByLabel("Name", { exact: true }).fill("Asha"); await author.getByLabel("Email").fill(`asha-${id}@example.com`); await author.getByLabel("Password").fill("correct horse battery"); await button(author, "Create account").click();
  await author.getByRole("heading", { name: "Your submissions" }).waitFor(); step("an account can be created");

  await open(author, "/submit/"); await author.getByLabel("Skill package as ZIP").setInputFiles("public/packages/rate-limiting-1.0.0.zip"); await author.getByText(/files read/).waitFor();
  await author.getByLabel("Id, also the folder name").fill(slug); await author.getByLabel("Title").fill(`Limits ${id}`); await author.getByLabel("Summary, one sentence").fill("Limits for a test.");
  const md = author.getByLabel("SKILL.md"); await md.fill((await md.inputValue()).replace("name: rate-limiting", `name: ${slug}`)); await author.getByLabel("Categories").selectOption("backend/security"); await author.getByLabel("Tags, separated by commas").fill("limits, test");
  await author.getByText("Meets the standard").waitFor(); await button(author, "Send for review").click(); await author.getByText("Sent for review").waitFor(); step("a skill is sent for review");

  await connect(admin); await admin.getByLabel("Email").fill(process.env.ADMIN_EMAIL); await admin.getByLabel("Password").fill(process.env.ADMIN_PASSWORD); await button(admin, "Sign in").click(); await admin.getByRole("heading", { name: "Your submissions" }).waitFor();
  const decide = async (decision, note) => { await open(admin, "/admin/"); await button(admin, `Review Limits ${id}`).click(); await admin.getByLabel("Note to the author").fill(note); await admin.getByLabel("Decision").selectOption(decision); await shot(admin, "admin-review", true); await button(admin, "Save decision").click(); await admin.getByText("Decision saved").waitFor(); };
  await decide("CHANGES_REQUESTED", "Please name the algorithm in the title."); await open(author, "/profile/"); await author.getByText("Please name the algorithm").waitFor(); await shot(author, "account", true);
  await author.locator("main").getByRole("link", { name: "Edit", exact: true }).click(); await author.getByText("Meets the standard").waitFor(); await author.getByLabel("Title").fill(`Token Limits ${id}`); await button(author, "Send the new revision").click(); await author.getByText("Sent for review").waitFor();
  await open(admin, "/admin/"); await button(admin, `Review Token Limits ${id}`).click(); await admin.getByLabel("Note to the author").fill("Good."); await admin.getByLabel("Decision").selectOption("APPROVED"); await button(admin, "Save decision").click(); await admin.getByText("Decision saved").waitFor(); step("changes are requested, made and approved");

  const reader = await person(); await connect(reader); await open(reader, `/explore/?q=${encodeURIComponent(`Token Limits ${id}`)}`); await reader.getByRole("link", { name: `Token Limits ${id}` }).click(); await reader.getByRole("heading", { level: 1, name: `Token Limits ${id}` }).waitFor(); await reader.getByText("Reviewed").first().waitFor(); await shot(reader, "community-skill");
  assert.ok((await names(await saved(reader, () => button(reader, "Download skill").click()))).includes(`${slug}/SKILL.md`)); step("the published skill is found and downloaded by somebody else");
  await open(admin, `/skill/?slug=${slug}`); await admin.getByRole("tab", { name: "Reviews" }).click(); await admin.getByRole("radio", { name: "4 of 5" }).check({ force: true }); await admin.getByLabel("What helped").fill("Clear rules"); await button(admin, "Save review").click(); await admin.getByText("Clear rules").waitFor(); step("a review is shown");
  await button(admin, "Report a mistake").click(); await admin.getByLabel("Details").fill("Rule 3 is outdated"); await button(admin, "Send report").click(); await admin.getByText("A moderator will look at it").waitFor();
  await open(admin, "/admin/"); await admin.getByRole("button", { name: "Reports", exact: true }).click(); await admin.getByText("Rule 3 is outdated").waitFor(); await admin.getByLabel("What you did").first().fill("Checked"); await button(admin, "Dismiss").first().click(); await admin.getByText("Report closed").waitFor();
  for (const [tab, text] of [["Overview", "Downloads, last 30 days"], ["Skills", "Visibility"], ["Categories and tags", "Technologies"], ["Collections", "New collection"], ["People", `asha-${id}`], ["Audit log", "submission.approved"]]) { await button(admin, tab).click(); await admin.locator("main").getByText(text).first().waitFor(); await shot(admin, `admin-${tab.split(" ")[0].toLowerCase()}`); }
  step("administration works");
  await open(reader, "/trending/"); await reader.getByRole("link", { name: `Token Limits ${id}` }).waitFor(); step("trending shows what was really downloaded");
}
await browser.close(); site.close();
if (problems.length) { console.error("Errors in the page:\n" + [...new Set(problems)].join("\n")); process.exit(1); }
console.log("All good");
