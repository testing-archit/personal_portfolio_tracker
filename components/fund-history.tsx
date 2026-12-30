"use client";

import { useState } from "react";
import { Ranges } from "@/components/line-chart";
import { Term } from "@/components/term";
import { friendlyDate, signedPercent, tone } from "@/lib/format";
import type { Fall } from "@/lib/history";
import { CardHead } from "@/components/card-head";

type Rolling = { years: number; returns: { date: string; value: number }[] };

export function FundHistory({ rolling, fall, ranks }: { rolling: Rolling[]; fall: Fall | null; ranks: { date: string; place: number; of: number }[] }) {
  const known = rolling.filter((item) => item.returns.length > 2);
  const [years, setYears] = useState(`${known.at(-1)?.years ?? 1}Y`);
  const shown = known.find((item) => `${item.years}Y` === years)?.returns;
  if (!shown && !fall && ranks.length < 2) return null;
  const values = shown?.map((item) => item.value) ?? [];
  const sorted = [...values].sort((a, b) => a - b);
  const most = Math.max(1, ...values.map(Math.abs));
  const above = Math.max(0, ...values);
  const span = above - Math.min(0, ...values) || 1;
  return (
    <section className="card">
      {shown ? <>
        <CardHead title={<><Term word="rolling" /></>} note={<>Held for {parseInt(years)} year{years === "1Y" ? "" : "s"}, for every month you could have started.</>}><Ranges options={known.map((item) => `${item.years}Y`)} value={years} onChange={setYears} /></CardHead>
        <div className="rolling-bars" role="img" aria-label={`From ${signedPercent(sorted[0], 1)} to ${signedPercent(sorted.at(-1)!, 1)} a year`}>{shown.map((item) => <i key={item.date} title={`Started ${friendlyDate(item.date)}: ${signedPercent(item.value, 1)} a year`} className={item.value >= 0 ? "rise" : "fall"} style={{ height: `${(Math.abs(item.value) / span) * 100}%`, top: `${((above - Math.max(0, item.value)) / span) * 100}%`, opacity: 0.55 + (Math.abs(item.value) / most) * 0.45 }} />)}</div>
        <dl className="split"><div><dt>Worst</dt><dd className={tone(sorted[0])}>{signedPercent(sorted[0], 1)}</dd></div><div><dt>Middle</dt><dd>{signedPercent(sorted[Math.floor(sorted.length / 2)], 1)}</dd></div><div><dt>Best</dt><dd className={sorted.at(-1)! >= 0 ? "up" : "down"}>{signedPercent(sorted.at(-1)!, 1)}</dd></div><div><dt>Lost money</dt><dd>{Math.round((values.filter((value) => value < 0).length / values.length) * 100)}% of the time</dd></div></dl>
      </> : null}
      {fall ? <p className="fall-line"><Term word="fall" />: <strong className="down">{signedPercent(fall.percent, 1)}</strong>, from {friendlyDate(fall.from)} to {friendlyDate(fall.bottom)}. {fall.back ? `Back to its old high after ${fall.days! > 60 ? `${Math.round(fall.days! / 30.44)} months` : `${fall.days} days`}.` : "It hasn't got back to that high yet."}</p> : null}
      {ranks.length > 1 ? <div className="rank-line"><p>1-year rank in its category: <strong>{ranks.at(-1)!.place} of {ranks.at(-1)!.of}</strong>, from {ranks[0].place} on {friendlyDate(ranks[0].date)}</p>
        <svg viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true"><path className="edge" vectorEffect="non-scaling-stroke" d={ranks.map((rank, i) => `${i ? "L" : "M"}${(i / (ranks.length - 1)) * 400} ${4 + ((rank.place - 1) / Math.max(1, rank.of - 1)) * 52}`).join("")} /></svg></div> : null}
    </section>
  );
}
