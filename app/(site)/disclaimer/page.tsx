import Link from "next/link";
import { SitePage } from "@/components/site/page";
import { pageMeta } from "@/lib/site";

const PATH = "/disclaimer";
export const metadata = pageMeta(PATH);

export default function Page() {
  return (
    <SitePage path={PATH} heading="Not investment advice" next={["/about", "/privacy"]}
      answer="Poonji explains and calculates. It doesn't recommend any fund, or tell you to buy, hold or sell. Poonji isn't registered with SEBI as an investment adviser, and it doesn't know your situation.">
      <div className="prose">
        <h2>Results are examples, not forecasts</h2>
        <p>The calculators assume steady growth at a rate you choose. Real investments rise and fall, and can lose money. Mutual fund investments are subject to market risks; read all scheme related documents carefully.</p>
        <h2>Tax pages are general</h2>
        <p>They cover the common cases for people living in India, for the tax year shown on the page. Rules change and personal details matter. Check with a tax adviser before you file or make a large sale.</p>
        <h2>Where to get advice</h2>
        <p>SEBI publishes a list of <a href="https://www.sebi.gov.in/sebiweb/other/OtherAction.do?doRecognisedFpi=yes&intmId=13" rel="noopener">registered investment advisers</a>. Check that anyone you pay is on it.</p>
        <h2>Mistakes</h2>
        <p>Everything here is checked, but it can still be wrong. If you spot something, <Link href="/about#contact">please say so</Link>.</p>
      </div>
    </SitePage>
  );
}
