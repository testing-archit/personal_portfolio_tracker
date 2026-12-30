import assert from "node:assert/strict";
import { test } from "node:test";
import { readPush, tickerFor } from "@/lib/live";
import { ABOUT, tickerSlug } from "@/lib/tickers";

test("a pushed price is read, and a broken one is ignored", () => {
  const id = Buffer.from("^NSEI");
  const float = (tag: number, value: number) => { const part = Buffer.alloc(5); part[0] = tag; part.writeFloatLE(value, 1); return part; };
  const zigzag = (value: bigint) => { const out = []; let left = value * 2n; while (left > 127n) { out.push(Number(left & 127n) | 128); left >>= 7n; } return Buffer.from([...out, Number(left)]); };
  const message = Buffer.concat([Buffer.from([10, id.length]), id, float(21, 25078.5), Buffer.from([24]), zigzag(1798656631000n), float(69, -0.75)]);
  assert.deepEqual(readPush(message), { id: "^NSEI", price: 25078.5, time: 1798656631000, change: -0.75 });
  assert.equal(readPush(message.subarray(0, 9)), null);
  assert.equal(readPush(Buffer.from([255, 255, 255])), null);
});

test("every ticker has its own address and an explanation", () => {
  assert.equal(tickerFor("dollar-index")?.id, "DX-Y.NYB");
  assert.equal(tickerFor("s-p-500")?.name, "S&P 500");
  assert.equal(tickerFor("nope"), null);
  for (const name of Object.keys(ABOUT)) assert.equal(tickerFor(tickerSlug(name))?.name, name);
  assert.equal(Object.keys(ABOUT).length, 19);
});
