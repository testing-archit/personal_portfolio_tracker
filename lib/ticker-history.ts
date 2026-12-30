import type { SupabaseClient } from "@supabase/supabase-js";
import { getJson, remember } from "@/lib/market";

export type Moment = [time: number, price: number];
export type TickerHistory = { lines: Partial<Record<"1D" | "1W" | "1M" | "6M" | "1Y" | "5Y", Moment[]>>; day: [low: number, high: number] | null; year: [low: number, high: number] | null; before: number | null };
type Reply = { chart: { result: { timestamp?: number[]; meta: { regularMarketDayLow?: number; regularMarketDayHigh?: number; fiftyTwoWeekLow?: number; fiftyTwoWeekHigh?: number; previousClose?: number }; indicators: { quote: { close?: (number | null)[] }[] } }[] } };

async function read(id: string, range: string, interval: string) {
  const { timestamp, meta, indicators } = ((await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(id)}?range=${range}&interval=${interval}`)) as Reply).chart.result[0];
  const close = indicators.quote[0]?.close ?? [];
  return { meta, line: (timestamp ?? []).flatMap((time, i): Moment[] => (close[i] ? [[time * 1000, close[i]]] : [])) };
}

const latest = async <T>(key: string, freshFor: number, work: () => Promise<T>) => { const { now, next } = remember(key, freshFor, work); return now ?? (await next); };
const since = (line: Moment[], days: number) => line.filter(([time]) => time >= (line.at(-1)?.[0] ?? 0) - days * 86_400_000);

/** GIFT Nifty's past, from the prices our own server has saved each minute since 31 December 2026. */
export function giftHistory(fine: Moment[], daily: Moment[]): TickerHistory {
  const lines = { "1D": since(fine, 1), "1W": fine, "1M": since(daily, 31), "6M": since(daily, 183), "1Y": daily };
  // A longer range is offered once there's more to see in it than in the one before.
  const covers = { "1D": 0, "1W": 1, "1M": 8, "6M": 31, "1Y": 183 };
  const age = daily.length ? (daily.at(-1)![0] - daily[0][0]) / 86_400_000 : 0;
  const shown = Object.entries(lines).filter(([range, line]) => line.length > 2 && age >= covers[range as keyof typeof covers]);
  const day = lines["1D"].map(([, price]) => price);
  const [low, high] = [Math.min(...day), Math.max(...day)];
  return { lines: Object.fromEntries(shown), day: day.length > 2 && high > low ? [low, high] : null, year: null, before: null };
}

async function saved(supabase: SupabaseClient, id: string, days: number, step: string) {
  const { data, error } = await supabase.rpc("tick_line", { name: id, since: new Date(Date.now() - days * 86_400_000).toISOString(), step });
  if (error) console.error(`tick_line: ${error.message}`);
  return (data ?? []) as Moment[];
}

/** GIFT Nifty's last day, for the small line on its tile. */
export const giftDay = async (supabase: SupabaseClient) => (await saved(supabase, "GIFT", 1, "10 minutes")).map(([, price]) => price);

async function savedHistory(supabase: SupabaseClient, id: string) {
  const [fine, daily] = await Promise.all([saved(supabase, id, 8, "5 minutes"), saved(supabase, id, 366, "1 day")]);
  return giftHistory(fine, daily);
}

/** Prices behind one ticker's page. Kept in memory, so opening it again is instant. */
export async function tickerHistory(supabase: SupabaseClient, id: string): Promise<TickerHistory> {
  if (id === "GIFT") return savedHistory(supabase, id);
  const [day, week, year, five] = await Promise.all([
    latest(`${id} 1d`, 60_000, () => read(id, "1d", "5m")),
    latest(`${id} 5d`, 600_000, () => read(id, "5d", "30m")),
    latest(`${id} 1y`, 600_000, () => read(id, "1y", "1d")),
    latest(`${id} 5y`, 21_600_000, () => read(id, "5y", "1wk")),
  ]);
  const daily = year?.line ?? [];
  const lines = { "1D": day?.line, "1W": (week?.line.length ?? 0) > 2 ? week?.line : since(daily, 7), "1M": since(daily, 31), "6M": since(daily, 183), "1Y": daily, "5Y": five?.line };
  const meta = day?.meta ?? year?.meta;
  const pair = (low?: number, high?: number): [number, number] | null => (low && high && high > low ? [low, high] : null);
  return { lines: Object.fromEntries(Object.entries(lines).filter(([, line]) => line && line.length > 2)), day: pair(meta?.regularMarketDayLow, meta?.regularMarketDayHigh), year: pair(meta?.fiftyTwoWeekLow, meta?.fiftyTwoWeekHigh), before: meta?.previousClose ?? null };
}
