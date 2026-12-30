"use client";

import { useState } from "react";
import { daysBetween } from "@/lib/dates";
import { friendlyDate, inr, signedInr, tone } from "@/lib/format";
import type { Flow } from "@/lib/types";
import { Fold } from "@/components/fold";

/** The same money, put in on the same days, at a steady yearly rate. */
const grown = (flows: Flow[], rate: number, today: string) => flows.reduce((sum, flow) => sum + flow.amount * Math.pow(1 + rate / 100, daysBetween(flow.date, today) / 365.25), 0);

export function AgainstSafe({ flows, current, left, today, inflation }: { flows: Flow[]; current: number; left: string[]; today: string; inflation: { year: number; percent: number }[] }) {
  const [rate, setRate] = useState(6.5);
  if (!flows.length) return null;
  const recent = inflation.slice(-3);
  const prices = recent.length ? recent.reduce((sum, item) => sum + item.percent, 0) / recent.length : 5;
  const rows = [
    { name: "Your investments now", value: current, color: "var(--accent)" },
    { name: `Fixed deposit at ${rate}%`, value: grown(flows, rate, today), color: "color-mix(in srgb, var(--ink-2) 60%, var(--card))" },
    { name: `Needed to keep up with rising prices, ${prices.toFixed(1)}%`, value: grown(flows, prices, today), color: "color-mix(in srgb, var(--ink-2) 35%, var(--card))" },
  ];
  const [low, high] = [Math.min(...rows.map((row) => row.value)) * 0.9, Math.max(...rows.map((row) => row.value))];
  const paid = flows.reduce((sum, flow) => sum + flow.amount, 0);
  const first = flows.reduce((a, b) => (b.date < a.date ? b : a)).date;
  const ahead = current - rows[1].value;
  return (
    <Fold title="What if you'd used a fixed deposit?" note={{ up: "You're ahead of a deposit", down: "You're behind a deposit", flat: "You're level with a deposit" }[tone(ahead, 0)]} value={<span className={`money ${tone(ahead, 0)}`}>{signedInr(ahead)}</span>}>
      <p className="hint">The <span className="money">{inr.format(paid)}</span> you put in since {friendlyDate(first)}{flows.some((flow) => flow.amount < 0) ? ", less what you took out" : ""}, had it gone into a deposit on the same days. You&apos;re {ahead >= 0 ? "ahead" : "behind"} by <span className="money">{inr.format(Math.abs(ahead))}</span>, before tax on either.</p>
      <ul className="company-bars safe">{rows.map((row) => <li key={row.name}><p><span>{row.name}</span><b className="money">{inr.format(row.value)}</b></p><div className="bar-line"><i style={{ width: `${((row.value - low) / (high - low || 1)) * 100}%`, background: row.color }} /></div></li>)}</ul>
      <label className="rate"><span>Deposit rate <output>{rate}%</output></span><input type="range" min="3" max="9" step="0.1" value={rate} onChange={(event) => setRate(Number(event.target.value))} /></label>
      <p className="hint">{left.length ? `Leaves out ${left.join(", ")}, which ${left.length === 1 ? "has" : "have"} no purchase date. Add one to include ${left.length === 1 ? "it" : "them"}. ` : ""}{recent.length ? `Inflation is the ${recent[0].year} to ${recent.at(-1)!.year} average from the World Bank. ` : "Inflation is assumed to be 5%. "}Bars don&apos;t start from zero, so small differences show.</p>
    </Fold>
  );
}
