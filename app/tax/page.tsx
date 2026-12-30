import Link from "next/link";
import { AlarmClock, ArrowLeft, ChevronDown } from "lucide-react";
import { Badge } from "@/components/badge";
import { Header } from "@/components/header";
import { GainsReport, SlabPicker } from "@/components/tax-tools";
import { Unavailable } from "@/components/unavailable";
import { indiaDate } from "@/lib/dates";
import { loadFacts } from "@/lib/details";
import { friendlyDate, inr, signedInr, tone } from "@/lib/format";
import { loadPortfolio } from "@/lib/load";
import { createClient } from "@/lib/supabase/server";
import { ALLOWANCE, bill, lotsToday, taxKind, taxYear, taxYearName, toGain } from "@/lib/tax";
import { CardHead } from "@/components/card-head";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tax" };

export default async function TaxPage() {
  const supabase = await createClient();
  const portfolio = await loadPortfolio(supabase);
  if (!portfolio) return <Unavailable />;
  const today = indiaDate();
  const year = taxYear(today);
  const facts = await loadFacts(supabase, portfolio.holdings.map((holding) => holding.instrument));
  const slab = portfolio.settings.slab ?? 30;
  const gains = portfolio.all.flatMap((holding) => holding.sold.map((item) => toGain(holding, item)));
  const thisYear = gains.filter((gain) => taxYear(gain.soldOn) === year);
  const done = bill(thisYear, slab);
  const lots = lotsToday(portfolio.holdings, new Map([...facts].map(([key, value]) => [key, value.exitLoad ?? null])), today);
  const all = bill([...thisYear, ...lots], slab);
  const extra = Math.max(0, all.tax - done.tax);
  const loads = lots.reduce((sum, lot) => sum + lot.load, 0);
  // Gains that could be taken now without tax: long-term equity ones, largest first.
  const free = lots.filter((lot) => lot.long && lot.gain > 0 && taxKind(lot.holding.category) === "equity");
  const freeNow = Math.min(done.allowanceLeft, free.reduce((sum, lot) => sum + lot.gain, 0));
  const soon = lots.filter((lot) => lot.daysLeft !== null).sort((a, b) => a.daysLeft! - b.daysLeft!);
  // One row for each fund: a SIP would otherwise repeat its name every month.
  const byFund = portfolio.holdings.flatMap((holding) => {
    const own = lots.filter((lot) => lot.holding.id === holding.id);
    return own.length ? [{ holding, lots: own, gain: own.reduce((sum, lot) => sum + lot.gain, 0), load: own.reduce((sum, lot) => sum + lot.load, 0), long: own.filter((lot) => lot.long).length }] : [];
  });
  const firstSoon = soon.filter((lot, i) => soon.findIndex((other) => other.holding.id === lot.holding.id) === i).map((lot) => ({ lot, more: soon.filter((other) => other.holding.id === lot.holding.id).length - 1 }));
  const usedShare = (done.allowanceUsed / ALLOWANCE) * 100;

  return (
    <main className="shell">
      <Header portfolio={portfolio} away="analysis" />
      <div className="wrap">
        <div className="page-head"><Link className="back" href="/#analysis"><ArrowLeft size={16} />Analysis</Link><h1>Tax</h1></div>
        <div className="grid even">
          <section className="card">
            <CardHead title={<>Tax-free gains, {taxYearName(year)}</>} note={<>Long-term gains on shares and equity funds, up to {inr.format(ALLOWANCE)} a year. It starts again every April.</>} />
            <div className="meter" role="img" aria-label={`${Math.round(usedShare)}% used`}><i style={{ width: `${usedShare}%` }} /><i className="ready" style={{ width: `${(freeNow / ALLOWANCE) * 100}%` }} /></div>
            <dl className="split"><div><dt>Used</dt><dd className="money">{inr.format(done.allowanceUsed)}</dd></div><div><dt><i className="key" />You could take now</dt><dd className="money">{inr.format(freeNow)}</dd></div><div><dt>Left until 31 March {year + 1}</dt><dd className="money">{inr.format(done.allowanceLeft)}</dd></div></dl>
          </section>
          <section className="card">
            <CardHead title="If you sold everything today" note={<>An estimate, after this year&apos;s sales. Surcharge isn&apos;t included.</>} />
            <p className="big money">{inr.format(extra)}<small> tax</small></p>
            <dl className="split"><div><dt>Long-term gains</dt><dd className="money">{signedInr(all.equityLong + all.otherLong - done.equityLong - done.otherLong)}</dd></div><div><dt>Short-term gains</dt><dd className="money">{signedInr(all.equityShort + all.slab - done.equityShort - done.slab)}</dd></div>{loads ? <div><dt>Exit loads</dt><dd className="money down">{inr.format(loads)}</dd></div> : null}</dl>
            <SlabPicker slab={slab} />
          </section>
        </div>
        {soon.length ? (
          <section className="card">
            <CardHead title="Worth waiting for" note="Each fund's next purchase to reach the lower long-term tax rate." />
            <ul className="lines">{firstSoon.map(({ lot, more }) => (
              <li key={lot.id}><Badge name={lot.holding.short_name} category={lot.holding.category} /><span className="grow"><strong>{lot.holding.short_name}</strong><small>Bought {friendlyDate(lot.boughtOn!)}{lot.load ? <>, selling before {friendlyDate(lot.loadUntil!)} costs a <span className="money">{inr.format(lot.load)}</span> exit load</> : null}{more ? `. ${more} more after that` : ""}</small></span><span className={lot.daysLeft! <= 30 ? "wait near" : "wait"}><AlarmClock size={14} aria-hidden="true" />{lot.daysLeft} day{lot.daysLeft === 1 ? "" : "s"}</span></li>
            ))}</ul>
          </section>
        ) : null}
        <section className="card table-card">
          <CardHead title="Each fund, if sold today" note="Open one to see its purchases. Your oldest units are always sold first." />
          {byFund.length ? <ul className="funds">{byFund.map(({ holding, lots: own, gain, load, long }) => (
            <li key={holding.id}><details><summary><Badge name={holding.short_name} category={holding.category} /><span className="grow"><strong>{holding.short_name}</strong><small>{own.length} purchase{own.length === 1 ? "" : "s"}, {long === own.length ? "all long-term" : long ? `${long} long-term` : "all short-term"}{load ? <>, <span className="money">{inr.format(load)}</span> exit load</> : null}</small></span><strong className={`money ${tone(gain)}`}>{signedInr(gain)}</strong><ChevronDown size={18} aria-hidden="true" /></summary>
              <table>
                <thead><tr><th>Bought</th><th className="c-invested">Invested</th><th>Gain</th><th>Type</th><th className="c-invested">Exit load</th></tr></thead>
                <tbody>{own.map((lot) => (
                  <tr key={lot.id}><td>{lot.boughtOn ? friendlyDate(lot.boughtOn) : "No purchase date"}</td><td className="c-invested money">{inr.format(lot.cost)}</td><td className={tone(lot.gain)}><span className="money">{signedInr(lot.gain)}</span></td><td>{lot.long ? "Long-term" : "Short-term"}<small>{taxKind(lot.holding.category) === "equity" ? (lot.long ? "12.5% above the limit" : "20%") : lot.long ? "12.5%" : `Your slab, ${slab}%`}</small></td><td className="c-invested">{lot.load ? <span className="money">{inr.format(lot.load)}</span> : lot.holding.instrumentType === "etf" || facts.get(lot.holding.instrument)?.exitLoad ? "None" : "Unknown"}</td></tr>
                ))}</tbody>
              </table></details></li>
          ))}</ul> : <p className="nothing">Nothing to show until there are units with a price.</p>}
        </section>
        <GainsReport year={year} gains={gains.map((gain) => ({ name: gain.holding.name, short: gain.holding.short_name, kind: taxKind(gain.holding.category), boughtOn: gain.boughtOn, soldOn: gain.soldOn, units: gain.units, cost: gain.cost, proceeds: gain.proceeds, long: gain.long, year: taxYear(gain.soldOn) }))} />
      </div>
      <footer><p>Rates used: 12.5% long-term and 20% short-term on equity, plus 4% cess. Equity counts as long-term after a year. Hybrid and other funds are treated as non-equity. Losses are set against gains from the same year. Check with a tax adviser before you file.</p></footer>
    </main>
  );
}
