import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, indiaDate } from "@/lib/dates";
import type { Etf, Fund, PricePoint } from "@/lib/types";

export const NIFTY = "index:NIFTY50";
export type Prices = ReadonlyMap<string, PricePoint[]>;

export const fundInstrument = (fund: Pick<Fund, "scheme_code">) => `mf:${fund.scheme_code}`;
export const etfInstrument = (etf: Pick<Etf, "symbol">) => `etf:${etf.symbol}`;

const INDEXES: Record<string, string> = { [NIFTY]: "^NSEI", "fx:USDINR": "INR=X", "index:GOLD": "GC=F" };
const yahooTicker = (instrument: string) => INDEXES[instrument] ?? `${instrument.slice(4)}.NS`;

async function get(url: string, timeoutMs: number) {
  const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 Folio/1.0" }, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`${new URL(url).host} returned ${response.status}`);
  return response;
}

export const getJson = async (url: string) => (await get(url, 8000)).json() as Promise<unknown>;

/** Outside sources failing must never take the page down; it shows the last known price. */
export async function orElse<T>(what: string, fallback: T, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    console.error(`${what}: ${error instanceof Error ? error.message : "failed"}`);
    return fallback;
  }
}

function merge(...lists: PricePoint[][]): PricePoint[] {
  const byDate = new Map(lists.flat().map((point) => [point.date, point]));
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Full history, but it can run a few days behind. */
async function fromMfapi(code: string): Promise<PricePoint[]> {
  const { data } = (await (await get(`https://api.mfapi.in/mf/${code}`, 8000)).json()) as { data?: { date: string; nav: string }[] };
  return (data ?? [])
    .map((point) => ({ date: point.date.split("-").reverse().join("-"), price: Number(point.nav) }))
    .filter((point) => point.price > 0);
}

// `range=5y` is the longest that still gives daily closes: `max` quietly turns weekly.
async function fromYahoo(instrument: string, range: "5d" | "1y" | "5y"): Promise<PricePoint[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooTicker(instrument))}?range=${range}&interval=1d`;
  const payload = (await (await get(url, range === "5d" ? 4000 : 8000)).json()) as {
    chart?: { result?: { meta?: { regularMarketPrice?: number; regularMarketTime?: number }; timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] };
  };
  const result = payload.chart?.result?.[0];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  const day = (seconds: number) => indiaDate(new Date(seconds * 1000));
  const points = (result?.timestamp ?? []).flatMap((time, i) => (closes[i] ? [{ date: day(time), price: closes[i] }] : []));
  const { regularMarketPrice: price, regularMarketTime: time } = result?.meta ?? {};
  return merge(points, price && time ? [{ date: day(time), price }] : []);
}

// Live prices are kept in memory and refreshed behind the scenes, so a page never waits for an
// outside site when it has any price to show, and visitors never multiply the requests we make.
type Memory<T> = { at: number; value: T | undefined; pending: Promise<T | undefined> | null };
const memory = new Map<string, Memory<unknown>>();

export function remember<T>(key: string, freshFor: number, work: () => Promise<T>): { now: T | undefined; next: Promise<T | undefined> } {
  const entry = (memory.get(key) ?? { at: 0, value: undefined, pending: null }) as Memory<T>;
  memory.set(key, entry);
  if (Date.now() - entry.at > freshFor && !entry.pending) {
    let worked = true;
    entry.pending = orElse<T | undefined>(key, entry.value, () => work().catch((error) => { worked = false; throw error; })).then((value) => {
      // A failure is tried again after 15 seconds at most, however long a good answer keeps.
      Object.assign(entry, { at: worked ? Date.now() : Date.now() - Math.max(0, freshFor - 15_000), value, pending: null });
      return value;
    });
  }
  return { now: entry.value, next: entry.pending ?? Promise.resolve(entry.value) };
}

async function livePrices(instrument: string, hasHistory: boolean): Promise<PricePoint[]> {
  const range = hasHistory ? "5d" : "5y";
  const { now, next } = remember(`Yahoo ${instrument} ${range}`, 60_000, () => fromYahoo(instrument, range));
  // Only a symbol we know nothing about is worth waiting for.
  return now ?? (hasHistory ? [] : ((await next) ?? []));
}

type AmfiRow = { code: number; isins: string[]; name: string; nav: number; date: string };

/** AMFI's list of every scheme with its latest NAV. */
export async function amfiSchemes(): Promise<AmfiRow[]> {
  const body = await (await get("https://portal.amfiindia.com/spages/NAVAll.txt", 12000)).text();
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  return body.split(/\r?\n/).flatMap((line) => {
    // Scheme Code;ISIN Growth;ISIN Reinvestment;Scheme Name;Plan;Option;NAV;Date
    const cells = line.split(";").map((cell) => cell.trim());
    const [day, month, year] = (cells[7] ?? "").split("-");
    const monthNumber = months.indexOf(month?.toLowerCase()) + 1;
    const nav = Number(cells[6]);
    if (!monthNumber || !(nav > 0)) return [];
    return [{ code: Number(cells[0]), isins: [cells[1], cells[2]].filter((isin) => /^INF\w{9}$/.test(isin)), name: [cells[3], cells[4], cells[5]].filter(Boolean).join(" - "), nav, date: `${year}-${String(monthNumber).padStart(2, "0")}-${day.padStart(2, "0")}` }];
  });
}

/**
 * Prices by instrument, oldest first. They come from our own table, which the server refreshes
 * through the evening. Outside sources fill in for a holding added since then, or if that job
 * has stopped. ETFs and the index also get a live price, at most a minute or one visit old.
 */
export async function loadPrices(supabase: SupabaseClient, instruments: string[], since: string | null): Promise<Prices> {
  const wanted = [...new Set(instruments)];
  let query = supabase.from("prices").select("instrument,date,price").in("instrument", wanted).order("date");
  if (since) query = query.gte("date", since);
  const { data, error } = await query;
  if (error) console.error(`prices: ${error.message}`);
  const stored = new Map<string, PricePoint[]>(wanted.map((instrument) => [instrument, []]));
  for (const row of data ?? []) stored.get(row.instrument)?.push({ date: row.date, price: Number(row.price) });

  const tooOld = addDays(indiaDate(), -6);
  const isStale = (instrument: string) => (stored.get(instrument)!.at(-1)?.date ?? "") < tooOld;
  const staleFunds = wanted.filter((instrument) => instrument.startsWith("mf:") && isStale(instrument));
  const latest = staleFunds.length ? orElse("AMFI latest", [], amfiSchemes) : Promise.resolve([]);

  const entries = await Promise.all(wanted.map(async (instrument) => {
    const own = stored.get(instrument)!;
    if (instrument.startsWith("mf:")) {
      if (!staleFunds.includes(instrument)) return [instrument, own] as const;
      const code = instrument.slice(3);
      const [history, schemes] = await Promise.all([orElse(`NAV history ${code}`, [], () => fromMfapi(code)), latest]);
      const today = schemes.find((scheme) => String(scheme.code) === code);
      return [instrument, merge(history, own, today ? [{ date: today.date, price: today.nav }] : [])] as const;
    }
    return [instrument, merge(own, await livePrices(instrument, own.length > 0))] as const;
  }));
  return new Map(entries.map(([instrument, points]) => [instrument, since ? points.filter((point) => point.date >= since) : points]));
}

/** Rupees for a gram of pure gold at the world price, before import duty. */
export async function goldGram(supabase: SupabaseClient): Promise<number | null> {
  const prices = await loadPrices(supabase, ["index:GOLD", "fx:USDINR"], addDays(indiaDate(), -14));
  const [ounce, dollar] = [prices.get("index:GOLD")?.at(-1)?.price, prices.get("fx:USDINR")?.at(-1)?.price];
  return ounce && dollar ? (ounce * dollar) / 31.1034768 : null;
}

export type Quote = { name: string; price: number; change: number; prefix?: string; /** Traded in the last 15 minutes. */ live?: boolean };

/** GIFT Nifty trades in GIFT City until late at night. NSE publishes it with its market status. */
export async function fromNse(): Promise<Quote & { at: number }> {
  const { giftnifty } = (await (await get("https://www.nseindia.com/api/marketStatus", 8000)).json()) as { giftnifty?: { LASTPRICE: number; PERCHANGE: number; TIMESTMP: string } };
  if (!giftnifty || !(Number(giftnifty.LASTPRICE) > 0)) throw new Error("no GIFT Nifty in NSE's reply");
  return { name: "GIFT Nifty", price: Number(giftnifty.LASTPRICE), change: Number(giftnifty.PERCHANGE), at: Date.parse(`${giftnifty.TIMESTMP.replaceAll("-", " ")} GMT+0530`) || Date.now() };
}

/** A year of the Nifty, or nothing when it takes longer than `patience` ms. */
export async function niftyYear(patience: number): Promise<PricePoint[]> {
  const { now, next } = remember("Nifty 1y", 60_000, () => fromYahoo(NIFTY, "1y"));
  return now ?? (await Promise.race([next, new Promise<undefined>((done) => setTimeout(done, patience))])) ?? [];
}
