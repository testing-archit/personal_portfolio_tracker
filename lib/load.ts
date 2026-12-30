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
  const [funds, etfs, sales, goals, sips, settings, link, notices] = await Promise.all([
    supabase.from("funds").select("*"),
    supabase.from("etfs").select("*"),
    supabase.from("sales").select("id,instrument,sale_date,units,price"),
    supabase.from("goals").select("id,name,target_amount,target_date,instruments").order("target_date"),
    supabase.from("sips").select("*").order("created_at"),
    supabase.from("settings").select("data").maybeSingle(),
    supabase.from("telegram_links").select("chat_id").maybeSingle(),
    supabase.from("notices").select("id,title,body,link,created_at,seen_at").not("key", "like", "day:%").order("created_at", { ascending: false }).limit(20),
  ]);
  // A failed query must never look like an empty portfolio: that would invite adding
  // everything again on top of data that is still there.
  const problem = funds.error ?? etfs.error ?? sales.error;
  if (problem) {
    console.error("loadPortfolio:", problem.message);
    return null;
  }
  return {
    ...(await assemble(supabase, { funds: funds.data, etfs: etfs.data, sales: sales.data } as Raw)),
    goals: (goals.data ?? []) as Goal[],
    sips: (sips.data ?? []) as Sip[],
    settings: (settings.data?.data ?? {}) as Settings,
    notices: (notices.data ?? []) as Notice[],
    pushKey: process.env.VAPID_PUBLIC_KEY || null,
    telegram: (!process.env.TELEGRAM_BOT_TOKEN ? "unavailable" : link.data?.chat_id ? "on" : "off") as "unavailable" | "off" | "on",
  };
}

export type Notice = { id: string; title: string; body: string; link: string; created_at: string; seen_at: string | null };
