import { LiveQuotes } from "@/components/live-quotes";
import { Rolling } from "@/components/rolling";
import { shortDate, signedPercent } from "@/lib/format";
import { loadMarkets } from "@/lib/live";

const level = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The sign-in page's other half: real prices, or nothing when the source is down. */
export async function Markets() {
  const { quotes, nifty } = await loadMarkets();
  if (nifty.length < 2) return quotes.length ? <section className="markets" aria-label="Markets today"><LiveQuotes initial={quotes} /></section> : null;
  const prices = nifty.map((point) => point.price);
  const low = Math.min(...prices);
  const spread = Math.max(...prices) - low || 1;
  const line = prices.map((price, i) => `${i ? "L" : "M"}${((i / (prices.length - 1)) * 1000).toFixed(1)} ${(20 + (1 - (price - low) / spread) * 300).toFixed(1)}`).join("");
  const year = (prices.at(-1)! / prices[0] - 1) * 100;
  const last = nifty.at(-1)!;
  const before = quotes.find((quote) => quote.name === "Nifty 50")?.change ?? (last.price / nifty.at(-2)!.price - 1) * 100;
  return (
    <section className="markets" aria-label="Markets today">
      <div className="market-main">
        <h2>Nifty 50</h2>
        <p><strong><Rolling text={level.format(last.price)} /></strong><span className={before >= 0 ? "up" : "down"}>{signedPercent(before)}</span></p>
        <small>{shortDate(last.date)}. {signedPercent(year, 1)} over the past year.</small>
      </div>
      <div className={year >= 0 ? "market-chart rising" : "market-chart falling"} role="img" aria-label={`Nifty 50 over the past year, ${signedPercent(year, 1)}`}>
        <svg viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="market-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.35" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
          <path fill="url(#market-fill)" d={`${line}L1000 400L0 400Z`} />
          <path className="line" d={line} vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <LiveQuotes initial={quotes} />
    </section>
  );
}
