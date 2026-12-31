import { QuickLink } from "@/components/quick-link";
import type { CSSProperties } from "react";
import { shortDate, signedInr, signedPercent, tone } from "@/lib/format";
import type { Holding } from "@/lib/types";
import { worth } from "@/lib/totals";

type Sized = { holding: Holding; size: number };
type Tile = { holding: Holding; x: number; y: number; w: number; h: number };

/** Splits the area in two, again and again, so every tile's size matches its value. */
function layout(items: Sized[], x: number, y: number, w: number, h: number): Tile[] {
  if (items.length === 1) return [{ holding: items[0].holding, x, y, w, h }];
  const total = items.reduce((sum, item) => sum + item.size, 0);
  let cut = 1;
  let first = items[0].size;
  while (cut < items.length - 1 && Math.abs(first + items[cut].size - total / 2) < Math.abs(first - total / 2)) first += items[cut++].size;
  const share = first / total;
  // Percentages of a box about twice as wide as it is tall.
  return w * 2 > h
    ? [...layout(items.slice(0, cut), x, y, w * share, h), ...layout(items.slice(cut), x + w * share, y, w * (1 - share), h)]
    : [...layout(items.slice(0, cut), x, y, w, h * share), ...layout(items.slice(cut), x, y + h * share, w, h * (1 - share))];
}

export function Heatmap({ holdings }: { holdings: Holding[] }) {
  const sorted = [...holdings].sort((a, b) => b.currentValue - a.currentValue);
  // A holding under 1% still gets a tile big enough to see and tap.
  const least = worth(sorted) / 100 || 1;
  const sized = sorted.map((holding) => ({ holding, size: Math.max(holding.currentValue, least) }));
  const largest = Math.max(1, ...sorted.map((holding) => Math.abs(holding.lastMove?.percent ?? 0)));
  const date = sorted.flatMap((holding) => holding.lastMove?.date ?? []).sort().at(-1);
  return (
    <section className="card">
      <div className="card-head"><h2>How the day went</h2>{date ? <p>{shortDate(date)}. Bigger tiles are bigger holdings.</p> : null}</div>
      <div className="heatmap">
        {layout(sized, 0, 0, 100, 100).map(({ holding, x, y, w, h }, i) => {
          const move = holding.lastMove;
          const strength = move ? 22 + (Math.abs(move.percent) / largest) * 58 : 0;
          const label = `${holding.short_name}: ${move ? signedPercent(move.percent) : "No change yet"}`;
          return (
            <QuickLink key={holding.id} href={`/holding/${holding.id}`} className="tile" title={label} aria-label={label} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, "--i": i, "--tone": !move || tone(move.percent) === "flat" ? "var(--sunk)" : `color-mix(in srgb, var(${move.percent > 0 ? "--up-fill" : "--down-fill"}) ${strength}%, var(--card))` } as CSSProperties}>
              <span><b>{holding.short_name}</b><strong>{move ? signedPercent(move.percent) : "No change yet"}</strong>{move ? <small className="money">{signedInr(move.amount)}</small> : null}</span>
            </QuickLink>
          );
        })}
      </div>
    </section>
  );
}
