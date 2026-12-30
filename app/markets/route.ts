import { loadMarkets } from "@/lib/market";

export const dynamic = "force-dynamic";

/** Public market quotes for the live ticker; nothing here is about anyone's portfolio. */
export async function GET() {
  const { quotes } = await loadMarkets();
  return Response.json(quotes, { headers: { "cache-control": "no-store" } });
}
