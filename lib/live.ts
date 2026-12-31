import { BACKED, fromCnbc, fromNinjas, fromOilPrice } from "@/lib/commodities";
import { fromNse, getJson, niftyYear, type Quote } from "@/lib/market";
import { isCurrent, tickerSlug } from "@/lib/tickers";
import type { PricePoint } from "@/lib/types";

export type Tick = { id: string; name: string; group: string; prefix: string; price: number; change: number; /** When this price was traded, in ms. */ time: number; line: number[]; /** The line is the past month, not today. */ month?: boolean };

const LISTED: [id: string, name: string, group: string, prefix?: string][] = [
  ["^NSEI", "Nifty 50", "India"], ["GIFT", "GIFT Nifty", "India"], ["^BSESN", "Sensex", "India"], ["^NSEBANK", "Bank Nifty", "India"], ["^CNXIT", "Nifty IT", "India"], ["^INDIAVIX", "India VIX", "India"],
  ["BZ=F", "Brent crude", "Commodities and currencies", "$"], ["CL=F", "US crude", "Commodities and currencies", "$"], ["GC=F", "Gold, an ounce", "Commodities and currencies", "$"], ["SI=F", "Silver, an ounce", "Commodities and currencies", "$"], ["DX-Y.NYB", "Dollar index", "Commodities and currencies"], ["INR=X", "US dollar", "Commodities and currencies", "₹"], ["EURINR=X", "Euro", "Commodities and currencies", "₹"], ["BTC-USD", "Bitcoin", "Commodities and currencies", "$"],
  ["^GSPC", "S&P 500", "World"], ["^IXIC", "Nasdaq", "World"], ["^DJI", "Dow Jones", "World"], ["^N225", "Nikkei 225", "World"], ["^HSI", "Hang Seng", "World"],
];
export const tickerFor = (slug: string) => { const found = LISTED.find((item) => tickerSlug(item[1]) === slug); return found ? { id: found[0], name: found[1], prefix: found[3] ?? "" } : null; };
const YAHOO = LISTED.map(([id]) => id).filter((id) => id !== "GIFT");

type Listener = (ticks: Tick[]) => void;
type Feed = { ticks: Map<string, Tick>; listeners: Set<Listener>; changed: Set<string>; socket: WebSocket | null; timers: ReturnType<typeof setInterval>[]; stopping: ReturnType<typeof setTimeout> | null; at: number; loading: Promise<void> | null };
// One feed for the whole server, however many people are watching.
const feed: Feed = ((globalThis as { liveFeed?: Feed }).liveFeed ??= { ticks: new Map(), listeners: new Set(), changed: new Set(), socket: null, timers: [], stopping: null, at: 0, loading: null });

export const snapshot = () => LISTED.flatMap(([id]) => feed.ticks.get(id) ?? []);

function put(id: string, next: { price: number; change: number; time: number; line?: number[]; month?: boolean }) {
  const about = LISTED.find((item) => item[0] === id);
  const now = feed.ticks.get(id);
  if (!about || !(next.price > 0) || !Number.isFinite(next.change) || (now && next.time < now.time)) return;
  if (now && now.price === next.price && now.time === next.time && !next.line) return;
  const line = next.line ?? (now ? [...now.line.slice(0, -1), next.price] : [next.price]);
  if (now?.price !== next.price || now.time !== next.time) feed.changed.add(id);
  feed.ticks.set(id, { id, name: about[1], group: about[2], prefix: about[3] ?? "", price: next.price, change: next.change, time: next.time, line, month: next.month ?? now?.month });
}

/** Gives a price its line for today when the feed has only just started; Yahoo's come with one, GIFT Nifty's doesn't. */
export function drawFrom(id: string, saved: number[]) {
  const tick = feed.ticks.get(id);
  if (tick && saved.length > tick.line.length) feed.ticks.set(id, { ...tick, line: [...thin(saved), tick.price] });
}

type Spark = Record<string, { timestamp?: number[] | null; close?: (number | null)[] | null; fulldayPrice?: number | null; /** Empty for futures at times. */ fulldayChangePercent?: number | null }>;
type Chart = { chart: { result: { meta: { regularMarketPrice: number; regularMarketTime: number }; indicators: { quote: { close?: (number | null)[] }[] } }[] } };

const thin = (points: number[]) => { const step = Math.max(1, Math.ceil(points.length / 60)); return points.filter((_, i) => (points.length - 1 - i) % step === 0); };

/** Futures have no line for today, so theirs is the past month. Asked once a minute. */
const slow = new Map<string, { at: number; time: number; line: number[] }>();
async function fromChart(id: string) {
  const known = slow.get(id);
  if (known && Date.now() - known.at < 60_000) return known;
  const { meta, indicators } = ((await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(id)}?range=1mo&interval=1d`)) as Chart).chart.result[0];
  const line = (indicators.quote[0]?.close ?? []).flatMap((price) => price ?? []);
  const found = { at: Date.now(), time: meta.regularMarketTime * 1000, line: thin([...line, meta.regularMarketPrice]) };
  slow.set(id, found);
  return found;
}

let heard = Date.now();

/** Every price in one request, with today's line. */
async function readAll() {
  const [spark, gift] = await Promise.allSettled([
    getJson(`https://query1.finance.yahoo.com/v8/finance/spark?range=1d&interval=1m&symbols=${encodeURIComponent(YAHOO.join(","))}`) as Promise<Spark>,
    fromNse(),
  ]);
  if (spark.status === "fulfilled") {
    await Promise.all(YAHOO.map(async (id) => {
      // The exchange's own change for the day: working it out from old closes goes wrong when one is missing.
      const { timestamp, close, fulldayPrice: price, fulldayChangePercent: change } = spark.value[id] ?? {};
      if (!price || change == null) return;
      const points = (close ?? []).flatMap((value, i) => (value && timestamp?.[i] ? [{ price: value, time: timestamp[i] * 1000 }] : []));
      if (points.length) return put(id, { price, change, time: points.at(-1)!.time, line: thin(points.map((point) => point.price)) });
      const { time, line } = await fromChart(id).catch(() => ({ time: feed.ticks.get(id)?.time ?? Date.now(), line: [price] }));
      put(id, { price, change, time, line, month: line.length > 1 });
    }));
  } else console.error("live prices:", spark.reason instanceof Error ? spark.reason.message : "failed");
  // The same prices again from a quicker source: whichever traded last is kept.
  const closes = new Map(spark.status === "fulfilled" ? BACKED.flatMap((id) => { const { fulldayPrice: price, fulldayChangePercent: change } = spark.value[id] ?? {}; return price && change != null ? [[id, price / (1 + change / 100)] as const] : []; }) : []);
  const prices = new Map(spark.status === "fulfilled" ? BACKED.flatMap((id) => (spark.value[id]?.fulldayPrice ? [[id, spark.value[id].fulldayPrice] as const] : [])) : []);
  const quicker = await fromCnbc(closes, prices).catch((error) => { console.error("CNBC:", error instanceof Error ? error.message : "failed"); return null; });
  quicker?.forEach((quote, id) => put(id, quote));
  if (spark.status === "fulfilled" || quicker?.size) heard = Date.now();
  // Both silent for half an hour, or no price at all since starting: the backups are asked, and the newest answer kept.
  const missing = BACKED.filter((id) => !feed.ticks.has(id) || Date.now() - heard > 1_800_000);
  if (missing.length) for (const backup of await Promise.all([fromOilPrice(), fromNinjas(missing)])) backup.forEach((quote, id) => put(id, quote));
  if (gift.status === "fulfilled") {
    const line = feed.ticks.get("GIFT")?.line ?? [];
    put("GIFT", { price: gift.value.price, change: gift.value.change, time: gift.value.at, line: line.at(-1) === gift.value.price ? line : [...line.slice(-59), gift.value.price] });
  }
  feed.at = Date.now();
}
const refresh = () => (feed.loading ??= readAll().catch((error) => console.error("live prices:", error instanceof Error ? error.message : "failed")).finally(() => { feed.loading = null; }));

/** Prices for the first view: at once when any are known, else within `patience` ms. */
export async function loadTicks(patience = 2500): Promise<Tick[]> {
  const age = Date.now() - feed.at;
  if (age > 10_000) {
    const next = refresh();
    if (age > 600_000) await Promise.race([next, new Promise((done) => setTimeout(done, patience))]);
  }
  return snapshot();
}

const TICKER = ["^NSEI", "GIFT", "^INDIAVIX", "^BSESN", "^NSEBANK", "BZ=F", "DX-Y.NYB", "INR=X"];

/** The moving strip, and a year of the Nifty for the sign-in page. */
export async function loadMarkets(patience = 1500): Promise<{ quotes: Quote[]; nifty: PricePoint[] }> {
  const [ticks, nifty] = await Promise.all([loadTicks(patience), niftyYear(patience)]);
  const quotes = TICKER.flatMap((id) => ticks.find((tick) => tick.id === id) ?? []).map((tick) => ({ name: tick.name, price: tick.price, change: tick.change, prefix: tick.prefix || undefined, live: isCurrent(tick, Date.now()) }));
  return { quotes, nifty };
}

/** The fields we need from one pushed price: 1 symbol, 2 price, 3 time, 8 change in percent. */
export function readPush(bytes: Buffer): { id: string; price: number; time: number; change: number } | null {
  const fields: Record<number, string | number> = {};
  let at = 0;
  const varint = () => { let value = 0n, shift = 0n, byte; do { if (at >= bytes.length) throw new RangeError("cut short"); byte = bytes[at++]; value |= BigInt(byte & 127) << shift; shift += 7n; } while (byte & 128); return value; };
  try {
    while (at < bytes.length) {
      const tag = Number(varint());
      const [field, type] = [tag >> 3, tag & 7];
      if (type === 0) { const value = varint(); fields[field] = Number((value >> 1n) ^ -(value & 1n)); }
      else if (type === 5) { fields[field] = bytes.readFloatLE(at); at += 4; }
      else if (type === 1) { fields[field] = bytes.readDoubleLE(at); at += 8; }
      else if (type === 2) { const length = Number(varint()); fields[field] = bytes.toString("utf8", at, at + length); at += length; }
      else return null;
    }
  } catch { return null; }
  const [id, price, time, change] = [fields[1], fields[2], fields[3], fields[8]];
  return typeof id === "string" && typeof price === "number" && typeof time === "number" && typeof change === "number" ? { id, price, time, change } : null;
}

function connect() {
  const socket = new WebSocket("wss://streamer.finance.yahoo.com/?version=2");
  feed.socket = socket;
  socket.onopen = () => socket.send(JSON.stringify({ subscribe: YAHOO }));
  socket.onmessage = ({ data }) => {
    try {
      const push = readPush(Buffer.from((JSON.parse(String(data)) as { message: string }).message, "base64"));
      if (push) put(push.id, { ...push, price: Number(push.price.toFixed(push.price < 1000 ? 4 : 2)) });
    } catch { /* One unreadable message doesn't matter; the next refresh corrects it. */ }
  };
  // Refreshing carries on meanwhile, so a lost connection only means slightly older prices.
  socket.onclose = () => { if (feed.socket === socket) { feed.socket = null; if (feed.listeners.size) setTimeout(() => { if (feed.listeners.size && !feed.socket) connect(); }, 5000); } };
  socket.onerror = () => {};
}

function start() {
  if (feed.stopping) { clearTimeout(feed.stopping); feed.stopping = null; }
  if (feed.timers.length) return;
  connect();
  refresh();
  feed.timers = [
    setInterval(refresh, 5000),
    // Everything that changed goes out together, four times a second at most.
    setInterval(() => {
      if (!feed.changed.size) return;
      const ticks = [...feed.changed].flatMap((id) => feed.ticks.get(id) ?? []);
      feed.changed.clear();
      feed.listeners.forEach((listener) => listener(ticks));
    }, 250),
  ];
}

/** Hears about every change until the returned function is called. Null when too many are listening. */
export function watch(listener: Listener): (() => void) | null {
  if (feed.listeners.size >= 60) return null;
  feed.listeners.add(listener);
  start();
  return () => {
    feed.listeners.delete(listener);
    if (feed.listeners.size || feed.stopping) return;
    // Nobody left: stop asking, unless someone comes back within half a minute.
    feed.stopping = setTimeout(() => {
      feed.stopping = null;
      if (feed.listeners.size) return;
      feed.timers.forEach(clearInterval);
      feed.timers = [];
      feed.socket?.close();
      feed.socket = null;
    }, 30_000);
  };
}
