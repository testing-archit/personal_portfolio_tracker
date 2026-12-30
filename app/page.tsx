import { AddHolding } from "@/components/add-holding";
import { Allocation } from "@/components/allocation";
import { Calendar } from "@/components/calendar";
import { Contribution } from "@/components/contribution";
import { Goals } from "@/components/goals";
import { Header } from "@/components/header";
import { Heatmap } from "@/components/heatmap";
import { Hero } from "@/components/hero";
import { Holdings } from "@/components/holdings";
import { Mix } from "@/components/mix";
import { Sips } from "@/components/sips";
import { TabPanel } from "@/components/tabs";
import { Unavailable } from "@/components/unavailable";
import { APP_NAME } from "@/lib/brand";
import { daysBetween, indiaDate } from "@/lib/dates";
import { friendlyDate, shortDate, signedInr, signedPercent } from "@/lib/format";
import { loadPortfolio } from "@/lib/load";
import { NIFTY } from "@/lib/market";
import { getDailyMovement, getNiftyComparison, getSeries, xirr } from "@/lib/portfolio";
import { createClient } from "@/lib/supabase/server";
import type { PricePoint } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Enough points for a small line, without sending years of prices to the browser. */
function thin(points: PricePoint[], most = 60) {
  const step = Math.ceil(points.length / most);
  return points.filter((_, i) => (points.length - 1 - i) % step === 0);
}

export default async function Dashboard() {
  const portfolio = await loadPortfolio(await createClient());
  if (!portfolio) return <Unavailable />;
  const { prices, start, goals, sips, all } = portfolio;
  const holdings = portfolio.holdings.map((holding) => ({ ...holding, trend: thin(holding.trend) }));

  if (!holdings.length) {
    return (
      <main className="shell">
        <Header portfolio={{ ...portfolio, holdings }} />
        <section className="message"><h1>Add your first investment</h1><p>Search for a mutual fund by name, enter an ETF by its NSE symbol, or import a statement from the menu.</p><AddHolding /></section>
      </main>
    );
  }

  const series = getSeries(all, prices, start);
  const movements = getDailyMovement(series);
  const invested = holdings.reduce((sum, item) => sum + item.invested_amount, 0);
  const current = holdings.reduce((sum, item) => sum + item.currentValue, 0);
  const nifty = getNiftyComparison(series, prices.get(NIFTY) ?? []);
  const niftyPercent = nifty ? (nifty.at(-1)! / series.at(-1)!.net - 1) * 100 : null;
  const latest = movements.at(-1);
  const gainOf = (point: (typeof series)[number]) => point.value - point.net;
  // With money taken out, the index is compared on everything put in, sold units included.
  const overall = (current / series.at(-1)!.net - 1) * 100;
  const best = series.reduce((a, b) => (gainOf(b) > gainOf(a) ? b : a));
  const worst = series.reduce((a, b) => (gainOf(b) < gainOf(a) ? b : a));

  const undated = holdings.filter((holding) => !holding.firstDate);
  const dated = holdings.filter((holding) => holding.firstDate);
  const today = indiaDate();
  const yearly = xirr(all.filter((holding) => holding.firstDate).flatMap((holding) => holding.flows), dated.reduce((sum, item) => sum + item.currentValue, 0), today);
  const months = Math.floor(daysBetween(start, today) / 30.44);
  const fundDate = holdings.filter((item) => item.instrumentType === "mutual_fund").flatMap((item) => item.priceDate ?? []).sort().at(-1);

  return (
    <main className="shell">
      <Header portfolio={{ ...portfolio, holdings }} />
      <div className="wrap">
        <TabPanel id="holdings">
          <Hero series={series} nifty={nifty} current={current} invested={invested}>
            <dl className="hero-stats">
              {latest ? <div><dt>Day change, {shortDate(latest.date)}</dt><dd className={latest.amount >= 0 ? "up" : "down"}><span className="money">{signedInr(latest.amount)}</span><small>{signedPercent(latest.change)}</small></dd></div> : null}
              {niftyPercent !== null ? <div><dt>Against Nifty 50</dt><dd className={overall >= niftyPercent ? "up" : "down"}>{Math.abs(overall - niftyPercent).toFixed(1)}% {overall >= niftyPercent ? "ahead" : "behind"}</dd></div> : null}
            </dl>
          </Hero>
          <Holdings holdings={holdings} />
          <div className="pair"><Heatmap holdings={holdings} /><Allocation holdings={holdings} current={current} /></div>
        </TabPanel>
        <TabPanel id="analysis">
          <dl className="card summary">
            <div><dt>Yearly return (XIRR)</dt>{yearly === null ? <><dd>Not yet</dd><dd className="note">Needs a month of history</dd></> : <><dd className={yearly >= 0 ? "up" : "down"}>{signedPercent(yearly, 1)}</dd><dd className="note">{undated.length ? `Leaves out ${undated.length === 1 ? undated[0].short_name : `${undated.length} holdings`}: no purchase date` : months < 12 ? `Early figure, from ${months} month${months === 1 ? "" : "s"}` : "Counts when you invested"}</dd></>}</div>
            {niftyPercent !== null ? <div><dt>Compared with Nifty 50</dt><dd className={overall >= niftyPercent ? "up" : "down"}>{Math.abs(overall - niftyPercent).toFixed(1)}% {overall >= niftyPercent ? "ahead" : "behind"}</dd><dd className="note">You {signedPercent(overall, 1)}, index {signedPercent(niftyPercent, 1)}</dd></div> : null}
            <div><dt>Best point</dt><dd className={gainOf(best) >= 0 ? "up" : "down"}><span className="money">{signedInr(gainOf(best))}</span></dd><dd className="note">{friendlyDate(best.date)}</dd></div>
            <div><dt>Worst point</dt><dd className={gainOf(worst) >= 0 ? "up" : "down"}><span className="money">{signedInr(gainOf(worst))}</span></dd><dd className="note">{friendlyDate(worst.date)}</dd></div>
          </dl>
          <Contribution holdings={holdings} />
          <Calendar movements={movements} />
        </TabPanel>
        <TabPanel id="planner"><Sips sips={sips} today={today} /><Goals goals={goals} current={current} today={today} /><Mix key={holdings.map((item) => item.category).join()} holdings={holdings} current={current} /></TabPanel>
      </div>
      <footer>
        <p>{fundDate ? `Fund NAVs are from ${friendlyDate(fundDate)}. New ones usually arrive late in the evening on business days. ETF and index prices can be delayed.` : "ETF and index prices can be delayed."}</p>
        <p>The Nifty comparison leaves out dividends. {APP_NAME} tracks what you own; it isn&apos;t investment advice.</p>
      </footer>
    </main>
  );
}
