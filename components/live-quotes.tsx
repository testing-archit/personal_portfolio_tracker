"use client";

import { QuickLink } from "@/components/quick-link";
import { useEffect, useState } from "react";
import { signedPercent } from "@/lib/format";
import type { Quote } from "@/lib/market";
import { tickerSlug } from "@/lib/tickers";

const level = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Market quotes that keep themselves current while the page is being looked at. */
export function LiveQuotes({ initial, open }: { initial: Quote[]; open?: boolean }) {
  const [state, setState] = useState<{ quotes: Quote[]; before: Map<string, number> }>({ quotes: initial, before: new Map() });
  useEffect(() => {
    const update = async () => {
      if (document.hidden) return;
      const quotes = (await fetch("/markets").then((response) => (response.ok ? response.json() : null)).catch(() => null)) as Quote[] | null;
      if (quotes?.length) setState((now) => ({ quotes, before: new Map(now.quotes.map((quote) => [quote.name, quote.price])) }));
    };
    // Straight away when the server had nothing yet, then every 10 seconds.
    const first = setTimeout(update, initial.length < 8 ? 1500 : 10_000);
    const timer = setInterval(update, 10_000);
    document.addEventListener("visibilitychange", update);
    return () => { clearTimeout(first); clearInterval(timer); document.removeEventListener("visibilitychange", update); };
  }, [initial.length]);

  const set = (copy: number) => (
    <dl key={copy} aria-hidden={copy > 0 || undefined}>
      {state.quotes.map((quote) => {
        const before = state.before.get(quote.name);
        const moved = before === undefined || before === quote.price ? undefined : quote.price > before ? "went-up" : "went-down";
        return (
          <div key={quote.name}>
            <dt>{quote.live ? <i className="live-dot" /> : null}{open ? <QuickLink href={`/live/${tickerSlug(quote.name)}`} tabIndex={copy ? -1 : undefined}>{quote.name}</QuickLink> : quote.name}</dt>
            <dd><span key={quote.price} className={moved}>{quote.prefix}{level.format(quote.price)}</span> <small className={quote.change >= 0 ? "up" : "down"}>{signedPercent(quote.change)}</small></dd>
          </div>
        );
      })}
    </dl>
  );
  // Four copies fill even a very wide screen; moving by half of them joins up without a jump.
  const track = state.quotes.length ? <div className="ticker-track">{[0, 1, 2, 3].map(set)}</div> : null;
  return <section className="ticker" aria-label="Live markets" tabIndex={open ? undefined : 0}>{track}</section>;
}
