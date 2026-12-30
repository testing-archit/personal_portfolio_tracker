"use client";

import { useState } from "react";
import { LineChart, Ranges } from "@/components/line-chart";
import { addMonths } from "@/lib/dates";
import { friendlyDate, inr, inrExact } from "@/lib/format";
import type { PricePoint, Purchase } from "@/lib/types";
import { CardHead } from "@/components/card-head";

const RANGES = { "1M": 1, "6M": 6, "1Y": 12, "3Y": 36, "5Y": 60, All: 0 };
type Range = keyof typeof RANGES;

export function PriceChart({ points, purchases, title }: { points: PricePoint[]; purchases: Purchase[]; title: string }) {
  const [range, setRange] = useState<Range>("1Y");
  const latest = points.at(-1)!.date;
  const from = RANGES[range] ? addMonths(latest, -RANGES[range]) : "";
  const inRange = points.filter((point) => point.date >= from);
  const shown = inRange.length > 1 ? inRange : points.slice(-2);
  const bought = new Map<number, number>();
  for (const purchase of purchases) {
    if (!purchase.date || purchase.date < shown[0].date) continue;
    const i = shown.findIndex((point) => point.date >= purchase.date!);
    if (i >= 0) bought.set(i, (bought.get(i) ?? 0) + purchase.amount);
  }
  const options = (Object.keys(RANGES) as Range[]).filter((item, i, all) => !i || item === "All" || points[0].date < addMonths(latest, -RANGES[all[i - 1]]));
  return (
    <section className="card">
      <CardHead title={<>{title}</>}><Ranges options={options} value={range} onChange={setRange} /></CardHead>
      <LineChart
        key={range}
        label={`${title} by date`}
        dates={shown.map((point) => point.date)}
        values={shown.map((point) => point.price)}
        markers={[...bought.keys()]}
        describe={(i) => `${friendlyDate(shown[i].date)}, ${inrExact.format(shown[i].price)}`}
        tip={(i) => <><strong>{inrExact.format(shown[i].price)}</strong>{bought.has(i) ? <span>You bought <span className="money">{inr.format(bought.get(i)!)}</span></span> : null}</>}
      />
      {bought.size ? <p className="chart-note"><i className="marker" />Your purchases</p> : null}
    </section>
  );
}
