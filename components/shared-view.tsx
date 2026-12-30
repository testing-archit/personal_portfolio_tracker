import { Allocation } from "@/components/allocation";
import { Badge } from "@/components/badge";
import { Hero } from "@/components/hero";
import { friendlyDate, inr, signedInr, signedPercent } from "@/lib/format";
import type { assemble } from "@/lib/load";
import { NIFTY } from "@/lib/market";
import { getNiftyComparison, getSeries } from "@/lib/portfolio";

/** Someone else's portfolio, to look at only. */
export function SharedView({ portfolio }: { portfolio: Awaited<ReturnType<typeof assemble>> }) {
  const { holdings, all, prices, start } = portfolio;
  if (!holdings.length) return <section className="card"><p className="hint">Nothing here yet.</p></section>;
  const series = getSeries(all, prices, start);
  const current = holdings.reduce((sum, item) => sum + item.currentValue, 0);
  const invested = holdings.reduce((sum, item) => sum + item.invested_amount, 0);
  return (
    <>
      <Hero series={series} nifty={getNiftyComparison(series, prices.get(NIFTY) ?? [])} current={current} invested={invested}><span /></Hero>
      <div className="pair">
        <section className="card"><div className="card-head"><h2>Holdings ({holdings.length})</h2></div>
          <ul className="lines">{[...holdings].sort((a, b) => b.currentValue - a.currentValue).map((holding) => <li key={holding.id}><Badge name={holding.short_name} category={holding.category} /><span className="grow"><strong>{holding.short_name}</strong><small>{holding.category}{holding.firstDate ? `, since ${friendlyDate(holding.firstDate)}` : ""}</small></span><span className="right"><strong className="money">{inr.format(holding.currentValue)}</strong><small className={holding.gain >= 0 ? "up" : "down"}><span className="money">{signedInr(holding.gain)}</span> {signedPercent(holding.gainPercent)}</small></span></li>)}</ul>
        </section>
        <Allocation holdings={holdings} current={current} />
      </div>
    </>
  );
}
