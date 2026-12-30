"use client";

import { useState } from "react";
import { LineChart, Ranges } from "@/components/line-chart";
import { friendlyDate, inr, signedPercent } from "@/lib/format";
import type { PortfolioPoint } from "@/lib/types";

const RANGES = { "1W": 5, "1M": 22, "3M": 64, "1Y": 250, All: Infinity };
type Range = keyof typeof RANGES;

export function ValueChart({ series, nifty }: { series: PortfolioPoint[]; nifty: number[] | null }) {
  const [range, setRange] = useState<Range>("All");
  const [showNifty, setShowNifty] = useState(false);
  const start = Math.max(0, series.length - 1 - RANGES[range]);
  const points = series.slice(start);
  const index = showNifty && nifty ? nifty.slice(start) : null;
  // A year button that shows the same thing as All would be noise.
  const options = (Object.keys(RANGES) as Range[]).filter((item) => item !== "1Y" || series.length > 250);
  return (
    <section className="card chart-card">
      <div className="card-head">
        <h2>Portfolio value</h2>
        <div className="chart-tools">
          {nifty ? <label className="check"><input type="checkbox" checked={showNifty} onChange={(event) => setShowNifty(event.target.checked)} />Nifty 50</label> : null}
          <Ranges options={options} value={range} onChange={setRange} />
        </div>
      </div>
      <LineChart
        key={range}
        label="Portfolio value by date"
        dates={points.map((point) => point.date)}
        values={points.map((point) => point.value)}
        base={{ label: "Invested", values: points.map((point) => point.invested) }}
        second={index}
        describe={(i) => `${friendlyDate(points[i].date)}, ${inr.format(points[i].value)}`}
        tip={(i) => <>
          <strong className="money">{inr.format(points[i].value)}</strong>
          <span className={points[i].value >= points[i].invested ? "up" : "down"}>{signedPercent((points[i].value / points[i].invested - 1) * 100)}</span>
          {index ? <span>Nifty 50 <span className="money">{inr.format(index[i])}</span></span> : null}
        </>}
      />
    </section>
  );
}
