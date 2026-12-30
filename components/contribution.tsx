import { QuickLink } from "@/components/quick-link";
import { signedInr, tone } from "@/lib/format";
import { Badge } from "@/components/badge";
import type { Holding } from "@/lib/types";
import { Fold } from "@/components/fold";

/** Gains grow right from zero and losses grow left, on one shared scale. */
export function Contribution({ holdings }: { holdings: Holding[] }) {
  const ordered = [...holdings].sort((a, b) => b.gain - a.gain);
  const low = Math.min(0, ...ordered.map((holding) => holding.gain));
  const high = Math.max(0, ...ordered.map((holding) => holding.gain));
  const spread = high - low || 1;
  const zero = (-low / spread) * 100;
  return (
    <Fold title="Gain or loss by holding" note={tone(ordered[0].gain, 0) === "up" ? `${ordered[0].short_name} has made the most` : "Nothing is in profit yet"} value={<span className={`money ${tone(ordered[0].gain, 0)}`}>{signedInr(ordered[0].gain)}</span>}>
      <ul className="bars">
        {ordered.map((holding) => {
          const width = (Math.abs(holding.gain) / spread) * 100;
          return (
            <li key={holding.id}>
              <span className="named"><Badge name={holding.short_name} category={holding.category} /><QuickLink href={`/holding/${holding.id}`}>{holding.short_name}</QuickLink></span>
              <div className="bar-track"><i className={tone(holding.gain, 0)} style={{ left: `${holding.gain >= 0 ? zero : zero - width}%`, width: `${Math.max(width, 0.4)}%` }} /><em style={{ left: `${zero}%` }} /></div>
              <strong className={`money ${tone(holding.gain, 0)}`}>{signedInr(holding.gain)}</strong>
            </li>
          );
        })}
      </ul>
    </Fold>
  );
}
