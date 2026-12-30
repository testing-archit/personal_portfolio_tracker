"use client";

import { QuickLink } from "@/components/quick-link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Search } from "lucide-react";
import { Badge } from "@/components/badge";
import { Sparkline } from "@/components/sparkline";
import { daysBetween } from "@/lib/dates";
import { inr, inrExact, shortDate, signedInr, signedPercent, tone } from "@/lib/format";
import type { Holding } from "@/lib/types";

/** With fewer than this, everything fits on a screen or two and searching only gets in the way. */
const MANY = 9;

type Filter = "all" | "mutual_fund" | "etf";
const COLUMNS = {
  name: { label: "Name", value: (holding: Holding) => holding.short_name.toLowerCase(), className: "" },
  average: { label: "Avg. price", value: (holding: Holding) => holding.averagePrice ?? 0, className: "c-price" },
  price: { label: "Latest price", value: (holding: Holding) => holding.price ?? 0, className: "c-price" },
  move: { label: "Day change", value: (holding: Holding) => holding.lastMove?.percent ?? 0, className: "c-move" },
  invested: { label: "Invested", value: (holding: Holding) => holding.invested_amount, className: "c-invested" },
  value: { label: "Current value", value: (holding: Holding) => holding.currentValue, className: "" },
  return: { label: "Returns", value: (holding: Holding) => holding.gainPercent, className: "c-return" },
};
type Column = keyof typeof COLUMNS;

export function Holdings({ holdings, quiet }: { holdings: Holding[]; quiet?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<{ by: Column; down: boolean }>({ by: "value", down: true });
  const [shows, setShows] = useState<"total" | "day">("total");
  const daily = shows === "day" && !quiet;
  const pick = COLUMNS[sort.by].value;
  const visible = holdings
    .filter((holding) => filter === "all" || holding.instrumentType === filter)
    .filter((holding) => `${holding.name} ${holding.short_name} ${holding.category}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => { const [x, y] = [pick(a), pick(b)]; return (x < y ? -1 : x > y ? 1 : 0) * (sort.down ? -1 : 1); });

  // Names start from A, numbers from the largest; a second click reverses.
  const sortBy = (by: Column) => setSort((now) => ({ by, down: now.by === by ? !now.down : by !== "name" }));
  const heading = (id: Column) => {
    const active = sort.by === id;
    return <th className={COLUMNS[id].className} aria-sort={active ? (sort.down ? "descending" : "ascending") : undefined}><button onClick={() => sortBy(id)}>{COLUMNS[id].label}{active ? (sort.down ? <ChevronDown size={13} /> : <ChevronUp size={13} />) : null}</button></th>;
  };

  return (
    <section className="card table-card">
      <div className="card-head">
        <h2>Holdings ({visible.length})</h2>
        <div className="ranges m-shows" role="group" aria-label="Percentage shown">{quiet ? <span>Total return</span> : <><button aria-pressed={!daily} onClick={() => setShows("total")}>Total return</button><button aria-pressed={daily} onClick={() => setShows("day")}>Day change</button></>}</div>
        {holdings.length < MANY ? null : <div className="tools">
          <label className="search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" aria-label="Search holdings" /></label>
          <select value={filter} onChange={(event) => setFilter(event.target.value as Filter)} aria-label="Show"><option value="all">All types</option><option value="mutual_fund">Mutual funds</option><option value="etf">ETFs and shares</option></select>
          <select className="sort-select" value={sort.by} onChange={(event) => { const by = event.target.value as Column; setSort({ by, down: by !== "name" }); }} aria-label="Sort holdings">{(["value", "return", "move", "invested", "name"] as Column[]).map((id) => <option key={id} value={id}>{COLUMNS[id].label}</option>)}</select>
        </div>}
      </div>
      <table>
        <thead><tr className="row-head">{heading("name")}<th className="c-trend">Trend</th>{heading("average")}{heading("price")}{quiet ? null : heading("move")}{heading("invested")}{heading("value")}{heading("return")}<th><span className="sr-only">Open</span></th></tr></thead>
        <tbody>
          {visible.map((holding, i) => {
            const colour = tone(holding.gain);
            const move = holding.lastMove;
            return (
              <tr key={holding.id} className="row" style={{ "--i": i } as React.CSSProperties} onClick={() => router.push(`/holding/${holding.id}`)}>
                <td><div className="named"><Badge name={holding.short_name} category={holding.category} /><span><QuickLink href={`/holding/${holding.id}`} onClick={(event) => event.stopPropagation()}>{holding.short_name}</QuickLink><small>{holding.category}</small></span></div></td>
                <td className="c-trend"><Sparkline trend={holding.trend} base={holding.averagePrice} /></td>
                <td className="c-price">{holding.averagePrice ? inrExact.format(holding.averagePrice) : "Unknown"}</td>
                <td className="c-price">{holding.price ? inrExact.format(holding.price) : "Unknown"}<small>{holding.priceDate ? shortDate(holding.priceDate) : ""}</small></td>
                {quiet ? null : <td className="c-move">{move ? <><span className={tone(move.amount)}>{signedPercent(move.percent)}</span><small>{daysBetween(move.since, move.date) > 5 ? `since ${shortDate(move.since)}` : <span className="money">{signedInr(move.amount)}</span>}</small></> : "None yet"}</td>}
                <td className="c-invested money">{inr.format(holding.invested_amount)}</td>
                <td><strong className="money">{inr.format(holding.currentValue)}</strong><small className={`m-return ${daily ? (move ? tone(move.amount) : "") : colour}`}>{daily ? (move ? signedPercent(move.percent) : "None yet") : signedPercent(holding.gainPercent)}</small></td>
                <td className={`c-return ${colour}`}><span className="money">{signedInr(holding.gain)}</span><small className={colour}>{signedPercent(holding.gainPercent)}</small></td>
                <td><ChevronRight size={16} aria-hidden="true" /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {visible.length === 0 ? <p className="nothing">No holdings match. Clear the search or choose All types.</p> : null}
    </section>
  );
}
