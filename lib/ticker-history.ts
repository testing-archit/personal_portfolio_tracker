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

/** Prices behind one ticker's page. Kept in memory, so opening it again is instant. */
export async function tickerHistory(id: string): Promise<TickerHistory> {
  if (id === "GIFT") return { lines: {}, day: null, year: null, before: null }; // NSE gives only its latest price.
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
