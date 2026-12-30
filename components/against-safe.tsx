"use client";

import { useState } from "react";
import { daysBetween } from "@/lib/dates";
import { inr } from "@/lib/format";
import type { Flow } from "@/lib/types";

/** The same money, put in on the same days, at a steady yearly rate. */
const grown = (flows: Flow[], rate: number, today: string) => flows.reduce((sum, flow) => sum + flow.amount * Math.pow(1 + rate / 100, daysBetween(flow.date, today) / 365.25), 0);

export function AgainstSafe({ flows, current, today, inflation }: { flows: Flow[]; current: number; today: string; inflation: { year: number; percent: number }[] }) {
  const [rate, setRate] = useState(6.5);
  if (!flows.length) return null;
  const recent = inflation.slice(-3);
  const prices = recent.length ? recent.reduce((sum, item) => sum + item.percent, 0) / recent.length : 5;
  const rows = [
    { name: "Your portfolio", value: current, color: "var(--accent)" },
    { name: `Fixed deposit at ${rate}%`, value: grown(flows, rate, today), color: "color-mix(in srgb, var(--ink-2) 60%, var(--card))" },
    { name: `Just keeping up with prices, ${prices.toFixed(1)}%`, value: grown(flows, prices, today), color: "color-mix(in srgb, var(--ink-2) 35%, var(--card))" },
  ];
  const [low, high] = [Math.min(...rows.map((row) => row.value)) * 0.9, Math.max(...rows.map((row) => row.value))];
  const ahead = current - rows[1].value;
  return (
    <section className="card">
      <div className="card-head"><div><h2>Against a fixed deposit and inflation</h2><p>{ahead >= 0 ? "Ahead of" : "Behind"} the deposit by <span className="money">{inr.format(Math.abs(ahead))}</span>, before tax on either.</p></div></div>
      <ul className="company-bars safe">{rows.map((row) => <li key={row.name}><p><span>{row.name}</span><b className="money">{inr.format(row.value)}</b></p><div className="bar-line"><i style={{ width: `${((row.value - low) / (high - low || 1)) * 100}%`, background: row.color }} /></div></li>)}</ul>
      <label className="rate"><span>Deposit rate <output>{rate}%</output></span><input type="range" min="3" max="9" step="0.1" value={rate} onChange={(event) => setRate(Number(event.target.value))} /></label>
      <p className="hint">{recent.length ? `Inflation is the ${recent[0].year} to ${recent.at(-1)!.year} average from the World Bank. ` : "Inflation is assumed to be 5%. "}Bars don&apos;t start from zero, so small differences show.</p>
    </section>
  );
}
