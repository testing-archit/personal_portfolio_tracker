import type { SupabaseClient } from "@supabase/supabase-js";

export type FundFacts = {
  source: string; category: string; house: string | null; managers: string[]; fee: number | null; feeDate: string | null; sizeCrore: number | null;
  risk: string | null; objective: string | null; started: string | null; minSip: number | null; minLump: number | null; lockInDays: number | null;
  exitLoad?: string | null; benchmark?: string | null; benchmarkCode?: string | null;
};
export type Years = "1" | "3" | "5";
export type Peers = { date: string | null; funds: ({ code: string; name: string } & Record<Years, number | null>)[] };

// These hold funds with nothing in common, so a rank among them would mean nothing.
const MIXED = new Set(["Index Funds", "Index Funds - Fixed Income", "Fund of Funds", "Sectoral/Thematic", "Other Bond"]);

/** Facts saved by deploy/prices.py. Either part can be missing, and the page works without them. */
export async function loadDetails(supabase: SupabaseClient, instrument: string): Promise<{ facts: FundFacts | null; peers: Peers | null }> {
  const read = async (key: string) => {
    const { data, error } = await supabase.from("fund_details").select("data").eq("key", key).maybeSingle();
    if (error) console.error("loadDetails:", error.message);
    return data?.data;
  };
  const facts = (await read(instrument)) as FundFacts | undefined;
  if (!facts?.source) return { facts: null, peers: null };
  return { facts, peers: MIXED.has(facts.category) ? null : (((await read(`category:${facts.category}`)) as Peers | undefined) ?? null) };
}

/** Facts for several holdings at once. */
export async function loadFacts(supabase: SupabaseClient, instruments: string[]): Promise<Map<string, FundFacts>> {
  const { data, error } = await supabase.from("fund_details").select("key,data").in("key", instruments);
  if (error) console.error("loadFacts:", error.message);
  return new Map((data ?? []).filter((row) => row.data?.source).map((row) => [row.key, row.data as FundFacts]));
}

/** Where one fund stands over a period, or null when it's too young or there's nobody to compare with. */
export function standing(peers: Peers, code: string, years: Years) {
  const funds = peers.funds.flatMap((fund) => (fund[years] === null ? [] : [{ code: fund.code, name: fund.name, value: fund[years] }])).sort((a, b) => b.value - a.value);
  const place = funds.findIndex((fund) => fund.code === code);
  if (place < 0 || funds.length < 5) return null;
  return { funds, own: funds[place], rank: funds.filter((fund) => fund.value > funds[place].value).length + 1, average: funds.reduce((sum, fund) => sum + fund.value, 0) / funds.length };
}
