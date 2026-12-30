import Link from "next/link";
import { SitePage } from "@/components/site/page";
import { pageMeta } from "@/lib/site";

const PATH = "/install";
export const metadata = pageMeta(PATH);

export default function Page() {
  return (
    <SitePage path={PATH} heading="Add Poonji to your phone" next={["/sip-calculator", "/portfolio-tracker"]}
      answer="Poonji installs from your browser, not from an app store. It gets its own icon, opens full screen, takes almost no space and updates itself.">
      <div className="prose">
        <h2>iPhone and iPad</h2>
        <ol><li>Open this site in Safari.</li><li>Tap the Share button, the square with an arrow pointing up.</li><li>Scroll down and tap <strong>Add to Home Screen</strong>.</li><li>Keep <strong>Open as Web App</strong> on if you see it, then tap <strong>Add</strong>.</li></ol>
        <h2>Android</h2>
        <ol><li>Open this site in Chrome.</li><li>Tap the menu, the three dots at the top right.</li><li>Tap <strong>Add to Home screen</strong>, then <strong>Install</strong>.</li></ol>
        <h2>For the private tracker</h2>
        <p><Link href="/login" rel="nofollow">Sign in</Link> first, then follow the same steps from the page with your holdings. The icon will open your portfolio.</p>
        <h2>Is it on Google Play or the App Store?</h2>
        <p>Not yet. If you find an app called Poonji in a store today, it isn&apos;t this one.</p>
      </div>
    </SitePage>
  );
}
