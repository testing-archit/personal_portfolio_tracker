import { amfiSchemes, getJson, remember } from "@/lib/market";

export type SchemeMatch = { code: number; name: string };
type Scheme = SchemeMatch & { isins?: string[] };

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Schemes with every word typed, growth plans first: payout options are rarely what people hold. */
export function pickSchemes(schemes: Scheme[], query: string): SchemeMatch[] {
  const words = squash(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  const rank = (name: string) => (/idcw|dividend|bonus|payout|reinvest/i.test(name) ? 4 : 0) + (/growth/i.test(name) ? 0 : 2) + (/direct/i.test(name) ? 0 : 1);
  return schemes
    // "smallcap" should find "Small Cap", and the other way round.
    .filter(({ name }) => { const plain = squash(name); const joined = plain.replaceAll(" ", ""); return words.every((word) => plain.includes(word)) || joined.includes(words.join("")); })
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.length - b.name.length)
    .slice(0, 12)
    .map(({ code, name }) => ({ code, name }));
}

/** Finds funds by name in AMFI's own list, kept for six hours. */
export async function searchFunds(query: string): Promise<SchemeMatch[]> {
  const { now, next } = remember("AMFI list", 21_600_000, amfiSchemes);
  const schemes = now ?? (await next);
  if (schemes?.length) return pickSchemes(schemes, query);
  const found = (await getJson(`https://api.mfapi.in/mf/search?q=${encodeURIComponent(query)}`)) as { schemeCode: number; schemeName: string }[];
  return pickSchemes(found.map((item) => ({ code: item.schemeCode, name: item.schemeName })), query);
}
