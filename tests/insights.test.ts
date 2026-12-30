import assert from "node:assert/strict";
import { test } from "node:test";
import { milestones, onThisDay, periodMove, sameMoney, streak } from "@/lib/insights";
import { pushHost } from "@/lib/push";
import type { Holding } from "@/lib/types";

const point = (date: string, value: number) => ({ date, value, invested: value, net: value });

test("a period adds up its days and leaves out earlier ones", () => {
  const move = periodMove([{ date: "2026-01-01", amount: 5, change: 5 }, { date: "2026-01-02", amount: 10, change: 10 }, { date: "2026-01-03", amount: -11, change: -10 }], "2026-01-01")!;
  assert.equal(move.amount, -1);
  assert.ok(Math.abs(move.percent + 1) < 1e-9);
  assert.equal(periodMove([], "2026-01-01"), null);
});

test("milestones are dated when first reached", () => {
  const { reached, next } = milestones([point("2026-01-01", 9000), point("2026-02-01", 60000), point("2026-03-01", 40000)], "2026-01-01", "2026-03-01");
  assert.deepEqual(reached.map((mark) => mark.date), ["2026-02-01", "2026-02-01"]);
  assert.equal(next!.target, 50000);
});

test("a streak survives until the month is over", () => {
  const holdings = [{ flows: ["2026-03-05", "2026-04-05", "2026-05-05", "2026-01-05"].map((date) => ({ date, amount: 1 })) }] as Holding[];
  assert.equal(streak(holdings, "2026-05-20"), 3);
  assert.equal(streak(holdings, "2026-06-20"), 3);
  assert.equal(streak(holdings, "2026-07-20"), 0);
});

test("on this day needs a day to look back to", () => {
  assert.equal(onThisDay([point("2026-05-01", 1)], "2026-06-01"), null);
  assert.equal(onThisDay([point("2025-05-01", 1), point("2025-05-30", 2), point("2026-06-01", 3)], "2026-06-01")!.value, 2);
});

test("notifications only go to browser makers", () => {
  assert.ok(pushHost("https://web.push.apple.com/abc"));
  for (const bad of ["http://web.push.apple.com/a", "https://evil.com/push.apple.com", "https://notpush.apple.com.evil.com", "https://127.0.0.1/"]) assert.equal(pushHost(bad), false);
});

test("a deposit is compared with the same money, so undated purchases count on neither side", () => {
  const holding = (short_name: string, date: string | null, currentValue: number) => ({ short_name, currentValue, purchases: [{ date }], flows: date ? [{ date, amount: 100 }] : [] }) as unknown as Holding;
  const { flows, current, left } = sameMoney([holding("Fund", "2026-01-01", 110), holding("Gold", null, 500)]);
  assert.equal(current, 110);
  assert.equal(flows.length, 1);
  assert.deepEqual(left, ["Gold"]);
});
