import { AlarmClock } from "lucide-react";
import { Badge } from "@/components/badge";
import { Header } from "@/components/header";
import { GainsReport, SlabPicker } from "@/components/tax-tools";
import { Unavailable } from "@/components/unavailable";
import { indiaDate } from "@/lib/dates";
import { loadFacts } from "@/lib/details";
import { friendlyDate, inr, signedInr } from "@/lib/format";
import { loadPortfolio } from "@/lib/load";
import { createClient } from "@/lib/supabase/server";
import { ALLOWANCE, bill, lotsToday, taxKind, taxYear, taxYearName, toGain } from "@/lib/tax";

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
  const usedShare = (done.allowanceUsed / ALLOWANCE) * 100;

  return (
    <main className="shell">
      <Header portfolio={portfolio} away="tax" />
      <div className="wrap">
        <div className="grid even">
          <section className="card">
            <div className="card-head"><div><h2>Tax-free gains, {taxYearName(year)}</h2><p>Long-term gains on shares and equity funds, up to {inr.format(ALLOWANCE)} a year. It starts again every April.</p></div></div>
            <div className="meter" role="img" aria-label={`${Math.round(usedShare)}% used`}><i style={{ width: `${usedShare}%` }} /><i className="ready" style={{ width: `${(freeNow / ALLOWANCE) * 100}%` }} /></div>
            <dl className="split"><div><dt>Used</dt><dd className="money">{inr.format(done.allowanceUsed)}</dd></div><div><dt><i className="key" />You could take now</dt><dd className="money">{inr.format(freeNow)}</dd></div><div><dt>Left until 31 March {year + 1}</dt><dd className="money">{inr.format(done.allowanceLeft)}</dd></div></dl>
          </section>
          <section className="card">
            <div className="card-head"><div><h2>If you sold everything today</h2><p>An estimate, after this year&apos;s sales. Surcharge isn&apos;t included.</p></div></div>
            <p className="big money">{inr.format(extra)}<small> tax</small></p>
            <dl className="split"><div><dt>Long-term gains</dt><dd className="money">{signedInr(all.equityLong + all.otherLong - done.equityLong - done.otherLong)}</dd></div><div><dt>Short-term gains</dt><dd className="money">{signedInr(all.equityShort + all.slab - done.equityShort - done.slab)}</dd></div>{loads ? <div><dt>Exit loads</dt><dd className="money down">{inr.format(loads)}</dd></div> : null}</dl>
            <SlabPicker slab={slab} />
          </section>
        </div>
        {soon.length ? (
          <section className="card">
            <div className="card-head"><div><h2>Worth waiting for</h2><p>Purchases that move to the lower long-term tax rate, soonest first.</p></div></div>
            <ul className="lines">{soon.slice(0, 6).map((lot) => (
              <li key={lot.id}><Badge name={lot.holding.short_name} category={lot.holding.category} /><span className="grow"><strong>{lot.holding.short_name}</strong><small>Bought {friendlyDate(lot.boughtOn!)}{lot.load ? <>, selling before {friendlyDate(lot.loadUntil!)} costs a <span className="money">{inr.format(lot.load)}</span> exit load</> : null}</small></span><span className={lot.daysLeft! <= 30 ? "wait near" : "wait"}><AlarmClock size={14} aria-hidden="true" />{lot.daysLeft} day{lot.daysLeft === 1 ? "" : "s"}</span></li>
            ))}</ul>
          </section>
        ) : null}
        <section className="card table-card">
          <div className="card-head"><div><h2>Each purchase, if sold today</h2><p>Your oldest units are always sold first.</p></div></div>
          {lots.length ? <table>
            <thead><tr><th>Purchase</th><th className="c-invested">Invested</th><th>Gain</th><th>Type</th><th className="c-invested">Exit load</th></tr></thead>
            <tbody>{lots.map((lot) => (
              <tr key={lot.id}><td><strong>{lot.holding.short_name}</strong><small>{lot.boughtOn ? friendlyDate(lot.boughtOn) : "No purchase date"}</small></td><td className="c-invested money">{inr.format(lot.cost)}</td><td className={lot.gain >= 0 ? "up" : "down"}><span className="money">{signedInr(lot.gain)}</span></td><td>{lot.long ? "Long-term" : "Short-term"}<small>{taxKind(lot.holding.category) === "equity" ? (lot.long ? "12.5% above the limit" : "20%") : lot.long ? "12.5%" : `Your slab, ${slab}%`}</small></td><td className="c-invested">{lot.load ? <span className="money">{inr.format(lot.load)}</span> : lot.holding.instrumentType === "etf" || facts.get(lot.holding.instrument)?.exitLoad ? "None" : "Unknown"}</td></tr>
            ))}</tbody>
          </table> : <p className="nothing">Nothing to show until there are units with a price.</p>}
        </section>
        <GainsReport year={year} gains={gains.map((gain) => ({ name: gain.holding.name, short: gain.holding.short_name, kind: taxKind(gain.holding.category), boughtOn: gain.boughtOn, soldOn: gain.soldOn, units: gain.units, cost: gain.cost, proceeds: gain.proceeds, long: gain.long, year: taxYear(gain.soldOn) }))} />
      </div>
      <footer><p>Rates used: 12.5% long-term and 20% short-term on equity, plus 4% cess. Equity counts as long-term after a year. Hybrid and other funds are treated as non-equity. Losses are set against gains from the same year. Check with a tax adviser before you file.</p></footer>
    </main>
  );
}
