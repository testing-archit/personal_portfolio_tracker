import type { PricePoint } from "@/lib/types";

/** Price since purchase, with the purchase price as a baseline. */
export function Sparkline({ trend, base }: { trend: PricePoint[]; base: number | null }) {
  if (trend.length < 2) return <span className="spark-empty">No history yet</span>;
  const prices = trend.map((point) => point.price);
  const start = base ?? prices[0];
  const low = Math.min(...prices, start);
  const spread = Math.max(...prices, start) - low || 1;
  const y = (price: number) => (2 + (1 - (price - low) / spread) * 32).toFixed(1);
  const d = prices.map((price, i) => `${i ? "L" : "M"}${((i / (prices.length - 1)) * 120).toFixed(1)} ${y(price)}`).join(" ");
  return (
    <svg className={prices.at(-1)! >= start ? "spark up" : "spark down"} viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true">
      <line x1="0" x2="120" y1={y(start)} y2={y(start)} vectorEffect="non-scaling-stroke" />
      <path d={d} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
