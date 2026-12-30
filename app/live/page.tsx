import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/header";
import { LiveBoard } from "@/components/live-board";
import { Unavailable } from "@/components/unavailable";
import { drawFrom, loadTicks, snapshot } from "@/lib/live";
import { giftDay } from "@/lib/ticker-history";
import { loadPortfolio } from "@/lib/load";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Live markets" };

export default async function LivePage() {
  const supabase = await createClient();
  const [portfolio, , gift] = await Promise.all([loadPortfolio(supabase), loadTicks(), giftDay(supabase)]);
  drawFrom("GIFT", gift);
  const ticks = snapshot();
  if (!portfolio) return <Unavailable />;
  return (
    <main className="shell">
      <Header portfolio={portfolio} away="live" />
      <div className="wrap">
        <div className="page-head"><Link className="back" href="/"><ArrowLeft size={16} />Holdings</Link></div>
        <LiveBoard initial={ticks} />
      </div>
      <footer><p>Prices appear here the moment they reach us. The time on each one is when it last traded. Crude and metals reach us about 10 minutes late. If the live sources stop, the last prices come from <a href="https://www.oilpriceapi.com">OilPriceAPI</a> and <a href="https://api-ninjas.com">API Ninjas</a>.</p></footer>
    </main>
  );
}
