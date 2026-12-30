import assert from "node:assert/strict";
import { test } from "node:test";
import { between, rollingReturns, worstFall } from "@/lib/history";
import { lookThrough, overlap, type Inside } from "@/lib/inside";
import type { Holding } from "@/lib/types";

const inside = (...shares: [string, number, string?][]): Inside => ({ date: null, shares: shares.map(([name, percent, kind = "EQUITY"]) => ({ name, percent, kind, sector: kind === "EQUITY" ? "Banks" : "x" })) });

test("overlap counts the smaller share of each common company, whatever its spelling", () => {
  const { percent, common } = overlap(inside(["HDFC Bank Ltd", 10], ["TCS Ltd", 5], ["Repo", 5, "CASH"]), inside(["HDFC Bank Limited", 6], ["Repo", 9, "CASH"]));
  assert.equal(percent, 6);
  assert.equal(common.length, 1);
});

test("look-through adds the same company up across funds", () => {
  const holding = (instrument: string, currentValue: number, category = "Large Cap") => ({ instrument, short_name: instrument, name: instrument, currentValue, category }) as Holding;
  const { companies, sectors, covered } = lookThrough([holding("a", 100), holding("b", 100), holding("g", 100, "Gold ETF"), holding("unknown", 100)], new Map([["a", inside(["X Ltd", 50], ["Cash", 50, "CASH"])], ["b", inside(["X Limited", 10])]]));
  assert.equal(companies[0].amount, 60);
  assert.equal(companies[0].percent, 15);
  assert.equal(covered, 75);
  assert.deepEqual(sectors.map((sector) => sector.name), ["Gold", "Banks", "Cash and bonds"]);
});

const points = (...prices: number[]) => prices.map((price, i) => ({ date: `20${String(10 + i).padStart(2, "0")}-01-01`, price }));

test("the worst fall and the way back", () => {
  const series = [...points(100, 120, 60, 90, 130, 117), ...points(...Array(20).fill(131)).map((point, i) => ({ ...point, date: `20${40 + i}-01-01` }))];
  assert.deepEqual(worstFall(series), { percent: -50, from: "2011-01-01", bottom: "2012-01-01", back: "2014-01-01", days: 1096 });
  assert.equal(worstFall(points(1, 2)), null);
});

test("rolling returns are yearly", () => {
  const found = rollingReturns(points(100, 110, 121, 133.1), 1);
  assert.ok(Math.abs(found[0].value - 10) < 1e-6);
  assert.equal(between(points(100, 50), "2009-01-01", "2011-01-01"), null);
  assert.equal(between(points(100, 50), "2010-01-01", "2011-01-01"), -50);
});
