"use client";

import { useEffect, useState } from "react";
import { signedPercent } from "@/lib/format";
import type { Quote } from "@/lib/market";

const level = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Market quotes that keep themselves current while the page is being looked at. */
export function LiveQuotes({ initial, list }: { initial: Quote[]; list?: boolean }) {
  const [state, setState] = useState<{ quotes: Quote[]; before: Map<string, number> }>({ quotes: initial, before: new Map() });
  useEffect(() => {
    const update = async () => {
      if (document.hidden) return;
      const quotes = (await fetch("/markets").then((response) => (response.ok ? response.json() : null)).catch(() => null)) as Quote[] | null;
      if (quotes?.length) setState((now) => ({ quotes, before: new Map(now.quotes.map((quote) => [quote.name, quote.price])) }));
    };
    // Straight away when the server had nothing yet, then every 30 seconds.
    const first = setTimeout(update, initial.length < 5 ? 1500 : 30_000);
    const timer = setInterval(update, 30_000);
    document.addEventListener("visibilitychange", update);
    return () => { clearTimeout(first); clearInterval(timer); document.removeEventListener("visibilitychange", update); };
  }, [initial.length]);

  const shown = state.quotes.filter((quote) => !list || quote.name !== "Nifty 50");
  const rows = shown.map((quote) => {
    const before = state.before.get(quote.name);
    const moved = before === undefined || before === quote.price ? undefined : quote.price > before ? "went-up" : "went-down";
    return (
      <div key={quote.name} title={quote.time ? `At ${quote.time} India time` : undefined}>
        <dt>{quote.time ? <i className="live-dot" /> : null}{quote.name}</dt>
        <dd><span key={quote.price} className={moved}>{quote.prefix}{level.format(quote.price)}</span> <small className={quote.change >= 0 ? "up" : "down"}>{signedPercent(quote.change)}</small></dd>
      </div>
    );
  });
  if (list) return rows.length ? <dl className="market-list">{rows}</dl> : null;
  return <section className="ticker" aria-label="Live markets"><dl tabIndex={0}>{rows}</dl></section>;
}
