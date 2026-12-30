"use client";

import { useMemo, useState } from "react";
import { saveSettings } from "@/app/actions";
import { Term } from "@/components/term";
import { useAction } from "@/components/toast";
import { inr } from "@/lib/format";
import { categoryColor } from "@/lib/palette";
import type { Holding, Settings } from "@/lib/types";

export function Mix({ holdings, current, settings }: { holdings: Holding[]; current: number; settings: Settings }) {
  const saved = useMemo(() => settings.targets ?? {}, [settings.targets]);
  const { pending, run } = useAction();
  const parts = useMemo(() => {
    const byCategory = new Map<string, { value: number; color: string }>();
    holdings.forEach((holding) => {
      const part = byCategory.get(holding.category);
      byCategory.set(holding.category, { value: (part?.value ?? 0) + holding.currentValue, color: "" });
    });
    Object.keys(saved).forEach((category) => { if (!byCategory.has(category) && saved[category] > 0) byCategory.set(category, { value: 0, color: "" }); });
    return [...byCategory].map(([category, part]) => ({ category, ...part, share: (part.value / current) * 100 })).sort((a, b) => b.value - a.value).map((part) => ({ ...part, color: categoryColor(part.category) }));
  }, [holdings, current, saved]);
  const actual = useMemo(() => Object.fromEntries(parts.map((part) => [part.category, Math.round(part.share)])), [parts]);
  const [targets, setTargets] = useState<Record<string, number>>(() => (Object.keys(saved).length ? { ...Object.fromEntries(parts.map((part) => [part.category, 0])), ...saved } : actual));
  const total = parts.reduce((sum, part) => sum + (targets[part.category] ?? 0), 0);
  const changed = parts.some((part) => targets[part.category] !== actual[part.category]);
  const equal = () => setTargets(Object.fromEntries(parts.map((part, i) => [part.category, Math.floor(100 / parts.length) + (i < 100 % parts.length ? 1 : 0)])));

  return (
    <section className="card">
      <div className="card-head">
        <div><h2>Rebalance</h2><p>Set a <Term word="drift">target split</Term> to see what you would need to move. Nothing here places a trade.</p></div>
        <div className="tools"><button className="link-button" onClick={equal}>Equal split</button><button className="link-button" onClick={() => setTargets(actual)} disabled={!changed}>Reset</button></div>
      </div>
      <div className="stack" aria-hidden="true">{parts.map((part) => <i key={part.category} style={{ flexGrow: total ? (targets[part.category] ?? 0) / total : 1, background: part.color }} />)}</div>
      <ul className="mix">
        {parts.map((part) => {
          const target = targets[part.category] ?? 0;
          const difference = total ? current * (target / total) - part.value : 0;
          return (
            <li key={part.category} style={{ "--dot": part.color } as React.CSSProperties}>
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
      <div className="mix-foot"><p className="hint">{Object.keys(saved).length ? `You'll be told, at most once a month, when any part is ${settings.drift ?? 5} points away from your target.` : "Save your target and you'll be told when your mix moves 5 points away from it."}</p>
        <div className="tools">{Object.keys(saved).length ? <button className="quiet-button" disabled={pending} onClick={() => run(() => saveSettings({ targets: {} }))}>Forget target</button> : null}<button className="button" disabled={pending || !total} onClick={() => run(() => saveSettings({ targets: Object.fromEntries(Object.entries(targets).filter(([, share]) => share > 0).map(([category, share]) => [category, Math.round((share / total) * 1000) / 10])) }))}>Save target</button></div></div>
    </section>
  );
}
