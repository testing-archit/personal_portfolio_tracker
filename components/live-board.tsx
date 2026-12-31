"use client";

import { useEffect, useState } from "react";
import { QuickLink } from "@/components/quick-link";
import { signedPercent, tone } from "@/lib/format";
import type { Tick } from "@/lib/live";
import { delayOf, isCurrent, tickerSlug } from "@/lib/tickers";

export const level = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clock = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
const dated = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

export function ago(time: number, now: number) {
  const seconds = Math.max(0, Math.round((now - time) / 1000));
  return seconds < 2 ? "just now" : seconds < 60 ? `${seconds} s ago` : seconds < 3600 ? `${Math.floor(seconds / 60)} min ago` : dated.format(time);
}

/** Prices that always come late say so: "15 min ago" alone looks as if they had stopped. */
export const when = (tick: Tick, now: number) => (delayOf(tick.id) && isCurrent(tick, now, 5) && now - tick.time > 60_000 ? `Delayed ${delayOf(tick.id)} min` : ago(tick.time, now));

/** Coloured with the day's change, except a line of the past month, which has its own direction. */
function Line({ points, month }: { points: number[]; month?: boolean }) {
  if (points.length < 2) return <svg className="tick-line" aria-hidden="true" />;
  const [low, high] = [Math.min(...points), Math.max(...points)];
  const path = points.map((price, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * 200).toFixed(1)} ${(4 + (1 - (price - low) / (high - low || 1)) * 40).toFixed(1)}`).join("");
  return <svg className={`tick-line ${month ? tone((points.at(-1)! / points[0] - 1) * 100) : ""}`} viewBox="0 0 200 48" preserveAspectRatio="none" aria-hidden="true"><path className="under" d={`${path}L200 48L0 48Z`} /><path className="edge" d={path} vectorEffect="non-scaling-stroke" /></svg>;
}

/** Prices that change as they're traded, for as long as the page is being looked at. */
export function useTicks(initial: Tick[]) {
  const [ticks, setTicks] = useState(() => new Map(initial.map((tick) => [tick.id, { ...tick, went: "" }])));
  const [heard, setHeard] = useState<number | null>(null);
  const [connected, setConnected] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    let source: EventSource | null = null;
    const open = () => {
      if (source || document.hidden) return;
      source = new EventSource("/live/stream");
      source.onopen = () => setConnected(true);
      source.onmessage = ({ data }) => {
        const fresh = JSON.parse(data) as Tick[];
        setHeard(Date.now());
        setTicks((old) => {
          const next = new Map(old);
          for (const tick of fresh) {
            const before = old.get(tick.id);
            next.set(tick.id, { ...tick, went: !before || before.price === tick.price ? (before?.went ?? "") : tick.price > before.price ? "went-up" : "went-down" });
          }
          return next;
        });
      };
      // The browser reconnects on its own, except after an outright refusal.
      source.onerror = () => { setConnected(false); if (source?.readyState === EventSource.CLOSED) { source = null; setTimeout(open, 3000); } };
    };
    const close = () => { source?.close(); source = null; setConnected(false); };
    // A page nobody is looking at doesn't need prices.
    const onView = () => (document.hidden ? close() : open());
    open();
    const timer = setInterval(() => setNow(Date.now()), 1000);
    document.addEventListener("visibilitychange", onView);
    return () => { close(); clearInterval(timer); document.removeEventListener("visibilitychange", onView); };
  }, []);

  return { ticks, heard, connected, now };
}

export function LiveBoard({ initial }: { initial: Tick[] }) {
  const { ticks, heard, connected, now } = useTicks(initial);
  const groups = [...new Set([...ticks.values()].map((tick) => tick.group))];
  return (
    <>
      <div className="live-head"><h1>Live markets</h1><p role="status"><i className={connected ? "live-dot" : "live-dot off"} />{connected ? "Live" : "Connecting"}{heard && now ? `. Last change ${clock.format(heard)}` : ""}</p></div>
      {!ticks.size ? <section className="card"><p className="hint">Waiting for the first prices.</p></section> : null}
      {["India", "Commodities and currencies", "World"].filter((group) => groups.includes(group)).map((group) => (
        <section key={group}>
          <h2 className="board-name">{group}</h2>
          <ul className="board">
            {[...ticks.values()].filter((tick) => tick.group === group).map((tick) => (
              <li key={tick.id} className={tone(tick.change)}>
                <p className="tick-name"><QuickLink href={`/live/${tickerSlug(tick.name)}`}>{tick.name}</QuickLink><span>{signedPercent(tick.change)}</span></p>
                <p className="tick-price"><span key={tick.price} className={tick.went}>{tick.prefix}{level.format(tick.price)}</span></p>
                <Line points={tick.line} month={tick.month} />
                <time dateTime={new Date(tick.time).toISOString()} suppressHydrationWarning>{when(tick, now ?? tick.time + 3_600_001)}{tick.month ? <span>Past month</span> : null}</time>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
