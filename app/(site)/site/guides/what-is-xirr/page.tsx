import Link from "next/link";
import { Figures, SitePage } from "@/components/site/page";
import { inr } from "@/lib/format";
import { xirr } from "@/lib/portfolio";
import { pageMeta } from "@/lib/site";

const PATH = "/guides/what-is-xirr";
export const metadata = pageMeta(PATH);

const FLOWS = [{ date: "2025-01-01", amount: 10_000 }, { date: "2025-07-01", amount: 10_000 }];
const VALUE = 21_500;

export default function Page() {
  const rate = xirr(FLOWS, VALUE, "2026-01-01")!.toFixed(1);
  return (
    <SitePage path={PATH} heading="What is XIRR?" next={["/sip-calculator", "/guides/exit-load", "/guides/cams-statement"]}
      sources={[{ name: "Microsoft: XIRR function", url: "https://support.microsoft.com/en-us/office/xirr-function-de1242ec-6477-445b-b11b-a303ad9adc9d" }]}
      answer="XIRR is your return as a yearly rate, counting when each rupee went in and came out. It's the right measure for a SIP, because each instalment has been invested for a different length of time.">
      <div className="prose">
        <h2>An example</h2>
        <p>You put in ₹10,000 on 1 January and ₹10,000 on 1 July. A year after the first one, it&apos;s worth {inr.format(VALUE)}.</p>
        <Figures caption="The same investment, measured two ways" head={["Measure", "Result", "What it says"]} rows={[["Total gain", "7.5%", "₹1,500 on ₹20,000"], ["XIRR", `${rate}% a year`, "Counts that half the money had only six months"]]} />
        <p>Both are correct. The total gain says how much you made. XIRR says how hard the money worked, so you can compare it with a fixed deposit or another fund.</p>
        <h2>How to work it out in Excel or Google Sheets</h2>
        <ol><li>Put each amount in one column. Money you invest is negative; money you get back is positive.</li><li>Put the date of each amount in the next column.</li><li>Add a last row with today&apos;s value as a positive amount and today&apos;s date.</li><li>Type <code>=XIRR(A1:A3, B1:B3)</code>.</li></ol>
        <p>For the example, the amounts are −10000, −10000 and 21500. The dates needn&apos;t be evenly spaced, and a year counts as 365 days.</p>
        <h2>XIRR, CAGR and absolute return</h2>
        <ul><li><strong>Absolute return</strong> is the total gain, with no thought for time.</li><li><strong>CAGR</strong> is a yearly rate for one amount invested once.</li><li><strong>XIRR</strong> is a yearly rate for many amounts on many dates. For a single amount it matches CAGR.</li></ul>
        <h2>When to ignore it</h2>
        <p>In the first year. XIRR stretches a short result to a full year, so a 3% gain in one month shows as roughly 43% a year. That won&apos;t last, and a small fall looks just as extreme. Look at the total gain until most of the money has been in for a year.</p>
        <p>To see how a steady yearly rate builds up, try the <Link href="/sip-calculator">SIP calculator</Link>.</p>
      </div>
    </SitePage>
  );
}
