import { QuickLink } from "@/components/quick-link";
import { signedInr } from "@/lib/format";
import { Badge } from "@/components/badge";
import type { Holding } from "@/lib/types";

/** Gains grow right from zero and losses grow left, on one shared scale. */
export function Contribution({ holdings }: { holdings: Holding[] }) {
  const ordered = [...holdings].sort((a, b) => b.gain - a.gain);
  const low = Math.min(0, ...ordered.map((holding) => holding.gain));
  const high = Math.max(0, ...ordered.map((holding) => holding.gain));
  const spread = high - low || 1;
  const zero = (-low / spread) * 100;
  return (
    <section className="card">
      <div className="card-head"><h2>Gain or loss by holding</h2></div>
      <ul className="bars">
        {ordered.map((holding) => {
          const width = (Math.abs(holding.gain) / spread) * 100;
          return (
            <li key={holding.id}>
              <span className="named"><Badge name={holding.short_name} category={holding.category} /><QuickLink href={`/holding/${holding.id}`}>{holding.short_name}</QuickLink></span>
              <div className="bar-track"><i className={holding.gain >= 0 ? "up" : "down"} style={{ left: `${holding.gain >= 0 ? zero : zero - width}%`, width: `${Math.max(width, 0.4)}%` }} /><em style={{ left: `${zero}%` }} /></div>
              <strong className={`money ${holding.gain >= 0 ? "up" : "down"}`}>{signedInr(holding.gain)}</strong>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
