import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { ThemeSwitch } from "@/components/site/theme-switch";
import { APP_BY, APP_NAME } from "@/lib/brand";
import { pagesOf, SITE_URL } from "@/lib/site";
import "@/app/globals.css";
import "./site.css";

const font = localFont({ src: "../../assets/fonts/Onest-latin.woff2", variable: "--font-text", weight: "100 900" });

// Pages are made once and served as files; each is made again in the background at most once an hour,
// so dates in them stay right. A CDN in front may keep them for the same time.
export const revalidate = 3600;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { template: `%s | ${APP_NAME}`, default: APP_NAME },
  applicationName: APP_NAME,
  manifest: "/calculators.webmanifest",
  appleWebApp: { title: APP_NAME },
  robots: { index: true, follow: true, googleBot: { "max-image-preview": "large", "max-snippet": -1 } },
};
export const viewport: Viewport = { themeColor: "#161a21" };

const applyTheme = 'try{if(localStorage.getItem("folio-theme")==="light")document.documentElement.dataset.theme="light"}catch{}';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <html data-theme="dark" lang="en-IN" className={font.variable} suppressHydrationWarning>
      <body className="site">
        <script dangerouslySetInnerHTML={{ __html: applyTheme }} />
        <a className="skip" href="#main">Skip to the page</a>
        <header className="site-head"><div>
          <Link className="brand" href="/"><Logo /></Link>
          <nav aria-label="Main"><Link href="/#calculators">Calculators</Link><Link href="/guides">Guides</Link><Link className="wide-only" href="/portfolio-tracker">Tracker</Link></nav>
          <Link className="quiet-button sign-in" href="/login" rel="nofollow" prefetch={false}>Sign in</Link>
          <ThemeSwitch />
        </div></header>
        <main id="main">{children}</main>
        <footer className="site-foot"><div>
          <section><h2>Calculators</h2><ul>{pagesOf("calculator").map((page) => <li key={page.path}><Link href={page.path}>{page.name}</Link></li>)}</ul></section>
          <section><h2>Guides</h2><ul>{pagesOf("guide").map((page) => <li key={page.path}><Link href={page.path}>{page.name}</Link></li>)}</ul></section>
          <section><h2>{APP_NAME}</h2><ul>{pagesOf("info").map((page) => <li key={page.path}><Link href={page.path}>{page.name}</Link></li>)}<li><Link href="/login" rel="nofollow">Sign in to the tracker</Link></li></ul></section>
          <p>{APP_NAME} {APP_BY}. These pages explain how money works; they aren&apos;t investment or tax advice. Mutual fund investments are subject to market risks.</p>
        </div></footer>
      </body>
    </html>
  );
}
