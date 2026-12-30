import Link from "next/link";
import { SitePage } from "@/components/site/page";
import { pageMeta } from "@/lib/site";

const PATH = "/privacy";
export const metadata = pageMeta(PATH);

export default function Page() {
  return (
    <SitePage path={PATH} heading="Privacy" next={["/about", "/disclaimer"]}
      answer="These public pages set no cookies, load no trackers and ask for no account. What you enter in a calculator stays in your browser and is never sent anywhere.">
      <div className="prose">
        <h2>What&apos;s kept on your device</h2>
        <p>Only your choice of dark or light, if you change it.</p>
        <h2>What the server counts</h2>
        <p>To learn which pages are useful, the server notes the page, the time, the site you came from and your browser&apos;s name. Your IP address is removed before anything is written down, and the oldest notes are deleted as new ones come in.</p>
        <h2>The private tracker</h2>
        <p>People with a login have a separate, private area at its own address. Their holdings are stored on Poonji&apos;s own server, visible only to them and anyone they choose to share with. It uses a cookie to keep them signed in.</p>
        <h2>Other websites</h2>
        <p>Links to other sites, such as CAMS or GitHub, follow those sites&apos; own rules.</p>
        <h2>Questions</h2>
        <p>See <Link href="/about#contact">how to get in touch</Link>. If any of this changes, this page will say so first.</p>
      </div>
    </SitePage>
  );
}
