"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { saveSettings } from "@/app/actions";
import { useAction } from "@/components/toast";
import { download } from "@/lib/download";
import { friendlyDate, inr, signedInr } from "@/lib/format";
import { taxYearName, type Kind } from "@/lib/tax";

export function SlabPicker({ slab }: { slab: number }) {
  const { pending, run } = useAction();
  return <label className="inline-field">Your income tax slab<select value={slab} disabled={pending} onChange={(event) => run(() => saveSettings({ slab: Number(event.target.value) }))}>{[0, 5, 10, 15, 20, 25, 30].map((rate) => <option key={rate} value={rate}>{rate}%</option>)}</select></label>;
}

type Row = { name: string; short: string; kind: Kind; boughtOn: string | null; soldOn: string; units: number; cost: number; proceeds: number; long: boolean; year: number };

/** What a tax return asks for: each sale matched to the purchase it came from. */
export function GainsReport({ gains, year }: { gains: Row[]; year: number }) {
  const years = [...new Set([year, ...gains.map((gain) => gain.year)])].sort((a, b) => b - a);
  const [shown, setShown] = useState(year);
  const rows = gains.filter((gain) => gain.year === shown);
  const total = (long: boolean) => rows.filter((row) => row.long === long).reduce((sum, row) => sum + row.proceeds - row.cost, 0);
  const save = () => download(`poonji-capital-gains-${taxYearName(shown)}.csv`, [
    ["Fund or share", "Type", "Bought", "Sold", "Units", "Cost", "Sale value", "Gain", "Term"],
    ...rows.map((row) => [row.name, row.kind === "equity" ? "Equity" : row.kind === "gold" ? "Gold" : "Other", row.boughtOn ?? "", row.soldOn, row.units.toFixed(4), row.cost.toFixed(2), row.proceeds.toFixed(2), (row.proceeds - row.cost).toFixed(2), row.long ? "Long-term" : "Short-term"]),
  ]);
  return (
    <section className="card table-card">
      <div className="card-head">
        <div><h2>Capital gains report</h2><p>{rows.length ? <>Long-term <span className="money">{signedInr(total(true))}</span>, short-term <span className="money">{signedInr(total(false))}</span></> : "What you've sold, ready for your tax return."}</p></div>
        <div className="tools"><select value={shown} onChange={(event) => setShown(Number(event.target.value))} aria-label="Tax year">{years.map((item) => <option key={item} value={item}>{taxYearName(item)}</option>)}</select><button className="quiet-button" disabled={!rows.length} onClick={save}><Download size={15} />Download</button></div>
      </div>
      {rows.length ? <table>
        <thead><tr><th>Sold</th><th className="c-invested">Bought</th><th className="c-invested">Cost</th><th>Received</th><th>Gain</th></tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i}><td><strong>{row.short}</strong><small>{friendlyDate(row.soldOn)}</small></td><td className="c-invested">{row.boughtOn ? friendlyDate(row.boughtOn) : "No date"}</td><td className="c-invested money">{inr.format(row.cost)}</td><td className="money">{inr.format(row.proceeds)}</td><td className={row.proceeds >= row.cost ? "up" : "down"}><span className="money">{signedInr(row.proceeds - row.cost)}</span><small>{row.long ? "Long-term" : "Short-term"}</small></td></tr>)}</tbody>
      </table> : <p className="nothing">No sales in {taxYearName(shown)}. Open a holding and choose Record a sale to add one.</p>}
    </section>
  );
}
