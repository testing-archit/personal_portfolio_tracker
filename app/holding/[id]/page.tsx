import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Scale } from "lucide-react";
import { AboutFund, CategoryCard } from "@/components/fund-details";
import { Badge } from "@/components/badge";
import { FundHistory } from "@/components/fund-history";
import { Header } from "@/components/header";
import { PriceChart } from "@/components/price-chart";
import { Purchases, RemoveHolding, Sales } from "@/components/purchases";
import { Rolling } from "@/components/rolling";
import { PriceAlerts, type PriceAlert } from "@/components/price-alerts";
import { Term } from "@/components/term";
import { Unavailable } from "@/components/unavailable";
import { addMonths, daysBetween, indiaDate } from "@/lib/dates";
import { friendlyDate, inr, inrExact, shortDate, signedInr, signedPercent, tone } from "@/lib/format";
import { rollingReturns, worstFall } from "@/lib/history";
import { loadPortfolio } from "@/lib/load";
import { loadDetails } from "@/lib/details";
import { loadPrices, NIFTY } from "@/lib/market";
import { periodReturn } from "@/lib/portfolio";
import { longTermFrom } from "@/lib/tax";
import { createClient } from "@/lib/supabase/server";
import { CardHead } from "@/components/card-head";

export const dynamic = "force-dynamic";

const EVENTS: Record<string, string> = { managers: "Fund manager", fee: "Yearly fee", risk: "Risk level" };
const PERIODS = [[1, "1 month"], [6, "6 months"], [12, "1 year"], [36, "3 years, yearly"], [60, "5 years, yearly"]] as const;

export default async function HoldingPage({ params }: PageProps<"/holding/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const portfolio = await loadPortfolio(supabase);
  if (!portfolio) return <Unavailable />;
  const holding = portfolio.all.find((item) => item.id === decodeURIComponent(id));
  if (!holding) notFound();

  const details = await loadDetails(supabase, holding.instrument);
  const own = details.facts?.benchmarkCode ? `mf:${details.facts.benchmarkCode}` : null;
  const [history, { data: ranks }, { data: alerts }, { data: events }] = await Promise.all([
    loadPrices(supabase, [holding.instrument, NIFTY, ...(own ? [own] : [])], null),
    supabase.from("fund_ranks").select("date,place,of").eq("instrument", holding.instrument).eq("years", 1).order("date"),
    supabase.from("price_alerts").select("id,target,above,fired_at").eq("instrument", holding.instrument).order("created_at"),
    supabase.from("fund_events").select("date,field,before,after").eq("instrument", holding.instrument).order("date", { ascending: false }).limit(10),
  ]);
  const benchmark = own ? (history.get(own) ?? []) : [];
  const points = history.get(holding.instrument) ?? [];
  const nifty = history.get(NIFTY) ?? [];
  const isFund = holding.instrumentType === "mutual_fund";
  const noun = isFund ? "Fund" : holding.category === "Shares" ? "Share" : "ETF";
  const unit = isFund ? "NAV" : "price";
  const colour = tone(holding.gain);
  const move = holding.lastMove;
  const since = holding.trend.map((point) => point.price);
  const today = indiaDate();
  const early = holding.firstDate && daysBetween(holding.firstDate, today) < 365;

  // Each purchase becomes long-term on its own date.
  const taxed = holding.purchases.flatMap((purchase) => { const on = purchase.date && purchase.units ? longTermFrom(holding, purchase.date) : null; return on ? [{ units: purchase.units!, on }] : []; });
  const upcoming = taxed.filter((lot) => lot.on > today);
  const year = points.filter((point) => point.date >= addMonths(today, -12)).map((point) => point.price);
  const [low, high] = [Math.min(...year), Math.max(...year)];
  const yearRange = year.length > 20 && high > low ? { low, high, at: ((year.at(-1)! - low) / (high - low)) * 100 } : null;
  const facts: [string, React.ReactNode][] = [
    ["Units", <span key="u" className="money">{holding.units ? `${holding.isEstimated ? "about " : ""}${holding.units.toLocaleString("en-IN", { maximumFractionDigits: 3 })}` : "Unknown"}</span>],
    [`Average ${unit} paid`, holding.averagePrice ? inrExact.format(holding.averagePrice) : "Unknown"],
    [`Latest ${unit}`, holding.price ? <>{inrExact.format(holding.price)}<small>{holding.priceDate ? friendlyDate(holding.priceDate) : ""}</small></> : "Unavailable"],
    ["Yearly return", holding.xirr === null ? (holding.firstDate ? "After a month" : "Needs a purchase date") : <>{signedPercent(holding.xirr, 1)}{early ? <small>Early figure, held under a year</small> : null}</>],
  ];
  if (since.length > 1 && holding.firstDate) facts.push(["Range since you bought", `${inrExact.format(Math.min(...since))} to ${inrExact.format(Math.max(...since))}`]);
  if (taxed.length) facts.push(["Long-term for tax", upcoming.length === 0 ? "All units" : <>{upcoming.length < taxed.length ? `${taxed.filter((lot) => lot.on <= today).reduce((sum, lot) => sum + lot.units, 0).toLocaleString("en-IN", { maximumFractionDigits: 3 })} units now` : "None yet"}<small>Next on {friendlyDate(upcoming[0].on)}</small></>]);

  return (
    <main className="shell">
      <Header portfolio={portfolio} away="holdings" />
      <div className="wrap">
        <div className="page-head">
          <Link className="back" href="/"><ArrowLeft size={16} />Holdings</Link>
          <div className="title"><Badge name={holding.short_name} category={holding.category} large /><div><h1>{holding.short_name}</h1><p>{holding.name}, {holding.category}</p></div></div>
          <div className="title-tools">{isFund ? <Link className="quiet-button alert-button" href={`/compare?a=${holding.code}`}><Scale size={16} />Compare</Link> : null}{holding.price ? <PriceAlerts instrument={holding.instrument} name={holding.short_name} price={holding.price} alerts={(alerts ?? []) as PriceAlert[]} /> : null}</div>
        </div>
        <dl className="card summary">
          <div><dt>Current value</dt><dd><Rolling text={inr.format(holding.currentValue)} /></dd></div>
          <div><dt>Invested</dt><dd className="money">{inr.format(holding.invested_amount)}</dd></div>
          <div><dt>Returns</dt><dd className={colour}><span className="money">{signedInr(holding.gain)}</span> <small>{signedPercent(holding.gainPercent)}</small></dd></div>
          {move ? <div><dt>Day change, {shortDate(move.date)}</dt><dd className={tone(move.amount)}><span className="money">{signedInr(move.amount)}</span> <small>{signedPercent(move.percent)}</small></dd></div> : null}
        </dl>
        <section className="card detail"><dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
        <div className="grid">
          {points.length > 1 ? <PriceChart points={points} purchases={holding.purchases} title={isFund ? "NAV" : "Price"} /> : <section className="card"><p className="hint">No price history yet. It usually appears by tomorrow morning.</p></section>}
          <section className="card">
            <CardHead title={<>{noun} returns</>} />
            <table className="returns"><thead><tr><th>Period</th><th>{noun}</th><th>Nifty 50</th>{benchmark.length ? <th><Term word="benchmark">{details.facts!.benchmark}</Term></th> : null}</tr></thead><tbody>
              {PERIODS.map(([length, label]) => {
                const values = [periodReturn(points, length), periodReturn(nifty, length), ...(benchmark.length ? [periodReturn(benchmark, length)] : [])];
                return <tr key={label}><td>{label}</td>{values.map((value, i) => <td key={i} className={value === null ? "" : tone(value, 1)}>{value === null ? "Too new" : signedPercent(value, 1)}</td>)}</tr>;
              })}
            </tbody></table>
            {yearRange ? <div className="year-range"><p>Past year</p><div><i style={{ left: `${yearRange.at}%` }} /></div><p><span>Low {inrExact.format(yearRange.low)}</span><span>High {inrExact.format(yearRange.high)}</span></p></div> : null}
          </section>
        </div>
        <div className="pair about">
          {isFund ? <AboutFund facts={details.facts} value={holding.currentValue} /> : null}
          <CategoryCard category={holding.category} facts={details.facts} peers={details.peers} />
        </div>
        <FundHistory rolling={[1, 3, 5].map((years) => ({ years, returns: rollingReturns(points, years) }))} fall={worstFall(points)} ranks={ranks ?? []} />
        {events?.length ? <section className="card"><CardHead title="What changed in this fund" /><ul className="lines">{events.map((event) => <li key={event.date + event.field}><span className="grow"><strong>{EVENTS[event.field] ?? "Changed"}</strong><small>{event.before} to {event.after}</small></span><span className="muted">{friendlyDate(event.date)}</span></li>)}</ul></section> : null}
        <Purchases holding={holding} />
        <Sales holding={holding} />
        <div><RemoveHolding holding={holding} /></div>
      </div>
      <footer><p>Past returns don&apos;t tell you future ones. The Nifty 50 leaves out dividends. A fund&apos;s own benchmark is shown through an index fund that follows it.</p></footer>
    </main>
  );
}
