import { Suspense } from "react";
import { ChevronRight, ReceiptText } from "lucide-react";
import { AddHolding } from "@/components/add-holding";
import { Allocation } from "@/components/allocation";
import { Calendar } from "@/components/calendar";
import { Calculators } from "@/components/calculators";
import { Contribution } from "@/components/contribution";
import { Goals } from "@/components/goals";
import { Header } from "@/components/header";
import { Heatmap } from "@/components/heatmap";
import { Hero } from "@/components/hero";
import { Holdings } from "@/components/holdings";
import { Mix } from "@/components/mix";
import { QuickLink } from "@/components/quick-link";
import { Sips } from "@/components/sips";
import { TabPanel } from "@/components/tabs";
import { Term } from "@/components/term";
import { Today } from "@/components/today";
import { Unavailable } from "@/components/unavailable";
import { Xray } from "@/components/xray";
import { APP_NAME } from "@/lib/brand";
import { addDays, addMonths, daysBetween, indiaDate } from "@/lib/dates";
import { friendlyDate, shortDate, signedInr, signedPercent, tone } from "@/lib/format";
import { milestones, onThisDay, periodMove, streak, whyItMoved } from "@/lib/insights";
import { loadPortfolio } from "@/lib/load";
import { NIFTY } from "@/lib/market";
import { getDailyMovement, getNiftyComparison, getSeries, returnOnMoneyIn, xirr } from "@/lib/portfolio";
import { loadInflation } from "@/lib/rates";
import { dueDates } from "@/lib/sips";
import { longTermFrom } from "@/lib/tax";
import { createClient } from "@/lib/supabase/server";
import type { PricePoint } from "@/lib/types";
import { paidFor, worth } from "@/lib/totals";

export const dynamic = "force-dynamic";

/** Enough points for a small line, without sending years of prices to the browser. */
function thin(points: PricePoint[], most = 60) {
  const step = Math.ceil(points.length / most);
  return points.filter((_, i) => (points.length - 1 - i) % step === 0);
}

export default async function Dashboard() {
  const supabase = await createClient();
  const [portfolio, inflation] = await Promise.all([loadPortfolio(supabase), loadInflation(supabase)]);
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
  const invested = paidFor(holdings);
  const current = worth(holdings);
  const nifty = getNiftyComparison(series, prices.get(NIFTY) ?? []);
  const putIn = all.reduce((sum, item) => sum + item.invested_amount + item.sold.reduce((cost, part) => cost + part.cost, 0), 0);
  const { net } = series.at(-1)!;
  const niftyPercent = nifty ? returnOnMoneyIn(nifty.at(-1)!, net, putIn) : null;
  const latest = movements.at(-1);
  const gainOf = (point: (typeof series)[number]) => point.value - point.net;
  // With money taken out, the index is compared on everything put in, sold units included.
  const overall = returnOnMoneyIn(current, net, putIn);
  const best = series.reduce((a, b) => (gainOf(b) > gainOf(a) ? b : a));
  const worst = series.reduce((a, b) => (gainOf(b) < gainOf(a) ? b : a));

  const halfYearAgo = addMonths(indiaDate(), -6);
  const goalFunds = holdings.map((holding) => ({ instrument: holding.instrument, name: holding.short_name, value: holding.currentValue, monthly: holding.flows.reduce((sum, flow) => sum + (flow.amount > 0 && flow.date > halfYearAgo ? flow.amount : 0), 0) / 6 }));
  const quiet = !!portfolio.settings.quiet;
  const week = periodMove(movements, addDays(series.at(-1)!.date, -7));
  const undated = holdings.filter((holding) => !holding.firstDate);
  const dated = holdings.filter((holding) => holding.firstDate);
  const today = indiaDate();
  const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit" }));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const waiting = holdings.flatMap((holding) => holding.purchases.flatMap((purchase) => { const on = purchase.date && purchase.value > purchase.amount ? longTermFrom(holding, purchase.date) : null; return on && on > today ? [{ name: holding.short_name, id: holding.id, days: daysBetween(today, on) }] : []; }));
  const soon = waiting.sort((a, b) => a.days - b.days)[0] ?? null;
  const due = sips.filter((sip) => !sip.paused).flatMap((sip) => dueDates(sip, addDays(today, -1), addDays(today, 40)).slice(0, 1).map((item) => ({ ...item, name: sip.short_name, tomorrow: daysBetween(today, item.date) <= 1 })));
  const nextSip = due.sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
  const yearly = xirr(all.filter((holding) => holding.firstDate).flatMap((holding) => holding.flows), worth(dated), today);
  const months = Math.floor(daysBetween(start, today) / 30.44);
  const fundDate = holdings.filter((item) => item.instrumentType === "mutual_fund").flatMap((item) => item.priceDate ?? []).sort().at(-1);

  return (
    <main className="shell">
      <Header portfolio={{ ...portfolio, holdings }} />
      <div className="wrap">
        <TabPanel id="holdings">
          <Hero series={series} nifty={nifty} current={current} invested={invested}>
            <dl className="hero-stats">
              {quiet ? (week ? <div><dt>This week</dt><dd className={tone(week.amount)}><span className="money">{signedInr(week.amount)}</span><small>{signedPercent(week.percent)}</small></dd></div> : null) : latest ? <div><dt>Day change, {shortDate(latest.date)}</dt><dd className={tone(latest.amount)}><span className="money">{signedInr(latest.amount)}</span><small>{signedPercent(latest.change)}</small></dd></div> : null}
              {niftyPercent !== null ? <div><dt>Against Nifty 50</dt><dd className={overall >= niftyPercent ? "up" : "down"}>{Math.abs(overall - niftyPercent).toFixed(1)}% {overall >= niftyPercent ? "ahead" : "behind"}</dd></div> : null}
            </dl>
          </Hero>
          <Today greeting={greeting} quiet={quiet} why={whyItMoved(holdings)} soon={soon} sip={nextSip} marks={milestones(series, start, today)} months={streak(all, today)} past={onThisDay(series, today)} now={current} year={today.slice(5, 7) === "12" ? "Your year so far" : today.slice(5, 7) === "01" ? `Your ${Number(today.slice(0, 4)) - 1}` : null} />
          <Holdings holdings={holdings} quiet={quiet} />
          <div className="pair"><Heatmap holdings={holdings} /><Allocation holdings={holdings} current={current} /></div>
        </TabPanel>
        <TabPanel id="analysis">
          <dl className="card summary">
            <div><dt><Term word="xirr" /></dt>{yearly === null ? <><dd>Not yet</dd><dd className="note">Needs a month of history</dd></> : <><dd className={tone(yearly)}>{signedPercent(yearly, 1)}</dd><dd className="note">{undated.length ? `Leaves out ${undated.length === 1 ? undated[0].short_name : `${undated.length} holdings`}: no purchase date` : months < 12 ? `Early figure, from ${months} month${months === 1 ? "" : "s"}` : "Counts when you invested"}</dd></>}</div>
            {niftyPercent !== null ? <div><dt>Compared with Nifty 50</dt><dd className={overall >= niftyPercent ? "up" : "down"}>{Math.abs(overall - niftyPercent).toFixed(1)}% {overall >= niftyPercent ? "ahead" : "behind"}</dd><dd className="note">You {signedPercent(overall, 1)}, index {signedPercent(niftyPercent, 1)}</dd></div> : null}
            <div><dt>Best point</dt><dd className={gainOf(best) >= 0 ? "up" : "down"}><span className="money">{signedInr(gainOf(best))}</span></dd><dd className="note">{friendlyDate(best.date)}</dd></div>
            <div><dt>Worst point</dt><dd className={gainOf(worst) >= 0 ? "up" : "down"}><span className="money">{signedInr(gainOf(worst))}</span></dd><dd className="note">{friendlyDate(worst.date)}</dd></div>
          </dl>
          <QuickLink className="card fold-link" href="/tax"><ReceiptText size={20} aria-hidden="true" /><span className="grow"><h2>Tax</h2><p>Tax-free gains left this year, and what selling would cost</p></span><ChevronRight size={18} aria-hidden="true" /></QuickLink>
          <Contribution holdings={holdings} />
          <Calendar movements={movements} />
          <Suspense fallback={<div className="skeleton short" />}><Xray holdings={holdings} all={all} today={today} /></Suspense>
        </TabPanel>
        <TabPanel id="planner"><Sips sips={sips} today={today} /><Goals goals={goals} funds={goalFunds} today={today} /><Calculators current={Math.round(current)} monthly={Math.round(goalFunds.reduce((sum, fund) => sum + fund.monthly, 0) / 500) * 500 || 5000} today={today} inflation={inflation.length ? inflation.slice(-10).reduce((sum, item) => sum + item.percent, 0) / inflation.slice(-10).length : 5} /><Mix key={holdings.map((item) => item.category).join()} holdings={holdings} current={current} settings={portfolio.settings} /></TabPanel>
      </div>
      <footer>
        <p>{fundDate ? `Fund NAVs are from ${friendlyDate(fundDate)}. New ones usually arrive late in the evening on business days. ETF and index prices can be delayed.` : "ETF and index prices can be delayed."}</p>
        <p>The Nifty comparison leaves out dividends. {APP_NAME} tracks what you own; it isn&apos;t investment advice.</p>
      </footer>
    </main>
  );
}
