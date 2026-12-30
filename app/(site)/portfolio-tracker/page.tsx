import Image from "next/image";
import Link from "next/link";
import { SitePage } from "@/components/site/page";
import { pageMeta } from "@/lib/site";

const PATH = "/portfolio-tracker";
export const metadata = pageMeta(PATH);

export default function Page() {
  return (
    <SitePage path={PATH} heading="The Poonji portfolio tracker" next={["/install", "/guides/cams-statement", "/privacy"]}
      answer="Poonji is a private tracker for mutual funds, ETFs and everything else you own. It shows your real yearly return, what a sale would cost in tax, and how much your funds overlap. It's invite-only for now, so there's no sign-up.">
      <figure className="shot"><Image src="/shots/holdings.png" alt="Total value, gain over time and a list of holdings" width={1280} height={800} unoptimized priority /><figcaption>Your holdings at a glance. The funds and amounts in these pictures are made up.</figcaption></figure>
      <div className="prose">
        <h2>What it answers</h2>
        <ul><li><strong>How am I really doing?</strong> Your yearly return, counting every instalment, beside the Nifty 50. New money never shows up as profit.</li><li><strong>What if I sell?</strong> Tax by fund, how much of the ₹1.25 lakh limit is left, and purchases worth holding a little longer.</li><li><strong>Am I spread out enough?</strong> The companies inside your funds, added together, and how much any two funds have in common.</li><li><strong>Will I get there?</strong> Goals, SIPs, retirement and monthly withdrawals.</li></ul>
      </div>
      <figure className="shot"><Image src="/shots/tax.png" alt="The tax page, showing tax-free gains left this year and what selling each fund would cost" width={1280} height={800} unoptimized /><figcaption>What selling would cost, fund by fund, before you do it.</figcaption></figure>
      <div className="prose">
        <h2>How it treats your data</h2>
        <p>Each person sees only their own portfolio, and what someone has chosen to share with them. Statements are read in the browser and never uploaded. Private pages are kept out of search engines.</p>
        <h2>Can I use it?</h2>
        <p>Not yet, unless you&apos;ve been invited. The calculators and guides here are open to everyone. If you have a login, <Link href="/login" rel="nofollow">sign in here</Link>.</p>
      </div>
    </SitePage>
  );
}
