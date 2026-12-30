import { signedInr } from "@/lib/format";
import type { Holding } from "@/lib/types";

/** Gains grow right from zero and losses grow left, on one shared scale. */
export function Contribution({ holdings }: { holdings: Holding[] }) {
  const ordered = [...holdings].sort((a, b) => b.gain - a.gain);
  const low = Math.min(0, ...ordered.map((holding) => holding.gain));
  const high = Math.max(0, ...ordered.map((holding) => holding.gain));
  const spread = high - low || 1;
  const zero = (-low / spread) * 100;
  return (
    <section className="block" id="contribution">
      <div className="block-head"><h2>What made and lost money</h2></div>
      <ul className="bars">
        {ordered.map((holding) => {
          const width = (Math.abs(holding.gain) / spread) * 100;
          return (
            <li key={holding.id}>
              <span>{holding.short_name}</span>
              <div className="bar-track"><i className={holding.gain >= 0 ? "up" : "down"} style={{ left: `${holding.gain >= 0 ? zero : zero - width}%`, width: `${Math.max(width, 0.4)}%` }} /><em style={{ left: `${zero}%` }} /></div>
              <strong className={`money ${holding.gain >= 0 ? "up" : "down"}`}>{signedInr(holding.gain)}</strong>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
