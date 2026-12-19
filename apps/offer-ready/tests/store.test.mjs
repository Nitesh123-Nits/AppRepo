// Unit tests for the preferences store (theme only; the app tracks nothing else).
// Run: node --test apps/offer-ready/tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function loadStore(seed = {}) {
  const mem = new Map(Object.entries(seed));
  const window = {};
  const ctx = vm.createContext({
    window, JSON, Object,
    localStorage: { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) },
  });
  vm.runInContext(readFileSync(new URL("../js/store.js", import.meta.url), "utf8"), ctx);
  return { S: window.ORStore, mem };
}

test("defaults to the dark theme", () => {
  assert.equal(loadStore().S.theme, "dark");
});

test("theme changes persist", () => {
  const { S, mem } = loadStore();
  S.toggleTheme();
  assert.equal(S.theme, "light");
  assert.equal(JSON.parse(mem.get("offer-ready:prefs")).theme, "light");
  assert.equal(loadStore(Object.fromEntries(mem)).S.theme, "light");
});

test("invalid stored values fall back and old tracking data is removed", () => {
  const { S, mem } = loadStore({ "offer-ready:prefs": '{"theme":"neon"}', "offer-ready:v1": '{"items":{}}' });
  assert.equal(S.theme, "dark");
  assert.equal(mem.has("offer-ready:v1"), false);
});
