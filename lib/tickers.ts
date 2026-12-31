export const tickerSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** What each market is, and why someone holding Indian funds might care. */
export const ABOUT: Record<string, string> = {
  "Nifty 50": "The 50 biggest companies on the National Stock Exchange, weighted by size. Large cap and index funds usually move closely with it.",
  "GIFT Nifty": "A contract on the Nifty 50 that trades in GIFT City, Gujarat, for most of the day and night. People watch it for a hint of how the Nifty may open.",
  Sensex: "30 large companies on the Bombay Stock Exchange. It overlaps heavily with the Nifty 50, so the two nearly always move together.",
  "Bank Nifty": "The largest banks on the National Stock Exchange. Interest rates and loan growth move it most.",
  "Nifty IT": "India's big software and services companies. They earn largely in dollars, so a weaker rupee tends to help them.",
  "India VIX": "How much the market expects the Nifty to swing over the next 30 days. Higher means more nervous. It says nothing about direction.",
  "Brent crude": "The world's main oil price, for a barrel. India imports most of its oil, so a rise tends to push up inflation and weigh on the rupee.",
  "US crude": "West Texas Intermediate, the American oil price, for a barrel. It usually moves with Brent.",
  "Gold, an ounce": "The world gold price in dollars for a troy ounce, about 31.1 grams. Gold ETFs in India follow it, along with the rupee and import duty.",
  "Silver, an ounce": "The world silver price in dollars for a troy ounce. Industry uses a lot of it, so it swings more than gold.",
  "Dollar index": "The US dollar against six major currencies, mostly the euro. When it climbs, money often leaves markets like India, and gold tends to soften.",
  "US dollar": "How many rupees one US dollar costs. When this rises, the rupee has weakened: imports cost more, and funds holding foreign shares gain.",
  Euro: "How many rupees one euro costs.",
  Bitcoin: "The price of one bitcoin in dollars. It trades day and night, with far bigger swings than shares.",
  "S&P 500": "500 of the largest American companies. The most watched measure of the US market.",
  Nasdaq: "All the shares on the Nasdaq exchange, tilted heavily to technology companies.",
  "Dow Jones": "30 large American companies, weighted by share price instead of size.",
  "Nikkei 225": "225 large companies on the Tokyo Stock Exchange.",
  "Hang Seng": "The largest companies listed in Hong Kong, many of them Chinese.",
};

/** Minutes a price arrives late even when all is well: BSE only gives Sensex to others after 15, and the futures come after about 10. */
const DELAYS: Record<string, number> = { "^BSESN": 15, "BZ=F": 10, "CL=F": 10, "GC=F": 10, "SI=F": 10 };
export const delayOf = (id: string) => DELAYS[id] ?? 0;
/** Still trading, allowing for that delay and a few quiet minutes. */
export const isCurrent = (tick: { id: string; time: number }, now: number, quiet = 15) => now - tick.time < (delayOf(tick.id) + quiet) * 60_000;
