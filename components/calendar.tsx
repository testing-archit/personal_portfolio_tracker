"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Fold } from "@/components/fold";
import { friendlyDate, MONTHS, signedInr, signedPercent, tone } from "@/lib/format";
import type { DailyMovement } from "@/lib/types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

const day0 = (date: string) => Number(date.slice(5, 7)) * 6 + Number(date.slice(8, 10));

/** Markets close at weekends, so each month is a five-column week. */
export function Calendar({ movements }: { movements: DailyMovement[] }) {
  const [active, setActive] = useState<string | null>(null);
  const byDate = useMemo(() => new Map(movements.map((movement) => [movement.date, movement])), [movements]);
  const largest = useMemo(() => Math.max(0.5, ...movements.map((movement) => Math.abs(movement.change))), [movements]);
  const months = useMemo(() => [...new Set(movements.map((movement) => movement.date.slice(0, 7)))].slice(-6), [movements]);
  // Phones show one month at a time, so each day is big enough to tap.
  const [back, setBack] = useState(0);
  const chosen = months[months.length - 1 - back];
  const shown = byDate.get(active ?? "") ?? movements.at(-1);
  const up = movements.filter((movement) => movement.change > 0).length;
  const down = movements.filter((movement) => movement.change < 0).length;
  if (!shown) return null;

  return (
    <Fold title="Daily changes" note={`${up} days up and ${down} down in all`}>
      <div className="day-head">
        <div className="month-nav"><button className="icon-button" aria-label="Month before" disabled={back >= months.length - 1} onClick={() => setBack(back + 1)}><ChevronLeft size={18} /></button><button className="icon-button" aria-label="Month after" disabled={!back} onClick={() => setBack(back - 1)}><ChevronRight size={18} /></button></div>
        <p className="readout" aria-live="polite"><span>{friendlyDate(shown.date)}</span><strong className={tone(shown.change)}>{signedPercent(shown.change)}</strong><span className="money">{signedInr(shown.amount)}</span></p>
      </div>
      <div className="months" onPointerLeave={() => setActive(null)}>
        {months.map((month) => {
          const [year, number] = month.split("-").map(Number);
          const days = Array.from({ length: new Date(year, number, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)
            .map((date) => ({ date, weekday: (new Date(`${date}T12:00:00`).getDay() + 6) % 7 }))
            .filter((day) => day.weekday < 5);
          return (
            <div key={month} className={month === chosen ? "month on" : "month"}>
              <h3>{MONTHS[number - 1]}</h3>
              <div className="days">
                {DAYS.map((day) => <span key={day} className="dow"><abbr title={day}>{day[0]}</abbr></span>)}
                {days.map(({ date, weekday }, i) => {
                  const move = byDate.get(date);
                  const style = { gridColumnStart: i === 0 ? weekday + 1 : undefined, "--i": day0(date), "--strength": move ? `${14 + (Math.abs(move.change) / largest) * 56}%` : undefined } as React.CSSProperties;
                  const day = Number(date.slice(-2));
                  if (!move) return <span key={date} className="day" style={style}>{day}</span>;
                  return <button key={date} className={`day ${move.change > 0 ? "rise" : move.change < 0 ? "fall" : "flat"}`} style={style} aria-label={`${friendlyDate(date)}: ${signedPercent(move.change)}`} onPointerEnter={() => setActive(date)} onFocus={() => setActive(date)} onClick={() => setActive(date)}>{day}</button>;
                })}
              </div>
            </div>
          );
        })}
      </div>
    </Fold>
  );
}
