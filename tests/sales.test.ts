import assert from "node:assert/strict";
import { test } from "node:test";
import { buildHoldings, getDailyMovement, getNiftyComparison, getSeries, isOpen } from "@/lib/portfolio";
import { bill, exitLoad, longTermFrom, lotsToday, taxYear, toGain } from "@/lib/tax";
import type { Fund, Holding, Sale } from "@/lib/types";

const fund = (id: string, date: string, amount: number, units: number): Fund => ({ id, user_id: "u", scheme_code: 1, name: "Fund One", short_name: "One", category: "Small Cap", invested_amount: amount, purchase_date: date, units, purchase_nav: amount / units });
const sale = (date: string, units: number, price: number): Sale => ({ id: date, instrument: "mf:1", sale_date: date, units, price });
const prices = new Map([["mf:1", [{ date: "2025-01-01", price: 10 }, { date: "2025-06-02", price: 12 }, { date: "2026-06-01", price: 20 }, { date: "2026-06-02", price: 20 }]]]);
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test("sales come out of the oldest purchase first", () => {
  const [holding] = buildHoldings([fund("a", "2025-01-01", 1000, 100), fund("b", "2025-06-02", 1200, 100)], [], prices, [sale("2026-06-01", 150, 20)]);
  assert.equal(holding.sold.length, 2);
  near(holding.units!, 50);
  near(holding.invested_amount, 600);
  near(holding.currentValue, 1000);
  assert.deepEqual(holding.purchases.map((p) => p.id), ["b"]);
  assert.equal(holding.purchases[0].original.amount, 1200);
});

test("taking money out isn't a loss, and the index gives up the same money", () => {
  const holdings = buildHoldings([fund("a", "2025-01-01", 1000, 100)], [], prices, [sale("2026-06-01", 50, 20)]);
  const series = getSeries(holdings, prices, "2025-01-01");
  near(getDailyMovement(series).find((m) => m.date === "2026-06-01")!.amount, 800);
  near(getDailyMovement(series).at(-1)!.amount, 0);
  near(getNiftyComparison(series, prices.get("mf:1")!)!.at(-1)!, 1000);
});

test("a sale can't use units bought after it, and a sold-out holding is closed", () => {
  const [late] = buildHoldings([fund("a", "2026-06-02", 1000, 50)], [], prices, [sale("2025-06-02", 50, 12)]);
  near(late.units!, 50);
  const [closed] = buildHoldings([fund("a", "2025-01-01", 1000, 100)], [], prices, [sale("2026-06-01", 100, 20)]);
  assert.equal(isOpen(closed), false);
});

test("tax follows the holding period, the allowance and set-off rules", () => {
  const holding = { category: "Small Cap", instrumentType: "mutual_fund" } as Holding;
  assert.equal(longTermFrom(holding, "2025-08-04"), "2026-08-05");
  assert.equal(longTermFrom({ ...holding, category: "Debt" }, "2024-01-01"), null);
  const gain = (amount: number, long: boolean) => toGain(holding, { boughtOn: long ? "2024-01-01" : "2026-01-01", soldOn: "2026-06-01", units: 1, cost: 0, proceeds: amount });
  near(bill([gain(225_000, true)], 30).tax, 100_000 * 0.125 * 1.04);
  near(bill([gain(100_000, true)], 30).allowanceLeft, 25_000);
  near(bill([gain(10_000, false)], 30).tax, 2_000 * 1.04);
  near(bill([gain(10_000, false), gain(-10_000, true)], 30).tax, 2_080); // A long-term loss can't reduce a short-term gain.
  near(bill([gain(135_000, true), gain(-10_000, false)], 30).tax, 0);
  assert.equal(taxYear("2026-03-31"), 2025);
});

test("reads exit loads and applies them only while they last", () => {
  assert.deepEqual(exitLoad("Exit load of 1%, if redeemed within 180 days."), { percent: 1, days: 180, free: 0 });
  assert.deepEqual(exitLoad("Exit load of 1%, if redeemed within 1 month."), { percent: 1, days: 31, free: 0 });
  assert.equal(exitLoad("Nil"), null);
  const holdings = buildHoldings([fund("a", "2025-01-01", 1000, 100), fund("b", "2026-05-25", 1000, 50)], [], prices);
  const lots = lotsToday(holdings, new Map([["mf:1", "Exit load of 1%, if redeemed within 180 days."]]), "2026-06-02");
  assert.deepEqual(lots.map((lot) => [lot.load, lot.long]), [[0, true], [10, false]]);
});
