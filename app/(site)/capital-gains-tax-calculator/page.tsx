import Link from "next/link";
import { Figures, SitePage } from "@/components/site/page";
import { TaxCalculator } from "@/components/site/tax-calculator";
import { indiaDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import { pageMeta } from "@/lib/site";
import { RATES } from "@/lib/site-sources";
import { saleTax } from "@/lib/tax";

const PATH = "/capital-gains-tax-calculator";
export const metadata = pageMeta(PATH);

const tax = (gain: number, soldOn = "2026-12-15") => inr.format(Math.round(saleTax({ kind: "equity", boughtOn: "2025-06-02", soldOn, cost: 500_000, proceeds: 500_000 + gain, used: 0, slab: 30 }).tax));

export default function Page() {
  return (
    <SitePage path={PATH} heading="Capital gains tax calculator" sources={RATES} next={["/guides/ltcg-1-25-lakh-limit", "/guides/exit-load", "/swp-calculator"]}
      answer={<>Equity funds held for more than 12 months are taxed at 12.5% on gains above ₹1.25 lakh in a tax year. Sold sooner, the whole gain is taxed at 20%. A long-term gain of ₹3 lakh costs {tax(300_000)}, including 4% cess.</>}>
      <div className="card tool"><TaxCalculator today={indiaDate()} /></div>
      <div className="prose">
        <h2>The rates, by what you sold</h2>
        <Figures caption="For sales in tax year 2026-27, before 4% cess" head={["What you sold", "Long-term after", "Long-term", "Short-term"]} rows={[["Equity funds and listed shares", "12 months", "12.5% above ₹1.25 lakh", "20%"], ["Gold ETFs", "12 months", "12.5%", "Your tax rate"], ["Gold funds", "24 months", "12.5%", "Your tax rate"], ["Debt funds bought from 1 April 2023", "Never", "Your tax rate", "Your tax rate"], ["Debt funds bought earlier", "24 months", "12.5%", "Your tax rate"]]} />
        <h2>What the same gain costs</h2>
        <Figures caption="Equity fund, no other gains that year, cess included" head={["Gain", "Held over 12 months", "Sold sooner"]} rows={[100_000, 200_000, 300_000, 1_000_000].map((gain) => [inr.format(gain), tax(gain), tax(gain, "2026-05-15")])} />
        <h2>Which units are sold first?</h2>
        <p>The oldest ones. With a SIP, every instalment has its own purchase date, so one withdrawal can be part long-term and part short-term. Work each part out separately.</p>
        <h2>What if I made a loss?</h2>
        <p>A short-term loss can be used against any capital gain. A long-term loss can only be used against long-term gains. What&apos;s left can be carried forward for up to 8 years. File your return on time to keep it.</p>
        <h2>What it leaves out</h2>
        <ul><li>Surcharge, which applies to high incomes.</li><li>The special cost rule for equity bought before 1 February 2018.</li><li>Any part of your income below the basic tax-free amount.</li><li>Hybrid funds, whose rules depend on how much equity they hold. Your fund house can tell you.</li></ul>
        <p>More about the yearly limit is in <Link href="/guides/ltcg-1-25-lakh-limit">this guide</Link>. For a tax return, check with a tax adviser.</p>
      </div>
    </SitePage>
  );
}
