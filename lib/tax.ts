import { addDays, addMonths, daysBetween } from "@/lib/dates";
import type { Holding, Sold } from "@/lib/types";

// Equity: 12.5% on long-term gains above ₹1.25 lakh a year, 20% on short-term ones. Gold ETFs and
// older debt funds: 12.5% long-term with no allowance. The rest is taxed at the person's own slab.
export const ALLOWANCE = 125_000;
const LONG = 12.5;
const SHORT_EQUITY = 20;
const CESS = 1.04;
const DEBT_CHANGE = "2023-04-01";

const EQUITY = new Set(["Large Cap", "Mid Cap", "Small Cap", "Flexi Cap", "Index", "Shares"]);
export type Kind = "equity" | "gold" | "debt" | "unsure";

export function taxKind(category: string): Kind {
  if (EQUITY.has(category)) return "equity";
  return category === "Gold ETF" ? "gold" : category === "Debt" ? "debt" : "unsure";
}

/** The first day a purchase counts as long-term, or null when it never does. */
export function longTermFrom(holding: Pick<Holding, "category" | "instrumentType">, boughtOn: string): string | null {
  const kind = taxKind(holding.category);
  if (kind === "debt" && boughtOn >= DEBT_CHANGE) return null;
  const months = kind === "equity" || (kind === "gold" && holding.instrumentType === "etf") ? 12 : 24;
  return addDays(addMonths(boughtOn, months), 1);
}

export type Gain = { holding: Holding; boughtOn: string | null; soldOn: string; units: number; cost: number; proceeds: number; gain: number; long: boolean };

export function toGain(holding: Holding, sold: Omit<Sold, "saleId">): Gain {
  const from = sold.boughtOn ? longTermFrom(holding, sold.boughtOn) : null;
  return { holding, boughtOn: sold.boughtOn, soldOn: sold.soldOn, units: sold.units, cost: sold.cost, proceeds: sold.proceeds, gain: sold.proceeds - sold.cost, long: from !== null && sold.soldOn >= from };
}

/** India's tax year runs from April to March. `year` is the one it starts in. */
export const taxYear = (date: string) => Number(date.slice(0, 4)) - (date.slice(5, 7) < "04" ? 1 : 0);
export const taxYearName = (year: number) => `${year}-${String((year + 1) % 100).padStart(2, "0")}`;

export type Bill = { tax: number; equityLong: number; equityShort: number; otherLong: number; slab: number; allowanceUsed: number; allowanceLeft: number };

/** Tax on a year's gains. Losses are set off as the rules allow: short-term against anything, long-term against long-term. */
export function bill(gains: Gain[], slabRate: number): Bill {
  const sum = (pick: (gain: Gain) => boolean) => gains.filter(pick).reduce((total, gain) => total + gain.gain, 0);
  let equityLong = sum((g) => taxKind(g.holding.category) === "equity" && g.long);
  let equityShort = sum((g) => taxKind(g.holding.category) === "equity" && !g.long);
  let otherLong = sum((g) => taxKind(g.holding.category) !== "equity" && g.long);
  let slab = sum((g) => taxKind(g.holding.category) !== "equity" && !g.long);
  const totals = { equityLong, equityShort, otherLong, slab };
  const offset = (loss: number, gain: number) => { const used = Math.min(-Math.min(loss, 0), Math.max(gain, 0)); return [loss + used, gain - used]; };
  [slab, equityShort] = offset(slab, equityShort);
  [equityShort, slab] = offset(equityShort, slab);
  [equityShort, otherLong] = offset(equityShort, otherLong);
  [equityShort, equityLong] = offset(equityShort, equityLong);
  [slab, otherLong] = offset(slab, otherLong);
  [slab, equityLong] = offset(slab, equityLong);
  [equityLong, otherLong] = offset(equityLong, otherLong);
  [otherLong, equityLong] = offset(otherLong, equityLong);
  const allowanceUsed = Math.min(ALLOWANCE, Math.max(0, equityLong));
  const due = Math.max(0, equityLong - ALLOWANCE) * LONG + Math.max(0, otherLong) * LONG + Math.max(0, equityShort) * SHORT_EQUITY + Math.max(0, slab) * slabRate;
  return { ...totals, tax: (due / 100) * CESS, allowanceUsed, allowanceLeft: ALLOWANCE - allowanceUsed };
}

export const SALE_KINDS = { equity: ["Flexi Cap", "mutual_fund"], debt: ["Debt", "mutual_fund"], goldEtf: ["Gold ETF", "etf"], goldFund: ["Gold ETF", "mutual_fund"] } as const;
export type SaleKind = keyof typeof SALE_KINDS;

/** What one sale adds to the year's tax, for the public calculator. `used` is long-term equity gain already made this year. */
export function saleTax({ kind, boughtOn, soldOn, cost, proceeds, used, slab }: { kind: SaleKind; boughtOn: string; soldOn: string; cost: number; proceeds: number; used: number; slab: number }) {
  const [category, instrumentType] = SALE_KINDS[kind];
  const holding = { category, instrumentType } as Holding;
  const sale = toGain(holding, { boughtOn, soldOn, units: 1, cost, proceeds });
  const before: Gain = { holding: { category: "Flexi Cap", instrumentType: "mutual_fund" } as Holding, boughtOn: null, soldOn, units: 1, cost: 0, proceeds: used, gain: used, long: true };
  const covered = kind === "equity" && sale.long ? Math.min(Math.max(0, sale.gain), Math.max(0, ALLOWANCE - used)) : 0;
  return { gain: sale.gain, long: sale.long, longFrom: longTermFrom(holding, boughtOn), covered, tax: Math.max(0, bill([before, sale], slab).tax - bill([before], slab).tax), rate: sale.long ? LONG : kind === "equity" ? SHORT_EQUITY : slab };
}

/** Exit loads read "1%, if redeemed within 180 days." Null when there is none or it's worded some other way. */
export function exitLoad(text: string | null | undefined): { percent: number; days: number; /** Share of the units that can leave without a charge. */ free: number } | null {
  // The charge is the last percentage before "within": an earlier one can be the part that's let off.
  const match = text?.match(/(\d+(?:\.\d+)?)\s*%[^%]*?within\s+(\d+)\s*(day|month|year)/i);
  if (!match) return null;
  const days = Math.ceil(Number(match[2]) * { day: 1, month: 30.44, year: 365 }[match[3].toLowerCase() as "day" | "month" | "year"]);
  return { percent: Number(match[1]), days, free: Number(text!.match(/(?:in excess of|more than|over|beyond)\s+(\d+(?:\.\d+)?)\s*%/i)?.[1] ?? 0) };
}

export type Lot = Gain & { id: string; estimated: boolean; longFrom: string | null; daysLeft: number | null; load: number; loadUntil: string | null };

/** Every purchase still held, as if it were sold today. */
export function lotsToday(holdings: Holding[], loads: Map<string, string | null>, today: string): Lot[] {
  return holdings.flatMap((holding) => {
    const rule = exitLoad(loads.get(holding.instrument));
    return holding.purchases.flatMap((purchase): Lot[] => {
      if (!purchase.units) return [];
      const longFrom = purchase.date ? longTermFrom(holding, purchase.date) : null;
      const loadUntil = rule && purchase.date ? addDays(purchase.date, rule.days) : null;
      const load = loadUntil && loadUntil >= today ? (purchase.value * (1 - rule!.free / 100) * rule!.percent) / 100 : 0;
      return [{ ...toGain(holding, { boughtOn: purchase.date, soldOn: today, units: purchase.units, cost: purchase.amount, proceeds: purchase.value - load }), id: purchase.id, estimated: purchase.estimated, longFrom, daysLeft: longFrom && longFrom > today ? daysBetween(today, longFrom) : null, load, loadUntil: load ? loadUntil : null }];
    });
  });
}
