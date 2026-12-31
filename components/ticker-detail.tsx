"use client";

import Link from "next/link";
import { useState } from "react";
import { LineChart, Ranges } from "@/components/line-chart";
import { level, useTicks, when } from "@/components/live-board";
import { signedPercent, tone } from "@/lib/format";
import type { Tick } from "@/lib/live";
import type { TickerHistory } from "@/lib/ticker-history";
import { isCurrent, ABOUT } from "@/lib/tickers";

type Range = keyof TickerHistory["lines"];
const RANGES: [Range, string][] = [["1D", "Today"], ["1W", "Past week"], ["1M", "Past month"], ["6M", "Past 6 months"], ["1Y", "Past year"], ["5Y", "Past 5 years"]];
const DAYS: Record<Range, number> = { "1D": 1, "1W": 7, "1M": 31, "6M": 183, "1Y": 365, "5Y": 1826 };
const india = (options: Intl.DateTimeFormatOptions) => { const format = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options }); return (date: string) => format.format(new Date(date)); };
const time = { hour: "numeric", minute: "2-digit", hour12: true } as const;
const WRITTEN: Partial<Record<Range, { tip: (date: string) => string; axis: (date: string) => string }>> = {
  "1D": { tip: india({ day: "numeric", month: "short", ...time }), axis: india(time) },
  "1W": { tip: india({ day: "numeric", month: "short", ...time }), axis: india({ day: "numeric", month: "short" }) },
};
const DATED = { tip: india({ day: "numeric", month: "short", year: "numeric" }), axis: india({ day: "numeric", month: "short", year: "numeric" }) };

function Span({ label, range, price, prefix }: { label: string; range: [number, number]; price: number; prefix: string }) {
  const [low, high] = [Math.min(range[0], price), Math.max(range[1], price)];
  return (
    <div className="span-row">
      <p>{label}</p>
      <div className="span-bar" aria-hidden="true"><i style={{ left: `${((price - low) / (high - low || 1)) * 100}%` }} /></div>
      <p><span>{prefix}{level.format(low)}</span><span>{prefix}{level.format(high)}</span></p>
    </div>
  );
}

export function TickerDetail({ name, prefix, initial, id, history }: { name: string; prefix: string; id: string; initial: Tick[]; history: TickerHistory }) {
  const { ticks, now } = useTicks(initial);
  const tick = ticks.get(id);
  const { lines } = history;
  const options = RANGES.map(([range]) => range).filter((range) => lines[range]);
  const [range, setRange] = useState<Range>(options[0] ?? "1Y");
  const money = (value: number) => `${prefix}${level.format(value)}`;
  // Every line ends at the price showing above it.
  const line = [...(lines[range] ?? [])];
  if (tick && line.length) { if (tick.time > line.at(-1)![0]) line.push([tick.time, tick.price]); else line[line.length - 1] = [line.at(-1)![0], tick.price]; }
  const price = tick?.price ?? line.at(-1)?.[1];
  const dates = line.map(([at]) => new Date(at).toISOString());
  const moves = RANGES.flatMap(([key, label]) => {
    if (key === "1D") return tick ? [[label, tick.change] as const] : [];
    const [from, first] = lines[key]?.[0] ?? [];
    // GIFT Nifty's saved prices may not reach back that far yet.
    if (id === "GIFT" && from && lines[key]!.at(-1)![0] - from < DAYS[key] * 0.8 * 86_400_000) return [];
    return first && price ? [[label, (price / first - 1) * 100] as const] : [];
  });
  // Today's change is counted from the last close, so that's what today's chart is measured against.
  const close = range === "1D" && tick ? tick.price / (1 + tick.change / 100) : null;
  return (
    <>
      <section className="card">
        <div className="card-head"><h1>{name}</h1>{options.length > 1 ? <Ranges options={options} value={range} onChange={setRange} /> : null}</div>
        {price ? <p className="quote-now"><span key={price} className={tick?.went}>{money(price)}</span>{tick ? <small className={tone(tick.change)}>{signedPercent(tick.change)}</small> : null}</p> : <p className="hint">Waiting for the first price.</p>}
        {tick ? <p className="quote-when" suppressHydrationWarning>{now && isCurrent(tick, now) ? <i className="live-dot" /> : null}{((text) => (text.startsWith("Delayed") ? `${text}, as the exchange shares it` : `Last traded ${text}`))(when(tick, now ?? tick.time + 3_600_001))}</p> : null}
        {line.length ? <LineChart key={range} label={`${name} by date`} dates={dates} values={line.map((point) => point[1])} base={close ? { label: "Previous close", values: line.map(() => close) } : undefined} written={WRITTEN[range] ?? DATED} describe={(i) => `${(WRITTEN[range] ?? DATED).tip(dates[i])}, ${money(line[i][1])}`} tip={(i) => <strong>{money(line[i][1])}</strong>} />
          : id === "GIFT" ? <p className="hint">The chart starts once Poonji has recorded about 15 minutes of trading. Until then, <Link href="/live/nifty-50">see the Nifty 50</Link>, which it follows.</p> : <p className="hint">The chart couldn&apos;t load. Reload the page to try again.</p>}
        {line.length && id === "GIFT" ? <p className="hint">NSE publishes only the latest price, so Poonji records it every minute. This chart started on 31 Dec 2026 and grows from there.</p> : null}
      </section>
      <section className="card"><h2>What it is</h2><p className="objective">{ABOUT[name]}</p></section>
      {moves.length > 1 ? <section className="card detail"><h2>How it has moved</h2><dl>{moves.map(([label, move]) => <div key={label}><dt>{label}</dt><dd className={tone(move)}>{signedPercent(move)}</dd></div>)}</dl></section> : null}
      {price && (history.day || history.year) ? <section className="card"><h2>Highs and lows</h2>{history.day ? <Span label="Today" range={history.day} price={price} prefix={prefix} /> : null}{history.year ? <Span label="Past year" range={history.year} price={price} prefix={prefix} /> : null}{history.before ? <p className="hint">Previous close {money(history.before)}</p> : null}</section> : null}
    </>
  );
}
