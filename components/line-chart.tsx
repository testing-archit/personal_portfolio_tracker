"use client";

import { useId, useState } from "react";
import { friendlyDate, shortDate } from "@/lib/format";

const W = 1000;
const H = 200;

type Props = {
  label: string;
  dates: string[];
  values: number[];
  /** A dashed line to measure against, such as money put in. The chart is green above it and red below it. */
  base?: { label: string; values: number[] };
  /** The values are gains, so without a base they're still green above zero and red below it. */
  signed?: boolean;
  second?: number[] | null;
  markers?: number[];
  describe: (i: number) => string;
  tip: (i: number) => React.ReactNode;
  onActive?: (i: number | null) => void;
  /** How to write the dates, when they carry a time as well. */
  written?: { tip: (date: string) => string; axis: (date: string) => string };
};

export function LineChart({ label, dates, values, base, signed, second, markers = [], describe, tip, onActive, written }: Props) {
  const [active, setOwn] = useState<number | null>(null);
  const gradient = useId();
  const setActive = (i: number | null) => { if (i !== active) { setOwn(i); onActive?.(i); } };
  const last = values.length - 1;
  const all = [...values, ...(base?.values ?? []), ...(second ?? [])];
  const low = Math.min(...all);
  const high = Math.max(...all);
  const room = Math.max(high - low, high * 0.001) * 0.08;
  const x = (i: number) => (last ? (i / last) * 100 : 100);
  const y = (value: number) => ((high + room - value) / (high - low + room * 2)) * 100;
  const path = (points: number[]) => points.map((value, i) => `${i ? "L" : "M"}${(x(i) * W / 100).toFixed(1)} ${(y(value) * H / 100).toFixed(1)}`).join("");
  const line = path(values);
  // A line that runs along its base is neither, so it stays green rather than vanish.
  const side = (i: number) => (base || signed ? (values[i] < (base?.values[i] ?? 0) ? "down" : "up") : "");
  // The shading runs to the base, so gains rise from it and losses hang below.
  const under = base ? path(base.values) : "";
  const between = base ? `${line}L${base.values.map((value, i) => `${(x(i) * W / 100).toFixed(1)} ${(y(value) * H / 100).toFixed(1)}`).reverse().join("L")}Z` : `${line}L${W} ${H}L0 ${H}Z`;
  const at = Math.min(active ?? last, last);
  const longSpan = dates[0].slice(0, 4) !== dates[last].slice(0, 4);
  const axis = written?.axis ?? (longSpan ? friendlyDate : shortDate);

  function onPointer(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(last, Math.round(((event.clientX - box.left) / box.width) * last))));
  }

  function onKey(event: React.KeyboardEvent) {
    const moves: Record<string, number> = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last };
    if (!(event.key in moves)) return;
    event.preventDefault();
    setActive(Math.max(0, Math.min(last, moves[event.key])));
  }

  return (
    <>
      <div className={values[last] >= (base ? base.values[last] : signed ? 0 : values[0]) ? "plot rising" : "plot falling"} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={last} aria-valuenow={at} aria-valuetext={describe(at)} onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onKeyDown={onKey}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={gradient} className={base ? "up" : undefined} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.32" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient>
            {base ? <>
              <linearGradient id={`${gradient}-loss`} className="down" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0" /><stop offset="1" stopColor="currentColor" stopOpacity="0.32" /></linearGradient>
              <clipPath id={`${gradient}-above`}><path d={`${under}V${-H}H0Z`} /></clipPath><clipPath id={`${gradient}-below`}><path d={`${under}V${H * 2}H0Z`} /></clipPath>
            </> : null}
          </defs>
          {base ? null : <path d={between} fill={`url(#${gradient})`} />}
          {base ? <path d={under} className="invested" vectorEffect="non-scaling-stroke" /> : null}
          {second ? <path d={path(second)} className="nifty" vectorEffect="non-scaling-stroke" /> : null}
          {base ? (["above", "below"] as const).map((part) => (
            <g key={part} className={part === "above" ? "up" : "down"} clipPath={`url(#${gradient}-${part})`}>
              <path d={between} fill={`url(#${gradient}${part === "above" ? "" : "-loss"})`} />
              <path d={line} className="line" vectorEffect="non-scaling-stroke" />
            </g>
          )) : <path d={line} className="line" vectorEffect="non-scaling-stroke" />}
        </svg>
        {base ? <span className="invested-label" style={{ top: `${y(base.values[0])}%` }}>{base.label}</span> : null}
        {markers.map((i) => <i key={i} className="marker" style={{ left: `${x(i)}%`, top: `${y(values[i])}%` }} />)}
        {active === null ? <i className={`pulse ${side(last)}`} style={{ left: `${x(last)}%`, top: `${y(values[last])}%` }} /> : <>
          <i className="guide" style={{ left: `${x(at)}%` }}><b className={side(at)} style={{ top: `${y(values[at])}%` }} /></i>
          <div className="tip" style={at > last / 2 ? { right: `calc(${100 - x(at)}% + 12px)` } : { left: `calc(${x(at)}% + 12px)` }}><span>{(written?.tip ?? friendlyDate)(dates[at])}</span>{tip(at)}</div>
        </>}
      </div>
      <div className="axis" aria-hidden="true"><span>{axis(dates[0])}</span>{last > 3 ? <span>{axis(dates[Math.round(last / 2)])}</span> : null}<span>{axis(dates[last])}</span></div>
    </>
  );
}

export function Ranges<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T; onChange: (value: T) => void }) {
  return <div className="ranges" role="group" aria-label="Time range">{options.map((item) => <button key={item} aria-pressed={value === item} onClick={() => onChange(item)}>{item}</button>)}</div>;
}
