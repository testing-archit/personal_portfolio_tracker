import { addMonths, daysBetween } from "@/lib/dates";
import { compactInr } from "@/lib/format";
import type { Prices } from "@/lib/market";
import { priceOn } from "@/lib/portfolio";
import type { DailyMovement, Holding, PortfolioPoint } from "@/lib/types";

/**
 * What to hold against a deposit: only purchases with a date, on both sides. Without a date there's no
 * telling what a deposit would have earned, and counting its value on one side only would be unfair.
 */
export function sameMoney(holdings: Holding[]): { flows: Holding["flows"]; current: number; left: string[] } {
  const whole = holdings.filter((holding) => holding.purchases.every((purchase) => purchase.date) && (holding.sold ?? []).every((item) => item.boughtOn));
  return { flows: whole.flatMap((holding) => holding.flows), current: whole.reduce((sum, holding) => sum + holding.currentValue, 0), left: holdings.filter((holding) => holding.purchases.length && !whole.includes(holding)).map((holding) => holding.short_name) };
}

export type Period = { from: string; to: string; amount: number; percent: number; days: number; up: number };

/** Gains over a stretch of days, leaving out money added or taken out. */
export function periodMove(movements: DailyMovement[], from: string): Period | null {
  const inside = movements.filter((move) => move.date > from);
  if (!inside.length) return null;
  return { from, to: inside.at(-1)!.date, amount: inside.reduce((sum, move) => sum + move.amount, 0), percent: (inside.reduce((product, move) => product * (1 + move.change / 100), 1) - 1) * 100, days: inside.length, up: inside.filter((move) => move.change > 0).length };
}

export type Mover = { id: string; name: string; category: string; percent: number; amount: number };

/** How each holding did from a date, or since it was bought if that's later, up to `to`. Largest effect first. */
export function movers(holdings: Holding[], prices: Prices, from: string, to = "9999"): Mover[] {
  return holdings.flatMap((holding) => {
    const history = prices.get(holding.instrument) ?? [];
    const latest = history.findLast((point) => point.date <= to);
    if (!latest) return [];
    let amount = 0;
    let base = 0;
    for (const purchase of holding.purchases) {
      if (!purchase.units || (purchase.date ?? "") > to) continue;
      const start = purchase.date && purchase.date > from ? purchase.amount / purchase.units : priceOn(history, from);
      if (!start) continue;
      amount += (latest.price - start) * purchase.units;
      base += start * purchase.units;
    }
    return base ? [{ id: holding.id, name: holding.short_name, category: holding.category, percent: (amount / base) * 100, amount }] : [];
  }).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
}

/** One line on what drove the latest day. */
export function whyItMoved(holdings: Holding[]): { text: string; name: string; id: string; percent: number } | null {
  const latest = holdings.flatMap((holding) => holding.lastMove?.date ?? []).sort().at(-1);
  const moves = holdings.flatMap((holding) => (holding.lastMove?.date === latest && holding.lastMove ? [{ holding, ...holding.lastMove }] : []));
  const total = moves.reduce((sum, move) => sum + move.amount, 0);
  if (moves.length < 2 || Math.abs(total) < 1) return null;
  const top = moves.reduce((a, b) => (b.amount * Math.sign(total) > a.amount * Math.sign(total) ? b : a));
  const share = Math.round((top.amount / total) * 100);
  const against = moves.filter((move) => Math.sign(move.amount) === -Math.sign(total));
  const rest = against.length ? `, while ${against.length === 1 ? against[0].holding.short_name : `${against.length} others`} went the other way` : "";
  return { id: top.holding.id, name: top.holding.short_name, percent: top.percent, text: `${share > 95 ? "caused nearly all of it" : `caused ${share}% of it`}${rest}.` };
}

const STEPS = [10_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000];
export type Milestone = { title: string; date: string | null; kind: "value" | "time" };

/** Marks reached, latest first, and the next one ahead. */
export function milestones(series: PortfolioPoint[], start: string, today: string): { reached: Milestone[]; next: { target: number; share: number } | null } {
  const reached: Milestone[] = STEPS.flatMap((step) => {
    const point = series.find((item) => item.value >= step);
    return point ? [{ title: `Reached ${compactInr(step)}`, date: point.date, kind: "value" as const }] : [];
  });
  for (const months of [6, 12, 24, 36, 60, 120]) {
    const date = addMonths(start, months);
    if (date <= today) reached.push({ title: months === 6 ? "Six months invested" : months === 12 ? "One year invested" : `${months / 12} years invested`, date, kind: "time" });
  }
  const value = series.at(-1)!.value;
  const target = STEPS.find((step) => step > value);
  return { reached: reached.sort((a, b) => b.date!.localeCompare(a.date!)), next: target ? { target, share: (value / target) * 100 } : null };
}

/** Months in a row, up to now, with money put in. The current month only counts once something is. */
export function streak(holdings: Holding[], today: string): number {
  const months = new Set(holdings.flatMap((holding) => holding.flows.filter((flow) => flow.amount > 0).map((flow) => flow.date.slice(0, 7))));
  const month = (back: number) => addMonths(`${today.slice(0, 7)}-01`, -back).slice(0, 7);
  let back = months.has(month(0)) ? 0 : 1;
  const first = back;
  while (months.has(month(back))) back++;
  return back - first;
}

/** The portfolio a year ago, or the longest whole number of months back it goes. */
export function onThisDay(series: PortfolioPoint[], today: string): { label: string; date: string; value: number; invested: number } | null {
  for (const [months, label] of [[12, "A year ago"], [6, "Six months ago"], [3, "Three months ago"]] as const) {
    const date = addMonths(today, -months);
    if (series[0].date > date) continue;
    const point = series.findLast((item) => item.date <= date)!;
    return daysBetween(point.date, date) < 10 ? { label, ...point } : null;
  }
  return null;
}

