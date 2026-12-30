import Link from "next/link";
import { WhatIf } from "@/components/calculators";
import { Figures, SitePage } from "@/components/site/page";
import { indiaDate } from "@/lib/dates";
import { compactInr, inr } from "@/lib/format";
import { project } from "@/lib/plan";
import { pageMeta } from "@/lib/site";

const PATH = "/sip-calculator";
export const metadata = pageMeta(PATH);

const grow = (monthly: number, years: number, rate = 12) => project(0, monthly, 0, rate, years * 12).at(-1)!;

export default function Page() {
  const ten = grow(10_000, 10);
  // The other common method: a twelfth of the yearly rate each month.
  const other = Array.from({ length: 120 }).reduce<number>((sum) => (sum + 10_000) * 1.01, 0);
  return (
    <SitePage path={PATH} heading="SIP calculator" next={["/step-up-sip-calculator", "/guides/what-is-xirr", "/retirement-calculator"]}
      answer={<>₹10,000 a month for 10 years would grow to about {inr.format(Math.round(ten.value))} at 12% a year. You&apos;d have put in {inr.format(ten.paid)}, so {inr.format(Math.round(ten.value - ten.paid))} of that is growth. The 12% is an assumption, not a promise.</>}>
      <div className="card tool"><WhatIf current={0} monthly={10_000} today={indiaDate()} /></div>
      <div className="prose">
        <h2>What different amounts grow to</h2>
        <Figures caption="Value at 12% a year, invested at the start of each month" head={["Each month", "5 years", "10 years", "20 years"]} rows={[1000, 5000, 10_000, 25_000].map((amount) => [inr.format(amount), ...[5, 10, 20].map((years) => compactInr(grow(amount, years).value))])} />
        <h2>How it&apos;s worked out</h2>
        <p>Each instalment goes in at the start of a month and grows until the end. The first of 120 instalments grows for 120 months; the last grows for one. The calculator adds them all up.</p>
        <p>The yearly rate is turned into the monthly rate that gives exactly that much after 12 months. For 12% a year that&apos;s 0.949% a month, not 1%.</p>
        <h2>Why do other calculators show more?</h2>
        <p>Many divide the yearly rate by 12. At 1% a month, money grows 12.68% in a year, not 12%. For the example above that gives {inr.format(Math.round(other))}, which is {inr.format(Math.round(other - ten.value))} more, from the same &ldquo;12%&rdquo;.</p>
        <h2>What rate should I use?</h2>
        <p>Nobody knows future returns. Try a low, a middle and a high rate, and plan on the low one. At 8% instead of 12%, ₹10,000 a month for 10 years comes to {inr.format(Math.round(grow(10_000, 10, 8).value))}.</p>
        <h2>What it leaves out</h2>
        <ul><li>Tax when you sell. The <Link href="/capital-gains-tax-calculator">tax calculator</Link> works that out.</li><li>Rising prices. ₹10 lakh in 10 years buys less than ₹10 lakh today.</li><li>Ups and downs. A real fund never grows by the same amount each month.</li></ul>
      </div>
    </SitePage>
  );
}
