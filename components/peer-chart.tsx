"use client";

import { useState } from "react";
import { Ranges } from "@/components/line-chart";
import { standing, type Peers, type Years } from "@/lib/details";
import { friendlyDate, signedPercent } from "@/lib/format";

const PERIODS: Record<string, Years> = { "1Y": "1", "3Y": "3", "5Y": "5" };
const COLUMNS = 34;

/** Every fund in the category as a dot, placed by its return, with yours picked out. */
export function PeerChart({ peers, code }: { peers: Peers; code: string }) {
  const options = Object.keys(PERIODS).filter((label) => standing(peers, code, PERIODS[label]));
  const [period, setPeriod] = useState(options[0]);
  const [picked, setPicked] = useState<string | null>(null);
  const place = period ? standing(peers, code, PERIODS[period]) : null;
  if (!place) return <p className="hint">This fund is too new to compare with others.</p>;

  const { funds, own, rank, average } = place;
  const [low, high] = [funds.at(-1)!.value, funds[0].value];
  const at = (value: number) => (high > low ? (value - low) / (high - low) : 0.5);
  const stacked = new Map<number, number>();
  // Yours is placed first so it always sits on the baseline.
  const dots = [own, ...funds.filter((fund) => fund.code !== code)].map((fund) => {
    const column = Math.round(at(fund.value) * (COLUMNS - 1));
    const row = stacked.get(column) ?? 0;
    stacked.set(column, row + 1);
    return { ...fund, x: 8 + column * 11, row };
  });
  const height = Math.max(...stacked.values()) * 11 + 10;
  const shown = funds.find((fund) => fund.code === picked) ?? own;
  const averageX = 8 + at(average) * (COLUMNS - 1) * 11;
  return (
    <div className="peers">
      <div className="peer-head">
        <p><strong>{rank}</strong> of {funds.length}<small>{period === "1Y" ? "by return over 1 year" : `by yearly return over ${PERIODS[period]} years`}</small></p>
        <Ranges options={options} value={period} onChange={(next) => { setPeriod(next); setPicked(null); }} />
      </div>
      <svg key={period} viewBox={`0 0 ${(COLUMNS - 1) * 11 + 16} ${height + 12}`} role="img" aria-label={`Ranked ${rank} of ${funds.length}. This fund ${signedPercent(own.value, 1)}, category average ${signedPercent(average, 1)}.`} onPointerLeave={() => setPicked(null)}>
        <line x1={averageX} x2={averageX} y1="0" y2={height + 6} />
        {dots.map((dot) => (
          <g key={dot.code} className={`${dot.code === code ? "own" : ""} ${dot.code === shown.code ? "picked" : ""}`} onPointerEnter={() => setPicked(dot.code)} onClick={() => setPicked(dot.code)}>
            <circle cx={dot.x} cy={height - dot.row * 11} r="5.5" fill="transparent" stroke="none" />
            <circle className="dot" cx={dot.x} cy={height - dot.row * 11} r={dot.code === code ? 5.2 : 4} style={{ "--i": dot.x / 11 } as React.CSSProperties} />
          </g>
        ))}
      </svg>
      <p className="peer-scale"><span>{signedPercent(low, 1)}</span><span>{signedPercent(high, 1)}</span></p>
      <p className="peer-shown" aria-live="polite"><span>{shown.code === code ? "This fund" : shown.name}</span><strong className={shown.value >= 0 ? "up" : "down"}>{signedPercent(shown.value, 1)}</strong></p>
      <p className="peer-shown"><span><i />Category average</span><strong>{signedPercent(average, 1)}</strong></p>
      <p className="hint">Direct plans{peers.date ? `, ${friendlyDate(peers.date)}` : ""}. A high rank one year often doesn&apos;t last.</p>
    </div>
  );
}
