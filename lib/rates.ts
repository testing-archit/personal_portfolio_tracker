import type { SupabaseClient } from "@supabase/supabase-js";

/** Yearly consumer price inflation by year, from the World Bank, newest last. Empty when it hasn't been saved. */
export async function loadInflation(supabase: SupabaseClient): Promise<{ year: number; percent: number }[]> {
  const { data } = await supabase.from("fund_details").select("data").eq("key", "rates:inflation").maybeSingle();
  return Object.entries((data?.data ?? {}) as Record<string, number>).map(([year, percent]) => ({ year: Number(year), percent })).sort((a, b) => a.year - b.year);
}
