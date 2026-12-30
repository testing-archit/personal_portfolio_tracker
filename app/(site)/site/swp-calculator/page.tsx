import Link from "next/link";
import { Withdrawal } from "@/components/calculators";
import { Figures, SitePage } from "@/components/site/page";
import { withdraw } from "@/lib/plan";
import { pageMeta } from "@/lib/site";

const PATH = "/swp-calculator";
export const metadata = pageMeta(PATH);

function lasts(monthly: number, rate: number) {
  const months = withdraw(5_000_000, monthly, 5, rate).lasts;
  return months === null ? "Over 60 years" : `${Math.floor(months / 12)} years${months % 12 ? ` ${months % 12} months` : ""}`;
}

export default function Page() {
  return (
    <SitePage path={PATH} heading="Monthly withdrawal (SWP) calculator" next={["/retirement-calculator", "/capital-gains-tax-calculator", "/guides/exit-load"]}
      answer={<>A systematic withdrawal plan (SWP) sells just enough fund units each month to pay you a fixed amount. ₹50 lakh paying ₹25,000 a month, raised 5% a year, lasts {lasts(25_000, 8).toLowerCase()} at 8% growth. At ₹40,000 a month it lasts {lasts(40_000, 8).toLowerCase()}.</>}>
      <div className="card tool"><Withdrawal current={5_000_000} /></div>
      <div className="prose">
        <h2>How long ₹50 lakh lasts</h2>
        <Figures caption="Monthly amount raised 5% every year" head={["Each month", "At 6%", "At 8%", "At 10%"]} rows={[20_000, 25_000, 30_000, 40_000, 50_000].map((monthly) => [`₹${monthly.toLocaleString("en-IN")}`, lasts(monthly, 6), lasts(monthly, 8), lasts(monthly, 10)])} />
        <h2>How it&apos;s worked out</h2>
        <p>At the start of each month the amount comes out, and what&apos;s left grows for that month. Every 12 months the amount goes up by the yearly rise you chose. The money has run out when there isn&apos;t enough left for the next withdrawal.</p>
        <h2>Why the first few years matter most</h2>
        <p>The calculator assumes the same growth every month. Real markets don&apos;t work that way. If prices fall early, you sell more units to get the same amount, and those units can&apos;t recover. Two people with the same average return can run out years apart.</p>
        <h2>Is an SWP taxed?</h2>
        <p>Only the gain in each withdrawal is taxed, not the whole amount. Each one is a sale of units, so the usual <Link href="/capital-gains-tax-calculator">capital gains rules</Link> apply. An <Link href="/guides/exit-load">exit load</Link> can apply to units bought recently.</p>
      </div>
    </SitePage>
  );
}
