import { inr } from "@/lib/format";
import { shade } from "@/lib/palette";
import type { Holding } from "@/lib/types";

export function Allocation({ holdings, current }: { holdings: Holding[]; current: number }) {
  const totals = new Map<string, number>();
  holdings.forEach((holding) => totals.set(holding.category, (totals.get(holding.category) ?? 0) + holding.currentValue));
  const parts = [...totals].sort((a, b) => b[1] - a[1]);
  return (
    <section className="card">
      <div className="card-head"><h2>Allocation</h2></div>
      <div className="stack" aria-hidden="true">{parts.map(([category, value], i) => <i key={category} style={{ flexGrow: value / current, background: shade(i) }} />)}</div>
      <ul className="legend">
        {parts.map(([category, value], i) => <li key={category}><i style={{ background: shade(i) }} /><span>{category}</span><span className="money">{inr.format(value)}</span><strong>{((value / current) * 100).toFixed(0)}%</strong></li>)}
      </ul>
    </section>
  );
}
