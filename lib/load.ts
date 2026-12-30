import type { SupabaseClient } from "@supabase/supabase-js";
import { etfInstrument, fundInstrument, loadPrices, NIFTY } from "@/lib/market";
import { buildHoldings, portfolioStart } from "@/lib/portfolio";
import type { Etf, Fund, Goal } from "@/lib/types";

export type Portfolio = Exclude<Awaited<ReturnType<typeof loadPortfolio>>, null>;

/** Everything the pages need, or null when the database can't be read. */
export async function loadPortfolio(supabase: SupabaseClient) {
  const [funds, etfs, goals, link] = await Promise.all([
    supabase.from("funds").select("*"),
    supabase.from("etfs").select("*"),
    supabase.from("goals").select("id,name,target_amount,target_date").order("target_date"),
    supabase.from("telegram_links").select("chat_id").maybeSingle(),
  ]);
  // A failed query must never look like an empty portfolio: that would invite adding
  // everything again on top of data that is still there.
  if (funds.error ?? etfs.error) {
    console.error("loadPortfolio:", (funds.error ?? etfs.error)!.message);
    return null;
  }
  const fundRows = funds.data as Fund[];
  const etfRows = etfs.data as Etf[];
  const start = portfolioStart(fundRows, etfRows);
  const instruments = [...fundRows.map(fundInstrument), ...etfRows.map(etfInstrument)];
  const prices = instruments.length ? await loadPrices(supabase, [...instruments, NIFTY], start) : new Map();
  return {
    holdings: buildHoldings(fundRows, etfRows, prices),
    prices,
    start,
    goals: (goals.data ?? []) as Goal[],
    telegram: (!process.env.TELEGRAM_BOT_TOKEN ? "unavailable" : link.data?.chat_id ? "on" : "off") as "unavailable" | "off" | "on",
  };
}
