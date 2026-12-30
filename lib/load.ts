import type { SupabaseClient } from "@supabase/supabase-js";
import { etfInstrument, fundInstrument, loadPrices, NIFTY } from "@/lib/market";
import { buildHoldings, isOpen, portfolioStart } from "@/lib/portfolio";
import type { Etf, Fund, Goal, Sale, Settings, Sip } from "@/lib/types";

export type Portfolio = Exclude<Awaited<ReturnType<typeof loadPortfolio>>, null>;
export type Raw = { funds: Fund[]; etfs: Etf[]; sales: Sale[] };

/** Works a portfolio out from its recorded purchases and sales; also used for shared ones. */
export async function assemble(supabase: SupabaseClient, { funds, etfs, sales }: Raw) {
  const start = portfolioStart(funds, etfs);
  const instruments = [...new Set([...funds.map(fundInstrument), ...etfs.map(etfInstrument)])];
  const prices = instruments.length ? await loadPrices(supabase, [...instruments, NIFTY], start) : new Map();
  const all = buildHoldings(funds, etfs, prices, sales);
  return { holdings: all.filter(isOpen), all, prices, start };
}

/** Everything the pages need, or null when the database can't be read. */
export async function loadPortfolio(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc("my_portfolio");
  // A failed query must never look like an empty portfolio: that would invite adding
  // everything again on top of data that is still there.
  if (error || !data) {
    console.error("loadPortfolio:", error?.message ?? "empty reply");
    return null;
  }
  const mine = data as Raw & { goals: Goal[]; sips: Sip[]; settings: Settings | null; telegram: boolean; notices: Notice[] };
  return {
    ...(await assemble(supabase, mine)),
    goals: mine.goals,
    sips: mine.sips,
    settings: mine.settings ?? {},
    notices: mine.notices,
    pushKey: process.env.VAPID_PUBLIC_KEY || null,
    telegram: (!process.env.TELEGRAM_BOT_TOKEN ? "unavailable" : mine.telegram ? "on" : "off") as "unavailable" | "off" | "on",
  };
}

export type Notice = { id: string; title: string; body: string; link: string; created_at: string; seen_at: string | null };
