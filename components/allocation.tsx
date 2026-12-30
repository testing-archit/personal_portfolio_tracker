"use client";

import { useState } from "react";
import { compactInr } from "@/lib/format";
import { categoryColor } from "@/lib/palette";
import type { Holding } from "@/lib/types";
import { CardHead } from "@/components/card-head";

export function Allocation({ holdings, current }: { holdings: Holding[]; current: number }) {
  const [active, setActive] = useState<string | null>(null);
  const totals = new Map<string, number>();
  holdings.forEach((holding) => totals.set(holding.category, (totals.get(holding.category) ?? 0) + holding.currentValue));
  const sorted = [...totals].sort((a, b) => b[1] - a[1]).map(([category, value]) => ({ category, value, share: (value / current) * 100 }));
  const parts = sorted.map((part, i) => ({ ...part, from: sorted.slice(0, i).reduce((sum, before) => sum + before.share, 0) }));
  const shown = parts.find((part) => part.category === active) ?? parts[0];
  const gap = parts.length > 1 ? 1.2 : 0;
  return (
    <section className="card">
      <CardHead title={<>Where it&apos;s invested</>} />
      <div className="allocation" onPointerLeave={() => setActive(null)}>
        <div className="donut">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            {parts.map((part) => <circle key={part.category} cx="60" cy="60" r="48" pathLength={100} className={shown === part ? "on" : ""} style={{ stroke: categoryColor(part.category), strokeDasharray: `${Math.max(0.4, part.share - gap)} 100`, strokeDashoffset: -part.from }} onPointerEnter={() => setActive(part.category)} />)}
          </svg>
          <p><strong>{shown.share.toFixed(0)}%</strong><span>{shown.category}</span></p>
        </div>
        <ul className="legend">
          {parts.map((part) => <li key={part.category} className={shown === part ? "on" : ""} onPointerEnter={() => setActive(part.category)}><i style={{ background: categoryColor(part.category) }} /><span>{part.category}</span><span className="money">{compactInr(part.value)}</span><strong>{part.share.toFixed(0)}%</strong></li>)}
        </ul>
      </div>
    </section>
  );
}
