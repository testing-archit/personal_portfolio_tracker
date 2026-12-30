import { addDays, addMonths, daysBetween, indiaDate } from "@/lib/dates";
import { etfInstrument, fundInstrument, type Prices } from "@/lib/market";
import type { DailyMovement, Etf, Flow, Fund, Holding, Kind, PortfolioPoint, PricePoint, Purchase, Sale, Sold } from "@/lib/types";

/** The last price on or before a date. `points` run oldest first. */
export function priceOn(points: PricePoint[], date: string): number | null {
  let low = 0;
  let high = points.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (points[middle].date <= date) low = middle + 1;
    else high = middle;
  }
  return low ? points[low - 1].price : null;
}

/** Yearly return that accounts for when each amount went in, in percent. */
export function xirr(flows: Flow[], value: number, on: string): number | null {
  const dated = flows.map((flow) => ({ amount: flow.amount, years: daysBetween(flow.date, on) / 365 }));
  if (!dated.length || value < 0 || Math.max(...dated.map((flow) => flow.years)) < 30 / 365) return null;
  const excess = (rate: number) => dated.reduce((sum, flow) => sum + flow.amount * Math.pow(1 + rate, flow.years), 0) - value;
  let low = -0.9999;
  let high = 100;
  if (excess(low) > 0 || excess(high) < 0) return null;
  for (let i = 0; i < 100; i++) {
    const middle = (low + high) / 2;
    if (excess(middle) > 0) high = middle;
    else low = middle;
  }
  return low * 100;
}

/** The first date anything was bought, or three months back when nothing has a date. */
export function portfolioStart(funds: Fund[], etfs: Etf[]) {
  const dates = [...funds, ...etfs].flatMap((row) => row.purchase_date ?? []).sort();
  return dates[0] ?? addDays(indiaDate(), -90);
}

type Group = { type: Kind; instrument: string; code: string; rows: { row: Fund | Etf; date: string | null; amount: number; units: number | null; price: number | null }[] };

const NOTHING = 0.0005; // Units smaller than this are rounding, not a holding.

/** Takes sold units out of the oldest purchases first. Changes `lots` and returns what was sold. */
export function sellOldest(lots: { date: string | null; amount: number; units: number | null }[], sales: Sale[]): Sold[] {
  const sold: Sold[] = [];
  for (const sale of [...sales].sort((a, b) => a.sale_date.localeCompare(b.sale_date))) {
    let left = sale.units;
    for (const lot of lots) {
      if (left <= NOTHING) break;
      if (!lot.units || lot.units <= NOTHING || (lot.date ?? "") > sale.sale_date) continue;
      const units = Math.min(left, lot.units);
      const cost = lot.amount * (units / lot.units);
      sold.push({ saleId: sale.id, boughtOn: lot.date, soldOn: sale.sale_date, units, cost, proceeds: units * sale.price });
      lot.amount -= cost;
      lot.units -= units;
      left -= units;
    }
  }
  return sold;
}

/** Includes holdings that have been sold completely, with no purchases left; see `isOpen`. */
export function buildHoldings(funds: Fund[], etfs: Etf[], prices: Prices, sales: Sale[] = []): Holding[] {
  const groups = new Map<string, Group>();
  const add = (type: Kind, instrument: string, code: string, row: Group["rows"][number]) => {
    const group = groups.get(instrument) ?? { type, instrument, code, rows: [] };
    group.rows.push(row);
    groups.set(instrument, group);
  };
  for (const row of funds) add("mutual_fund", fundInstrument(row), String(row.scheme_code), { row, date: row.purchase_date, amount: row.invested_amount, units: row.units, price: row.purchase_nav });
  for (const row of etfs) add("etf", etfInstrument(row), row.symbol, { row, date: row.purchase_date, amount: row.invested_amount, units: row.quantity, price: row.avg_price });

  return [...groups.values()].map((group) => {
    const history = prices.get(group.instrument) ?? [];
    const latest = history.at(-1) ?? null;
    const all: Purchase[] = group.rows.map(({ row, date, amount, units, price }) => {
      const paid = price ?? (units ? amount / units : (history.find((point) => date !== null && point.date >= date)?.price ?? null));
      const count = units ?? (paid ? amount / paid : null);
      return { id: row.id, date, amount, units: count, price: paid, estimated: units === null, value: 0, original: { amount, units: count } };
    }).sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
    const own = sales.filter((sale) => sale.instrument === group.instrument);
    const sold = sellOldest(all, own);
    const purchases = all.filter((purchase) => purchase.units === null || purchase.units > NOTHING);
    for (const purchase of purchases) purchase.value = latest && purchase.units ? latest.price * purchase.units : purchase.amount;

    const total = (pick: (purchase: Purchase) => number) => purchases.reduce((sum, purchase) => sum + pick(purchase), 0);
    const invested = total((purchase) => purchase.amount);
    const currentValue = total((purchase) => purchase.value);
    const known = purchases.every((purchase) => purchase.units !== null);
    const units = known ? total((purchase) => purchase.units!) : null;
    const dated = all.every((purchase) => purchase.date !== null);
    const firstDate = all.find((purchase) => purchase.date)?.date ?? null;
    const trend = history.filter((point) => !dated || !firstDate || point.date >= firstDate);
    const previous = history.at(-2);
    // Units bought since the price before didn't move with it.
    const moving = previous ? purchases.reduce((sum, purchase) => sum + ((purchase.date ?? "") <= previous.date ? (purchase.units ?? 0) : 0), 0) : 0;
    const flows: Flow[] = [...all.flatMap((purchase) => (purchase.date ? [{ date: purchase.date, amount: purchase.original.amount }] : [])), ...sold.map((item) => ({ date: item.soldOn, amount: -item.proceeds }))];
    const { row } = group.rows[0];
    return {
      id: group.instrument.replace(":", "-"),
      instrument: group.instrument,
      instrumentType: group.type,
      code: group.code,
      name: row.name,
      short_name: row.short_name,
      category: row.category,
      purchases,
      sales: own,
      sold,
      flows,
      firstDate: dated ? firstDate : null,
      invested_amount: invested,
      units,
      averagePrice: units ? invested / units : null,
      price: latest?.price ?? null,
      priceDate: latest?.date ?? null,
      currentValue,
      gain: currentValue - invested,
      gainPercent: invested ? (currentValue / invested - 1) * 100 : 0,
      isEstimated: purchases.some((purchase) => purchase.estimated),
      xirr: dated && latest ? xirr(flows, currentValue, latest.date) : null,
      trend,
      lastMove: latest && previous && units && moving ? { amount: (latest.price - previous.price) * moving, percent: (latest.price / previous.price - 1) * 100, since: previous.date, date: latest.date } : null,
    };
  }).sort((a, b) => b.currentValue - a.currentValue);
}

export const isOpen = (holding: Holding) => holding.purchases.length > 0;

/** Portfolio value and money put in, on every day prices were published. Give it sold holdings too. */
export function getSeries(holdings: Holding[], prices: Prices, start: string): PortfolioPoint[] {
  // Fund days decide the calendar: an ETF trading mid-day, before NAVs are out, isn't a full day.
  const funds = holdings.filter((holding) => holding.instrumentType === "mutual_fund");
  const calendar = [...new Set((funds.length ? funds : holdings).flatMap((holding) => (prices.get(holding.instrument) ?? []).map((point) => point.date)))].filter((date) => date >= start).sort();
  // Sold units count up to the day before they were sold.
  const lots = holdings.flatMap((holding) => {
    const history = prices.get(holding.instrument) ?? [];
    return [
      ...holding.purchases.map((purchase) => ({ from: purchase.date ?? start, to: null as string | null, amount: purchase.amount, units: purchase.units, proceeds: 0, history })),
      ...holding.sold.map((item) => ({ from: item.boughtOn ?? start, to: item.soldOn as string | null, amount: item.cost, units: item.units as number | null, proceeds: item.proceeds, history })),
    ];
  });
  const series = calendar.map((date) => {
    let value = 0;
    let invested = 0;
    let net = 0;
    for (const lot of lots) {
      if (lot.from > date) continue;
      net += lot.amount;
      if (lot.to && lot.to <= date) {
        net -= lot.proceeds;
        continue;
      }
      const price = priceOn(lot.history, date);
      invested += lot.amount;
      value += price && lot.units ? price * lot.units : lot.amount;
    }
    return { date, value, invested, net };
  }).filter((point) => point.invested > 0);
  if (series.length > 1) return series;
  const invested = holdings.reduce((sum, holding) => sum + holding.invested_amount, 0);
  const value = holdings.reduce((sum, holding) => sum + holding.currentValue, 0);
  const today = indiaDate();
  return [{ date: start < today ? start : addDays(today, -1), value: invested, invested, net: invested }, { date: today, value, invested, net: invested }];
}

/** Each day's gain or loss. Money added or taken out that day isn't one. */
export function getDailyMovement(series: PortfolioPoint[]): DailyMovement[] {
  return series.slice(1).map((point, i) => {
    const before = series[i];
    const added = point.net - before.net;
    const amount = point.value - before.value - added;
    const change = (amount / (before.value + Math.max(0, added))) * 100;
    return { date: point.date, amount, change: Math.abs(change) < 0.005 ? 0 : change };
  });
}

/** Percent gained on everything ever put in. `net` is that less what was taken out. */
export const returnOnMoneyIn = (value: number, net: number, putIn: number) => ((value - net) / putIn) * 100;

/** What the same amounts, put into the Nifty 50 on the same days, would be worth. */
export function getNiftyComparison(series: PortfolioPoint[], nifty: PricePoint[]): number[] | null {
  if (!nifty.length || priceOn(nifty, series[0].date) === null) return null;
  let units = 0;
  let net = 0;
  return series.map((point) => {
    const price = priceOn(nifty, point.date)!;
    units += (point.net - net) / price;
    net = point.net;
    return units * price;
  });
}

/** A price's own return over a period ending at its latest point; yearly beyond one year. */
export function periodReturn(points: PricePoint[], months: number): number | null {
  const latest = points.at(-1);
  if (!latest) return null;
  const from = addMonths(latest.date, -months);
  const start = priceOn(points, from);
  // A first price long after the period starts means the history doesn't cover it.
  if (!start || points[0].date > from) return null;
  return (Math.pow(latest.price / start, months > 12 ? 12 / months : 1) - 1) * 100;
}
