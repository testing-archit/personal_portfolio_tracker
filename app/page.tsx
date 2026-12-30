import { LogOut } from "lucide-react";
import { AddHolding } from "@/components/add-holding";
import { Allocation } from "@/components/allocation";
import { Calendar } from "@/components/calendar";
import { Contribution } from "@/components/contribution";
import { Holdings } from "@/components/holdings";
import { Mix } from "@/components/mix";
import { Planner } from "@/components/planner";
import { PortfolioControls } from "@/components/portfolio-controls";
import { SubmitButton } from "@/components/submit-button";
import { TabNav, TabPanel } from "@/components/tabs";
import { ValueChart } from "@/components/value-chart";
import { friendlyDate, inr, shortDate, signedInr, signedPercent } from "@/lib/format";
import { enrichEtf, enrichFund, getDailyMovement, getNiftyComparison, getPortfolioSeries, loadMarketData } from "@/lib/nav";
import { createClient } from "@/lib/supabase/server";
import type { Etf, Fund } from "@/lib/types";
import { logout } from "./actions";

export const dynamic = "force-dynamic";

function SignOut() {
  return <form action={logout}><SubmitButton className="icon-button" aria-label="Sign out" title="Sign out"><LogOut size={18} /></SubmitButton></form>;
}

export default async function Dashboard() {
  const supabase = await createClient();
  const [{ data: fundData, error: fundsError }, { data: etfData, error: etfsError }] = await Promise.all([
    supabase.from("funds").select("*").order("invested_amount", { ascending: false }),
    supabase.from("etfs").select("*").order("invested_amount", { ascending: false }),
  ]);

  // A failed query must never look like an empty portfolio: that would invite adding
  // everything again on top of data that is still there.
  if (fundsError ?? etfsError) {
    return (
      <main className="shell">
        <header className="topbar"><div className="bar"><a className="brand" href="#holdings">Folio</a><div className="actions"><SignOut /></div></div></header>
        <section className="message"><h1>Your portfolio didn&apos;t load</h1><p>Folio can&apos;t reach its database. Your holdings are still saved. Refresh in a minute.</p></section>
      </main>
    );
  }

  const funds = (fundData ?? []) as Fund[];
  const etfs = (etfData ?? []) as Etf[];

  if (funds.length + etfs.length === 0) {
    return (
      <main className="shell">
        <header className="topbar"><div className="bar"><a className="brand" href="#holdings">Folio</a><div className="actions"><SignOut /></div></div></header>
        <section className="message"><h1>Add your first investment</h1><p>Search for a mutual fund by name, or enter an ETF by its NSE symbol. You need the amount and the date you bought it.</p><AddHolding /></section>
      </main>
    );
  }

  const { latestFundNavs, fundHistories, etfSnapshots, nifty } = await loadMarketData(funds, etfs);
  const since = funds.map((fund) => fund.purchase_date).sort()[0] ?? null;
  const holdings = [
    ...funds.map((fund) => enrichFund(fund, fundHistories.get(fund.scheme_code) ?? [], latestFundNavs.get(fund.scheme_code))),
    ...etfs.map((etf) => enrichEtf(etf, etfSnapshots.get(etf.symbol), since)),
  ];
  const series = getPortfolioSeries(funds, etfs, fundHistories, etfSnapshots, latestFundNavs);
  const movements = getDailyMovement(series);
  const invested = holdings.reduce((sum, item) => sum + item.invested_amount, 0);
  const current = holdings.reduce((sum, item) => sum + item.currentValue, 0);
  const gainPercent = (current / invested - 1) * 100;
  const comparison = getNiftyComparison(series, nifty, invested);
  const niftyPercent = comparison ? (comparison.at(-1)! / invested - 1) * 100 : null;
  const high = series.reduce((best, point) => (point.value > best.value ? point : best));
  const low = series.reduce((worst, point) => (point.value < worst.value ? point : worst));
  const daysAbove = series.filter((point) => point.value >= invested).length;
  const latest = movements.at(-1);
  const priceDates = holdings.flatMap((item) => item.currentNavIsoDate ?? []).sort();
  const fundDate = holdings.filter((item) => item.instrumentType === "mutual_fund").flatMap((item) => item.currentNavIsoDate ?? []).sort().at(-1);

  const gain = current - invested;

  return (
    <main className="shell">
      <header className="topbar"><div className="bar">
        <a className="brand" href="#holdings">Folio</a>
        <TabNav />
        <div className="actions"><PortfolioControls /><SignOut /><AddHolding /></div>
      </div></header>
      <div className="wrap">
        <dl className="card summary">
          <div><dt>Current value</dt><dd className="money">{inr.format(current)}</dd></div>
          <div><dt>Invested</dt><dd className="money">{inr.format(invested)}</dd></div>
          <div><dt>Total returns</dt><dd className={gain >= 0 ? "up" : "down"}><span className="money">{signedInr(gain)}</span> <small>{signedPercent(gainPercent)}</small></dd></div>
          {latest ? <div><dt>Last change, {shortDate(latest.date)}</dt><dd className={latest.amount >= 0 ? "up" : "down"}><span className="money">{signedInr(latest.amount)}</span> <small>{signedPercent(latest.change)}</small></dd></div> : null}
        </dl>
        <TabPanel id="holdings">
          <div className="grid"><ValueChart series={series} nifty={comparison} invested={invested} /><Allocation holdings={holdings} current={current} /></div>
          <Holdings holdings={holdings} />
        </TabPanel>
        <TabPanel id="analysis">
          <dl className="card summary">
            {niftyPercent !== null ? <div><dt>Compared with Nifty 50</dt><dd className={gainPercent >= niftyPercent ? "up" : "down"}>{Math.abs(gainPercent - niftyPercent).toFixed(1)}% {gainPercent >= niftyPercent ? "ahead" : "behind"}</dd><dd className="note">You {signedPercent(gainPercent, 1)}, index {signedPercent(niftyPercent, 1)}</dd></div> : null}
            <div><dt>Highest value</dt><dd className="money">{inr.format(high.value)}</dd><dd className="note">{friendlyDate(high.date)}</dd></div>
            <div><dt>Lowest value</dt><dd className="money">{inr.format(low.value)}</dd><dd className="note">{friendlyDate(low.date)}</dd></div>
            <div><dt>Days in profit</dt><dd>{daysAbove} of {series.length}</dd><dd className="note">trading days</dd></div>
          </dl>
          <Contribution holdings={holdings} />
          <Calendar movements={movements} />
        </TabPanel>
        <TabPanel id="planner"><Planner current={current} /><Mix holdings={holdings} current={current} /></TabPanel>
      </div>
      <footer>
        <p>{fundDate ? `Fund NAVs are from ${friendlyDate(fundDate)}. ` : ""}{priceDates.length ? "New NAVs usually arrive late in the evening on business days. ETF and index prices can be delayed." : "Prices are unavailable right now, so holdings show what you paid."}</p>
        <p>The Nifty comparison leaves out dividends. Folio tracks what you own; it isn&apos;t investment advice.</p>
      </footer>
    </main>
  );
}
