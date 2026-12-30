import assert from "node:assert/strict";
import { test } from "node:test";
import { addMonths } from "@/lib/dates";
import { buildHoldings, getDailyMovement, getNiftyComparison, getSeries, periodReturn, priceOn, xirr } from "@/lib/portfolio";
import type { Etf, Fund } from "@/lib/types";

const near = (actual: number | null, expected: number, within = 0.01) => assert.ok(actual !== null && Math.abs(actual - expected) < within, `${actual} is not ${expected}`);
const fund = (id: string, date: string, amount: number, extra: Partial<Fund> = {}): Fund => ({ id, user_id: "u", scheme_code: 1, name: "Fund One", short_name: "One", category: "Index", invested_amount: amount, purchase_date: date, units: null, purchase_nav: null, ...extra });
const etf: Etf = { id: "e", user_id: "u", symbol: "GOLD", name: "Gold", short_name: "Gold", category: "Gold ETF", quantity: 5, avg_price: 100, invested_amount: 500, purchase_date: null };
const prices = new Map([
  ["mf:1", [{ date: "2026-01-01", price: 10 }, { date: "2026-01-02", price: 11 }, { date: "2026-01-05", price: 12 }]],
  ["etf:GOLD", [{ date: "2026-01-01", price: 100 }, { date: "2026-01-05", price: 90 }]],
]);

test("months keep to the end of shorter months", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-11-15", 3), "2027-02-15");
  assert.equal(addMonths("2028-02-29", -12), "2027-02-28");
});

test("price on a date is the last one published", () => {
  const points = prices.get("mf:1")!;
  assert.equal(priceOn(points, "2025-12-31"), null);
  assert.equal(priceOn(points, "2026-01-04"), 11);
  assert.equal(priceOn(points, "2027-01-01"), 12);
});

test("purchases of one fund become one holding", () => {
  const [one] = buildHoldings([fund("a", "2026-01-01", 1000), fund("b", "2026-01-02", 1100)], [], prices);
  assert.equal(one.purchases.length, 2);
  near(one.units, 200);
  near(one.averagePrice, 10.5);
  near(one.currentValue, 2400);
  near(one.lastMove!.amount, 200);
});

test("a purchase on a holiday uses the next NAV, and exact units win", () => {
  const [one] = buildHoldings([fund("a", "2026-01-03", 1200), fund("b", "2026-01-01", 1000, { units: 99 })], [], prices);
  near(one.purchases.find((p) => p.id === "a")!.units, 100);
  near(one.purchases.find((p) => p.id === "b")!.units, 99);
});

test("money added is never counted as a gain", () => {
  const holdings = buildHoldings([fund("a", "2026-01-01", 1000), fund("b", "2026-01-02", 1100)], [etf], prices);
  const series = getSeries(holdings, prices, "2026-01-01");
  assert.deepEqual(series.map((p) => [Math.round(p.value), p.invested]), [[1500, 1500], [2700, 2600], [2850, 2600]]);
  const moves = getDailyMovement(series);
  near(moves[0].amount, 100);
  near(moves[1].amount, 150);
  near(series.at(-1)!.value, holdings.reduce((sum, h) => sum + h.currentValue, 0));
});

test("the index comparison buys on the same days", () => {
  const nifty = [{ date: "2026-01-01", price: 100 }, { date: "2026-01-02", price: 200 }];
  const result = getNiftyComparison([{ date: "2026-01-01", value: 0, invested: 1000, net: 1000 }, { date: "2026-01-02", value: 0, invested: 3000, net: 3000 }], nifty)!;
  assert.deepEqual(result, [1000, 4000]);
});

test("yearly return", () => {
  near(xirr([{ date: "2025-01-01", amount: 1000 }], 1100, "2026-01-01"), 10);
  near(xirr([{ date: "2024-01-01", amount: 1000 }], 810, "2025-12-31"), -10);
  near(xirr([{ date: "2025-01-01", amount: 1000 }, { date: "2025-07-02", amount: 1000 }], 2150.6, "2026-01-01"), 10.1, 0.1);
  assert.equal(xirr([{ date: "2026-01-01", amount: 1000 }], 1100, "2026-01-05"), null);
});

test("period returns are yearly beyond a year, and absent when too new", () => {
  const points = [{ date: "2023-01-01", price: 100 }, { date: "2025-01-01", price: 110 }, { date: "2026-01-01", price: 133.1 }];
  near(periodReturn(points, 12), 21);
  near(periodReturn(points, 36), 10);
  assert.equal(periodReturn(points, 60), null);
});
