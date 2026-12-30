import { Suspense } from "react";
import { AddHolding } from "@/components/add-holding";
import { Gestures } from "@/components/gestures";
import { Inbox } from "@/components/inbox";
import { LiveQuotes } from "@/components/live-quotes";
import { PortfolioControls } from "@/components/portfolio-controls";
import { Brand, TabNav, type Place } from "@/components/tabs";
import { loadMarkets } from "@/lib/live";
import type { Portfolio } from "@/lib/load";

async function Ticker() {
  const { quotes } = await loadMarkets(800);
  return <LiveQuotes initial={quotes} open />;
}

export function Header({ portfolio, away }: { portfolio: Pick<Portfolio, "holdings" | "telegram" | "settings" | "notices" | "pushKey">; away?: Place }) {
  return (
    <><header className="topbar"><div className="bar">
      <Brand away={away} />
      {portfolio.holdings.length ? <TabNav away={away} /> : null}
      <div className="actions"><Inbox notices={portfolio.notices} /><PortfolioControls holdings={portfolio.holdings} telegram={portfolio.telegram} settings={portfolio.settings} pushKey={portfolio.pushKey} />{portfolio.holdings.length ? <AddHolding /> : null}</div>
    </div></header>
    {portfolio.holdings.length ? <Gestures /> : null}
    {away === "live" ? null : <Suspense fallback={<div className="ticker" />}><Ticker /></Suspense>}</>
  );
}
