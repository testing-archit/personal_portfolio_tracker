"use client";

import Link from "next/link";
import { useState } from "react";
import { COIN, MARK } from "@/lib/brand";
import { compactInr, inr } from "@/lib/format";
import { project } from "@/lib/plan";

const RATE = 12;
// The hollow of the प in the logo, between its two uprights.
const TOP = 16, FLOOR = 37;
const HOLLOW = `M20 ${TOP}V27C20 34 25 ${FLOOR} 31 ${FLOOR}H44V${TOP}Z`;

/** The logo as a savings pot: it fills as the sliders move, your own money below and its growth on top. */
export function Pot() {
  const [monthly, setMonthly] = useState(10_000);
  const [years, setYears] = useState(15);
  const end = project(0, monthly, 0, RATE, years * 12).at(-1)!;
  // Amounts run from thousands to crores, so the level follows how many times bigger, not how much.
  const full = Math.min(1, Math.max(0.12, Math.log10(end.value / 5000) / Math.log10(180_000_000 / 5000)));
  const height = full * (FLOOR - TOP);
  const own = height * (end.paid / end.value);
  return (
    <div className="pot-scene">
      <div className="pot-picture" role="img" aria-label={`A pot holding ${compactInr(end.value)}: ${compactInr(end.paid)} put in and ${compactInr(end.value - end.paid)} of growth`}>
        <svg viewBox="4 -2 56 56" aria-hidden="true">
          <defs><clipPath id="hollow"><path d={HOLLOW} /></clipPath></defs>
          <g clipPath="url(#hollow)">
            <g className="pot-fill">
              <rect className="pot-growth" x="20" y={TOP} width="24" height={FLOOR - TOP} style={{ transform: `translateY(${FLOOR - TOP - height}px)` }} />
              <rect className="pot-own" x="20" y={TOP} width="24" height={FLOOR - TOP} style={{ transform: `translateY(${FLOOR - TOP - own}px)` }} />
            </g>
          </g>
          <path className="pot-line" pathLength={1} d={MARK} />
          <g key={`${monthly}-${years}`} className="pot-coin" style={{ "--rest": `${FLOOR - height - 10}px` } as React.CSSProperties}><circle cx="32" cy="8" r="4.6" fill={COIN} /><circle cx="32" cy="8" r="3.1" /></g>
        </svg>
      </div>
      <div className="pot-panel">
        <p className="pot-total" aria-live="polite"><strong>{compactInr(end.value)}</strong><span>in {years} {years === 1 ? "year" : "years"}</span></p>
        <ul><li><i className="own" />{compactInr(end.paid)} you put in</li><li><i />{compactInr(end.value - end.paid)} growth</li></ul>
        <label><span>Every month<output>{inr.format(monthly)}</output></span><input type="range" min={500} max={100_000} step={500} value={monthly} onChange={(event) => setMonthly(Number(event.target.value))} /></label>
        <label><span>For<output>{years} {years === 1 ? "year" : "years"}</output></span><input type="range" min={1} max={30} step={1} value={years} onChange={(event) => setYears(Number(event.target.value))} /></label>
        <p className="pot-note">Assumes steady {RATE}% a year. Real returns go up and down. <Link href="/sip-calculator">Change the rate</Link></p>
      </div>
    </div>
  );
}
