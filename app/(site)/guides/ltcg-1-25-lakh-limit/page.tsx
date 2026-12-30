import Link from "next/link";
import { Figures, SitePage } from "@/components/site/page";
import { inr } from "@/lib/format";
import { pageMeta } from "@/lib/site";
import { RATES } from "@/lib/site-sources";
import { ALLOWANCE, saleTax } from "@/lib/tax";

const PATH = "/guides/ltcg-1-25-lakh-limit";
export const metadata = pageMeta(PATH);

export default function Page() {
  const gain = 300_000;
  const { tax } = saleTax({ kind: "equity", boughtOn: "2025-01-01", soldOn: "2026-12-15", cost: 500_000, proceeds: 500_000 + gain, used: 0, slab: 30 });
  const before = ((gain - ALLOWANCE) * 12.5) / 100;
  return (
    <SitePage path={PATH} heading="How the ₹1.25 lakh tax-free limit works" sources={RATES} next={["/capital-gains-tax-calculator", "/guides/exit-load", "/guides/what-is-xirr"]}
      answer="Each tax year, your first ₹1.25 lakh of long-term gains from equity funds and listed shares is free of tax. Anything above that is taxed at 12.5% plus 4% cess. The limit is on the gain, not on the amount you withdraw.">
      <div className="prose">
        <h2>An example</h2>
        <p>You sell equity fund units for ₹8 lakh that cost ₹5 lakh two years ago. You have no other gains this year.</p>
        <Figures caption="Tax on a ₹3 lakh long-term gain" head={["", "Amount"]} rows={[["Gain", inr.format(gain)], ["Tax-free part", `−${inr.format(ALLOWANCE)}`], ["Taxed at 12.5%", inr.format(gain - ALLOWANCE)], ["Tax", inr.format(before)], ["With 4% cess", inr.format(Math.round(tax))]]} />
        <h2>What counts towards it</h2>
        <ul><li>Long-term gains only: equity funds and listed shares held for more than 12 months.</li><li>All of them together. It&apos;s one limit per person, not one per fund.</li><li>Gold ETFs and debt funds don&apos;t get it.</li><li>Short-term gains don&apos;t either. They&apos;re taxed at 20% from the first rupee.</li></ul>
        <h2>When it starts again</h2>
        <p>On 1 April. An unused limit is lost; it doesn&apos;t move to the next year.</p>
        <h2>Can I use it up each year?</h2>
        <p>Some people sell enough before 31 March to realise up to ₹1.25 lakh of gain, then buy again. The new purchase price is higher, so there&apos;s less gain to tax later. A few things can cancel the benefit:</p>
        <ul><li>An <Link href="/guides/exit-load">exit load</Link>, if any units are recent.</li><li>The 12 months start again for the units you buy back.</li><li>You&apos;re out of the market for a few days, and prices can rise meanwhile.</li></ul>
        <h2>Common mistakes</h2>
        <ul><li>Counting the withdrawal instead of the gain. Taking out ₹5 lakh with a gain of ₹1 lakh is tax-free.</li><li>Forgetting SIP dates. Instalments from the last 12 months are short-term, even in an old fund.</li><li>Leaving the gain out of the tax return because no tax was due. It still has to be reported if you file one.</li></ul>
      </div>
    </SitePage>
  );
}
