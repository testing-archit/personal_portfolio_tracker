import type { SupabaseClient } from "@supabase/supabase-js";
import { assemble, type Raw } from "@/lib/load";

/** Portfolios other people have chosen to share with this login. */
export async function loadFamily(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc("family_portfolios");
  if (error) console.error("loadFamily:", error.message);
  return Promise.all(((data ?? []) as { id: string; name: string; data: Raw }[]).map(async (member) => {
    const portfolio = await assemble(supabase, member.data);
    const total = (pick: (holding: (typeof portfolio.holdings)[number]) => number) => portfolio.holdings.reduce((sum, holding) => sum + pick(holding), 0);
    return { id: member.id, name: member.name, portfolio, value: total((holding) => holding.currentValue), invested: total((holding) => holding.invested_amount) };
  }));
}
