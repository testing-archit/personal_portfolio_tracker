import type { StatementFund } from "@/app/actions";
import { guessCategory, shortName } from "@/lib/fund-names";
import { amfiSchemes } from "@/lib/market";
import type { Fund, Sale } from "@/lib/types";

type Label = Pick<Fund, "scheme_code" | "name" | "short_name" | "category"> & Partial<Pick<Fund, "invested_amount" | "purchase_date" | "units" | "purchase_nav">>;

/** What a person has recorded since the statement ended. An older statement says nothing about it, so it stays. */
export function addedSince(codes: Set<number>, own: Label[], sales: Sale[], until: string | null) {
  if (!until) return { purchases: [], sold: [] };
  return {
    purchases: own.flatMap(({ scheme_code, name, short_name, category, invested_amount, purchase_date, units, purchase_nav }) => (codes.has(scheme_code) && purchase_date && purchase_date > until ? [{ scheme_code, name, short_name, category, invested_amount, purchase_date, units, purchase_nav }] : [])),
    sold: sales.flatMap(({ instrument, sale_date, units, price }) => (codes.has(Number(instrument.slice(3))) && instrument.startsWith("mf:") && sale_date > until ? [{ instrument, sale_date, units, price }] : [])),
  };
}

/** Turns a statement's funds into rows to save, or says why it can't. `own` keeps names people have already chosen. */
export async function matchStatement(funds: StatementFund[], own: Label[]) {
  let schemes;
  try {
    schemes = await amfiSchemes();
  } catch (error) {
    console.error("matchStatement: AMFI list", error instanceof Error ? error.message : "");
    return { problem: "The AMFI fund list isn't answering, so nothing was changed. Try again in a few minutes." };
  }
  const byIsin = new Map(schemes.flatMap((scheme) => scheme.isins.map((isin) => [isin, scheme] as const)));
  const missing = funds.find((fund) => !byIsin.has(fund.isin));
  if (missing) return { problem: `Nothing was changed: AMFI doesn't list ${missing.name}. Leave it out and import again.` };
  const purchases = funds.flatMap((fund) => {
    const scheme = byIsin.get(fund.isin)!;
    const label = own.find((row) => row.scheme_code === scheme.code) ?? { name: scheme.name.slice(0, 180), short_name: shortName(scheme.name), category: guessCategory(scheme.name) };
    return fund.purchases.map((purchase) => ({ scheme_code: scheme.code, name: label.name, short_name: label.short_name, category: label.category, invested_amount: Math.round(purchase.amount * 100) / 100, purchase_date: purchase.date, units: purchase.units, purchase_nav: Math.round((purchase.amount / purchase.units) * 10000) / 10000 }));
  });
  const sold = funds.flatMap((fund) => fund.sales.map((sale) => ({ instrument: `mf:${byIsin.get(fund.isin)!.code}`, sale_date: sale.date, units: sale.units, price: sale.price })));
  return { purchases, sold };
}
