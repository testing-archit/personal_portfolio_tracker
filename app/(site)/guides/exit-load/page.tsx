import Link from "next/link";
import { Figures, SitePage } from "@/components/site/page";
import { pageMeta } from "@/lib/site";

const PATH = "/guides/exit-load";
export const metadata = pageMeta(PATH);

export default function Page() {
  return (
    <SitePage path={PATH} heading="What is an exit load?" next={["/capital-gains-tax-calculator", "/guides/ltcg-1-25-lakh-limit", "/swp-calculator"]}
      sources={[
        { name: "Mutual Funds Sahi Hai (AMFI): costs when you redeem", url: "https://www.mutualfundssahihai.com/en/what-costs-does-one-incur-while-redeeming-mutual-fund-units" },
        { name: "SEBI: circular on crediting exit loads to the scheme", url: "https://www.sebi.gov.in/cms/sebi_data/attachdocs/1378979660117.pdf" },
        { name: "Business Standard: SEBI lowers the exit load limit from 5% to 3%", url: "https://www.business-standard.com/markets/capital-market-news/sebi-slashes-exit-load-cap-on-mfs-from-5-to-3-125091500220_1.html" },
      ]}
      answer="An exit load is a fee some mutual funds take when you sell units soon after buying them. A common one is 1% if you sell within a year. It comes out of the amount you're paid, so there's no separate bill.">
      <div className="prose">
        <h2>An example</h2>
        <p>A fund charges 1% on units sold within 365 days. You sell units worth ₹1,00,000 after eight months.</p>
        <Figures caption="What reaches your bank" head={["", "Amount"]} rows={[["Units sold at that day's NAV", "₹1,00,000"], ["Exit load at 1%", "−₹1,000"], ["Paid to you, before a small transaction tax on equity funds", "₹99,000"]]} />
        <p>The load is taken on the full value sold, not only on your gain. You pay it even if you sell at a loss.</p>
        <h2>How it works with a SIP</h2>
        <p>Each instalment has its own clock. If you started a SIP 15 months ago and sell everything today, the first instalments are past a year and leave free. The most recent ones still pay the load.</p>
        <p>The oldest units are sold first, so taking out part of the money often costs nothing.</p>
        <h2>Does switching count?</h2>
        <p>Yes. Moving from one fund to another is a sale followed by a purchase, so an exit load and tax can both apply.</p>
        <h2>Who gets the money?</h2>
        <p>The fund itself, not the company that runs it. It goes back into the scheme, to the benefit of people who stay. SEBI limits how high a load can be, and its board agreed in September 2025 to lower that limit from 5% to 3%.</p>
        <h2>Where to find a fund&apos;s exit load</h2>
        <p>It&apos;s in the Scheme Information Document and the monthly factsheet, both on the fund house&apos;s website. The load that applied on the day you bought is the one that counts, so check your statement if the rule has changed.</p>
        <p>Tax is separate. The <Link href="/capital-gains-tax-calculator">tax calculator</Link> covers that part.</p>
      </div>
    </SitePage>
  );
}
