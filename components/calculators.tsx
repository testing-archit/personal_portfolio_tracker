"use client";

import { useState } from "react";
import { compactInr, inr, MONTHS } from "@/lib/format";
import { monthlyNeeded, monthsTo, project, retirementPot, withdraw } from "@/lib/plan";
import { CardHead } from "@/components/card-head";

const LEVELS = [100_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000, 20_000_000, 50_000_000, 100_000_000];

function Slide({ label, value, onChange, min, max, step, show }: { label: string; value: number; onChange: (value: number) => void; min: number; max: number; step: number; show: string }) {
  return <label className="rate"><span>{label}<output>{show}</output></span><input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

function Chart({ values, under, label }: { values: number[]; under?: number[]; label: string }) {
  const top = Math.max(...values, 1);
  const line = (points: number[]) => points.map((value, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * 300).toFixed(1)} ${(106 - (value / top) * 98).toFixed(1)}`).join("");
  return (
    <figure className="goal-path tall" role="img" aria-label={label}>
      <svg viewBox="0 0 300 106" preserveAspectRatio="none" aria-hidden="true"><path d={`${line(values)}L300 106L0 106Z`} className="grown" />{under ? <path d={`${line(under)}L300 106L0 106Z`} className="added" /> : null}<path d={line(values)} className="edge" vectorEffect="non-scaling-stroke" /></svg>
      {under ? <figcaption><span><i className="added" />Put in</span><span><i className="grown" />Growth</span></figcaption> : null}
    </figure>
  );
}

const span = (months: number) => { const [years, rest] = [Math.floor(months / 12), months % 12]; return [years ? `${years} year${years > 1 ? "s" : ""}` : "", rest ? `${rest} month${rest > 1 ? "s" : ""}` : ""].filter(Boolean).join(" ") || "now"; };
const monthName = (today: string, months: number) => { const at = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1 + months; return `${MONTHS[at % 12].slice(0, 3)} ${Math.floor(at / 12)}`; };

/** `step` is the yearly rise it starts with; leave it out to hide that choice. */
export function WhatIf({ current, monthly: usual, today, step }: { current: number; monthly: number; today: string; step?: number }) {
  const [monthly, setMonthly] = useState(usual);
  const [stepUp, setStepUp] = useState(step ?? 0);
  const [rate, setRate] = useState(12);
  const [years, setYears] = useState(10);
  const path = project(current, monthly, stepUp, rate, years * 12);
  const end = path.at(-1)!;
  const flat = stepUp ? project(current, monthly, 0, rate, years * 12).at(-1)!.value : 0;
  const marks = LEVELS.filter((level) => level > current).slice(0, 4).map((level) => ({ level, months: monthsTo(level, current, monthly, stepUp, rate) }));
  return (
    <div className="calc">
      <div>
        <Slide label="Each month" value={monthly} onChange={setMonthly} min={0} max={Math.max(100_000, usual * 4)} step={500} show={inr.format(monthly)} />
        {step === undefined ? null : <Slide label="Raise it every year by" value={stepUp} onChange={setStepUp} min={0} max={25} step={1} show={`${stepUp}%`} />}
        <Slide label="Growth a year" value={rate} onChange={setRate} min={1} max={20} step={0.5} show={`${rate}%`} />
        <Slide label="For" value={years} onChange={setYears} min={1} max={30} step={1} show={span(years * 12)} />
      </div>
      <div>
        <p className="big money">{compactInr(end.value)}<small> in {span(years * 12)}</small></p>
        <p className="muted">You&apos;d have put in <span className="money">{compactInr(end.paid)}</span>.{stepUp ? <> Raising it yearly adds <span className="money">{compactInr(end.value - flat)}</span>.</> : null}</p>
        <Chart values={path.map((point) => point.value)} under={path.map((point) => point.paid)} label={`Grows to ${compactInr(end.value)}`} />
        <ul className="reach">{marks.map(({ level, months }) => <li key={level}><strong>{compactInr(level)}</strong><span>{months === null ? "Not in 60 years" : monthName(today, months)}</span></li>)}</ul>
      </div>
    </div>
  );
}

/** `open` also asks what is saved already and how fast prices rise, which the app knows. */
export function Retirement({ current: saved, inflation: usual, open }: { current: number; inflation: number; open?: boolean }) {
  const [current, setCurrent] = useState(saved);
  const [inflation, setInflation] = useState(usual);
  const [age, setAge] = useState(30);
  const [stop, setStop] = useState(60);
  const [spend, setSpend] = useState(50_000);
  const [rate, setRate] = useState(11);
  const left = Math.max(1, stop - age);
  const then = spend * Math.pow(1 + inflation / 100, left);
  const pot = retirementPot(then, Math.max(5, 90 - stop), inflation, 7);
  const need = monthlyNeeded(pot, current, rate, left * 12);
  const path = project(current, need, 0, rate, left * 12);
  return (
    <div className="calc">
      <div>
        <Slide label="Your age" value={age} onChange={(value) => { setAge(value); if (stop <= value) setStop(value + 1); }} min={18} max={74} step={1} show={`${age}`} />
        <Slide label="Stop working at" value={stop} onChange={(value) => setStop(Math.max(value, age + 1))} min={35} max={75} step={1} show={`${stop}`} />
        <Slide label="Monthly spending, in today's money" value={spend} onChange={setSpend} min={10_000} max={300_000} step={5000} show={inr.format(spend)} />
        <Slide label="Growth a year until then" value={rate} onChange={setRate} min={4} max={16} step={0.5} show={`${rate}%`} />
        {open ? <><Slide label="Already invested" value={current} onChange={setCurrent} min={0} max={20_000_000} step={50_000} show={compactInr(current)} /><Slide label="Prices rise a year by" value={inflation} onChange={setInflation} min={2} max={10} step={0.5} show={`${inflation}%`} /></> : null}
      </div>
      <div>
        <p className="big money">{compactInr(pot)}<small> needed at {stop}</small></p>
        <p className="muted">{need > 0 ? <>About <strong className="money">{inr.format(Math.ceil(need / 100) * 100)}</strong> a month from now gets you there.</> : "What you have already gets you there at this growth."}</p>
        <Chart values={path.map((point) => point.value)} under={path.map((point) => point.paid)} label={`Grows to ${compactInr(pot)} by ${stop}`} />
        <p className="hint"><span className="money">{inr.format(spend)}</span> of spending today would be about <span className="money">{inr.format(Math.round(then / 100) * 100)}</span> by then, with prices rising {inflation.toFixed(1)}% a year. The money is planned to last until 90, growing 7% a year after you stop.</p>
      </div>
    </div>
  );
}

export function Withdrawal({ current }: { current: number }) {
  const [amount, setAmount] = useState(Math.max(100_000, Math.round(current / 50_000) * 50_000));
  const [monthly, setMonthly] = useState(Math.max(1000, Math.round((amount * 0.005) / 500) * 500));
  const [rise, setRise] = useState(5);
  const [rate, setRate] = useState(8);
  const { path, lasts } = withdraw(amount, monthly, rise, rate);
  const shown = path.filter((_, i) => i % Math.ceil(path.length / 120) === 0 || i === path.length - 1);
  return (
    <div className="calc">
      <div>
        <Slide label="Starting with" value={amount} onChange={setAmount} min={100_000} max={Math.max(50_000_000, amount)} step={50_000} show={compactInr(amount)} />
        <Slide label="Taken out each month" value={monthly} onChange={setMonthly} min={1000} max={300_000} step={500} show={inr.format(monthly)} />
        <Slide label="Rising every year by" value={rise} onChange={setRise} min={0} max={12} step={0.5} show={`${rise}%`} />
        <Slide label="Growth a year" value={rate} onChange={setRate} min={1} max={14} step={0.5} show={`${rate}%`} />
      </div>
      <div>
        <p className="big">{lasts === null ? "Over 60 years" : span(lasts)}<small>{lasts === null ? " without running out" : " until it runs out"}</small></p>
        <p className="muted">The first year takes out {((monthly * 12) / amount * 100).toFixed(1)}% of it.</p>
        <Chart values={shown} label={lasts === null ? "Doesn't run out" : `Runs out after ${span(lasts)}`} />
        <p className="hint">A bad few years at the start would make it run out sooner. Tax on withdrawals isn&apos;t counted.</p>
      </div>
    </div>
  );
}

const TOOLS = ["What if", "Retirement", "Monthly withdrawal"] as const;

export function Calculators(props: { current: number; monthly: number; today: string; inflation: number }) {
  const [tool, setTool] = useState<(typeof TOOLS)[number]>("What if");
  return (
    <section className="card">
      <CardHead title="Look ahead" note="Steady growth is assumed. Real returns go up and down." />
      <div className="segmented" role="group" aria-label="Calculator">{TOOLS.map((name) => <button key={name} type="button" aria-pressed={tool === name} onClick={() => setTool(name)}>{name}</button>)}</div>
      {tool === "What if" ? <WhatIf {...props} step={0} /> : tool === "Retirement" ? <Retirement {...props} /> : <Withdrawal {...props} />}
    </section>
  );
}
