// The TypeScript examples that are pure logic are run here. The Java ones run in examples-check.
import assert from "node:assert/strict";
import { test } from "node:test";
import { safeMarkdown } from "../library/llm-security/1.0.0/examples/safe-links";
import { safeHref, safeRedirect } from "../library/frontend-security/1.0.0/examples/safe-url";
import { changeFilters, readFilters, writeFilters } from "../library/frontend-state-management/1.0.0/examples/order-filters";
import { describe as describeOrder, fetchOrder } from "../library/typescript-standards/1.0.0/examples/order";

test("llm-security: output keeps only links to known hosts", () => {
  const hosts = new Set(["docs.example.com"]), clean = (s: string) => safeMarkdown(s, hosts);
  assert.equal(clean("[ok](https://docs.example.com/a)"), "[ok](https://docs.example.com/a)");
  for (const attack of ["![x](https://evil.example/?d=secret)", "[x](https://evil.example/?d=secret)", "https://evil.example/?d=secret", "[x](https://docs.example.com@evil.example/)", "<img src=https://evil.example/a>"]) assert.ok(!/\]\([^)]*evil|(^|\s)https:\/\/evil|<img/.test(clean(attack)), `${attack} => ${clean(attack)}`);
});
test("frontend-security: links and redirects", () => {
  const o = "https://app.example";
  assert.equal(safeHref("java\nscript:alert(1)", o), null); assert.equal(safeHref("data:text/html,x", o), null); assert.equal(safeHref("/a", o), "https://app.example/a");
  for (const bad of ["//evil.example", "https://evil.example", "/\\evil.example", "javascript:alert(1)"]) assert.equal(safeRedirect(bad, o), "/", bad); assert.equal(safeRedirect("/orders?p=2#x", o), "/orders?p=2#x");
});
test("frontend-state-management: bad addresses fall back", () => {
  assert.deepEqual(readFilters(new URLSearchParams("status=x&page=-4")), { status: null, query: "", page: 1 });
  const f = readFilters(new URLSearchParams("status=paid&q=a&page=3")); assert.equal(writeFilters(f), "status=paid&q=a&page=3"); assert.equal(changeFilters(f, { query: "b" }).page, 1);
});
test("typescript-standards: the edge check catches a changed answer", async () => {
  const reply = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
  const ok = await fetchOrder("1", reply({ status: "cancelled", id: "1", reason: "late" })); assert.ok(ok.ok && describeOrder(ok.value) === "Cancelled: late");
  assert.deepEqual(await fetchOrder("1", reply({ status: "weird" })), { ok: false, problem: "invalid-response" }); assert.deepEqual(await fetchOrder("1", reply({}, 404)), { ok: false, problem: "not-found" });
});
