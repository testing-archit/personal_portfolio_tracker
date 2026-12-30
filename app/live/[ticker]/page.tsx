import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/header";
import { TickerDetail } from "@/components/ticker-detail";
import { Unavailable } from "@/components/unavailable";
import { loadTicks, tickerFor } from "@/lib/live";
import { loadPortfolio } from "@/lib/load";
import { createClient } from "@/lib/supabase/server";
import { tickerHistory } from "@/lib/ticker-history";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ ticker: string }> };

export async function generateMetadata({ params }: Props) {
  return { title: tickerFor((await params).ticker)?.name ?? "Live markets" };
}

export default async function TickerPage({ params }: Props) {
  const ticker = tickerFor((await params).ticker);
  if (!ticker) notFound();
  const supabase = await createClient();
  const [portfolio, ticks, history] = await Promise.all([loadPortfolio(supabase), loadTicks(), tickerHistory(supabase, ticker.id)]);
  if (!portfolio) return <Unavailable />;
  return (
    <main className="shell">
      <Header portfolio={portfolio} away="live" />
      <div className="wrap">
        <div className="page-head"><Link className="back" href="/live"><ArrowLeft size={16} />Live markets</Link></div>
        <TickerDetail key={ticker.id} {...ticker} initial={ticks.filter((tick) => tick.id === ticker.id)} history={history} />
      </div>
      <footer><p>Times are Indian time. Crude and metals reach us later than the rest, sometimes by an hour. Past moves say nothing certain about the next one.</p></footer>
    </main>
  );
}
