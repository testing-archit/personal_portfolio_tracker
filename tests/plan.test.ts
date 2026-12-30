import assert from "node:assert/strict";
import { test } from "node:test";
import { monthlyNeeded, monthsTo, project, retirementPot, withdraw } from "@/lib/plan";

const near = (a: number, b: number, by = 0.01) => assert.ok(Math.abs(a - b) < by, `${a} isn't ${b}`);

test("projection grows money and adds each month's amount", () => {
  near(project(1000, 0, 0, 12, 12).at(-1)!.value, 1120);
  const steps = project(0, 100, 10, 0, 24).at(-1)!;
  near(steps.paid, 1200 + 1320);
  near(steps.value, 2520);
});

test("the monthly amount needed really reaches the target", () => {
  const need = monthlyNeeded(1_000_000, 100_000, 12, 60);
  near(project(100_000, need, 0, 12, 60).at(-1)!.value, 1_000_000);
  near(monthlyNeeded(1200, 0, 0, 12), 100);
  assert.equal(monthsTo(1_000_000, 100_000, need + 1, 0, 12), 60);
  assert.equal(monthsTo(1000, 1, 0, 0, 0), null);
});

test("withdrawals run out, or never do", () => {
  assert.equal(withdraw(1200, 100, 0, 0).lasts, 12);
  assert.equal(withdraw(1_000_000, 100, 0, 8).lasts, null);
});

test("a retirement pot lasts exactly as long as planned", () => {
  near(retirementPot(100, 10, 6, 6), 12_000);
  const pot = retirementPot(1000, 20, 0, 8);
  const { lasts } = withdraw(pot * 1.000001, 1000, 0, 8);
  assert.equal(lasts, 240);
});
