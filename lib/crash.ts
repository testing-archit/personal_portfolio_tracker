import type { SupabaseClient } from "@supabase/supabase-js";
import type { Prices } from "@/lib/market";
import { priceOn } from "@/lib/portfolio";
import type { Holding, PricePoint } from "@/lib/types";

// Stand-ins with a price history through 2020, kept up to date by deploy/prices.py.
const STANDINS: Record<string, string> = { "Large Cap": "mf:147666", "Mid Cap": "mf:147622", "Small Cap": "mf:147623", "Flexi Cap": "mf:147625", Index: "mf:120716", Shares: "mf:147625", "Gold ETF": "etf:GOLDBEES", Debt: "mf:118987", Hybrid: "mf:147625" };
const TOP = "2020-01-14";
const BOTTOM = "2020-03-23";

export type Crash = { percent: number; parts: { name: string; percent: number; share: number }[]; recovered: string | null; line: { date: string; value: number }[] };

/** Today's mix taken through the 2020 crash, with an index standing in for each category. */
export async function crashTest(supabase: SupabaseClient, holdings: Holding[]): Promise<Crash | null> {
  const total = holdings.reduce((sum, holding) => sum + holding.currentValue, 0);
  const weights = new Map<string, number>();
  for (const holding of holdings) weights.set(holding.category, (weights.get(holding.category) ?? 0) + holding.currentValue / total);
  const wanted = [...new Set([...weights.keys()].map((category) => STANDINS[category] ?? STANDINS["Flexi Cap"]))];
  const { data, error } = await supabase.from("prices").select("instrument,date,price").in("instrument", wanted).gte("date", "2020-01-08").lte("date", "2021-12-31").order("date");
  if (error || !data?.length) return null;
  const prices: Prices = new Map(wanted.map((instrument) => [instrument, data.filter((row) => row.instrument === instrument).map((row): PricePoint => ({ date: row.date, price: Number(row.price) }))]));
  if ([...prices.values()].some((points) => !points.length || points[0].date > TOP)) return null;
  const at = (category: string, date: string) => { const points = prices.get(STANDINS[category] ?? STANDINS["Flexi Cap"])!; return priceOn(points, date)! / priceOn(points, TOP)!; };
  const mix = (date: string) => [...weights].reduce((sum, [category, weight]) => sum + weight * at(category, date), 0);
  const dates = [...new Set(data.map((row) => row.date as string))].filter((date) => date >= TOP);
  const line = dates.filter((date, i) => i % 4 === 0 || date === BOTTOM).map((date) => ({ date, value: mix(date) }));
  return {
    percent: (mix(BOTTOM) - 1) * 100,
    parts: [...weights].map(([name, share]) => ({ name, share: share * 100, percent: (at(name, BOTTOM) - 1) * 100 })).sort((a, b) => a.percent - b.percent),
    recovered: dates.find((date) => date > BOTTOM && mix(date) >= 1) ?? null,
    line,
  };
}
