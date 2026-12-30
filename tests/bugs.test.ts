// One test for each mistake found in the full review of 31 December 2026.
import assert from "node:assert/strict";
import { test } from "node:test";
import { against, compactInr, signedInr, signedPercent, tone } from "@/lib/format";
import { movers, sameMoney } from "@/lib/insights";
import { buildHoldings, returnOnMoneyIn } from "@/lib/portfolio";
import { addedSince } from "@/lib/match-statement";
import { parseStatement } from "@/lib/statement";
import { giftHistory } from "@/lib/ticker-history";
import { exitLoad, lotsToday } from "@/lib/tax";
import type { Fund, Holding } from "@/lib/types";

const fund = (id: string, date: string, amount: number, units: number) => ({ id, scheme_code: 1, name: "A Fund", short_name: "A", category: "Mid Cap", purchase_date: date, invested_amount: amount, units, purchase_nav: null }) as unknown as Fund;
const prices = new Map([["mf:1", [{ date: "2026-12-29", price: 10 }, { date: "2026-12-30", price: 11 }, { date: "2027-01-04", price: 20 }]]]);
const until = (date: string) => new Map([["mf:1", prices.get("mf:1")!.filter((point) => point.date <= date)]]);

test("an exit load that spares part of the units isn't read as that part", () => {
  const text = "Exit Load for units in excess of 10% of the investment,1% will be charged for redemption within 6 months";
  assert.deepEqual(exitLoad(text), { percent: 1, days: 183, free: 10 });
  assert.deepEqual(exitLoad("Exit load of 1%, if redeemed within 180 days."), { percent: 1, days: 180, free: 0 });
  const holdings = buildHoldings([fund("a", "2026-12-01", 18000, 2000)], [], until("2026-12-29"));
  assert.equal(lotsToday(holdings, new Map([["mf:1", text]]), "2026-12-31")[0].load, 180);
});

test("units bought at the latest price haven't gained anything today", () => {
  const [holding] = buildHoldings([fund("a", "2026-12-01", 900, 100), fund("b", "2026-12-30", 1100, 100)], [], until("2026-12-30"));
  assert.equal(holding.lastMove!.amount, 100);
  assert.equal(buildHoldings([fund("b", "2026-12-30", 1100, 100)], [], until("2026-12-30"))[0].lastMove, null);
});

test("last year's recap stops at the end of the year", () => {
  const holdings = buildHoldings([fund("a", "2026-12-01", 900, 100), fund("b", "2027-01-02", 1100, 100)], [], prices);
  assert.equal(movers(holdings, prices, "2026-12-29", "2026-12-31")[0].amount, 100);
});

test("a sold purchase without a date is left out of the deposit comparison", () => {
  const gone = { short_name: "Gold", currentValue: 0, purchases: [], sold: [{ boughtOn: null }], flows: [{ date: "2026-05-01", amount: -500 }] } as unknown as Holding;
  assert.deepEqual(sameMoney([gone]).flows, []);
});

test("return is worked out on all the money put in, even after taking out more than that", () => {
  assert.equal(returnOnMoneyIn(500, -200, 1000), 70);
  assert.equal(returnOnMoneyIn(1100, 1000, 1000), 10);
});

test("short amounts round up into the next unit, and can be negative", () => {
  assert.equal(compactInr(99_960), "₹1L");
  assert.equal(compactInr(9_999_000), "₹1Cr");
  assert.equal(compactInr(8_500), "₹8.5K");
  assert.equal(compactInr(-500_000), "−₹5L");
});

test("an older statement doesn't wipe what was added after it", () => {
  const { until } = parseStatement(["Consolidated Account Statement", "01-Jan-2020 To 30-Nov-2026"]);
  assert.equal(until, "2026-11-30");
  const own = [fund("a", "2026-11-05", 100, 1), fund("b", "2026-12-05", 100, 1)];
  const sales = [{ id: "s", instrument: "mf:1", sale_date: "2026-12-10", units: 1, price: 5 }, { id: "t", instrument: "etf:1", sale_date: "2026-12-10", units: 1, price: 5 }];
  const kept = addedSince(new Set([1]), own, sales, until);
  assert.deepEqual(kept.purchases.map((item) => item.purchase_date), ["2026-12-05"]);
  assert.equal(kept.sold.length, 1);
  assert.equal(addedSince(new Set([2]), own, sales, until).purchases.length, 0);
});

test("GIFT Nifty's chart offers a longer range only once there's enough saved for it", () => {
  const day = 86_400_000;
  const start = Date.parse("2026-12-31T03:30:00Z");
  const line = (count: number, step: number) => Array.from({ length: count }, (_, i): [number, number] => [start + i * step, 25000 + i]);
  assert.deepEqual(giftHistory([], []).lines, {});
  const first = giftHistory(line(20, 300_000), line(1, day));
  assert.deepEqual(Object.keys(first.lines), ["1D"]);
  assert.deepEqual(first.day, [25000, 25019]);
  assert.deepEqual(Object.keys(giftHistory(line(2000, 300_000), line(20, day)).lines), ["1D", "1W", "1M"]);
});

test("a change too small to show has no sign and no colour", () => {
  assert.deepEqual([signedInr(0), signedInr(0.3), signedInr(-0.4)], ["₹0", "₹0", "₹0"]);
  assert.deepEqual([signedPercent(-0.004), signedPercent(0.04, 1), signedPercent(-0.4, 0)], ["0.00%", "0.0%", "0%"]);
  assert.deepEqual([tone(0), tone(-0.004), tone(-0.04, 1), tone(0.4, 0)], ["flat", "flat", "flat", "flat"]);
  assert.deepEqual([signedInr(-5), signedPercent(5), tone(-0.01), tone(3)], ["−₹5", "+5.00%", "down", "up"]);
  // The sign and the digits round the same way.
  assert.deepEqual([signedInr(0.5), signedInr(-0.5), tone(0.5, 0)], ["+₹1", "−₹1", "up"]);
});

test("almost the same as the index is level, not ahead by 0.0%", () => {
  assert.deepEqual(against(5.02, 5), { side: "flat", text: "Level" });
  assert.deepEqual(against(5, 7.5), { side: "down", text: "2.5% behind" });
  assert.deepEqual(against(-2, -3), { side: "up", text: "1.0% ahead" });
});
