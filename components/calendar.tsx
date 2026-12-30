"use client";

import { useMemo, useState } from "react";
import { friendlyDate, signedInr, signedPercent } from "@/lib/format";
import type { DailyMovement } from "@/lib/types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

/** Markets close at weekends, so each month is a five-column week. */
export function Calendar({ movements }: { movements: DailyMovement[] }) {
  const [active, setActive] = useState<string | null>(null);
  const byDate = useMemo(() => new Map(movements.map((movement) => [movement.date, movement])), [movements]);
  const largest = useMemo(() => Math.max(0.5, ...movements.map((movement) => Math.abs(movement.change))), [movements]);
  const months = useMemo(() => [...new Set(movements.map((movement) => movement.date.slice(0, 7)))].slice(-6), [movements]);
  const shown = byDate.get(active ?? "") ?? movements.at(-1);
  const up = movements.filter((movement) => movement.change > 0).length;
  const down = movements.filter((movement) => movement.change < 0).length;
  if (!shown) return null;

  return (
    <section className="block" id="calendar">
      <div className="block-head">
        <div><h2>Day by day</h2><p>{up} days up and {down} down since you started.</p></div>
        <p className="readout" aria-live="polite"><span>{friendlyDate(shown.date)}</span><strong className={shown.change >= 0 ? "up" : "down"}>{signedPercent(shown.change)}</strong><span className="money">{signedInr(shown.amount)}</span></p>
      </div>
      <div className="months" onPointerLeave={() => setActive(null)}>
        {months.map((month) => {
          const [year, number] = month.split("-").map(Number);
          const days = Array.from({ length: new Date(year, number, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)
            .map((date) => ({ date, weekday: (new Date(`${date}T12:00:00`).getDay() + 6) % 7 }))
            .filter((day) => day.weekday < 5);
          return (
            <div key={month} className="month">
              <h3>{new Intl.DateTimeFormat("en-IN", { month: "long" }).format(new Date(year, number - 1, 1))}</h3>
              <div className="days">
                {DAYS.map((day) => <span key={day} className="dow"><abbr title={day}>{day[0]}</abbr></span>)}
                {days.map(({ date, weekday }, i) => {
                  const move = byDate.get(date);
                  const style = { gridColumnStart: i === 0 ? weekday + 1 : undefined, "--strength": move ? `${18 + (Math.abs(move.change) / largest) * 82}%` : undefined } as React.CSSProperties;
                  const day = Number(date.slice(-2));
                  if (!move) return <span key={date} className="day" style={style}>{day}</span>;
                  return <button key={date} className={`day ${move.change > 0 ? "rise" : move.change < 0 ? "fall" : "flat"}${Math.abs(move.change) / largest > 0.55 ? " strong" : ""}`} style={style} aria-label={`${friendlyDate(date)}: ${signedPercent(move.change)}`} onPointerEnter={() => setActive(date)} onFocus={() => setActive(date)} onClick={() => setActive(date)}>{day}</button>;
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
