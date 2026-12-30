import { Suspense } from "react";
import { AddHolding } from "@/components/add-holding";
import { LiveQuotes } from "@/components/live-quotes";
import { PortfolioControls } from "@/components/portfolio-controls";
import { Brand, TabNav, type Place } from "@/components/tabs";
import { loadMarkets } from "@/lib/market";
import type { Portfolio } from "@/lib/load";

async function Ticker() {
  const { quotes } = await loadMarkets(800);
  return <LiveQuotes initial={quotes} />;
}

export function Header({ portfolio, away }: { portfolio: Pick<Portfolio, "holdings" | "telegram">; away?: Place }) {
  return (
    <><header className="topbar"><div className="bar">
      <Brand away={away} />
      {portfolio.holdings.length ? <TabNav away={away} /> : null}
      <div className="actions"><PortfolioControls {...portfolio} />{portfolio.holdings.length ? <AddHolding /> : null}</div>
    </div></header>
    <Suspense fallback={<div className="ticker" />}><Ticker /></Suspense></>
  );
}
