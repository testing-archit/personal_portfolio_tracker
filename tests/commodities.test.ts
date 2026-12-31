import assert from "node:assert/strict";
import { test } from "node:test";
import { fromNinjas, fromOilPrice, readCnbc } from "@/lib/commodities";
import { isCurrent } from "@/lib/tickers";

const quote = (symbol: string, last: string, change_pct: string, previous_day_closing: string) => ({ symbol, last, change_pct, previous_day_closing, last_time: "2026-12-30T14:41:54.000-0500" });
const reply = { FormattedQuoteResult: { FormattedQuote: [quote("@LCO.1", "87.08", "-2.56%", "89.37"), quote("@LCO.2", "84.40", "-3.19%", "87.18"), quote("@GC.1", "3,535.40", "UNCH", "3,535.40")] } };

test("the contract with the same last close is used, so Brent can't jump between months", () => {
  assert.deepEqual(readCnbc(reply, new Map([["BZ=F", 87.18]])).get("BZ=F"), { price: 84.4, change: -3.19, time: Date.parse("2026-12-30T19:41:54Z") });
  assert.equal(readCnbc(reply, new Map([["BZ=F", 95]])).has("BZ=F"), false, "no match, so the other source stays");
  assert.equal(readCnbc(reply, new Map()).get("BZ=F")?.price, 87.08, "nothing to compare with");
});

test("commas and unchanged prices are read, and a broken reply gives nothing", () => {
  assert.deepEqual([readCnbc(reply, new Map()).get("GC=F")?.price, readCnbc(reply, new Map()).get("GC=F")?.change], [3535.4, 0]);
  assert.equal(readCnbc({}, new Map()).size, 0);
});

test("API Ninjas is asked once in six hours for each price, and never without a key", async () => {
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return Response.json({ price: 89.37, change_24h_percent: -0.87, updated: 1798581600 }); }) as typeof fetch;
  try {
    delete process.env.NINJAS_API_KEY;
    assert.equal((await fromNinjas(["BZ=F"])).size, 0);
    process.env.NINJAS_API_KEY = "test";
    assert.equal((await fromNinjas(["BZ=F", "^NSEI"])).get("BZ=F")?.price, 89.37);
    await fromNinjas(["BZ=F"]);
    assert.equal(calls, 1);
  } finally { globalThis.fetch = real; delete process.env.NINJAS_API_KEY; }
});

test("OilPriceAPI gives both crudes in one request, at most every half hour", async () => {
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return Response.json({ data: { prices: [{ code: "BRENT_CRUDE_USD", price: 84.23, observed_at: "2026-12-30T19:41:00.000Z", changes: { "24h": { percent: -3.26 } } }, { code: "WTI_USD", price: 76.63, observed_at: "2026-12-30T19:04:58.000Z" }] } }); }) as typeof fetch;
  try {
    process.env.OILPRICE_API_KEY = "test";
    const found = await fromOilPrice();
    assert.deepEqual(found.get("BZ=F"), { price: 84.23, change: -3.26, time: Date.parse("2026-12-30T19:41:00Z") });
    assert.equal(found.get("CL=F")?.price, 76.63);
    assert.equal((await fromOilPrice()).size, 0);
    assert.equal(calls, 1);
  } finally { globalThis.fetch = real; delete process.env.OILPRICE_API_KEY; }
});

test("when Yahoo gives a price without its change, the contract trading near that price is used", () => {
  assert.equal(readCnbc(reply, new Map(), new Map([["BZ=F", 84.6]])).get("BZ=F")?.price, 84.4);
  assert.equal(readCnbc(reply, new Map(), new Map([["BZ=F", 95]])).has("BZ=F"), false);
});

test("a price that always comes late counts as current, and an old one doesn't", () => {
  const now = Date.now();
  assert.equal(isCurrent({ id: "^BSESN", time: now - 16 * 60_000 }, now), true);
  assert.equal(isCurrent({ id: "^NSEI", time: now - 16 * 60_000 }, now), false);
  assert.equal(isCurrent({ id: "^BSESN", time: now - 40 * 60_000 }, now), false);
});
