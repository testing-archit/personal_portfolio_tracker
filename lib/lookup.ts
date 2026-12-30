import type { SupabaseClient } from "@supabase/supabase-js";
import type { FundFacts } from "@/lib/details";
import type { Inside } from "@/lib/inside";
import { getJson, orElse, remember } from "@/lib/market";

export type Known = { name: string; fee: number | null; exitLoad: string | null; benchmark: string | null; inside: Inside | null };
type Scheme = { isin?: string; expense_ratio?: string | number; exit_load?: string; benchmark_name?: string; holdings?: { company_name?: string; sector_name?: string; nature_name?: string; corpus_per?: number; portfolio_date?: string }[] };

/** Name, fee and contents of any fund. Funds somebody holds are already saved; others are looked up. */
export async function lookUp(supabase: SupabaseClient, code: string): Promise<Known | null> {
  const [{ data: rows }, meta] = await Promise.all([
    supabase.from("fund_details").select("key,data").in("key", [`mf:${code}`, `inside:${code}`]),
    remember(`scheme ${code}`, 86_400_000, async () => ((await getJson(`https://api.mfapi.in/mf/${code}/latest`)) as { meta: { scheme_name: string; isin_growth?: string; isin_div_reinvestment?: string } }).meta),
  ].map((item) => ("next" in item ? item.next : item)) as [Promise<{ data: { key: string; data: unknown }[] | null }>, Promise<{ scheme_name: string; isin_growth?: string; isin_div_reinvestment?: string } | undefined>]);
  const facts = rows?.find((row) => row.key === `mf:${code}`)?.data as FundFacts | undefined;
  const inside = rows?.find((row) => row.key === `inside:${code}`)?.data as Inside | undefined;
  if (facts?.source && inside) return { name: meta?.scheme_name ?? facts.source, fee: facts.fee, exitLoad: facts.exitLoad ?? null, benchmark: facts.benchmark ?? null, inside };

  if (!meta?.scheme_name) return null;
  const { next } = remember(`contents ${code}`, 86_400_000, async () => {
    const words = meta.scheme_name.replace(/\s*-?\s*(direct|growth|plan|option|fund).*$/i, "");
    const found = (await getJson(`https://groww.in/v1/api/search/v3/query/global/st_p_query?query=${encodeURIComponent(words)}&page=0&size=6&web=true`)) as { data: { content: { entity_type: string; id: string }[] } };
    for (const item of found.data.content) {
      if (item.entity_type !== "Scheme" || !/^[a-z0-9-]+$/.test(item.id)) continue;
      const scheme = (await getJson(`https://groww.in/v1/api/data/mf/web/v4/scheme/search/${item.id}`)) as Scheme;
      // Names only narrow it down. The ISIN decides, so one fund never shows another's facts.
      if (scheme.isin && [meta.isin_growth, meta.isin_div_reinvestment].includes(scheme.isin)) return scheme;
    }
    return null;
  });
  const scheme = await orElse("lookUp", undefined, () => next);
  const shares = (scheme?.holdings ?? []).flatMap((share) => (share.company_name && share.corpus_per ? [{ name: share.company_name, sector: share.sector_name || "Other", kind: share.nature_name ?? "", percent: share.corpus_per }] : []));
  return { name: meta.scheme_name, fee: Number(scheme?.expense_ratio) || facts?.fee || null, exitLoad: scheme?.exit_load || null, benchmark: scheme?.benchmark_name || null, inside: shares.length ? { date: null, shares } : null };
}
