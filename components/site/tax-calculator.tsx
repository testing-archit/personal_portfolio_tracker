"use client";

import { useState } from "react";
import { friendlyDate, inr } from "@/lib/format";
import { addMonths } from "@/lib/dates";
import { saleTax, type SaleKind } from "@/lib/tax";

const KINDS: [SaleKind, string][] = [["equity", "Equity fund or shares"], ["debt", "Debt fund"], ["goldEtf", "Gold ETF"], ["goldFund", "Gold fund"]];
/** The rates here apply to sales from this day; earlier ones had other rules for some funds. */
const FROM = "2025-04-01";
const number = (text: string) => Math.max(0, Number(text) || 0);

export function TaxCalculator({ today }: { today: string }) {
  const [kind, setKind] = useState<SaleKind>("equity");
  const [cost, setCost] = useState("500000");
  const [proceeds, setProceeds] = useState("800000");
  const [boughtOn, setBoughtOn] = useState(addMonths(today, -24));
  const [soldOn, setSoldOn] = useState(today);
  const [used, setUsed] = useState("0");
  const [slab, setSlab] = useState(30);
  const problem = !boughtOn || !soldOn ? "Add both dates." : soldOn < FROM ? "This works for sales from 1 April 2025. Earlier sales had different rules." : soldOn < boughtOn ? "The sale is before the purchase." : null;
  const result = problem ? null : saleTax({ kind, boughtOn, soldOn, cost: number(cost), proceeds: number(proceeds), used: number(used), slab });
  const taxed = result ? Math.max(0, result.gain - result.covered) : 0;
  return (
    <div className="calc tax-calc">
      <div className="fields">
        <label className="wide">What you sold<select value={kind} onChange={(event) => setKind(event.target.value as SaleKind)}>{KINDS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Paid (₹)<input type="number" inputMode="numeric" min={0} value={cost} onChange={(event) => setCost(event.target.value)} /></label>
        <label>Sold for (₹)<input type="number" inputMode="numeric" min={0} value={proceeds} onChange={(event) => setProceeds(event.target.value)} /></label>
        <label>Bought on<input type="date" max={soldOn} value={boughtOn} onChange={(event) => setBoughtOn(event.target.value)} /></label>
        <label>Sold on<input type="date" min={FROM} value={soldOn} onChange={(event) => setSoldOn(event.target.value)} /></label>
        {kind === "equity" ? <label className="wide">Other long-term equity gains this tax year (₹)<input type="number" inputMode="numeric" min={0} value={used} onChange={(event) => setUsed(event.target.value)} /></label> : null}
        <label className="wide">Your income tax rate<select value={slab} onChange={(event) => setSlab(Number(event.target.value))}>{[0, 5, 10, 15, 20, 25, 30].map((rate) => <option key={rate} value={rate}>{rate}%</option>)}</select></label>
      </div>
      <div aria-live="polite">
        {!result ? <p className="form-error">{problem}</p> : <>
          <p className="big">{inr.format(Math.round(result.tax))}<small> tax to pay</small></p>
          <p className="muted">{result.gain <= 0 ? "There's no gain, so no tax. The loss can be used against other gains." : `${result.long ? "Long-term" : "Short-term"} gain, taxed at ${result.rate}% plus 4% cess.`}</p>
          <dl className="working">
            <div><dt>{result.gain < 0 ? "Loss" : "Gain"}</dt><dd>{inr.format(Math.abs(result.gain))}</dd></div>
            {result.covered ? <div><dt>Free under the ₹1.25 lakh limit</dt><dd>−{inr.format(result.covered)}</dd></div> : null}
            <div><dt>Taxed</dt><dd>{inr.format(taxed)}</dd></div>
            <div><dt>You keep</dt><dd>{inr.format(Math.round(number(proceeds) - result.tax))}</dd></div>
          </dl>
          {result.long ? null : <p className="hint">{result.longFrom ? `It counts as long-term if sold from ${friendlyDate(result.longFrom)}.` : "Debt funds bought from 1 April 2023 are taxed at your income tax rate however long you hold them."}</p>}
        </>}
      </div>
    </div>
  );
}
