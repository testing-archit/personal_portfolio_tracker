import { addMonths, daysBetween } from "@/lib/dates";
import { priceOn } from "@/lib/portfolio";
import type { PricePoint } from "@/lib/types";

/** Yearly return for every start date, one a month, held for `years`. */
export function rollingReturns(points: PricePoint[], years: number): { date: string; value: number }[] {
  if (points.length < 2) return [];
  const found = [];
  const last = points.at(-1)!.date;
  for (let month = 0; ; month++) {
    const from = addMonths(points[0].date, month);
    const to = addMonths(from, years * 12);
    if (to > last) break;
    const [then, now] = [priceOn(points, from), priceOn(points, to)];
    if (then && now) found.push({ date: from, value: (Math.pow(now / then, 1 / years) - 1) * 100 });
  }
  return found;
}

export type Fall = { percent: number; from: string; bottom: string; back: string | null; days: number | null };

/** The deepest fall from a high, and how long it took to get back there. */
export function worstFall(points: PricePoint[]): Fall | null {
  if (points.length < 20) return null;
  let peak = points[0];
  let worst: Fall | null = null;
  let start = points[0];
  for (const point of points) {
    if (point.price >= peak.price) {
      if (worst && !worst.back && start === peak) Object.assign(worst, { back: point.date, days: daysBetween(worst.from, point.date) });
      peak = point;
    }
    const percent = (point.price / peak.price - 1) * 100;
    if (percent < (worst?.percent ?? -0.5)) {
      worst = { percent, from: peak.date, bottom: point.date, back: null, days: null };
      start = peak;
    }
  }
  return worst;
}

/** Change between two dates, or null when prices don't reach back that far. */
export function between(points: PricePoint[], from: string, to: string): number | null {
  if (!points.length || points[0].date > from) return null;
  const [then, now] = [priceOn(points, from), priceOn(points, to)];
  return then && now ? (now / then - 1) * 100 : null;
}
