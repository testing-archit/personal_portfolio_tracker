import assert from "node:assert/strict";
import { test } from "node:test";
import { parseStatement } from "@/lib/statement";

// Made-up figures in the layout of a CAMS + KFintech detailed statement.
const LARGE = `Consolidated Account Statement
01-Jan-2020 To 30-Dec-2026
ICICI Prudential Mutual Fund
Folio No: 1234567 / 89 PAN: ABCDE1234F KYC: OK PAN: OK
P8042-ICICI Prudential Large Cap Fund - Direct Plan - Growth (Non-Demat) - ISIN: INF109K016L0(Advisor: DIRECT) Registrar : CAMS
Nominee 1: Someone Nominee 2: Nominee 3:
Opening Unit Balance: 0.000
04-Aug-2026 Purchase - via Internet 9,999.50 81.869 122.14 81.869
04-Aug-2026 *** Stamp Duty *** 0.50
04-Sep-2026 SIP Purchase - Instalment 1/12 4,999.75 40.000 124.99 121.869
04-Sep-2026 *** Stamp Duty *** 0.25`;

test("reads purchases and adds stamp duty to their cost", () => {
  const { funds, problem } = parseStatement(`${LARGE}\nClosing Unit Balance: 121.869 NAV on 30-Dec-2026: INR 122.66 Total Cost Value: 15,000.00`.split("\n"));
  assert.equal(problem, null);
  assert.equal(funds.length, 1);
  assert.deepEqual(funds[0], { isin: "INF109K016L0", name: "ICICI Prudential Large Cap Fund - Direct Plan - Growth", units: 121.869, problem: null, purchases: [{ date: "2026-08-04", amount: 10000, units: 81.869 }, { date: "2026-09-04", amount: 5000, units: 40 }], sales: [] });
});

test("keeps sales next to the purchases they came from", () => {
  const { funds } = parseStatement(`${LARGE}\n10-Oct-2026 Redemption less TDS, STT (12,000.00) (91.869) 130.62 30.000\n10-Oct-2026 *** STT Paid *** 0.12\nClosing Unit Balance: 30.000`.split("\n"));
  assert.equal(funds[0].problem, null);
  assert.equal(funds[0].purchases.length, 2);
  assert.deepEqual(funds[0].sales, [{ date: "2026-10-10", units: 91.869, price: 130.62 }]);
});

test("refuses a fund that sold more than it had", () => {
  const { funds } = parseStatement(`${LARGE}\n10-Oct-2026 Redemption (12,000.00) (200.000) 130.62 0.000\nClosing Unit Balance: 1.000`.split("\n"));
  assert.match(funds[0].problem!, /add up/);
});

test("refuses a fund whose lines don't add up", () => {
  const { funds } = parseStatement(`${LARGE}\nClosing Unit Balance: 200.000`.split("\n"));
  assert.match(funds[0].problem!, /add up/);
});

test("refuses a fund bought before the statement starts", () => {
  const { funds } = parseStatement(`${LARGE.replace("Balance: 0.000", "Balance: 10.000")}\nClosing Unit Balance: 131.869`.split("\n"));
  assert.match(funds[0].problem!, /before this statement/);
});

test("explains a summary statement", () => {
  assert.match(parseStatement(["Consolidated Account Summary"]).problem!, /detailed/);
});
