import { getJson } from "@/lib/market";

export type Quoted = { price: number; change: number; time: number };
type CnbcQuote = { symbol?: string; last?: string; change_pct?: string; last_time?: string; previous_day_closing?: string };

/** CNBC's names, nearest contract first: which month counts as "the" price differs between sources. */
const CNBC: Record<string, string[]> = { "BZ=F": ["@LCO.1", "@LCO.2"], "CL=F": ["@CL.1", "@CL.2"], "GC=F": ["@GC.1", "@GC.2"], "SI=F": ["@SI.1", "@SI.2"], "DX-Y.NYB": [".DXY"] };
const NINJAS: Record<string, string> = { "BZ=F": "brent_crude_oil", "CL=F": "crude_oil", "GC=F": "gold", "SI=F": "silver" };

const number = (text?: string) => Number((text ?? "").replace(/[,%+]/g, "").replace("UNCH", "0") || NaN);

/** Prices from CNBC. Where the other source's last close is known, only the contract with the same close is used, so the price can't jump between months. Where only its price is known, the contract trading within 1% of it is. */
export function readCnbc(reply: unknown, closes: Map<string, number>, prices = new Map<string, number>()): Map<string, Quoted> {
  const quotes = (reply as { FormattedQuoteResult?: { FormattedQuote?: CnbcQuote[] } }).FormattedQuoteResult?.FormattedQuote ?? [];
  const found = new Map<string, Quoted>();
  for (const [id, symbols] of Object.entries(CNBC)) {
    const [close, other] = [closes.get(id), prices.get(id)];
    for (const symbol of symbols) {
      const quote = quotes.find((item) => item.symbol === symbol);
      const [price, change, before] = [number(quote?.last), number(quote?.change_pct), number(quote?.previous_day_closing)];
      const time = Date.parse((quote?.last_time ?? "").replace(/([+-]\d\d)(\d\d)$/, "$1:$2"));
      if (!(price > 0) || !Number.isFinite(change) || !time) continue;
      if (close ? !(Math.abs(before / close - 1) < 0.002) : other && !(Math.abs(price / other - 1) < 0.01)) continue;
      found.set(id, { price, change, time });
      break;
    }
  }
  return found;
}

let known: { at: number; reply: unknown } | null = null;
/** Crude, metals and the dollar index, about 10 minutes behind the exchange. Asked twice a minute at most. */
export async function fromCnbc(closes: Map<string, number>, prices: Map<string, number>) {
  if (!known || Date.now() - known.at > 30_000) known = { at: Date.now(), reply: await getJson(`https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=${encodeURIComponent(Object.values(CNBC).flat().join("|"))}&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json`) };
  return readCnbc(known.reply, closes, prices);
}

const asked = new Map<string, number>();
/**
 * The last daily close from API Ninjas, for when neither live source has a price. The free plan has
 * 3,000 calls a month and one price per call: once in 6 hours for each of four is at most 500.
 */
export async function fromNinjas(ids: string[]): Promise<Map<string, Quoted>> {
  const key = process.env.NINJAS_API_KEY;
  const due = key ? ids.filter((id) => NINJAS[id] && Date.now() - (asked.get(id) ?? 0) > 21_600_000) : [];
  const found = new Map<string, Quoted>();
  await Promise.all(due.map(async (id) => {
    asked.set(id, Date.now());
    try {
      const response = await fetch(`https://api.api-ninjas.com/v1/commodityprice?name=${NINJAS[id]}`, { headers: { "X-Api-Key": key! }, signal: AbortSignal.timeout(8000), cache: "no-store" });
      const { price, change_24h_percent: change, updated } = (await response.json()) as { price?: number; change_24h_percent?: number; updated?: number };
      if (response.ok && price && updated) found.set(id, { price, change: change ?? 0, time: updated * 1000 });
      else console.error(`API Ninjas: ${response.status}`);
    } catch (error) { console.error("API Ninjas:", error instanceof Error ? error.name : "failed"); }
  }));
  return found;
}

const OIL: Record<string, string> = { BRENT_CRUDE_USD: "BZ=F", WTI_USD: "CL=F" };
let oilAsked = 0;
/** Both crudes from OilPriceAPI in one request. The free plan allows 50 a day, so once in 30 minutes. A day old once its trial ends in January 2027. */
export async function fromOilPrice(): Promise<Map<string, Quoted>> {
  const key = process.env.OILPRICE_API_KEY;
  const found = new Map<string, Quoted>();
  if (!key || Date.now() - oilAsked < 1_800_000) return found;
  oilAsked = Date.now();
  try {
    const response = await fetch(`https://api.oilpriceapi.com/v1/prices/latest?by_code=${Object.keys(OIL).join(",")}`, { headers: { Authorization: `Token ${key}` }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    const { data } = (await response.json()) as { data?: { prices?: { code: string; price: number; observed_at: string; changes?: { "24h"?: { percent?: number } } }[] } };
    for (const item of data?.prices ?? []) if (OIL[item.code]) found.set(OIL[item.code], { price: item.price, change: item.changes?.["24h"]?.percent ?? 0, time: Date.parse(item.observed_at) });
  } catch (error) { console.error("OilPriceAPI:", error instanceof Error ? error.message : "failed"); }
  return found;
}

export const BACKED = Object.keys(NINJAS);
