import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AboutFund, CategoryCard } from "@/components/fund-details";
import { Badge } from "@/components/badge";
import { Header } from "@/components/header";
import { PriceChart } from "@/components/price-chart";
import { Purchases, RemoveHolding } from "@/components/purchases";
import { Rolling } from "@/components/rolling";
import { Unavailable } from "@/components/unavailable";
import { addDays, addMonths, daysBetween, indiaDate } from "@/lib/dates";
import { friendlyDate, inr, inrExact, shortDate, signedInr, signedPercent } from "@/lib/format";
import { loadPortfolio } from "@/lib/load";
import { loadDetails } from "@/lib/details";
import { loadPrices, NIFTY } from "@/lib/market";
import { periodReturn } from "@/lib/portfolio";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const EQUITY = new Set(["Large Cap", "Mid Cap", "Small Cap", "Flexi Cap", "Index"]);
const PERIODS = [[1, "1 month"], [6, "6 months"], [12, "1 year"], [36, "3 years, yearly"], [60, "5 years, yearly"]] as const;

export default async function HoldingPage({ params }: PageProps<"/holding/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const portfolio = await loadPortfolio(supabase);
  if (!portfolio) return <Unavailable />;
  const holding = portfolio.holdings.find((item) => item.id === decodeURIComponent(id));
  if (!holding) notFound();

  const [history, details] = await Promise.all([loadPrices(supabase, [holding.instrument, NIFTY], null), loadDetails(supabase, holding.instrument)]);
  const points = history.get(holding.instrument) ?? [];
  const nifty = history.get(NIFTY) ?? [];
  const isFund = holding.instrumentType === "mutual_fund";
  const unit = isFund ? "NAV" : "price";
  const tone = holding.gain >= 0 ? "up" : "down";
  const move = holding.lastMove;
  const since = holding.trend.map((point) => point.price);
  const today = indiaDate();
  const early = holding.firstDate && daysBetween(holding.firstDate, today) < 365;

  // Equity held for over a year is long-term. Each purchase has its own date.
  const taxed = EQUITY.has(holding.category) ? holding.purchases.filter((purchase) => purchase.date && purchase.units).map((purchase) => ({ units: purchase.units!, on: addDays(addMonths(purchase.date!, 12), 1) })) : [];
  const upcoming = taxed.filter((lot) => lot.on > today);
  const year = points.filter((point) => point.date >= addMonths(today, -12)).map((point) => point.price);
  const [low, high] = [Math.min(...year), Math.max(...year)];
  const yearRange = year.length > 20 && high > low ? { low, high, at: ((year.at(-1)! - low) / (high - low)) * 100 } : null;
  const facts: [string, React.ReactNode][] = [
    ["Units", <span key="u" className="money">{holding.units ? `${holding.isEstimated ? "about " : ""}${holding.units.toLocaleString("en-IN", { maximumFractionDigits: 3 })}` : "Unknown"}</span>],
    [`Average ${unit} paid`, holding.averagePrice ? inrExact.format(holding.averagePrice) : "Unknown"],
    [`Latest ${unit}`, holding.price ? <>{inrExact.format(holding.price)}<small>{holding.priceDate ? friendlyDate(holding.priceDate) : ""}</small></> : "Unavailable"],
    ["Yearly return (XIRR)", holding.xirr === null ? (holding.firstDate ? "After a month" : "Needs a purchase date") : <>{signedPercent(holding.xirr, 1)}{early ? <small>Early figure, held under a year</small> : null}</>],
  ];
  if (since.length > 1 && holding.firstDate) facts.push(["Range since you bought", `${inrExact.format(Math.min(...since))} to ${inrExact.format(Math.max(...since))}`]);
  if (taxed.length) facts.push(["Long-term for tax", upcoming.length === 0 ? "All units" : <>{upcoming.length < taxed.length ? `${taxed.filter((lot) => lot.on <= today).reduce((sum, lot) => sum + lot.units, 0).toLocaleString("en-IN", { maximumFractionDigits: 3 })} units now` : "None yet"}<small>Next on {friendlyDate(upcoming[0].on)}</small></>]);

  return (
    <main className="shell">
      <Header portfolio={portfolio} away />
      <div className="wrap">
        <div className="page-head">
          <Link className="back" href="/"><ArrowLeft size={16} />Holdings</Link>
          <div className="title"><Badge name={holding.short_name} category={holding.category} large /><div><h1>{holding.short_name}</h1><p>{holding.name}, {holding.category}</p></div></div>
        </div>
        <dl className="card summary">
          <div><dt>Current value</dt><dd><Rolling text={inr.format(holding.currentValue)} /></dd></div>
          <div><dt>Invested</dt><dd className="money">{inr.format(holding.invested_amount)}</dd></div>
          <div><dt>Returns</dt><dd className={tone}><span className="money">{signedInr(holding.gain)}</span> <small>{signedPercent(holding.gainPercent)}</small></dd></div>
          {move ? <div><dt>Day change, {shortDate(move.date)}</dt><dd className={move.amount >= 0 ? "up" : "down"}><span className="money">{signedInr(move.amount)}</span> <small>{signedPercent(move.percent)}</small></dd></div> : null}
        </dl>
        <div className="grid">
          {points.length > 1 ? <PriceChart points={points} purchases={holding.purchases} title={isFund ? "NAV" : "Price"} /> : <section className="card"><p className="hint">No price history yet. It usually appears by tomorrow morning.</p></section>}
          <section className="card">
            <div className="card-head"><h2>{isFund ? "Fund" : "ETF"} returns</h2></div>
            <table className="returns"><thead><tr><th>Period</th><th>{isFund ? "Fund" : "ETF"}</th><th>Nifty 50</th></tr></thead><tbody>
              {PERIODS.map(([length, label]) => {
                const own = periodReturn(points, length);
                const index = periodReturn(nifty, length);
                return <tr key={label}><td>{label}</td>{[own, index].map((value, i) => <td key={i} className={value === null ? "" : value >= 0 ? "up" : "down"}>{value === null ? "Too new" : signedPercent(value, 1)}</td>)}</tr>;
              })}
            </tbody></table>
            {yearRange ? <div className="year-range"><p>Past year</p><div><i style={{ left: `${yearRange.at}%` }} /></div><p><span>Low {inrExact.format(yearRange.low)}</span><span>High {inrExact.format(yearRange.high)}</span></p></div> : null}
          </section>
        </div>
        <div className="pair about">
          {isFund ? <AboutFund facts={details.facts} value={holding.currentValue} /> : null}
          <CategoryCard category={holding.category} facts={details.facts} peers={details.peers} />
        </div>
        <Purchases holding={holding} />
        <section className="card detail"><dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><RemoveHolding holding={holding} /></section>
      </div>
      <footer><p>Past returns don&apos;t tell you future ones. Index returns leave out dividends.</p></footer>
    </main>
  );
}
