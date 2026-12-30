"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { importStatement } from "@/app/actions";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";
import { friendlyDate, inr } from "@/lib/format";
import type { ParsedFund } from "@/lib/statement";

export function ImportStatement({ onClose }: { onClose: () => void }) {
  const [funds, setFunds] = useState<ParsedFund[] | null>(null);
  const [until, setUntil] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { pending, run } = useAction();
  const chosen = (funds ?? []).filter((fund) => !fund.problem && !skipped.has(fund.isin));

  async function read(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setReading(true);
    setProblem(null);
    const { readStatement, WrongPassword } = await import("@/lib/statement");
    try {
      const result = await readStatement(form.get("file") as File, String(form.get("password")));
      if (result.problem) setProblem(result.problem);
      else { setFunds(result.funds); setUntil(result.until); }
    } catch (error) {
      setProblem(error instanceof WrongPassword ? "That password doesn't open this file." : "This file can't be read. Choose the PDF exactly as it was emailed to you.");
    }
    setReading(false);
  }

  return (
    <Dialog title="Import a statement" onClose={onClose}>
      {!funds ? (
        <form className="form" onSubmit={read}>
          <ol className="steps wide">
            <li>On <a href="https://www.camsonline.com/Investors/Statements/Consolidated-Account-Statement" target="_blank" rel="noreferrer">camsonline.com</a>, request a CAMS+KFintech statement.</li>
            <li>Choose <b>Detailed</b>, and a start date before your first ever purchase.</li>
            <li>Open the PDF they email you here.</li>
          </ol>
          <label className="wide">Statement PDF<input name="file" type="file" accept="application/pdf,.pdf" required /></label>
          <label className="wide">Its password<input name="password" type="password" autoComplete="off" /></label>
          {problem ? <p className="form-error wide" role="alert">{problem}</p> : null}
          <p className="hint wide">The PDF is read on this device and never uploaded. You check the result before anything changes.</p>
          <div className="form-actions"><button type="button" className="quiet-button" onClick={onClose}>Cancel</button><button className="button" disabled={reading}>{reading ? <Loader2 size={16} className="spin" /> : null}Read statement</button></div>
        </form>
      ) : <>
        <p className="hint">For each ticked fund, these purchases replace the ones in Poonji{until ? ` up to ${friendlyDate(until)}. Newer ones` : ". Other holdings"} stay as they are.</p>
        <ul className="found">
          {funds.map((fund) => (
            <li key={fund.isin || fund.name}>
              <label><input type="checkbox" checked={!fund.problem && !skipped.has(fund.isin)} disabled={!!fund.problem} onChange={() => setSkipped((now) => { const next = new Set(now); if (!next.delete(fund.isin)) next.add(fund.isin); return next; })} />
                <span><strong>{fund.name}</strong>{fund.problem ? <small className="down">{fund.problem}</small> : <small>{fund.purchases.length} purchase{fund.purchases.length === 1 ? "" : "s"}{fund.sales.length ? ` and ${fund.sales.length} sale${fund.sales.length === 1 ? "" : "s"}` : ""}, {fund.units.toLocaleString("en-IN", { maximumFractionDigits: 3 })} units, <span className="money">{inr.format(fund.purchases.reduce((sum, purchase) => sum + purchase.amount, 0))} paid in</span></small>}</span></label>
            </li>
          ))}
        </ul>
        <div className="form-actions"><button className="quiet-button" onClick={onClose}>Cancel</button><button className="button" disabled={pending || !chosen.length} onClick={() => run(() => importStatement(chosen.map(({ isin, name, purchases, sales }) => ({ isin, name, purchases, sales })), until), onClose)}>{pending ? <Loader2 size={16} className="spin" /> : null}Import {chosen.length} fund{chosen.length === 1 ? "" : "s"}</button></div>
      </>}
    </Dialog>
  );
}
