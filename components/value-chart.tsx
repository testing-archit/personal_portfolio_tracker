"use client";

import { useMemo, useState } from "react";
import { friendlyDate, inr, shortDate, signedPercent } from "@/lib/format";
import type { PortfolioPoint } from "@/lib/types";

type Range = "1W" | "1M" | "3M" | "All";
const RANGES: Record<Range, number> = { "1W": 5, "1M": 22, "3M": 64, All: Infinity };
const W = 1000;
const H = 200;

type Props = { series: PortfolioPoint[]; nifty: number[] | null; invested: number };

export function ValueChart({ series, nifty, invested }: Props) {
  const [range, setRange] = useState<Range>("All");
  const [showNifty, setShowNifty] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const start = Math.max(0, series.length - 1 - RANGES[range]);
  const points = useMemo(() => series.slice(start), [series, start]);
  const index = useMemo(() => (showNifty && nifty ? nifty.slice(start) : null), [nifty, showNifty, start]);
  const last = points.length - 1;

  const all = [...points.map((point) => point.value), invested, ...(index ?? [])];
  const low = Math.min(...all);
  const high = Math.max(...all);
  const room = Math.max(1, high - low) * 0.08;
  const top = high + room;
  const bottom = low - room;
  const x = (i: number) => (last ? (i / last) * W : W);
  const y = (value: number) => ((top - value) / (top - bottom)) * H;
  const path = (values: number[]) => values.map((value, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(value).toFixed(1)}`).join(" ");
  const line = path(points.map((point) => point.value));
  const point = active === null ? null : points[Math.min(active, last)];

  function onPointer(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(last, Math.round(((event.clientX - box.left) / box.width) * last))));
  }

  function onKey(event: React.KeyboardEvent) {
    const from = active ?? last;
    const moves: Record<string, number> = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last };
    if (!(event.key in moves)) return;
    event.preventDefault();
    setActive(Math.max(0, Math.min(last, moves[event.key])));
  }

  const shown = point ?? points[last];
  const at = active === null ? last : Math.min(active, last);
  return (
    <section className="card chart-card">
      <div className="card-head">
        <h2>Portfolio value</h2>
        <div className="chart-tools">
          {nifty ? <label className="check"><input type="checkbox" checked={showNifty} onChange={(event) => setShowNifty(event.target.checked)} />Nifty 50</label> : null}
          <div className="ranges" role="group" aria-label="Time range">{(Object.keys(RANGES) as Range[]).map((item) => <button key={item} aria-pressed={range === item} onClick={() => { setRange(item); setActive(null); }}>{item}</button>)}</div>
        </div>
      </div>
      <div className="plot" role="slider" tabIndex={0} aria-label="Portfolio value by date" aria-valuemin={0} aria-valuemax={last} aria-valuenow={at} aria-valuetext={`${friendlyDate(shown.date)}, ${inr.format(shown.value)}`} onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onKeyDown={onKey}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={`${line} L${W} ${H} L0 ${H} Z`} className="area" />
          <line x1="0" x2={W} y1={y(invested)} y2={y(invested)} className="invested" vectorEffect="non-scaling-stroke" />
          {index ? <path d={path(index)} className="nifty" vectorEffect="non-scaling-stroke" /> : null}
          <path d={line} className="line" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="invested-label" style={{ top: `${(y(invested) / H) * 100}%` }}>Invested</span>
        {point ? <>
          <i className="guide" style={{ left: `${(at / Math.max(1, last)) * 100}%` }}><b style={{ top: `${(y(point.value) / H) * 100}%` }} /></i>
          <div className="tip" style={at > last / 2 ? { right: `calc(${100 - (at / last) * 100}% + 12px)` } : { left: `calc(${(at / Math.max(1, last)) * 100}% + 12px)` }}>
            <span>{friendlyDate(point.date)}</span>
            <strong className="money">{inr.format(point.value)}</strong>
            <span className={point.value >= invested ? "up" : "down"}>{signedPercent((point.value / invested - 1) * 100)}</span>
            {index ? <span>Nifty 50 <span className="money">{inr.format(index[at])}</span></span> : null}
          </div>
        </> : null}
      </div>
      <div className="axis" aria-hidden="true"><span>{shortDate(points[0].date)}</span>{last > 3 ? <span>{shortDate(points[Math.round(last / 2)].date)}</span> : null}<span>{shortDate(points[last].date)}</span></div>
    </section>
  );
}
