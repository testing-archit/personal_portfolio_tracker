"use client";

import { useState } from "react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { LineChart, Ranges } from "@/components/line-chart";
import { Rolling } from "@/components/rolling";
import { friendlyDate, inr, signedInr, signedPercent, tone } from "@/lib/format";
import type { PortfolioPoint } from "@/lib/types";

const RANGES = { "1W": 5, "1M": 22, "3M": 64, "1Y": 250, All: Infinity };
type Range = keyof typeof RANGES;
const VIEWS = ["Gain", "Value"] as const;
type Props = { series: PortfolioPoint[]; nifty: number[] | null; current: number; invested: number; children: React.ReactNode };

/** The total and its chart are one thing: dragging along the line rolls the total back to that day. */
export function Hero({ series, nifty, current, invested, children }: Props) {
  const [range, setRange] = useState<Range>("All");
  const [view, setView] = useState<(typeof VIEWS)[number]>("Gain");
  const [showNifty, setShowNifty] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const start = Math.max(0, series.length - 1 - RANGES[range]);
  const points = series.slice(start);
  // Gain leaves out money added or taken out, so a deposit never looks like a profit.
  const gains = view === "Gain";
  const shown = points.map((point) => (gains ? point.value - point.net : point.value));
  const index = showNifty && nifty ? nifty.slice(start).map((worth, i) => (gains ? worth - points[i].net : worth)) : null;
  const crosses = Math.min(...shown) <= 0 && Math.max(...shown) >= 0;
  const base = !gains ? { label: "Invested", values: points.map((point) => point.invested) } : range === "All" || crosses ? { label: "No gain", values: points.map(() => 0) } : undefined;
  const written = (amount: number) => (gains ? signedInr(amount) : inr.format(amount));
  const options = (Object.keys(RANGES) as Range[]).filter((item) => item !== "1Y" || series.length > 250);
  const day = active === null ? null : points[active];
  const value = day?.value ?? current;
  const paid = day?.invested ?? invested;
  const gain = value - paid;
  // The total counts what's still held; the chart also counts what was made or lost on units since sold.
  const { value: worthThen, net } = day ?? series.at(-1)!;
  const whole = (day ? worthThen : current) - net;
  const side = tone(gain, 0);
  const Arrow = { up: TrendingUp, down: TrendingDown, flat: Minus }[side];
  return (
    <section className="hero">
      <div className="hero-top">
        <div>
          <h1>{day ? friendlyDate(day.date) : "Your portfolio"}</h1>
          <p className="hero-value"><Rolling text={inr.format(value)} /></p>
          <p className="hero-gain"><span className={`pill ${side}`}><Arrow size={15} aria-hidden="true" /><span className="money">{signedInr(gain)}</span> {signedPercent((gain / paid) * 100)}</span><span className="money">on {inr.format(paid)} invested{Math.abs(whole - gain) >= 1 ? `, ${signedInr(whole)} with what you sold` : ""}</span></p>
        </div>
        {children}
      </div>
      <LineChart
        key={range + view}
        label={gains ? "Gain or loss by date" : "Portfolio value by date"}
        dates={points.map((point) => point.date)}
        values={shown}
        base={base}
        signed={gains}
        second={index}
        onActive={setActive}
        describe={(i) => `${friendlyDate(points[i].date)}, ${written(shown[i])}`}
        tip={(i) => <>
          <strong className="money">{written(shown[i])}</strong>
          {index ? <span>Nifty 50 <span className="money">{written(index[i])}</span></span> : null}
        </>}
      />
      <div className="hero-foot">
        <Ranges options={options} value={range} onChange={(next) => { setRange(next); setActive(null); }} />
        <div className="hero-view"><div className="ranges" role="group" aria-label="What the chart shows">{VIEWS.map((item) => <button key={item} aria-pressed={view === item} onClick={() => { setView(item); setActive(null); }}>{item}</button>)}</div>
        {nifty ? <label className="check"><input type="checkbox" checked={showNifty} onChange={(event) => setShowNifty(event.target.checked)} />Compare with Nifty 50</label> : null}</div>
      </div>
    </section>
  );
}
