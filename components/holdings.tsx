"use client";

import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { ChevronDown, Download, Search } from "lucide-react";
import { deleteHolding, updateAllotment, updateEtfHolding } from "@/app/actions";
import { Sparkline } from "@/components/sparkline";
import { SubmitButton } from "@/components/submit-button";
import { friendlyDate, inr, inrExact, shortDate, signedInr, signedPercent } from "@/lib/format";
import { noteColor } from "@/lib/palette";
import type { Holding } from "@/lib/types";

type Filter = "all" | "mutual_fund" | "etf";
type Sort = "value" | "return" | "move" | "name";

const EQUITY = new Set(["Large Cap", "Mid Cap", "Small Cap", "Flexi Cap", "Index"]);

const sorters: Record<Sort, (a: Holding, b: Holding) => number> = {
  value: (a, b) => b.currentValue - a.currentValue,
  return: (a, b) => b.gainPercent - a.gainPercent,
  move: (a, b) => (b.lastMove?.percent ?? 0) - (a.lastMove?.percent ?? 0),
  name: (a, b) => a.short_name.localeCompare(b.short_name),
};

/** Rows slide to their new places where the browser supports it. */
function animate(change: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  document.startViewTransition(() => flushSync(change));
}

export function Holdings({ holdings, total }: { holdings: Holding[]; total: number }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("value");
  const [open, setOpen] = useState<string | null>(null);
  const colors = useMemo(() => new Map(holdings.map((holding, i) => [holding.id, noteColor(i)])), [holdings]);
  const visible = holdings
    .filter((holding) => filter === "all" || holding.instrumentType === filter)
    .filter((holding) => `${holding.name} ${holding.short_name} ${holding.category}`.toLowerCase().includes(query.toLowerCase()))
    .sort(sorters[sort]);

  function exportCsv() {
    const header = ["Holding", "Type", "Category", "AMFI code or symbol", "Bought", "Units", "Purchase price", "Invested", "Latest price", "Price date", "Current value", "Gain", "Return %"];
    const rows = holdings.map((holding) => [holding.name, holding.instrumentType, holding.category, holding.symbol ?? holding.schemeCode ?? "", holding.purchase_date ?? "", holding.effectiveUnits?.toFixed(4) ?? "", holding.effectivePurchaseNav ?? "", holding.invested_amount, holding.currentNav ?? "", holding.currentNavIsoDate ?? "", holding.currentValue.toFixed(2), holding.gain.toFixed(2), holding.gainPercent.toFixed(2)]);
    const csv = [header, ...rows].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `folio-portfolio-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="block" id="holdings">
      <div className="block-head">
        <h2>Holdings</h2>
        <div className="tools">
          <label className="search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" aria-label="Search holdings" /></label>
          <div className="segmented" role="group" aria-label="Show">
            {([["all", "All"], ["mutual_fund", "Funds"], ["etf", "ETFs"]] as const).map(([key, label]) => <button key={key} aria-pressed={filter === key} onClick={() => animate(() => setFilter(key))}>{label}</button>)}
          </div>
          <select value={sort} onChange={(event) => animate(() => setSort(event.target.value as Sort))} aria-label="Sort holdings">
            <option value="value">Largest first</option><option value="return">Best return</option><option value="move">Best latest move</option><option value="name">Name</option>
          </select>
          <button className="quiet-button" onClick={exportCsv}><Download size={16} /> Export CSV</button>
        </div>
      </div>
      <ul className="rows">
        {visible.map((holding) => {
          const expanded = open === holding.id;
          return (
            <li key={holding.id} style={{ "--note": colors.get(holding.id), viewTransitionName: `h-${holding.id}` } as React.CSSProperties} className={expanded ? "row open" : "row"}>
              <button className="row-main" aria-expanded={expanded} aria-controls={`d-${holding.id}`} onClick={() => setOpen(expanded ? null : holding.id)}>
                <span className="row-name"><strong>{holding.short_name}</strong><small>{holding.category}, {total ? ((holding.currentValue / total) * 100).toFixed(0) : 0}% of portfolio</small></span>
                <Sparkline trend={holding.trend} base={holding.effectivePurchaseNav} />
                <span className="row-move"><small>{holding.lastMove ? `Since ${shortDate(holding.lastMove.since)}` : "Latest move"}</small>{holding.lastMove ? <b className={holding.lastMove.amount >= 0 ? "up" : "down"}>{signedPercent(holding.lastMove.percent)}</b> : <b>No data</b>}</span>
                <span className="row-gain"><small>Return</small><b className={holding.gain >= 0 ? "up" : "down"}>{signedPercent(holding.gainPercent)}</b></span>
                <span className="row-value"><strong className="money">{inr.format(holding.currentValue)}</strong><small className={`money ${holding.gain >= 0 ? "up" : "down"}`}>{signedInr(holding.gain)}</small></span>
                <ChevronDown className="chevron" size={20} aria-hidden="true" />
              </button>
              <div className="row-detail" id={`d-${holding.id}`} inert={!expanded}><div><Detail holding={holding} /></div></div>
            </li>
          );
        })}
      </ul>
      {visible.length === 0 ? <p className="nothing">No holdings match. Clear the search or choose All.</p> : null}
    </section>
  );
}

function longTermDate(date: string) {
  const day = new Date(`${date}T12:00:00`);
  day.setFullYear(day.getFullYear() + 1);
  day.setDate(day.getDate() + 1);
  return day;
}

function Detail({ holding }: { holding: Holding }) {
  const [confirming, setConfirming] = useState(false);
  const isFund = holding.instrumentType === "mutual_fund";
  const prices = holding.trend.map((point) => point.price);
  const longTerm = holding.purchase_date && EQUITY.has(holding.category) ? longTermDate(holding.purchase_date) : null;
  const unitName = isFund ? "NAV" : "Price";
  const facts: [string, React.ReactNode][] = [
    ["Invested", <span key="i" className="money">{inr.format(holding.invested_amount)}</span>],
    ["Units", <span key="u" className="money">{holding.effectiveUnits ? `${holding.isEstimated ? "about " : ""}${holding.effectiveUnits.toLocaleString("en-IN", { maximumFractionDigits: 3 })}` : "Unknown"}</span>],
    [isFund ? "NAV when bought" : "Average price paid", holding.effectivePurchaseNav ? inrExact.format(holding.effectivePurchaseNav) : "Unknown"],
    [`Latest ${unitName === "NAV" ? "NAV" : "price"}`, holding.currentNav ? <>{inrExact.format(holding.currentNav)}<small>{holding.currentNavDate}</small></> : "Unavailable"],
  ];
  if (prices.length > 1) facts.push([isFund ? "Range since you bought" : "Range since August", `${inrExact.format(Math.min(...prices))} to ${inrExact.format(Math.max(...prices))}`]);
  if (holding.purchase_date) facts.push(["Bought", friendlyDate(holding.purchase_date)]);
  if (longTerm) facts.push(["Long-term for tax", new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(longTerm)]);

  return (
    <div className="detail">
      <p className="detail-name">{holding.name}</p>
      <dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="detail-edit">
        {isFund ? (
          <form action={updateAllotment}>
            <p>{holding.isEstimated ? "These figures are estimated from the NAV on the day you bought. Enter the units and NAV from your statement to make them exact." : "Figures use the exact units and NAV you entered."}</p>
            <input type="hidden" name="id" value={holding.id} />
            <label>Units<input name="units" type="number" min="0" step="0.000001" defaultValue={holding.units ?? undefined} placeholder={holding.effectiveUnits?.toFixed(4)} required /></label>
            <label>Purchase NAV<input name="purchase_nav" type="number" min="0" step="0.0001" defaultValue={holding.purchase_nav ?? undefined} placeholder={holding.effectivePurchaseNav?.toFixed(4)} required /></label>
            <SubmitButton className="button" pendingLabel="Saving">Save units</SubmitButton>
          </form>
        ) : (
          <form action={updateEtfHolding}>
            <p>Update this after you buy more or sell some.</p>
            <input type="hidden" name="id" value={holding.id} />
            <label>NSE symbol<input name="symbol" defaultValue={holding.symbol ?? undefined} required /></label>
            <label>Quantity<input name="quantity" type="number" min="0" step="0.000001" defaultValue={holding.effectiveUnits ?? undefined} required /></label>
            <label>Average price<input name="avg_price" type="number" min="0" step="0.0001" defaultValue={holding.effectivePurchaseNav ?? undefined} required /></label>
            <SubmitButton className="button" pendingLabel="Saving">Save changes</SubmitButton>
          </form>
        )}
        {confirming ? (
          <form action={deleteHolding.bind(null, holding.id, holding.instrumentType)} className="confirm">
            <span>Remove {holding.short_name} from Folio?</span>
            <SubmitButton className="button danger" pendingLabel="Removing">Remove</SubmitButton>
            <button type="button" className="quiet-button" onClick={() => setConfirming(false)}>Keep it</button>
          </form>
        ) : <button type="button" className="quiet-button remove" onClick={() => setConfirming(true)}>Remove holding</button>}
      </div>
    </div>
  );
}
