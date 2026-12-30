"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { friendlyDate, inr, shortDate, signedInr, signedPercent } from "@/lib/format";
import type { PortfolioPoint } from "@/lib/types";

type Range = "1W" | "1M" | "3M" | "All";
const RANGES: Record<Range, number> = { "1W": 6, "1M": 22, "3M": 64, All: Infinity };
const W = 1000;
const H = 320;
const SAMPLES = 160;
const REPLAY_MS = 1700;

type Props = { series: PortfolioPoint[]; nifty: number[] | null; invested: number; current: number };

/** Every range is drawn with the same number of points, so one shape can morph into another. */
function resample(values: number[]) {
  if (values.length === 1) return Array.from({ length: SAMPLES }, () => values[0]);
  return Array.from({ length: SAMPLES }, (_, i) => {
    const at = (i / (SAMPLES - 1)) * (values.length - 1);
    const low = Math.floor(at);
    const high = Math.min(values.length - 1, low + 1);
    return values[low] + (values[high] - values[low]) * (at - low);
  });
}

export function ValueChart({ series, nifty, invested, current }: Props) {
  const [range, setRange] = useState<Range>("All");
  const [showNifty, setShowNifty] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [replay, setReplay] = useState<number | null>(null);
  const touched = useRef(false);

  const start = Math.max(0, series.length - 1 - RANGES[range]);
  const points = useMemo(() => series.slice(start), [series, start]);
  const index = useMemo(() => nifty?.slice(start) ?? null, [nifty, start]);

  // On opening, the chart replays the portfolio's history once and the total follows it.
  useEffect(() => {
    if (series.length < 8 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let began = 0;
    const step = (now: number) => {
      began ||= now;
      const t = Math.min(1, (now - began) / REPLAY_MS);
      if (t === 1 || touched.current) return setReplay(null);
      setReplay(1 - Math.pow(1 - t, 2.2));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [series.length]);

  const { top, bottom } = useMemo(() => {
    const all = [...points.map((point) => point.value), invested, ...(showNifty && index ? index : [])];
    const low = Math.min(...all);
    const high = Math.max(...all);
    const room = Math.max(1, high - low) * 0.12;
    return { top: high + room, bottom: low - room };
  }, [points, invested, showNifty, index]);

  const y = (value: number) => ((top - value) / (top - bottom)) * H;
  const path = (values: number[]) => resample(values).map((value, i) => `${i ? "L" : "M"}${((i / (SAMPLES - 1)) * W).toFixed(1)} ${y(value).toFixed(1)}`).join(" ");
  const line = path(points.map((point) => point.value));
  const costY = y(invested);
  const area = `${line} L${W} ${costY.toFixed(1)} L0 ${costY.toFixed(1)} Z`;
  const shape = (d: string) => ({ d: `path("${d}")` }) as React.CSSProperties;

  const last = points.length - 1;
  const active = replay !== null ? Math.round(replay * last) : Math.min(picked ?? last, last);
  const isLatest = active === last;
  const point = points[active];
  const value = isLatest ? current : point.value;
  const gain = value - invested;
  const x = last ? (active / last) * 100 : 100;
  const reveal = replay !== null ? replay * 100 : 100;
  const niftyValue = index?.[active];

  function pick(next: number | null) {
    touched.current = true;
    setReplay(null);
    setPicked(next === null ? null : Math.max(0, Math.min(last, next)));
  }

  function onPointer(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    pick(Math.round(((event.clientX - box.left) / box.width) * last));
  }

  function onKey(event: React.KeyboardEvent) {
    const moves: Record<string, number> = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: last };
    if (!(event.key in moves)) return;
    event.preventDefault();
    pick(moves[event.key]);
  }

  const months = useMemo(() => {
    const marks = points.flatMap((item, i) => (i && item.date.slice(0, 7) !== points[i - 1].date.slice(0, 7) ? [{ i, date: item.date }] : []));
    return marks.filter((mark) => mark.i / last > 0.05 && mark.i / last < 0.95);
  }, [points, last]);

  return (
    <div className="value">
      <div className="value-head">
        <div>
          <p className="value-date">{isLatest ? "Worth now" : `Worth on ${friendlyDate(point.date)}`}</p>
          <p className="value-total money">{inr.format(value)}</p>
          <p className="value-gain">
            <strong className={`money ${gain >= 0 ? "up" : "down"}`}>{signedInr(gain)}</strong>
            <span>{gain >= 0 ? "above" : "below"} what you put in, {signedPercent((gain / invested) * 100)}</span>
          </p>
        </div>
        <div className="value-controls">
          <div className="segmented" role="group" aria-label="Time range">
            {(Object.keys(RANGES) as Range[]).map((item) => <button key={item} aria-pressed={range === item} onClick={() => { setRange(item); pick(null); }}>{item}</button>)}
          </div>
          {nifty ? <label className="switch"><input type="checkbox" checked={showNifty} onChange={(event) => setShowNifty(event.target.checked)} /><span /> Compare with Nifty 50</label> : null}
          {niftyValue !== undefined ? <p className={showNifty ? "value-nifty" : "value-nifty off"}><i /> Same money in the index: <span className="money">{inr.format(niftyValue)}</span></p> : null}
        </div>
      </div>

      <div
        className="plot"
        role="slider"
        tabIndex={0}
        aria-label="Portfolio value by date"
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={active}
        aria-valuetext={`${friendlyDate(point.date)}, ${inr.format(value)}`}
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={() => pick(null)}
        onBlur={() => setPicked(null)}
        onKeyDown={onKey}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" style={{ clipPath: `inset(-20px ${100 - reveal}% -20px 0)` }}>
          <defs>
            <clipPath id="above"><rect className="cost-clip" x="0" y="-50" width={W} height={costY + 50} /></clipPath>
            <clipPath id="below"><rect className="cost-clip" x="0" y={costY} width={W} height={H + 50} /></clipPath>
          </defs>
          <path d={area} style={shape(area)} className="fill-up" clipPath="url(#above)" />
          <path d={area} style={shape(area)} className="fill-down" clipPath="url(#below)" />
          {index ? <path d={path(index)} style={shape(path(index))} className={showNifty ? "line-nifty on" : "line-nifty"} vectorEffect="non-scaling-stroke" /> : null}
          <path d={line} style={shape(line)} className="line-up" clipPath="url(#above)" vectorEffect="non-scaling-stroke" />
          <path d={line} style={shape(line)} className="line-down" clipPath="url(#below)" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="cost" style={{ top: `${(costY / H) * 100}%` }}><span>You put in <b className="money">{inr.format(invested)}</b></span></div>
        <div className={isLatest ? "cursor latest" : "cursor"} style={{ left: `${x}%` }}><i className={point.value >= invested ? "up" : "down"} style={{ top: `${(y(point.value) / H) * 100}%` }} /></div>
      </div>
      <div className="axis" aria-hidden="true">
        <span style={{ left: 0 }}>{shortDate(points[0].date)}</span>
        {months.map((mark) => <span key={mark.date} className="axis-mid" style={{ left: `${(mark.i / last) * 100}%` }}>{new Intl.DateTimeFormat("en-IN", { month: "short" }).format(new Date(`${mark.date}T12:00:00`))}</span>)}
        <span className="axis-end">{shortDate(points[last].date)}</span>
      </div>
    </div>
  );
}
