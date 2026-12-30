"use client";

import { useMemo, useState } from "react";
import { inr } from "@/lib/format";
import { noteColor } from "@/lib/palette";
import type { Holding } from "@/lib/types";

export function Mix({ holdings, current }: { holdings: Holding[]; current: number }) {
  const parts = useMemo(() => {
    const byCategory = new Map<string, { value: number; color: string }>();
    holdings.forEach((holding, i) => {
      const part = byCategory.get(holding.category);
      byCategory.set(holding.category, { value: (part?.value ?? 0) + holding.currentValue, color: part?.color ?? noteColor(i) });
    });
    return [...byCategory].map(([category, part]) => ({ category, ...part, share: (part.value / current) * 100 })).sort((a, b) => b.value - a.value);
  }, [holdings, current]);
  const actual = useMemo(() => Object.fromEntries(parts.map((part) => [part.category, Math.round(part.share)])), [parts]);
  const [targets, setTargets] = useState<Record<string, number>>(actual);
  const total = parts.reduce((sum, part) => sum + (targets[part.category] ?? 0), 0);
  const changed = parts.some((part) => targets[part.category] !== actual[part.category]);
  const equal = () => setTargets(Object.fromEntries(parts.map((part, i) => [part.category, Math.floor(100 / parts.length) + (i < 100 % parts.length ? 1 : 0)])));

  return (
    <section className="block" id="mix">
      <div className="block-head">
        <div><h2>Mix</h2><p>Drag a slider to see what a different split would take. Nothing here places a trade.</p></div>
        <div className="tools"><button className="quiet-button" onClick={equal}>Split equally</button><button className="quiet-button" onClick={() => setTargets(actual)} disabled={!changed}>Back to actual</button></div>
      </div>
      <div className="stack" aria-hidden="true">{parts.map((part) => <i key={part.category} style={{ flexGrow: total ? (targets[part.category] ?? 0) / total : 1, background: part.color }} />)}</div>
      <ul className="mix">
        {parts.map((part) => {
          const target = targets[part.category] ?? 0;
          const difference = total ? current * (target / total) - part.value : 0;
          return (
            <li key={part.category} style={{ "--note": part.color } as React.CSSProperties}>
              <label>
                <span><i />{part.category}</span>
                <input type="range" min="0" max="100" value={target} onChange={(event) => setTargets((previous) => ({ ...previous, [part.category]: Number(event.target.value) }))} />
                <output>{total ? ((target / total) * 100).toFixed(0) : 0}%</output>
              </label>
              <small className="money">{!changed ? inr.format(part.value) : Math.abs(difference) < 50 ? "No change" : `${difference > 0 ? "Add" : "Take out"} ${inr.format(Math.abs(difference))}`}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
