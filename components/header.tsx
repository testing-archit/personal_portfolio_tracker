import { AddHolding } from "@/components/add-holding";
import { PortfolioControls } from "@/components/portfolio-controls";
import { Brand, TabNav } from "@/components/tabs";
import type { Portfolio } from "@/lib/load";

export function Header({ portfolio, away }: { portfolio: Pick<Portfolio, "holdings" | "telegram">; away?: boolean }) {
  return (
    <header className="topbar"><div className="bar">
      <Brand away={away} />
      {portfolio.holdings.length ? <TabNav away={away} /> : null}
      <div className="actions"><PortfolioControls {...portfolio} />{portfolio.holdings.length ? <AddHolding /> : null}</div>
    </div></header>
  );
}
