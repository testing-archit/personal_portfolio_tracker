import assert from "node:assert/strict";
import { test } from "node:test";
import type { Asset } from "@/lib/types";
import { assetValue, loanEnds } from "@/lib/wealth";

const asset = (more: Partial<Asset>): Asset => ({ id: "1", kind: "cash", name: "x", amount: 100_000, rate: null, grams: null, emi: null, as_of: "2025-01-01", end_date: null, ...more });

test("a deposit grows quarterly and stops when it matures", () => {
  assert.ok(Math.abs(assetValue(asset({ kind: "fd", rate: 8, end_date: "2026-01-01" }), "2030-01-01", null)! - 108_243) < 20);
  assert.equal(assetValue(asset({}), "2030-01-01", null), 100_000);
});

test("gold is valued by weight, and falls back to the amount entered", () => {
  assert.equal(assetValue(asset({ kind: "gold", grams: 10 }), "2026-01-01", 9000), 90_000);
  assert.equal(assetValue(asset({ kind: "gold", grams: 10, amount: null }), "2026-01-01", null), null);
});

test("a loan falls with each instalment", () => {
  const loan = asset({ kind: "loan", rate: 12, emi: 10_000 });
  assert.equal(assetValue(loan, "2025-02-01", null), 91_000);
  assert.equal(assetValue(loan, "2027-01-01", null), 0);
  assert.equal(loanEnds(loan), "2025-12-01");
  assert.equal(loanEnds(asset({ kind: "loan", rate: 12, emi: 500 })), null);
});
