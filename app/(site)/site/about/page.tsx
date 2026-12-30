import Link from "next/link";
import { SitePage } from "@/components/site/page";
import { CONTACT, pageMeta } from "@/lib/site";

const PATH = "/about";
export const metadata = pageMeta(PATH);

export default function Page() {
  return (
    <SitePage path={PATH} heading="About Poonji" next={["/privacy", "/disclaimer"]}
      answer="Poonji is made by Archit, who built it to track mutual funds and ETFs at home. The calculators and guides are the parts that are useful to everyone. The name is पूँजी, Hindi for savings or capital.">
      <div className="prose">
        <h2>How it&apos;s paid for</h2>
        <p>It isn&apos;t a business. There are no ads, no commissions, no affiliate links and no funds for sale. No fund house has any say in what&apos;s written here.</p>
        <h2>How the figures are worked out</h2>
        <p>Each calculator page explains its method and what it leaves out. The examples on a page are worked out by the same code as the calculator, so the two always agree. That code is tested automatically before each release.</p>
        <h2>How facts are checked</h2>
        <p>Pages that state a rule, such as a tax rate, link to where it came from and show the date it was last checked. If a rule changes, the date changes only after the page has been checked again.</p>
        <h2 id="contact">Found a mistake, or have a question?</h2>
        <p>Open an <a href={CONTACT} rel="noopener">issue on GitHub</a>. It&apos;s public, so leave out anything personal, such as amounts or folio numbers.</p>
        <p>Poonji doesn&apos;t give advice. <Link href="/disclaimer">Here&apos;s what that means</Link>.</p>
      </div>
    </SitePage>
  );
}
