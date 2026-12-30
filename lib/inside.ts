import type { SupabaseClient } from "@supabase/supabase-js";
import type { FundFacts } from "@/lib/details";
import type { Holding } from "@/lib/types";

export type Inside = { date: string | null; shares: { name: string; sector: string; kind: string; percent: number }[] };

/** The shares inside each held fund, saved by deploy/prices.py. */
export async function loadInside(supabase: SupabaseClient, holdings: Holding[]): Promise<Map<string, Inside>> {
  const funds = holdings.filter((holding) => holding.instrumentType === "mutual_fund");
  if (!funds.length) return new Map();
  const { data, error } = await supabase.from("fund_details").select("key,data").in("key", funds.map((fund) => `inside:${fund.code}`));
  if (error) console.error("loadInside:", error.message);
  return new Map((data ?? []).map((row) => [`mf:${row.key.slice(7)}`, row.data as Inside]));
}

/** Company names differ in small ways between funds. */
const plain = (name: string) => name.toLowerCase().replace(/\(.*?\)/g, " ").replace(/\b(ltd|limited|the|co|company|corporation|corp|inc|india)\b\.?/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const isShare = (share: Inside["shares"][number]) => /^eq/i.test(share.kind);

export type Overlap = { a: string; b: string; percent: number; common: { name: string; a: number; b: number }[] };

/** How much of two funds is the same: for each shared company, the smaller of the two shares. */
export function overlap(a: Inside, b: Inside): Pick<Overlap, "percent" | "common"> {
  const other = new Map(b.shares.filter(isShare).map((share) => [plain(share.name), share.percent]));
  const common = a.shares.filter(isShare).flatMap((share) => { const match = other.get(plain(share.name)); return match ? [{ name: share.name, a: share.percent, b: match }] : []; }).sort((x, y) => Math.min(y.a, y.b) - Math.min(x.a, x.b));
  return { percent: common.reduce((sum, share) => sum + Math.min(share.a, share.b), 0), common };
}

export function overlaps(holdings: Holding[], inside: Map<string, Inside>): Overlap[] {
  const known = holdings.filter((holding) => inside.get(holding.instrument)?.shares.some(isShare));
  return known.flatMap((a, i) => known.slice(i + 1).map((b) => ({ a: a.short_name, b: b.short_name, ...overlap(inside.get(a.instrument)!, inside.get(b.instrument)!) }))).sort((x, y) => y.percent - x.percent);
}

export type Slice = { name: string; amount: number; percent: number; funds: string[] };

/** What the money is really in, once every fund is opened up. `covered` is the share of the portfolio that could be. */
export function lookThrough(holdings: Holding[], inside: Map<string, Inside>): { companies: Slice[]; sectors: Slice[]; covered: number } {
  const total = holdings.reduce((sum, holding) => sum + holding.currentValue, 0);
  const companies = new Map<string, Slice>();
  const sectors = new Map<string, Slice>();
  let covered = 0;
  const add = (map: Map<string, Slice>, key: string, name: string, amount: number, fund: string) => {
    const slice = map.get(key) ?? { name, amount: 0, percent: 0, funds: [] };
    slice.amount += amount;
    slice.percent = (slice.amount / total) * 100;
    if (!slice.funds.includes(fund)) slice.funds.push(fund);
    map.set(key, slice);
  };
  for (const holding of holdings) {
    if (holding.category === "Shares") {
      covered += holding.currentValue;
      add(companies, plain(holding.name), holding.short_name, holding.currentValue, "Held directly");
      continue;
    }
    if (holding.category === "Gold ETF") {
      covered += holding.currentValue;
      add(sectors, "gold", "Gold", holding.currentValue, holding.short_name);
      continue;
    }
    const data = inside.get(holding.instrument);
    if (!data) continue;
    covered += holding.currentValue;
    for (const share of data.shares) {
      const amount = (holding.currentValue * share.percent) / 100;
      if (isShare(share)) {
        add(companies, plain(share.name), share.name, amount, holding.short_name);
        add(sectors, share.sector.toLowerCase(), share.sector, amount, holding.short_name);
      } else add(sectors, "cash", "Cash and bonds", amount, holding.short_name);
    }
  }
  const sorted = (map: Map<string, Slice>) => [...map.values()].sort((a, b) => b.amount - a.amount);
  return { companies: sorted(companies), sectors: sorted(sectors), covered: total ? (covered / total) * 100 : 0 };
}

export type Check = { title: string; good: boolean; text: string };

/** Plain checks with the reason for each, instead of a score nobody can question. */
export function healthCheck(holdings: Holding[], facts: Map<string, FundFacts>, pairs: Overlap[], look: ReturnType<typeof lookThrough>): Check[] {
  const total = holdings.reduce((sum, holding) => sum + holding.currentValue, 0);
  const largest = holdings.reduce((a, b) => (b.currentValue > a.currentValue ? b : a));
  const part = (largest.currentValue / total) * 100;
  const fees = holdings.flatMap((holding) => { const fee = facts.get(holding.instrument)?.fee; return fee ? [{ holding, fee }] : []; });
  const feeBase = fees.reduce((sum, item) => sum + item.holding.currentValue, 0);
  const fee = fees.reduce((sum, item) => sum + item.fee * item.holding.currentValue, 0) / (feeBase || 1);
  const swingy = holdings.filter((holding) => ["Small Cap", "Mid Cap"].includes(holding.category)).reduce((sum, holding) => sum + holding.currentValue, 0) / total * 100;
  const steady = holdings.filter((holding) => ["Debt", "Gold ETF", "Hybrid"].includes(holding.category)).reduce((sum, holding) => sum + holding.currentValue, 0) / total * 100;
  const alike = pairs.filter((pair) => pair.percent >= 40);
  const top = look.companies[0];
  const checks: Check[] = [
    { title: "Spread between holdings", good: part <= 40, text: `${largest.short_name} is ${part.toFixed(0)}% of your money.${part > 40 ? " A bad spell there would show in the whole portfolio." : " No single holding decides everything."}` },
    { title: "Something steadier", good: steady >= 10, text: steady >= 10 ? `${steady.toFixed(0)}% is in gold, debt or hybrid funds, which often move differently from shares.` : `Only ${steady.toFixed(0)}% is in gold, debt or hybrid funds, so a share market fall would hit nearly all of it.` },
    { title: "Mid and small companies", good: swingy <= 50, text: `${swingy.toFixed(0)}% is in mid and small cap funds.${swingy > 50 ? " These have the deepest falls, so this suits money you won't need for many years." : " That keeps the wildest swings to part of your money."}` },
  ];
  if (pairs.length) checks.push({ title: "Funds that differ", good: !alike.length, text: alike.length ? `${alike[0].a} and ${alike[0].b} are ${alike[0].percent.toFixed(0)}% the same shares.` : `Your two most similar funds share ${pairs[0].percent.toFixed(0)}% of what they hold.` });
  if (top) checks.push({ title: "Single companies", good: top.percent <= 10, text: `${top.name} is your largest company, at ${top.percent.toFixed(1)}% across everything you hold.` });
  if (fees.length) checks.push({ title: "Fees", good: fee <= 1, text: `You pay about ${fee.toFixed(2)}% a year on average.${fee > 1 ? " Low-cost index funds charge around 0.2%." : ""}` });
  return checks;
}
