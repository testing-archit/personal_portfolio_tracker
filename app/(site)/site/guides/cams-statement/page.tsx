import Link from "next/link";
import { SitePage } from "@/components/site/page";
import { pageMeta } from "@/lib/site";

const PATH = "/guides/cams-statement";
export const metadata = pageMeta(PATH);
const CAMS = "https://www.camsonline.com/Investors/Statements/Consolidated-Account-Statement";

export default function Page() {
  return (
    <SitePage path={PATH} heading="How to get your CAMS + KFintech statement" next={["/guides/what-is-xirr", "/portfolio-tracker", "/capital-gains-tax-calculator"]}
      sources={[
        { name: "CAMS: consolidated account statement request", url: CAMS },
        { name: "AssetPlus: how to generate a consolidated account statement", url: "https://assetplus.freshdesk.com/support/solutions/articles/44002315047-how-to-generate-a-consolidated-account-statement-cas-" },
      ]}
      answer="Ask for a consolidated account statement (CAS) on the CAMS website with the email address your funds have on record. One PDF arrives by email, listing your mutual funds held through both CAMS and KFintech. It's free.">
      <div className="prose">
        <h2>Step by step</h2>
        <ol>
          <li>Open the <a href={CAMS} rel="noopener">statement page on camsonline.com</a> and accept the terms.</li>
          <li>Choose the <strong>CAMS + KFintech</strong> statement, so both are covered.</li>
          <li>For the type, choose <strong>Detailed</strong>. A summary has balances only, without your purchases.</li>
          <li>For the period, choose <strong>Specific period</strong> and start before your first investment.</li>
          <li>Choose <strong>With zero balance folios</strong> if you want funds you&apos;ve fully sold.</li>
          <li>Enter the email address your funds have on record. PAN is optional.</li>
          <li>Make up a password for the PDF and note it down. You&apos;ll need it to open the file.</li>
        </ol>
        <p>The wording on the form changes now and then. If it refuses a long period, ask for shorter ones.</p>
        <h2>If nothing arrives</h2>
        <ul><li>Check the spam folder.</li><li>Try your other email addresses. Only the one on record with your funds works, and different funds can have different ones.</li><li>If no address works, ask one of your fund houses to update it.</li></ul>
        <h2>What&apos;s in it</h2>
        <p>Each folio, with every purchase, SIP instalment, switch and sale: its date, amount, units and NAV. That&apos;s what you need to work out your <Link href="/guides/what-is-xirr">XIRR</Link> or the gain on a sale.</p>
        <h2>Keep it private</h2>
        <p>The PDF shows your name, address, PAN and everything you hold. Don&apos;t send it in a group chat, and check what any app does with it before you upload it. The Poonji tracker reads it inside your browser, so the file never leaves your device.</p>
      </div>
    </SitePage>
  );
}
