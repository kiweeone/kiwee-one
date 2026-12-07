// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAmount, notificationText } from "../api/_tp/core.js";

test("reads amounts the way iPhone Wallet formats them", () => {
  assert.equal(parseAmount("€13.00"), 13);
  assert.equal(parseAmount("13,00 €"), 13);
  assert.equal(parseAmount("€4.5"), 4.5);
  assert.equal(parseAmount("BGN 1 234,56"), 1234.56);
  assert.equal(parseAmount("$1,234.56"), 1234.56);
  assert.equal(parseAmount("1.234,56 €"), 1234.56);
  assert.equal(parseAmount("CHF 1'234.50"), 1234.5);
  assert.equal(parseAmount("1,234"), 1234);
  assert.equal(parseAmount("12"), 12);
  assert.equal(parseAmount(7.25), 7.25);
});

test("rejects things that aren't an amount", () => {
  for (const bad of ["", "abc", "0", "€0.00", "-5", null, undefined, {}, 1e9]) assert.equal(parseAmount(bad), null, String(bad));
});

test("notification: under the limit", () => {
  assert.equal(notificationText({ total: 13, daily_limit: 20, save_pct: 10, currency: "EUR" }),
    "€13.00 spent today. €7.00 left of €20.00. Put €1.30 into savings (10%).");
});

test("notification: over the limit, no limit, other currency", () => {
  assert.match(notificationText({ total: 25, daily_limit: 20, save_pct: 10, currency: "EUR" }), /€5\.00 over your €20\.00/);
  assert.equal(notificationText({ total: 8, daily_limit: null, save_pct: 15, currency: "EUR" }), "€8.00 spent today. Put €1.20 into savings (15%).");
  assert.match(notificationText({ total: 100, daily_limit: 80, save_pct: 10, currency: "CHF" }), /CHF/);
});
