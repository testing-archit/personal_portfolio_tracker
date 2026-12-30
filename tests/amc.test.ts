import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { amcLogo } from "@/lib/amc";

test("finds each fund house's logo and doesn't guess", () => {
  const cases = { "TRUSTMF Small Cap": "trust", "WhiteOak Capital Mid Cap": "whiteoak", "ICICI Prud Gold ETF": "icici", "Bajaj Finserv Flexi Cap": "bajaj", "Quantum Gold": "quantum", "quant Small Cap": "quant", "Bank of India Flexi Cap": "bank", "Jio BlackRock Nifty 50": "jioblackrock", "Nifty BeES": "nippon", "360 ONE Focused": "360" };
  for (const [name, logo] of Object.entries(cases)) assert.equal(amcLogo(name), `/amc/${logo}.png`, name);
  assert.equal(amcLogo("Somebody New Mid Cap"), null);
  for (const file of readdirSync("public/amc")) assert.ok(existsSync(`public/amc/${file}`) && file.endsWith(".png"));
});
