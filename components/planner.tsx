"use client";

import { useMemo, useState } from "react";
import { compactInr, inr } from "@/lib/format";

function project(current: number, monthly: number, rate: number, months: number) {
  const r = rate / 1200;
  const grown = Math.pow(1 + r, months);
  return current * grown + (r ? monthly * ((grown - 1) / r) * (1 + r) : monthly * months);
}

export function Planner({ current }: { current: number }) {
  const [monthly, setMonthly] = useState(10000);
  const [years, setYears] = useState(10);
  const [rate, setRate] = useState(12);
  const bars = useMemo(() => Array.from({ length: years + 1 }, (_, year) => ({ year, total: project(current, monthly, rate, year * 12), paid: current + monthly * year * 12 })), [current, monthly, rate, years]);
  const end = bars[years];
  const goal = [500000, 1000000, 2500000, 5000000, 10000000, 50000000, 100000000].find((amount) => amount > current)!;
  const goalMonths = useMemo(() => {
    for (let month = 1; month <= 720; month++) if (project(current, monthly, rate, month) >= goal) return month;
    return null;
  }, [current, monthly, rate, goal]);
  const wait = goalMonths && [Math.floor(goalMonths / 12), goalMonths % 12].map((n, i) => (n ? `${n} ${i ? "month" : "year"}${n > 1 ? "s" : ""}` : "")).filter(Boolean).join(" and ");

  return (
    <section className="card">
      <div className="card-head"><div><h2>SIP calculator</h2><p>Assumes steady growth on top of what you hold today. Real returns go up and down.</p></div></div>
      <div className="planner">
        <div className="planner-inputs">
          <label><span>Monthly investment <output>{inr.format(monthly)}</output></span><input type="range" min="0" max="100000" step="1000" value={monthly} onChange={(event) => setMonthly(Number(event.target.value))} /></label>
          <label><span>Time period <output>{years} {years === 1 ? "year" : "years"}</output></span><input type="range" min="1" max="30" value={years} onChange={(event) => setYears(Number(event.target.value))} /></label>
          <label><span>Expected return <output>{rate}% a year</output></span><input type="range" min="1" max="20" step="0.5" value={rate} onChange={(event) => setRate(Number(event.target.value))} /></label>
        </div>
        <div className="planner-result">
          <p>Estimated value <strong className="money">{compactInr.format(end.total)}</strong></p>
          <p className="planner-split"><span><i className="paid" />Today&apos;s total plus deposits <b className="money">{compactInr.format(end.paid)}</b></span><span><i className="grown" />Growth <b className="money">{compactInr.format(end.total - end.paid)}</b></span></p>
          <div className="growth" aria-hidden="true">{bars.map((bar) => <div key={bar.year} style={{ height: `${(bar.total / end.total) * 100}%` }}><i style={{ height: `${(bar.paid / bar.total) * 100}%` }} /></div>)}</div>
          <p className="planner-goal">{wait ? <>You&apos;d reach {compactInr.format(goal)} in {wait}.</> : <>At this rate, {compactInr.format(goal)} is more than 60 years away.</>}</p>
        </div>
      </div>
    </section>
  );
}
